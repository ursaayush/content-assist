import { v } from "convex/values";
import { mutation } from "./_generated/server";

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
        return await ctx.db.insert("files", args);
    },
});

export const deleteFile = mutation({
    args: { id: v.id("files") },
    handler: async (ctx, args) => {
        const file = await ctx.db.get(args.id);
        if (!file) throw new Error("File not found");

        if (file.storageId) {
            await ctx.storage.delete(file.storageId);
        }

        await ctx.db.delete(args.id);
    }
});
