import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const saveTemplate = mutation({
    args: {
        block_type: v.string(),
        variation_style: v.optional(v.string()),
        template_text: v.string(),
        tags: v.array(v.string()), // ["User Saved"]
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("script_templates", args);
    },
});

export const listTemplates = query({
    handler: async (ctx) => {
        return await ctx.db.query("script_templates").collect();
    }
});
