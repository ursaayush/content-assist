import { v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";
import { Id } from "./_generated/dataModel";

// ============================================
// GENERATION RUNS - Version History
// ============================================

/**
 * Create a new generation run (called when user clicks Generate)
 */
export const createRun = internalMutation({
    args: {
        sessionId: v.id("sessions"),
        frozenPrompt: v.string(),
        frozenConfig: v.object({
            excludedFileIds: v.array(v.string()),
            editedSections: v.optional(v.any()),
            configOverrides: v.optional(v.any()),
        }),
        frozenBlueprint: v.any(),
        variationCount: v.number(),
        notes: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const runId = await ctx.db.insert("generationRuns", {
            sessionId: args.sessionId,
            frozenPrompt: args.frozenPrompt,
            frozenConfig: args.frozenConfig,
            frozenBlueprint: args.frozenBlueprint,
            variationCount: args.variationCount,
            status: "PENDING",
            createdAt: Date.now(),
            notes: args.notes,
        });
        return runId;
    },
});

/**
 * Update run status (during execution)
 */
export const updateRunStatus = internalMutation({
    args: {
        runId: v.id("generationRuns"),
        status: v.string(),
        completedAt: v.optional(v.number()),
        tokenUsage: v.optional(v.object({
            inputTokens: v.number(),
            outputTokens: v.number(),
            cachedTokens: v.number(),
            estimatedCost: v.number(),
            model: v.optional(v.string()),
        })),
    },
    handler: async (ctx, args) => {
        const updates: any = {
            status: args.status,
        };
        if (args.completedAt) updates.completedAt = args.completedAt;
        if (args.tokenUsage) updates.tokenUsage = args.tokenUsage;

        await ctx.db.patch(args.runId, updates);
    },
});

/**
 * Get a single generation run
 */
export const getRun = query({
    args: { runId: v.id("generationRuns") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.runId);
    },
});

/**
 * List all generation runs for a session (newest first)
 */
export const listRuns = query({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        const runs = await ctx.db
            .query("generationRuns")
            .withIndex("by_session_created", (q) => q.eq("sessionId", args.sessionId))
            .order("desc")
            .collect();
        return runs;
    },
});

/**
 * Get the latest generation run for a session
 */
export const getLatestRun = query({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        const run = await ctx.db
            .query("generationRuns")
            .withIndex("by_session_created", (q) => q.eq("sessionId", args.sessionId))
            .order("desc")
            .first();
        return run;
    },
});

/**
 * Count runs for a session (for dashboard display)
 */
export const countRuns = query({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        const runs = await ctx.db
            .query("generationRuns")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();
        return runs.length;
    },
});

/**
 * Add notes to a run (user annotation)
 */
export const updateRunNotes = mutation({
    args: {
        runId: v.id("generationRuns"),
        notes: v.string(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.runId, { notes: args.notes });
    },
});

/**
 * Delete a run and all its associated blocks
 */
export const deleteRun = mutation({
    args: { runId: v.id("generationRuns") },
    handler: async (ctx, args) => {
        // Delete all blocks for this run
        const blocks = await ctx.db
            .query("scriptBlocks")
            .withIndex("by_generation_run", (q) => q.eq("generationRunId", args.runId))
            .collect();

        for (const block of blocks) {
            await ctx.db.delete(block._id);
        }

        // Delete the run itself
        await ctx.db.delete(args.runId);
    },
});

/**
 * Update a draft/pending run's configuration (for saving progress)
 */
export const updateDraftConfig = mutation({
    args: {
        runId: v.id("generationRuns"),
        excludedFileIds: v.optional(v.array(v.string())),
        editedSections: v.optional(v.any()),
        configOverrides: v.optional(v.any()),
        frozenPrompt: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const run = await ctx.db.get(args.runId);
        if (!run) throw new Error("Run not found");
        if (run.status !== "PENDING") throw new Error("Can only update draft/pending runs");

        const updates: any = {};

        if (args.excludedFileIds !== undefined || args.editedSections !== undefined || args.configOverrides !== undefined) {
            updates.frozenConfig = {
                ...run.frozenConfig,
                excludedFileIds: args.excludedFileIds ?? run.frozenConfig?.excludedFileIds ?? [],
                editedSections: args.editedSections ?? run.frozenConfig?.editedSections,
                configOverrides: args.configOverrides ?? run.frozenConfig?.configOverrides,
            };
        }

        if (args.frozenPrompt !== undefined) {
            updates.frozenPrompt = args.frozenPrompt;
        }

        await ctx.db.patch(args.runId, updates);
    },
});

/**
 * Create a PENDING run when user clicks "New Version"
 * This allows the version to appear in the ribbon immediately
 */
export const createPendingRun = mutation({
    args: {
        sessionId: v.id("sessions"),
    },
    handler: async (ctx, args) => {
        const runId = await ctx.db.insert("generationRuns", {
            sessionId: args.sessionId,
            frozenPrompt: "",
            frozenConfig: {
                excludedFileIds: [],
            },
            frozenBlueprint: { blocks: [], manifesto: "" },
            variationCount: 0,
            status: "PENDING",
            createdAt: Date.now(),
        });
        return runId;
    },
});
