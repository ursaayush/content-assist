import { mutation, query, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

export const generateUploadUrl = mutation({
    args: {},
    handler: async (ctx) => {
        return await ctx.storage.generateUploadUrl();
    },
});

export const saveFileRecord = mutation({
    args: {
        name: v.string(),
        storageId: v.string(),
        gemini_uri: v.string(),
        mime_type: v.string(),
        size: v.number(),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("files", {
            ...args,
            ingestionStatus: "pending"
        });
    },
});

const { deleteChunks } = internal.vectors; // No, import 'internal' properly

export const deleteFile = mutation({
    args: { id: v.id("files") },
    handler: async (ctx, args) => {
        const file = await ctx.db.get(args.id);
        if (!file) throw new Error("File not found");

        if (file.storageId) {
            await ctx.storage.delete(file.storageId);
        }

        // Cleanup Vectors
        await ctx.runMutation(internal.vectors.deleteChunks, { fileId: args.id });

        // Use standard delete
        await ctx.db.delete(args.id);
    }
});

// ... queries ...
export const getFileById = query({
    args: { fileId: v.id("files") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.fileId);
    },
});

export const updateFileStatus = internalMutation({
    args: {
        fileId: v.id("files"),
        status: v.string(),
        embeddingModel: v.optional(v.string()),
        extractionModel: v.optional(v.string()),
        chunkCount: v.optional(v.number())
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.fileId, {
            ingestionStatus: args.status,
            ingestionProgress: args.status === "completed" ? 100 : (args.status === "processing" ? 0 : undefined),
            ...(args.embeddingModel && { embeddingModel: args.embeddingModel }),
            ...(args.extractionModel && { extractionModel: args.extractionModel }),
            ...(args.chunkCount !== undefined && { chunkCount: args.chunkCount }),
        });
    }
});

export const updateIngestionProgress = internalMutation({
    args: {
        fileId: v.id("files"),
        progress: v.number(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.fileId, {
            ingestionProgress: args.progress
        });
    }
});

export const startIngestion = mutation({
    args: {
        fileId: v.id("files"),
        embeddingModel: v.optional(v.string()),
        extractionModel: v.optional(v.string())
    },
    handler: async (ctx, args) => {
        await ctx.scheduler.runAfter(0, internal.ingest.ingestFileInternal, args);
        return { success: true, message: "Ingestion started in background." };
    }
});
