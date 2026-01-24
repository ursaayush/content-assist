/**
 * convex/embeddingProvider.ts
 * OpenAI embedding provider for RAG operations.
 * 
 * Uses text-embedding-3-small (1536 dimensions) for high-quality retrieval.
 */

"use node";

import OpenAI from "openai";

// =====================================
// CONFIGURATION
// =====================================

export const EMBEDDING_MODEL = "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;

// =====================================
// EMBEDDING FUNCTIONS
// =====================================

/**
 * Embed a single text string using OpenAI embeddings
 */
export async function embedText(apiKey: string, text: string): Promise<number[]> {
    const openai = new OpenAI({ apiKey });

    const response = await openai.embeddings.create({
        model: EMBEDDING_MODEL,
        input: text,
    });

    return response.data[0].embedding;
}

/**
 * Embed multiple texts in a batch (more efficient for bulk operations)
 * OpenAI supports up to 2048 inputs per request
 */
export async function embedBatch(apiKey: string, texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];

    const openai = new OpenAI({ apiKey });

    // OpenAI batch limit is 2048, but we'll be conservative
    const BATCH_SIZE = 100;
    const allEmbeddings: number[][] = [];

    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
        const batch = texts.slice(i, i + BATCH_SIZE);

        const response = await openai.embeddings.create({
            model: EMBEDDING_MODEL,
            input: batch,
        });

        // Ensure embeddings are in the same order as inputs
        const sortedData = response.data.sort((a, b) => a.index - b.index);
        allEmbeddings.push(...sortedData.map(d => d.embedding));
    }

    return allEmbeddings;
}

/**
 * Get token count estimate for embedding cost calculation
 * Rough estimate: 1 token ≈ 4 characters for English text
 */
export function estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
}

/**
 * Calculate embedding cost in USD
 * text-embedding-3-small: $0.00002 per 1K tokens
 */
export function calculateEmbeddingCost(tokenCount: number): number {
    const COST_PER_1K_TOKENS = 0.00002;
    return (tokenCount / 1000) * COST_PER_1K_TOKENS;
}
