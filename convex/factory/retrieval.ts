import { v } from "convex/values";
import { action } from "../_generated/server";
import { api } from "../_generated/api";
import OpenAI from "openai";
import { Id } from "../_generated/dataModel";

// ============================================
// FILTERED RAG RETRIEVAL
// ============================================

const EMBEDDING_MODEL = "text-embedding-3-small";

interface ChunkResult {
    _id: string;
    text: string;
    taxonomies?: Record<string, Record<string, string>>;
    taggedSchemas?: string[];
    score: number;
}

// Generate embedding for search query
async function generateQueryEmbedding(text: string): Promise<number[]> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("Missing OPENAI_API_KEY");

    const openai = new OpenAI({ apiKey });
    const response = await openai.embeddings.create({
        model: EMBEDDING_MODEL,
        input: text,
    });

    return response.data[0].embedding;
}

// Filtered vector search
export const searchWithFilters = action({
    args: {
        query: v.string(),
        schemaId: v.string(),
        filters: v.optional(v.any()),
        limit: v.optional(v.number()),
    },
    handler: async (ctx, args): Promise<ChunkResult[]> => {
        const limit = args.limit || 10;

        // 1. Generate embedding for query
        const embedding = await generateQueryEmbedding(args.query);

        // 2. Vector search
        const results = await ctx.vectorSearch("factory_chunks", "by_embedding", {
            vector: embedding,
            limit: limit * 3,
        });

        // 3. Get full chunk data
        const chunkPromises = results.map(async (r): Promise<ChunkResult | null> => {
            const chunk = await ctx.runQuery(api.factory.chunks.getChunk, {
                chunkId: r._id as Id<"factory_chunks">
            });
            if (!chunk) return null;
            return {
                _id: chunk._id,
                text: chunk.text,
                taxonomies: chunk.taxonomies,
                taggedSchemas: chunk.taggedSchemas,
                score: r._score,
            };
        });

        const chunks = await Promise.all(chunkPromises);

        // 4. Filter by taxonomy
        const filtered = chunks.filter((chunk): chunk is ChunkResult => {
            if (!chunk) return false;
            if (!chunk.taxonomies || !chunk.taxonomies[args.schemaId]) return false;

            if (!args.filters) return true;

            const tags = chunk.taxonomies[args.schemaId];

            for (const [key, value] of Object.entries(args.filters as Record<string, any>)) {
                if (value === null || value === undefined) continue;
                if (Array.isArray(value)) {
                    if (!value.includes(tags[key])) return false;
                } else {
                    if (tags[key] !== value) return false;
                }
            }

            return true;
        });

        return filtered.slice(0, limit);
    },
});

interface ContextChunk {
    text: string;
    score: number;
    tags: Record<string, string>;
}

interface GenerationContext {
    chunks: ContextChunk[];
    totalTokens: number;
}

// Build context for script generation - SMART MULTI-SCHEMA RETRIEVAL
export const buildGenerationContext = action({
    args: {
        schemaId: v.optional(v.string()), // Legacy single schema
        schemaIds: v.optional(v.array(v.string())), // NEW: Multiple schemas
        // Dynamic filters - key/value pairs for any taxonomy dimension (across all schemas)
        filters: v.optional(v.any()), // { reaction: "FREEZE", energy: "HEAVY", contentType: "THEORY" }
        // Legacy support
        reaction: v.optional(v.string()),
        energy: v.optional(v.string()),
        contentTypes: v.optional(v.array(v.string())),
        targetWordCount: v.optional(v.number()),
        // Retrieval mode: "require_any" (default) or "require_all" or "boost_only"
        filterMode: v.optional(v.string()),
    },
    handler: async (ctx, args): Promise<GenerationContext> => {
        const targetWords = args.targetWordCount || 400;
        const maxChunks = Math.ceil(targetWords / 100);
        const mode = args.filterMode || "require_any";

        // Support both single schemaId and array of schemaIds
        const activeSchemaIds: string[] = args.schemaIds || (args.schemaId ? [args.schemaId] : []);

        if (activeSchemaIds.length === 0) {
            return { chunks: [], totalTokens: 0 };
        }

        // Build filters from both new format and legacy args
        const activeFilters: Record<string, string> = {
            ...(args.filters || {}),
        };
        if (args.reaction) activeFilters.reaction = args.reaction;
        if (args.energy) activeFilters.energy = args.energy;

        const filterKeys = Object.keys(activeFilters);
        const hasFilters = filterKeys.length > 0;

        const queryTerms = [
            ...Object.values(activeFilters),
            ...(args.contentTypes || []),
        ].filter(Boolean).join(" ");

        // Vector search
        const embedding = await generateQueryEmbedding(queryTerms || "script content");

        const results = await ctx.vectorSearch("factory_chunks", "by_embedding", {
            vector: embedding,
            limit: hasFilters ? maxChunks * 5 : maxChunks * 2,
        });

        // Get chunk details and smart multi-schema filter
        const chunkPromises = results.map(async (r): Promise<ContextChunk & { matchCount: number } | null> => {
            const chunk = await ctx.runQuery(api.factory.chunks.getChunk, {
                chunkId: r._id as Id<"factory_chunks">
            });
            if (!chunk) return null;
            if (!chunk.taxonomies) return null;

            // MULTI-SCHEMA: Merge tags from ALL selected schemas
            const mergedTags: Record<string, string> = {};
            let hasAnySchema = false;

            for (const sid of activeSchemaIds) {
                if (chunk.taxonomies[sid]) {
                    hasAnySchema = true;
                    Object.assign(mergedTags, chunk.taxonomies[sid]);
                }
            }

            // Must be tagged with at least ONE of the selected schemas
            if (!hasAnySchema) return null;

            // If no filters, include all tagged chunks
            if (!hasFilters) {
                return {
                    text: chunk.text,
                    score: r._score,
                    tags: mergedTags,
                    matchCount: 0,
                };
            }

            // Smart filter logic against merged tags
            let matchCount = 0;
            let mismatchCount = 0;

            for (const [key, expectedValue] of Object.entries(activeFilters)) {
                const chunkValue = mergedTags[key];

                if (chunkValue) {
                    if (chunkValue.toLowerCase() === expectedValue.toLowerCase()) {
                        matchCount++;
                    } else {
                        mismatchCount++;
                    }
                }
            }

            // Exclusion rules based on mode
            if (mode === "require_all") {
                if (mismatchCount > 0) return null;
                if (matchCount < filterKeys.length) return null;
            } else if (mode === "require_any") {
                if (mismatchCount > 0) return null;
                if (matchCount === 0) return null;
            } else if (mode === "boost_only") {
                if (mismatchCount > 0) return null;
            }

            return {
                text: chunk.text,
                score: r._score + (matchCount * 0.15),
                tags: mergedTags,
                matchCount,
            };
        });

        const allChunks = await Promise.all(chunkPromises);

        // Sort by combined score and take top chunks
        const chunks = allChunks
            .filter((c): c is ContextChunk & { matchCount: number } => c !== null)
            .sort((a, b) => {
                // Primary: more tag matches first
                if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
                // Secondary: higher vector similarity
                return b.score - a.score;
            })
            .slice(0, maxChunks)
            .map(({ matchCount, ...chunk }) => chunk); // Remove matchCount from output

        return {
            chunks,
            totalTokens: chunks.reduce((sum, c) => sum + c.text.split(" ").length, 0),
        };
    },
});
