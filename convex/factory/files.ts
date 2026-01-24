import { v } from "convex/values";
import { mutation, query } from "../_generated/server";

// ============================================
// FILE MANAGEMENT
// ============================================

export const createFile = mutation({
    args: {
        name: v.string(),
        mime_type: v.string(),
        storage_id: v.string(),
        size_bytes: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const fileId = await ctx.db.insert("factory_files", {
            name: args.name,
            mime_type: args.mime_type,
            storage_id: args.storage_id,
            size_bytes: args.size_bytes,
            status: "uploaded",
            createdAt: Date.now(),
        });
        return fileId;
    },
});

// Create a virtual file for direct text ingestion (no storage)
export const createVirtualFile = mutation({
    args: {
        name: v.string(),
        contentLength: v.number(),
    },
    handler: async (ctx, args) => {
        const fileId = await ctx.db.insert("factory_files", {
            name: args.name,
            mime_type: "text/plain",
            storage_id: `virtual://${Date.now()}`,
            size_bytes: args.contentLength,
            status: "ready",
            chunkCount: 1,
            createdAt: Date.now(),
        });
        return fileId;
    },
});

export const updateFileStatus = mutation({
    args: {
        fileId: v.id("factory_files"),
        status: v.string(),
        chunkCount: v.optional(v.number()),
        gemini_uri: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.fileId, {
            status: args.status,
            ...(args.chunkCount !== undefined && { chunkCount: args.chunkCount }),
            ...(args.gemini_uri !== undefined && { gemini_uri: args.gemini_uri }),
        });
    },
});

export const listFiles = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("factory_files").order("desc").collect();
    },
});

export const getFile = query({
    args: { fileId: v.id("factory_files") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.fileId);
    },
});

export const deleteFile = mutation({
    args: { fileId: v.id("factory_files") },
    handler: async (ctx, args) => {
        // Delete associated chunks first
        const chunks = await ctx.db
            .query("factory_chunks")
            .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
            .collect();

        for (const chunk of chunks) {
            await ctx.db.delete(chunk._id);
        }

        // Delete the file
        await ctx.db.delete(args.fileId);
    },
});

// Get file count and storage statistics
export const getStats = query({
    args: {},
    handler: async (ctx) => {
        const files = await ctx.db.query("factory_files").collect();
        const chunks = await ctx.db.query("factory_chunks").collect();

        const totalSize = files.reduce((sum, f) => sum + (f.size_bytes || 0), 0);
        const readyFiles = files.filter(f => f.status === "ready").length;

        return {
            totalFiles: files.length,
            readyFiles,
            totalChunks: chunks.length,
            totalSizeBytes: totalSize,
        };
    },
});
