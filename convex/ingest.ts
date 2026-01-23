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

function splitTextIntoChunks(text: string, chunkSize: number, overlap: number): string[] {
    const chunks: string[] = [];
    let startIndex = 0;

    while (startIndex < text.length) {
        let endIndex = startIndex + chunkSize;

        if (endIndex < text.length) {
            const lastSpace = text.lastIndexOf(" ", endIndex);
            if (lastSpace > startIndex) {
                endIndex = lastSpace;
            }
        }

        const chunk = text.slice(startIndex, endIndex).trim();
        if (chunk.length > 0) {
            chunks.push(chunk);
        }

        startIndex += chunkSize - overlap;
        if (startIndex <= endIndex - chunkSize) startIndex = endIndex;
    }
    return chunks;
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


