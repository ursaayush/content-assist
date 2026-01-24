import { v } from "convex/values";
import { query, mutation } from "../_generated/server";

// ============================================
// FACTORY SETTINGS CONFIGURATION
// ============================================

// Available embedding models with pricing info
export const EMBEDDING_MODELS = {
    "text-embedding-3-small": {
        name: "OpenAI text-embedding-3-small",
        dimensions: 1536,
        pricePerToken: 0.00002 / 1000, // $0.02 per 1M tokens
        provider: "openai",
    },
    "text-embedding-3-large": {
        name: "OpenAI text-embedding-3-large",
        dimensions: 3072,
        pricePerToken: 0.00013 / 1000, // $0.13 per 1M tokens
        provider: "openai",
    },
    "text-embedding-ada-002": {
        name: "OpenAI Ada-002 (legacy)",
        dimensions: 1536,
        pricePerToken: 0.0001 / 1000, // $0.10 per 1M tokens
        provider: "openai",
    },
} as const;

// Classification model pricing
export const CLASSIFICATION_MODELS = {
    "gpt-4o-mini": {
        name: "GPT-4o-mini",
        inputPricePerToken: 0.00015 / 1000, // $0.15 per 1M tokens
        outputPricePerToken: 0.0006 / 1000, // $0.60 per 1M tokens
    },
    "gpt-4o": {
        name: "GPT-4o",
        inputPricePerToken: 0.005 / 1000, // $5.00 per 1M tokens
        outputPricePerToken: 0.015 / 1000, // $15.00 per 1M tokens
    },
} as const;

// Default settings
export const DEFAULT_SETTINGS: Record<string, any> = {
    embeddingModel: "text-embedding-3-small",
    classificationModel: "gpt-4o-mini",
    chunkSize: 500,
    chunkOverlap: 50,
    maxOutputTokens: 200,
    phases: ["OPENING", "REGULATION", "REFRAME", "CLOSE"], // Configurable block template phases
};

// Helper to get settings from DB
async function getSettingsFromDb(ctx: any): Promise<Record<string, any>> {
    const settings = await ctx.db.query("factory_settings").collect();
    const result: Record<string, any> = { ...DEFAULT_SETTINGS };
    for (const s of settings) {
        result[s.key] = s.value;
    }
    return result;
}

// Get a single setting
export const getSetting = query({
    args: { key: v.string() },
    handler: async (ctx, args) => {
        const setting = await ctx.db
            .query("factory_settings")
            .withIndex("by_key", (q) => q.eq("key", args.key))
            .first();
        return setting?.value ?? DEFAULT_SETTINGS[args.key] ?? null;
    },
});

// Get all settings
export const getAllSettings = query({
    args: {},
    handler: async (ctx) => {
        return await getSettingsFromDb(ctx);
    },
});

// Update a setting
export const updateSetting = mutation({
    args: {
        key: v.string(),
        value: v.any(),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("factory_settings")
            .withIndex("by_key", (q) => q.eq("key", args.key))
            .first();

        if (existing) {
            await ctx.db.patch(existing._id, {
                value: args.value,
                updatedAt: Date.now(),
            });
        } else {
            await ctx.db.insert("factory_settings", {
                key: args.key,
                value: args.value,
                updatedAt: Date.now(),
            });
        }
    },
});

// Get embedding model info
export const getEmbeddingModels = query({
    args: {},
    handler: async () => {
        return Object.entries(EMBEDDING_MODELS).map(([id, info]) => ({
            id,
            ...info,
        }));
    },
});

// Get classification model info
export const getClassificationModels = query({
    args: {},
    handler: async () => {
        return Object.entries(CLASSIFICATION_MODELS).map(([id, info]) => ({
            id,
            ...info,
        }));
    },
});

// Get configurable phases
export const getPhases = query({
    args: {},
    handler: async (ctx) => {
        const settings = await getSettingsFromDb(ctx);
        return settings.phases || DEFAULT_SETTINGS.phases;
    },
});

// ============================================
// TOKEN ESTIMATION & COST PREVIEW
// ============================================

interface IngestionCostEstimate {
    estimatedChunks: number;
    embeddingModel: string;
    embeddingModelName: string;
    estimatedTokens: { embedding: number };
    estimatedCost: { embedding: number; extraction: number; total: number };
    formattedCost: string;
}

// Estimate ingestion cost for a file
export const estimateIngestionCost = query({
    args: {
        textLength: v.number(),
        chunkSize: v.optional(v.number()),
        embeddingModel: v.optional(v.string()),
    },
    handler: async (ctx, args): Promise<IngestionCostEstimate | { error: string }> => {
        const settings = await getSettingsFromDb(ctx);

        const chunkSize = args.chunkSize || settings.chunkSize;
        const model = args.embeddingModel || settings.embeddingModel;
        const modelInfo = EMBEDDING_MODELS[model as keyof typeof EMBEDDING_MODELS];

        if (!modelInfo) {
            return { error: "Unknown embedding model" };
        }

        const estimatedChunks = Math.ceil(args.textLength / chunkSize);
        const avgChunkTokens = Math.ceil(chunkSize / 4);
        const totalEmbeddingTokens = estimatedChunks * avgChunkTokens;
        const embeddingCost = totalEmbeddingTokens * modelInfo.pricePerToken;
        const extractionCost = 0;

        return {
            estimatedChunks,
            embeddingModel: model,
            embeddingModelName: modelInfo.name,
            estimatedTokens: { embedding: totalEmbeddingTokens },
            estimatedCost: {
                embedding: embeddingCost,
                extraction: extractionCost,
                total: embeddingCost + extractionCost,
            },
            formattedCost: `$${(embeddingCost + extractionCost).toFixed(6)}`,
        };
    },
});

interface TaggingCostEstimate {
    chunkCount: number;
    classificationModel: string;
    classificationModelName: string;
    estimatedTokens: { input: number; output: number };
    estimatedCost: { input: number; output: number; total: number };
    formattedCost: string;
}

// Estimate tagging cost for chunks
export const estimateTaggingCost = query({
    args: {
        chunkCount: v.number(),
        avgChunkLength: v.optional(v.number()),
        classificationModel: v.optional(v.string()),
    },
    handler: async (ctx, args): Promise<TaggingCostEstimate | { error: string }> => {
        const settings = await getSettingsFromDb(ctx);

        const model = args.classificationModel || settings.classificationModel;
        const modelInfo = CLASSIFICATION_MODELS[model as keyof typeof CLASSIFICATION_MODELS];

        if (!modelInfo) {
            return { error: "Unknown classification model" };
        }

        const avgLength = args.avgChunkLength || 400;
        const avgInputTokens = Math.ceil(avgLength / 4) + 100;
        const avgOutputTokens = 50;

        const totalInputTokens = args.chunkCount * avgInputTokens;
        const totalOutputTokens = args.chunkCount * avgOutputTokens;

        const inputCost = totalInputTokens * modelInfo.inputPricePerToken;
        const outputCost = totalOutputTokens * modelInfo.outputPricePerToken;

        return {
            chunkCount: args.chunkCount,
            classificationModel: model,
            classificationModelName: modelInfo.name,
            estimatedTokens: { input: totalInputTokens, output: totalOutputTokens },
            estimatedCost: {
                input: inputCost,
                output: outputCost,
                total: inputCost + outputCost,
            },
            formattedCost: `$${(inputCost + outputCost).toFixed(6)}`,
        };
    },
});

interface GenerationCostEstimate {
    model: string;
    provider: string;
    estimatedTokens: { input: number; output: number };
    estimatedCost: { input: number; output: number; total: number };
    formattedCost: string;
}

// Preview full generation cost
export const estimateGenerationCost = query({
    args: {
        provider: v.string(),
        model: v.string(),
        estimatedInputTokens: v.number(),
        estimatedOutputTokens: v.number(),
    },
    handler: async (ctx, args): Promise<GenerationCostEstimate> => {
        const pricing: Record<string, { input: number; output: number }> = {
            "gpt-4o": { input: 0.005 / 1000, output: 0.015 / 1000 },
            "gpt-4o-mini": { input: 0.00015 / 1000, output: 0.0006 / 1000 },
            "gpt-4-turbo": { input: 0.01 / 1000, output: 0.03 / 1000 },
            "claude-3-5-sonnet-20241022": { input: 0.003 / 1000, output: 0.015 / 1000 },
            "claude-3-haiku-20240307": { input: 0.00025 / 1000, output: 0.00125 / 1000 },
            "gemini-1.5-pro": { input: 0.00125 / 1000, output: 0.005 / 1000 },
            "gemini-1.5-flash": { input: 0.000075 / 1000, output: 0.0003 / 1000 },
        };

        const modelPricing = pricing[args.model] || { input: 0.001 / 1000, output: 0.003 / 1000 };
        const inputCost = args.estimatedInputTokens * modelPricing.input;
        const outputCost = args.estimatedOutputTokens * modelPricing.output;

        return {
            model: args.model,
            provider: args.provider,
            estimatedTokens: {
                input: args.estimatedInputTokens,
                output: args.estimatedOutputTokens,
            },
            estimatedCost: {
                input: inputCost,
                output: outputCost,
                total: inputCost + outputCost,
            },
            formattedCost: `$${(inputCost + outputCost).toFixed(6)}`,
        };
    },
});
