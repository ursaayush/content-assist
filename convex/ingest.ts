"use node";

import { action, internalAction } from "./_generated/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { GoogleGenerativeAI } from "@google/generative-ai";

// --- Configuration ---
// --- Configuration ---
export const DEFAULT_EMBEDDING_MODEL = "text-embedding-004";
const EMBEDDING_MODEL = "text-embedding-004";
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;

// --- Helpers ---

/**
 * Split text into chunks using a recursive approach with multiple separators.
 * Tries to split on paragraph breaks first, then sentences, then words.
 * This produces semantically meaningful chunks compared to naive character splitting.
 */
function splitTextIntoChunks(text: string, chunkSize: number, overlap: number): string[] {
    const chunks: string[] = [];

    // Define separators in order of preference
    const separators = ["\n\n", "\n", ". ", "! ", "? ", "; ", ", ", " "];

    function recursiveSplit(text: string, separatorIndex: number): string[] {
        // Base case: text is small enough or we've run out of separators
        if (text.length <= chunkSize) {
            return text.trim() ? [text.trim()] : [];
        }

        if (separatorIndex >= separators.length) {
            // Fallback: just split by character
            const result: string[] = [];
            let start = 0;
            while (start < text.length) {
                const end = Math.min(start + chunkSize, text.length);
                const chunk = text.slice(start, end).trim();
                if (chunk) result.push(chunk);
                start = end - overlap;
                if (start <= 0 && end >= text.length) break;
            }
            return result;
        }

        const separator = separators[separatorIndex];
        const parts = text.split(separator);

        // If splitting didn't help, try next separator
        if (parts.length === 1) {
            return recursiveSplit(text, separatorIndex + 1);
        }

        // Build chunks from parts
        const result: string[] = [];
        let current = "";

        for (const part of parts) {
            const potentialChunk = current
                ? current + separator + part
                : part;

            if (potentialChunk.length <= chunkSize) {
                current = potentialChunk;
            } else {
                // Current chunk is ready
                if (current.trim()) {
                    result.push(current.trim());
                }

                // Handle oversized part recursively
                if (part.length > chunkSize) {
                    const subChunks = recursiveSplit(part, separatorIndex + 1);
                    result.push(...subChunks);
                    current = "";
                } else {
                    current = part;
                }
            }
        }

        // Don't forget the last chunk
        if (current.trim()) {
            result.push(current.trim());
        }

        return result;
    }

    const baseChunks = recursiveSplit(text, 0);

    // Apply overlap by creating overlapping windows
    if (overlap > 0 && baseChunks.length > 1) {
        const overlappedChunks: string[] = [];
        for (let i = 0; i < baseChunks.length; i++) {
            let chunk = baseChunks[i];

            // Add overlap from previous chunk
            if (i > 0) {
                const prevChunk = baseChunks[i - 1];
                const overlapText = prevChunk.slice(-Math.min(overlap, prevChunk.length));
                // Only add if it adds meaningful context
                if (overlapText.length > 20) {
                    chunk = overlapText + " " + chunk;
                }
            }

            overlappedChunks.push(chunk.trim());
        }
        return overlappedChunks;
    }

    return baseChunks;
}


// --- Actions ---

export const ingestFileInternal = internalAction({
    args: {
        fileId: v.id("files"),
        embeddingModel: v.optional(v.string()),
        extractionModel: v.optional(v.string())
    },
    handler: async (ctx, args) => {
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

        // 1. Fetch File Metadata
        const fileRecord = await ctx.runQuery(api.files.getFileById, { fileId: args.fileId });
        if (!fileRecord) throw new Error("File record not found");

        // Update Status to Processing
        await ctx.runMutation(internal.files.updateFileStatus, {
            fileId: args.fileId,
            status: "processing",
            embeddingModel: args.embeddingModel,
            extractionModel: args.extractionModel
        });

        // 2. Extract Text using Gemini (Cloud Parsing)
        // We need the Gemini URI. If it wasn't saved, we can't process.
        // The processUploadedFile action returns it, and the UI saves it.
        // So fileRecord should have it.
        if (!fileRecord.gemini_uri) {
            throw new Error("File does not have a linked Gemini URI. Please re-upload.");
        }

        const genAI = new GoogleGenerativeAI(apiKey);
        // Try specific version, then latest alias, then pro
        const MODEL_NAME = args.extractionModel || "gemini-1.5-flash-001";
        const model = genAI.getGenerativeModel({ model: MODEL_NAME });

        let text = "";

        try {
            const result = await model.generateContent([
                {
                    fileData: {
                        mimeType: fileRecord.mime_type,
                        fileUri: fileRecord.gemini_uri
                    }
                },
                { text: "Extract the full text content of this document. Return ONLY the text." }
            ]);
            text = result.response.text();
        } catch (e: any) {
            console.error(`Gemini Text Extraction with ${MODEL_NAME} failed:`, e);

            // Fallback to Pro if Flash not found
            console.log("Attempting fallback to gemini-1.5-pro-001...");
            try {
                const modelPro = genAI.getGenerativeModel({ model: "gemini-1.5-pro-001" });
                const resultPro = await modelPro.generateContent([
                    {
                        fileData: {
                            mimeType: fileRecord.mime_type,
                            fileUri: fileRecord.gemini_uri
                        }
                    },
                    { text: "Extract text." }
                ]);
                text = resultPro.response.text();
            } catch (e2) {
                console.error("Fallback to gemini-1.5-pro failed:", e2);
                throw new Error(`Failed to extract text. Please check your API Key and Model availability. Original error: ${e.message}`);
            }
        }

        if (!text || text.length === 0) {
            throw new Error("No text extracted from PDF");
        }

        // 3. Chunk Text
        const textChunks = splitTextIntoChunks(text, CHUNK_SIZE, CHUNK_OVERLAP);
        console.log(`Split file into ${textChunks.length} chunks`);

        // 4. Generate Embeddings & Store
        const embedModel = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });
        const BATCH_SIZE = 10;

        // Use sequential batches to be safe with rate limits
        for (let i = 0; i < textChunks.length; i += BATCH_SIZE) {
            const batch = textChunks.slice(i, i + BATCH_SIZE);

            await Promise.all(batch.map(async (chunk) => {
                try {
                    const response = await embedModel.embedContent(chunk);
                    const embedding = response.embedding.values;

                    await ctx.runMutation(internal.vectors.insertChunk, {
                        fileId: args.fileId,
                        text: chunk,
                        embedding: embedding,
                        pageNumber: 1,
                    });
                } catch (err) {
                    console.error("Error embedding chunk:", err);
                    // Continue with other chunks
                }
            }));

            // Update Progress
            const progress = Math.min(100, Math.round(((i + BATCH_SIZE) / textChunks.length) * 100));
            await ctx.runMutation(internal.files.updateIngestionProgress, {
                fileId: args.fileId,
                progress,
            });
        }

        // Mark as Completed
        await ctx.runMutation(internal.files.updateFileStatus, {
            fileId: args.fileId,
            status: "completed",
            chunkCount: textChunks.length
        });

        return { success: true, chunks: textChunks.length };
    }
});


export const search = action({
    args: {
        query: v.string(),
        limit: v.optional(v.number()),
        embeddingModel: v.optional(v.string()),
    },
    handler: async (ctx, args): Promise<any[]> => {
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

        const embeddingModel = args.embeddingModel || DEFAULT_EMBEDDING_MODEL;
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: embeddingModel });

        // 1. Embed Query
        const response = await model.embedContent(args.query);
        const embedding = response.embedding.values;

        // 2. Vector Search (Action Logic)
        // Correct pattern: Actions call vectorSearch
        const searchResults = await ctx.vectorSearch("chunks", "by_embedding", {
            vector: embedding,
            limit: args.limit || 5
        });

        // 3. Fetch Content
        const chunkIds = searchResults.map(r => r._id);
        const chunks: any[] = await ctx.runQuery(internal.vectors.getChunks, { ids: chunkIds });

        // Merge scores? (Optional, if we want to return scores)
        return chunks.map((chunk: any) => ({
            ...chunk,
            score: searchResults.find(r => r._id === chunk._id)?._score
        }));
    }
});


