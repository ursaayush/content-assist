import { v } from "convex/values";
import { query, mutation } from "../_generated/server";

// ============================================
// FACTORY CHUNK QUERIES & MUTATIONS
// ============================================

// List chunks with filtering
export const listChunks = query({
    args: {
        fileId: v.optional(v.id("factory_files")),
        schemaId: v.optional(v.string()),
        limit: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        let chunks;

        if (args.fileId) {
            chunks = await ctx.db
                .query("factory_chunks")
                .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId!))
                .collect();
        } else {
            chunks = await ctx.db.query("factory_chunks").collect();
        }

        // Apply limit
        if (args.limit) {
            chunks = chunks.slice(0, args.limit);
        }

        return chunks;
    },
});

// Get chunk details
export const getChunk = query({
    args: { chunkId: v.id("factory_chunks") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.chunkId);
    },
});

// Get chunks by taxonomy filter
export const getChunksByTaxonomy = query({
    args: {
        schemaId: v.string(),
        filters: v.any(), // { key: value } pairs to match
    },
    handler: async (ctx, args) => {
        const allChunks = await ctx.db.query("factory_chunks").collect();

        // Filter chunks that have this schema and match filters
        return allChunks.filter(chunk => {
            if (!chunk.taxonomies || !chunk.taxonomies[args.schemaId]) {
                return false;
            }

            const tags = chunk.taxonomies[args.schemaId];

            // Check if all filter conditions match
            for (const [key, value] of Object.entries(args.filters)) {
                if (Array.isArray(value)) {
                    // If filter is array, check if tag value is in array
                    if (!value.includes(tags[key])) return false;
                } else {
                    // Exact match
                    if (tags[key] !== value) return false;
                }
            }

            return true;
        });
    },
});

// Get chunk statistics
export const getChunkStats = query({
    args: { fileId: v.optional(v.id("factory_files")) },
    handler: async (ctx, args) => {
        let chunks;

        if (args.fileId) {
            chunks = await ctx.db
                .query("factory_chunks")
                .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId!))
                .collect();
        } else {
            chunks = await ctx.db.query("factory_chunks").collect();
        }

        // Count by schema
        const bySchema: Record<string, number> = {};
        for (const chunk of chunks) {
            if (chunk.taggedSchemas) {
                for (const schemaId of chunk.taggedSchemas) {
                    bySchema[schemaId] = (bySchema[schemaId] || 0) + 1;
                }
            }
        }

        return {
            totalChunks: chunks.length,
            taggedChunks: chunks.filter(c => c.taggedSchemas && c.taggedSchemas.length > 0).length,
            untaggedChunks: chunks.filter(c => !c.taggedSchemas || c.taggedSchemas.length === 0).length,
            bySchema,
        };
    },
});

// Search chunks by taxonomy (for generation)
export const searchChunksForGeneration = query({
    args: {
        schemaId: v.string(),
        reaction: v.optional(v.string()),
        energy: v.optional(v.string()),
        contentType: v.optional(v.array(v.string())),
    },
    handler: async (ctx, args) => {
        const allChunks = await ctx.db.query("factory_chunks").collect();

        return allChunks.filter(chunk => {
            if (!chunk.taxonomies || !chunk.taxonomies[args.schemaId]) {
                return false;
            }

            const tags = chunk.taxonomies[args.schemaId];

            // Apply filters
            if (args.reaction && tags.reaction !== args.reaction) return false;
            if (args.energy && tags.energy !== args.energy) return false;
            if (args.contentType && args.contentType.length > 0) {
                if (!args.contentType.includes(tags.contentType)) return false;
            }

            return true;
        });
    },
});

// ============================================
// MUTATIONS FOR DIRECT INGESTION
// ============================================

// Insert a new chunk with embedding
export const insertChunk = mutation({
    args: {
        fileId: v.id("factory_files"),
        text: v.string(),
        embedding: v.array(v.number()),
        pageNumber: v.number(),
    },
    handler: async (ctx, args) => {
        const chunkId = await ctx.db.insert("factory_chunks", {
            fileId: args.fileId,
            text: args.text,
            embedding: args.embedding,
            pageNumber: args.pageNumber,
            createdAt: Date.now(),
            taggedSchemas: [],
            taxonomies: {},
        });
        return chunkId;
    },
});

// Tag a chunk with schema-specific classifications
export const tagChunk = mutation({
    args: {
        chunkId: v.id("factory_chunks"),
        schemaId: v.string(),
        tags: v.any(), // { dimensionKey: value }
    },
    handler: async (ctx, args) => {
        const chunk = await ctx.db.get(args.chunkId);
        if (!chunk) throw new Error("Chunk not found");

        // Update taxonomies
        const taxonomies = chunk.taxonomies || {};
        taxonomies[args.schemaId] = args.tags;

        // Update taggedSchemas list
        const taggedSchemas = chunk.taggedSchemas || [];
        if (!taggedSchemas.includes(args.schemaId)) {
            taggedSchemas.push(args.schemaId);
        }

        await ctx.db.patch(args.chunkId, {
            taxonomies,
            taggedSchemas,
        });

        return { success: true };
    },
});
