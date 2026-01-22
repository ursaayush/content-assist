import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const saveSession = mutation({
    args: {
        context: v.any(),
        final_script: v.string(),
        format: v.string(),
    },
    handler: async (ctx, args) => {
        const sessionId = await ctx.db.insert("sessions", {
            created_at: Date.now(),
            context: args.context,
            final_script: args.final_script,
            format: args.format,
        });
        return sessionId;
    },
});

export const getSession = query({
    args: { id: v.id("sessions") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    }
});

export const listSessions = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("sessions").order("desc").take(20);
    }
});
