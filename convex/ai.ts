import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { api } from "./_generated/api";

// Helpers for managing files and agents in DB
export const createAgent = mutation({
    args: {
        name: v.string(),
        role: v.string(),
        model: v.optional(v.string()), // Legacy
        provider: v.optional(v.string()), // "openai" | "gemini" | "anthropic"
        providerModel: v.optional(v.string()), // The model for the selected provider
        system_prompt: v.string(),
        file_ids: v.array(v.id("files")),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("agents", args);
    }
});

export const updateAgent = mutation({
    args: {
        id: v.id("agents"),
        name: v.string(),
        role: v.string(),
        model: v.optional(v.string()), // Legacy
        provider: v.optional(v.string()), // "openai" | "gemini" | "anthropic"
        providerModel: v.optional(v.string()), // The model for the selected provider
        system_prompt: v.string(),
        file_ids: v.array(v.id("files")),
    },
    handler: async (ctx, args) => {
        const { id, ...updates } = args;
        await ctx.db.patch(id, updates);
    }
});

export const deleteAgent = mutation({
    args: { id: v.id("agents") },
    handler: async (ctx, args) => {
        await ctx.db.delete(args.id);
    }
});

export const listAgents = query({
    handler: async (ctx) => {
        return await ctx.db.query("agents").collect();
    }
});

export const listFiles = query({
    handler: async (ctx) => {
        return await ctx.db.query("files").collect();
    }
});

// Helper Query for Action to get details (Convex Pattern: Action -> Query)
export const getAgentDetails = query({
    args: { agentId: v.id("agents") },
    handler: async (ctx, args) => {
        const agent = await ctx.db.get(args.agentId);
        if (!agent) return null;

        // Fetch files
        const files = await Promise.all(
            agent.file_ids.map(id => ctx.db.get(id))
        );

        return {
            ...agent,
            files: files.filter(f => f !== null) as any[]
        };
    }
});
