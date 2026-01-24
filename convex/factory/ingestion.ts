import { v } from "convex/values";
import { action, internalAction, internalMutation, query } from "../_generated/server";
import { internal, api } from "../_generated/api";
import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { Id } from "../_generated/dataModel";
import { EMBEDDING_MODELS, CLASSIFICATION_MODELS, DEFAULT_SETTINGS } from "./config";

// Helper: Convert ArrayBuffer to base64 (web-compatible, no Node.js Buffer)
function arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

// ============================================
// FACTORY INGESTION PIPELINE
// ============================================

// Helper: Generate embeddings using OpenAI with configurable model
async function generateEmbedding(text: string, model: string): Promise<number[]> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("Missing OPENAI_API_KEY");

    const openai = new OpenAI({ apiKey });
    const response = await openai.embeddings.create({
        model,
        input: text,
    });

    return response.data[0].embedding;
}

// Semantic chunking: split by topic boundaries
function semanticChunk(text: string, targetSize: number = 500, overlap: number = 50): string[] {
    // Split into paragraphs first
    const paragraphs = text.split(/\n\n+/).filter(p => p.trim().length > 0);

    const chunks: string[] = [];
    let currentChunk = "";

    for (const para of paragraphs) {
        // If adding this paragraph exceeds target size, save current chunk
        if (currentChunk.length + para.length > targetSize && currentChunk.length > 0) {
            chunks.push(currentChunk.trim());
            // Start new chunk with overlap from end of previous
            const overlapText = currentChunk.slice(-overlap);
            currentChunk = overlapText + " " + para;
        } else {
            currentChunk += (currentChunk ? "\n\n" : "") + para;
        }
    }

    // Don't forget the last chunk
    if (currentChunk.trim().length > 0) {
        chunks.push(currentChunk.trim());
    }

    return chunks;
}

// Extract text from PDF using Gemini with inline base64 data
async function extractTextFromPDF(pdfBase64: string): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

    const genAI = new GoogleGenerativeAI(apiKey);
    // Use gemini-2.0-flash for text extraction
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    const result = await model.generateContent([
        {
            inlineData: {
                mimeType: "application/pdf",
                data: pdfBase64,
            }
        },
        "Extract all text content from this PDF, preserving paragraph structure. Return only the text content, no commentary."
    ]);

    return result.response.text();
}

// ============================================
// PREVIEW / ESTIMATION (Before API calls)
// ============================================

// Helper to get settings from DB
async function getSettingsFromDb(ctx: any): Promise<Record<string, any>> {
    const settings = await ctx.db.query("factory_settings").collect();
    const result: Record<string, any> = {
        embeddingModel: "text-embedding-3-small",
        classificationModel: "gpt-4o-mini",
        chunkSize: 500,
        chunkOverlap: 50,
        maxOutputTokens: 200,
    };
    for (const s of settings) {
        result[s.key] = s.value;
    }
    return result;
}

interface IngestionPreview {
    file: { name: string; sizeBytes?: number; status: string };
    settings: { embeddingModel: string; embeddingModelName: string; chunkSize: number; chunkOverlap: number };
    estimates: { textLength: number; chunkCount: number; tokensPerChunk: number; totalEmbeddingTokens: number; embeddingDimensions: number };
    cost: { embedding: number; extraction: number; total: number; formattedCost: string };
    warnings: string[];
}

// Preview ingestion before processing
export const previewIngestion = query({
    args: {
        fileId: v.id("factory_files"),
    },
    handler: async (ctx, args): Promise<IngestionPreview> => {
        const file = await ctx.db.get(args.fileId);
        if (!file) throw new Error("File not found");

        // Get current settings directly from DB
        const settings = await getSettingsFromDb(ctx);

        const embeddingModel = settings.embeddingModel as keyof typeof EMBEDDING_MODELS;
        const modelInfo = EMBEDDING_MODELS[embeddingModel] || EMBEDDING_MODELS["text-embedding-3-small"];

        // Estimate based on file size (rough: 6 chars per byte for PDF text)
        const estimatedTextLength = (file.size_bytes || 10000) * 0.6;
        const estimatedChunks = Math.ceil(estimatedTextLength / settings.chunkSize);
        const avgChunkTokens = Math.ceil(settings.chunkSize / 4);
        const totalEmbeddingTokens = estimatedChunks * avgChunkTokens;
        const embeddingCost = totalEmbeddingTokens * modelInfo.pricePerToken;

        return {
            file: {
                name: file.name,
                sizeBytes: file.size_bytes,
                status: file.status,
            },
            settings: {
                embeddingModel: settings.embeddingModel,
                embeddingModelName: modelInfo.name,
                chunkSize: settings.chunkSize,
                chunkOverlap: settings.chunkOverlap,
            },
            estimates: {
                textLength: Math.round(estimatedTextLength),
                chunkCount: estimatedChunks,
                tokensPerChunk: avgChunkTokens,
                totalEmbeddingTokens,
                embeddingDimensions: modelInfo.dimensions,
            },
            cost: {
                embedding: embeddingCost,
                extraction: 0,
                total: embeddingCost,
                formattedCost: `$${embeddingCost.toFixed(6)}`,
            },
            warnings: embeddingModel !== "text-embedding-3-small" ?
                [`Using ${modelInfo.name} - note this requires matching vector index dimensions`] : [],
        };
    },
});

// Preview tagging before classification
export const previewTagging = query({
    args: {
        fileId: v.id("factory_files"),
        schemaId: v.id("taxonomy_schemas"),
    },
    handler: async (ctx, args) => {
        const file = await ctx.db.get(args.fileId);
        if (!file) throw new Error("File not found");

        const schema = await ctx.db.get(args.schemaId);
        if (!schema) throw new Error("Schema not found");

        // Count chunks
        const chunks = await ctx.db
            .query("factory_chunks")
            .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
            .collect();

        // Count untagged chunks
        const untaggedChunks = chunks.filter(c => !c.taggedSchemas?.includes(args.schemaId));

        // Get settings
        const settings = await ctx.runQuery(api.factory.config.getAllSettings, {});
        const classModel = settings.classificationModel as keyof typeof CLASSIFICATION_MODELS;
        const modelInfo = CLASSIFICATION_MODELS[classModel] || CLASSIFICATION_MODELS["gpt-4o-mini"];

        // Calculate average chunk length
        const avgChunkLength = chunks.length > 0
            ? Math.round(chunks.reduce((sum, c) => sum + c.text.length, 0) / chunks.length)
            : 400;

        // Estimate tokens
        const systemPromptTokens = 150;
        const avgInputTokens = Math.ceil(avgChunkLength / 4) + systemPromptTokens;
        const avgOutputTokens = 50; // JSON response

        const totalInputTokens = untaggedChunks.length * avgInputTokens;
        const totalOutputTokens = untaggedChunks.length * avgOutputTokens;

        const inputCost = totalInputTokens * modelInfo.inputPricePerToken;
        const outputCost = totalOutputTokens * modelInfo.outputPricePerToken;

        return {
            file: {
                name: file.name,
                totalChunks: chunks.length,
                alreadyTagged: chunks.length - untaggedChunks.length,
                toBeTagged: untaggedChunks.length,
            },
            schema: {
                name: schema.name,
                dimensions: schema.dimensions.length,
            },
            settings: {
                classificationModel: classModel,
                classificationModelName: modelInfo.name,
            },
            estimates: {
                avgChunkLength,
                tokensPerChunk: {
                    input: avgInputTokens,
                    output: avgOutputTokens,
                },
                totalTokens: {
                    input: totalInputTokens,
                    output: totalOutputTokens,
                },
            },
            cost: {
                input: inputCost,
                output: outputCost,
                total: inputCost + outputCost,
                formattedCost: `$${(inputCost + outputCost).toFixed(6)}`,
            },
        };
    },
});

// ============================================
// INGESTION MUTATIONS
// ============================================

// Store a chunk with embedding
export const storeChunk = internalMutation({
    args: {
        fileId: v.id("factory_files"),
        text: v.string(),
        embedding: v.array(v.number()),
        pageNumber: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("factory_chunks", {
            fileId: args.fileId,
            text: args.text,
            embedding: args.embedding,
            pageNumber: args.pageNumber,
            createdAt: Date.now(),
        });
    },
});

// Update chunk with taxonomy tags
export const tagChunk = internalMutation({
    args: {
        chunkId: v.id("factory_chunks"),
        schemaId: v.string(),
        tags: v.any(),
    },
    handler: async (ctx, args) => {
        const chunk = await ctx.db.get(args.chunkId);
        if (!chunk) throw new Error("Chunk not found");

        const taxonomies = chunk.taxonomies || {};
        taxonomies[args.schemaId] = args.tags;

        const taggedSchemas = chunk.taggedSchemas || [];
        if (!taggedSchemas.includes(args.schemaId)) {
            taggedSchemas.push(args.schemaId);
        }

        await ctx.db.patch(args.chunkId, {
            taxonomies,
            taggedSchemas,
        });
    },
});

// ============================================
// MAIN INGESTION ACTION
// ============================================

interface IngestResult {
    success: boolean;
    chunkCount: number;
    tokensUsed: number;
    embeddingModel: string;
    estimatedCost: string;
}

export const ingestFile = action({
    args: {
        fileId: v.id("factory_files"),
        storageId: v.id("_storage"), // Convex storage ID
        // Optional overrides for settings
        embeddingModel: v.optional(v.string()),
        chunkSize: v.optional(v.number()),
        chunkOverlap: v.optional(v.number()),
        agentId: v.optional(v.id("agents")), // Optional agent for AI config
    },
    handler: async (ctx, args): Promise<IngestResult> => {
        // Get settings (with overrides) - using explicit types to avoid circular inference
        const settingsData: Record<string, any> = await ctx.runQuery(api.factory.config.getAllSettings, {});
        const selectedEmbeddingModel: string = args.embeddingModel || settingsData.embeddingModel || "text-embedding-3-small";
        const selectedChunkSize: number = args.chunkSize || settingsData.chunkSize || 500;
        const selectedChunkOverlap: number = args.chunkOverlap || settingsData.chunkOverlap || 50;

        // Validate embedding model
        if (!EMBEDDING_MODELS[selectedEmbeddingModel as keyof typeof EMBEDDING_MODELS]) {
            throw new Error(`Unknown embedding model: ${selectedEmbeddingModel}`);
        }

        // Update status
        await ctx.runMutation(api.factory.files.updateFileStatus, {
            fileId: args.fileId,
            status: "processing",
        });

        try {
            // 1. Fetch PDF from Convex storage
            const fileUrl = await ctx.storage.getUrl(args.storageId);
            if (!fileUrl) throw new Error("Could not get file URL from storage");

            const response = await fetch(fileUrl);
            const arrayBuffer = await response.arrayBuffer();
            const pdfBase64 = arrayBufferToBase64(arrayBuffer);

            // 2. Extract text from PDF using Gemini
            const text = await extractTextFromPDF(pdfBase64);

            // 2. Semantic chunking
            const chunks = semanticChunk(text, selectedChunkSize, selectedChunkOverlap);

            // 3. Generate embeddings and store chunks
            let tokensUsed = 0;
            for (let i = 0; i < chunks.length; i++) {
                const chunkText = chunks[i];
                const embedding = await generateEmbedding(chunkText, selectedEmbeddingModel);
                tokensUsed += Math.ceil(chunkText.length / 4);

                await ctx.runMutation(internal.factory.ingestion.storeChunk, {
                    fileId: args.fileId,
                    text: chunkText,
                    embedding,
                    pageNumber: i + 1,
                });
            }

            // 4. Update file status
            await ctx.runMutation(api.factory.files.updateFileStatus, {
                fileId: args.fileId,
                status: "ready",
                chunkCount: chunks.length,
            });

            // Calculate cost
            const modelInfo = EMBEDDING_MODELS[selectedEmbeddingModel as keyof typeof EMBEDDING_MODELS];
            const cost = tokensUsed * modelInfo.pricePerToken;

            return {
                success: true,
                chunkCount: chunks.length,
                tokensUsed,
                embeddingModel: selectedEmbeddingModel,
                estimatedCost: `$${cost.toFixed(6)}`,
            };
        } catch (error: any) {
            await ctx.runMutation(api.factory.files.updateFileStatus, {
                fileId: args.fileId,
                status: "failed",
            });
            throw error;
        }
    },
});

// ============================================
// TAG-ON-DEMAND ACTION
// ============================================

export const tagChunksWithSchema = action({
    args: {
        fileId: v.id("factory_files"),
        schemaId: v.id("taxonomy_schemas"),
        // Optional override
        classificationModel: v.optional(v.string()),
        agentId: v.optional(v.id("agents")), // Optional agent for AI config
        forceRetag: v.optional(v.boolean()), // If true, re-tag even if already tagged
    },
    handler: async (ctx, args): Promise<{
        tagged: number;
        total: number;
        tokensUsed: { input: number; output: number };
        estimatedCost: string;
    }> => {
        // Get settings
        const settings = await ctx.runQuery(api.factory.config.getAllSettings, {});
        let classModel = args.classificationModel || settings.classificationModel;

        // Load agent config if provided
        if (args.agentId) {
            const agent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.agentId });
            if (agent && agent.providerModel) {
                // Use agent's model for classification if it's an OpenAI model
                if (agent.provider === 'openai') {
                    classModel = agent.providerModel;
                }
            }
        }

        // Validate model
        if (!CLASSIFICATION_MODELS[classModel as keyof typeof CLASSIFICATION_MODELS]) {
            throw new Error(`Unknown classification model: ${classModel}`);
        }

        // Get schema
        const schema = await ctx.runQuery(api.factory.schemas.getSchema, { schemaId: args.schemaId });
        if (!schema) throw new Error("Schema not found");

        // Get chunks for this file
        const allChunks = await ctx.runQuery(api.factory.chunks.listChunks, { fileId: args.fileId });
        const chunks = allChunks || [];

        // Build classification prompt
        const dimensionsList = schema.dimensions.map((d: any) =>
            `- ${d.key} (${d.label}): ${d.options.join(", ")}`
        ).join("\n");

        const openaiKey = process.env.OPENAI_API_KEY;
        if (!openaiKey) throw new Error("Missing OPENAI_API_KEY");
        const openai = new OpenAI({ apiKey: openaiKey });

        let tagged = 0;
        let totalInputTokens = 0;
        let totalOutputTokens = 0;

        for (const chunk of chunks) {
            // Skip if already tagged with this schema (unless forceRetag)
            if (!args.forceRetag && chunk.taggedSchemas?.includes(schema._id)) continue;

            const response = await openai.chat.completions.create({
                model: classModel,
                messages: [
                    {
                        role: "system",
                        content: `You are a content classifier. Analyze the given text and classify it according to this taxonomy:
${dimensionsList}

INSTRUCTIONS:
- Only include dimensions that clearly apply to the content
- If a dimension doesn't apply or is ambiguous, OMIT it from the response
- Quality over completeness - only tag dimensions you're confident about

Return ONLY a JSON object with applicable classifications. Example:
{"reaction": "FREEZE", "energy": "HEAVY"}
or just {"arena": "Work"} if that's all that applies.`
                    },
                    {
                        role: "user",
                        content: chunk.text
                    }
                ],
                response_format: { type: "json_object" },
                max_tokens: settings.maxOutputTokens || 200,
            });

            // Track token usage
            totalInputTokens += response.usage?.prompt_tokens || 0;
            totalOutputTokens += response.usage?.completion_tokens || 0;

            const content = response.choices[0].message.content;
            if (content) {
                try {
                    const tags = JSON.parse(content);
                    await ctx.runMutation(internal.factory.ingestion.tagChunk, {
                        chunkId: chunk._id,
                        schemaId: schema._id,
                        tags,
                    });
                    tagged++;
                } catch (e) {
                    console.error(`Failed to parse tags for chunk ${chunk._id}:`, e);
                }
            }
        }

        // Calculate cost
        const modelInfo = CLASSIFICATION_MODELS[classModel as keyof typeof CLASSIFICATION_MODELS];
        const cost = (totalInputTokens * modelInfo.inputPricePerToken) +
            (totalOutputTokens * modelInfo.outputPricePerToken);

        return {
            tagged,
            total: chunks.length,
            tokensUsed: {
                input: totalInputTokens,
                output: totalOutputTokens,
            },
            estimatedCost: `$${cost.toFixed(6)}`,
        };
    },
});

// ============================================
// INTERNAL QUERIES
// ============================================

import { internalQuery } from "../_generated/server";

export const getChunksForFile = internalQuery({
    args: { fileId: v.id("factory_files") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("factory_chunks")
            .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
            .collect();
    },
});

export const getChunks = internalQuery({
    args: {
        fileId: v.optional(v.id("factory_files")),
        schemaId: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        let query = ctx.db.query("factory_chunks");

        if (args.fileId) {
            return await query
                .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId!))
                .collect();
        }

        return await query.collect();
    },
});
