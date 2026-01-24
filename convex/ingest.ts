"use node";

import { action, internalAction } from "./_generated/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { GoogleGenerativeAI } from "@google/generative-ai";
import OpenAI from "openai";
import { EMBEDDING_MODEL, EMBEDDING_DIMENSIONS } from "./embeddingProvider";

// --- Configuration ---
// Text extraction still uses Gemini (best for PDF parsing)
// Embeddings now use OpenAI text-embedding-3-small (1536 dimensions)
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
        // Gemini for PDF text extraction (still best for this)
        const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!geminiKey) throw new Error("Missing GEMINI_API_KEY for PDF extraction");

        // OpenAI for embeddings
        const openaiKey = process.env.OPENAI_API_KEY;
        if (!openaiKey) throw new Error("Missing OPENAI_API_KEY for embeddings");

        // 1. Fetch File Metadata
        const fileRecord = await ctx.runQuery(api.files.getFileById, { fileId: args.fileId });
        if (!fileRecord) throw new Error("File record not found");

        // Update Status to Processing
        await ctx.runMutation(internal.files.updateFileStatus, {
            fileId: args.fileId,
            status: "processing",
            embeddingModel: EMBEDDING_MODEL, // Now using OpenAI model
            extractionModel: args.extractionModel
        });

        // 2. Extract Text using Gemini (Cloud Parsing)
        // We need the Gemini URI. If it wasn't saved, we can't process.
        // The processUploadedFile action returns it, and the UI saves it.
        // So fileRecord should have it.
        if (!fileRecord.gemini_uri) {
            throw new Error("File does not have a linked Gemini URI. Please re-upload.");
        }

        const genAI = new GoogleGenerativeAI(geminiKey);
        // Use gemini-1.5-flash-8b as default (confirmed working in other parts of app)
        const MODEL_NAME = args.extractionModel || "gemini-1.5-flash-8b";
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

            // Fallback chain
            const fallbackModels = ["gemini-2.0-flash-exp", "gemini-1.5-pro-latest", "gemini-pro"];
            let succeeded = false;

            for (const fallbackModel of fallbackModels) {
                if (succeeded) break;
                console.log(`Attempting fallback to ${fallbackModel}...`);
                try {
                    const modelFallback = genAI.getGenerativeModel({ model: fallbackModel });
                    const resultFallback = await modelFallback.generateContent([
                        {
                            fileData: {
                                mimeType: fileRecord.mime_type,
                                fileUri: fileRecord.gemini_uri
                            }
                        },
                        { text: "Extract text." }
                    ]);
                    text = resultFallback.response.text();
                    succeeded = true;
                } catch (e2) {
                    console.error(`Fallback to ${fallbackModel} failed:`, e2);
                }
            }

            if (!succeeded) {
                throw new Error(`Failed to extract text. Please check your API Key and Model availability. Original error: ${e.message}`);
            }
        }

        if (!text || text.length === 0) {
            throw new Error("No text extracted from PDF");
        }

        // 3. Chunk Text
        const textChunks = splitTextIntoChunks(text, CHUNK_SIZE, CHUNK_OVERLAP);
        console.log(`Split file into ${textChunks.length} chunks`);

        // 4. Generate Embeddings using OpenAI & Store
        const openai = new OpenAI({ apiKey: openaiKey });
        const BATCH_SIZE = 50; // OpenAI supports larger batches

        // Use sequential batches for progress tracking
        for (let i = 0; i < textChunks.length; i += BATCH_SIZE) {
            const batch = textChunks.slice(i, i + BATCH_SIZE);

            try {
                // Batch embedding with OpenAI
                const embeddingResponse = await openai.embeddings.create({
                    model: EMBEDDING_MODEL,
                    input: batch,
                });

                // Sort by index to maintain order
                const sortedData = embeddingResponse.data.sort((a, b) => a.index - b.index);

                // Store each chunk
                await Promise.all(sortedData.map(async (item, idx) => {
                    await ctx.runMutation(internal.vectors.insertChunk, {
                        fileId: args.fileId,
                        text: batch[idx],
                        embedding: item.embedding,
                        pageNumber: 1,
                    });
                }));
            } catch (err) {
                console.error("Error embedding batch:", err);
                // Continue with other batches
            }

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
    },
    handler: async (ctx, args): Promise<any[]> => {
        const openaiKey = process.env.OPENAI_API_KEY;
        if (!openaiKey) throw new Error("Missing OPENAI_API_KEY for embeddings");

        const openai = new OpenAI({ apiKey: openaiKey });

        // 1. Embed Query using OpenAI
        const embeddingResponse = await openai.embeddings.create({
            model: EMBEDDING_MODEL,
            input: args.query,
        });
        const embedding = embeddingResponse.data[0].embedding;

        // 2. Vector Search
        const searchResults = await ctx.vectorSearch("chunks", "by_embedding", {
            vector: embedding,
            limit: args.limit || 5
        });

        // 3. Fetch Content
        const chunkIds = searchResults.map(r => r._id);
        const chunks: any[] = await ctx.runQuery(internal.vectors.getChunks, { ids: chunkIds });

        // Merge scores
        return chunks.map((chunk: any) => ({
            ...chunk,
            score: searchResults.find(r => r._id === chunk._id)?._score
        }));
    }
});


// =====================================
// RE-VECTORIZATION ACTIONS
// =====================================

/**
 * Re-vectorize a single file with OpenAI embeddings
 * Deletes existing chunks and re-ingests
 */
export const reVectorizeFile = action({
    args: {
        fileId: v.id("files"),
    },
    handler: async (ctx, args): Promise<{ success: boolean; chunks?: number; error?: string }> => {
        try {
            // 1. Delete existing chunks for this file
            await ctx.runMutation(internal.vectors.deleteChunks, { fileId: args.fileId });

            // 2. Re-ingest with new embeddings
            const result = await ctx.runAction(internal.ingest.ingestFileInternal, {
                fileId: args.fileId,
            });

            return { success: true, chunks: result.chunks };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }
});

/**
 * Re-vectorize all files in the database
 * Used for migration from Gemini to OpenAI embeddings
 */
export const reVectorizeAllFiles = action({
    args: {
        extractionModel: v.optional(v.string()),
    },
    handler: async (ctx, args): Promise<{
        success: boolean;
        processed: number;
        failed: number;
        errors: string[];
    }> => {
        // 1. Get all files
        const files = await ctx.runQuery(api.ai.listFiles);

        let processed = 0;
        let failed = 0;
        const errors: string[] = [];

        // 2. Re-vectorize each file
        for (const file of files) {
            try {
                // Delete existing chunks
                await ctx.runMutation(internal.vectors.deleteChunks, { fileId: file._id });

                // Re-ingest with specified extraction model
                await ctx.runAction(internal.ingest.ingestFileInternal, {
                    fileId: file._id,
                    extractionModel: args.extractionModel,
                });

                processed++;
            } catch (error: any) {
                failed++;
                errors.push(`${file.name}: ${error.message}`);
            }
        }

        return {
            success: failed === 0,
            processed,
            failed,
            errors
        };
    }
});

/**
 * Get re-vectorization status for all files
 */
export const getVectorizationStatus = action({
    args: {},
    handler: async (ctx): Promise<{
        totalFiles: number;
        vectorizedFiles: number;
        pendingFiles: number;
        files: Array<{
            id: string;
            name: string;
            status: string;
            chunkCount: number;
            embeddingModel: string | null;
        }>;
    }> => {
        const files = await ctx.runQuery(api.ai.listFiles);

        const fileStatuses = files.map((file: any) => ({
            id: file._id,
            name: file.name,
            status: file.ingestionStatus || "unknown",
            chunkCount: file.chunkCount || 0,
            embeddingModel: file.embeddingModel || null,
        }));

        const vectorizedFiles = fileStatuses.filter(
            (f: any) => f.status === "completed" && f.embeddingModel === EMBEDDING_MODEL
        ).length;

        return {
            totalFiles: files.length,
            vectorizedFiles,
            pendingFiles: files.length - vectorizedFiles,
            files: fileStatuses,
        };
    }
});
