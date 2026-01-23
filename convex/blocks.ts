import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// Query: Fetch all blocks for a session, ordered by index, WITH template info
// OPTIMIZED: Batch fetch templates to avoid N+1 query pattern
// Supports optional filtering by generationRunId for version history
export const listBlocks = query({
    args: {
        sessionId: v.id("sessions"),
        generationRunId: v.optional(v.id("generationRuns")), // Filter by specific run
    },
    handler: async (ctx, args) => {
        let blocks;

        if (args.generationRunId) {
            // Filter by specific generation run (for version history)
            blocks = await ctx.db
                .query("scriptBlocks")
                .withIndex("by_generation_run", (q) => q.eq("generationRunId", args.generationRunId))
                .collect();
        } else {
            // Get all blocks for session (legacy behavior)
            blocks = await ctx.db
                .query("scriptBlocks")
                .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
                .collect();
        }

        // Batch fetch all unique template IDs (fixes N+1 query)
        const templateIds = [...new Set(
            blocks
                .map(b => b.templateId)
                .filter((id): id is NonNullable<typeof id> => id !== undefined)
        )];

        const templates = templateIds.length > 0
            ? await Promise.all(templateIds.map(id => ctx.db.get(id)))
            : [];

        // Create lookup map for O(1) access
        const templateMap = new Map(
            templates
                .filter((t): t is NonNullable<typeof t> => t !== null)
                .map(t => [t._id, t])
        );

        // Join in memory (single pass)
        const blocksWithTemplates = blocks.map(b => {
            const template = b.templateId ? templateMap.get(b.templateId) : null;
            return {
                ...b,
                templateName: template?.name || "Unknown Block",
                phase: template?.phase || "UNKNOWN",
                defaultAgentId: template?.agentId,
                assignedAgentId: b.agentId,
                agentId: b.agentId || template?.agentId,
                defaultDirective: template?.defaultDirective,
                inputRequirements: template?.inputRequirements,
            };
        });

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
