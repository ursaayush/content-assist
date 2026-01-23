import { v } from "convex/values";
import { internalMutation, internalQuery, query } from "./_generated/server";

export const insertChunk = internalMutation({
    args: {
        fileId: v.id("files"),
        text: v.string(),
        embedding: v.array(v.number()),
        pageNumber: v.number(),
        metadata: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        await ctx.db.insert("chunks", {
            fileId: args.fileId,
            text: args.text,
            embedding: args.embedding,
            pageNumber: args.pageNumber,
            metadata: args.metadata,
        });
    },
});

export const getChunks = internalQuery({
    args: {
        ids: v.array(v.id("chunks")),
    },
    handler: async (ctx, args) => {
        const chunks = [];
        for (const id of args.ids) {
            const doc = await ctx.db.get(id);
            if (doc) {
                chunks.push(doc);
            }
        }
        return chunks;
    },
});

export const deleteChunks = internalMutation({
    args: {
        fileId: v.id("files"),
    },
    handler: async (ctx, args) => {
        const chunks = await ctx.db
            .query("chunks")
            .filter((q) => q.eq(q.field("fileId"), args.fileId))
            .collect();

        for (const chunk of chunks) {
            await ctx.db.delete(chunk._id);
        }
    }
});

export const getVectorStats = query({
    args: {},
    handler: async (ctx) => {
        const files = await ctx.db.query("files").collect();
        const totalChunks = files.reduce((acc, f) => acc + (f.chunkCount || 0), 0);
        return {
            totalChunks,
            files: files.map(f => ({
                config: {
                    ...f,
                    chunkCount: f.chunkCount || 0
                }
            }))
        };
    }
});

export const backfillChunkCounts = internalMutation({
    args: {},
    handler: async (ctx) => {
        const files = await ctx.db.query("files").collect();
        for (const file of files) {
            const chunkCount = (await ctx.db
                .query("chunks")
                .withIndex("by_fileId", (q) => q.eq("fileId", file._id))
                .collect()).length;

            if (chunkCount > 0 && file.chunkCount !== chunkCount) {
                await ctx.db.patch(file._id, { chunkCount });
            }
        }
    }
});

export const getChunksByFile = query({
    args: {
        fileId: v.optional(v.id("files"))
    },
    handler: async (ctx, args) => {
        if (!args.fileId) return [];

        return await ctx.db
            .query("chunks")
            .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId!))
            .take(50); // Limit to 50 for inspection
    }
});
