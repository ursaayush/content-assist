import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const list = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("master_variables").collect();
    },
});

export const create = mutation({
    args: {
        category: v.string(),
        pack_id: v.string(),
        value: v.string(),
        meta: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("master_variables", {
            category: args.category,
            pack_id: args.pack_id,
            value: args.value,
            meta: args.meta,
        });
    },
});

export const update = mutation({
    args: {
        id: v.id("master_variables"),
        category: v.optional(v.string()),
        pack_id: v.optional(v.string()),
        value: v.optional(v.string()),
        meta: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        const { id, ...updates } = args;
        return await ctx.db.patch(id, updates);
    },
});

export const remove = mutation({
    args: { id: v.id("master_variables") },
    handler: async (ctx, args) => {
        return await ctx.db.delete(args.id);
    },
});

export const getByPack = query({
    args: { pack_id: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("master_variables")
            .withIndex("by_pack", (q) => q.eq("pack_id", args.pack_id))
            .collect();
    },
});
