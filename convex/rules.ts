import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const list = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("logic_rules").collect();
    },
});

export const create = mutation({
    args: {
        rule_name: v.string(),
        trigger_conditions: v.any(),
        effects: v.any(),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("logic_rules", args);
    },
});

export const update = mutation({
    args: {
        id: v.id("logic_rules"),
        rule_name: v.optional(v.string()),
        trigger_conditions: v.optional(v.any()),
        effects: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        const { id, ...updates } = args;
        return await ctx.db.patch(id, updates);
    },
});

export const remove = mutation({
    args: { id: v.id("logic_rules") },
    handler: async (ctx, args) => {
        return await ctx.db.delete(args.id);
    },
});
