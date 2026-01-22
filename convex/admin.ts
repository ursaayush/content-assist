import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const getRules = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("logic_rules").collect();
    },
});

export const getVariablesByPack = query({
    args: { packId: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("master_variables")
            .withIndex("by_pack", (q) => q.eq("pack_id", args.packId))
            .collect();
    },
});

export const updateVariable = mutation({
    args: {
        id: v.id("master_variables"),
        value: v.string(),
        meta: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        const { id, ...updates } = args;
        await ctx.db.patch(id, updates);
    },
});

export const createVariable = mutation({
    args: {
        category: v.string(),
        packId: v.string(),
        value: v.string(),
        meta: v.optional(v.any()), // making meta optional for flexibility
    },
    handler: async (ctx, args) => {
        await ctx.db.insert("master_variables", {
            category: args.category,
            pack_id: args.packId,
            value: args.value,
            meta: args.meta,
        });
    },
});
