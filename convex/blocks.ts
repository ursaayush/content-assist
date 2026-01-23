import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// Query: Fetch all blocks for a session, ordered by index, WITH template info
export const listBlocks = query({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        const blocks = await ctx.db
            .query("scriptBlocks")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();

        // Manual join to get template details
        const blocksWithTemplates = await Promise.all(
            blocks.map(async (b) => {
                const template = b.templateId ? await ctx.db.get(b.templateId) : null;
                return {
                    ...b,
                    templateName: template?.name || "Unknown Block",
                    phase: template?.phase || "UNKNOWN",
                    defaultAgentId: template?.agentId, // Backup
                    assignedAgentId: b.agentId, // Specific override
                    agentId: b.agentId || template?.agentId, // Resolved active agent
                    defaultDirective: template?.defaultDirective,
                    inputRequirements: template?.inputRequirements,
                };
            })
        );

        return blocksWithTemplates.sort((a, b) => a.orderIndex - b.orderIndex);
    },
});

// Mutation: Update a specific block (used by AI or User)
export const updateBlock = mutation({
    args: {
        blockId: v.id("scriptBlocks"),
        generatedText: v.optional(v.string()), // The AI output or User edit
        isLocked: v.optional(v.boolean()), // Lock status
        agentId: v.optional(v.id("agents")), // Override agent
    },
    handler: async (ctx, args) => {
        const { blockId, ...updates } = args;
        await ctx.db.patch(blockId, updates);
    },
});

// Mutation: Create a block (for drag-and-drop or initial setup)
export const createBlock = mutation({
    args: {
        sessionId: v.id("sessions"),
        templateId: v.id("blockTemplates"),
        orderIndex: v.number(),
        customDirective: v.string(),
        isLocked: v.boolean(),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("scriptBlocks", {
            ...args,
            status: "PENDING"
        });
    }
});

// Query: Get a specific session
export const getSession = query({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.sessionId);
    },
});

// Query: Get a specific template
export const getTemplate = query({
    args: { templateId: v.id("blockTemplates") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.templateId);
    },
});

// Query: List all templates (for the library)
export const listTemplates = query({
    handler: async (ctx) => {
        return await ctx.db.query("blockTemplates").collect();
    },
});
