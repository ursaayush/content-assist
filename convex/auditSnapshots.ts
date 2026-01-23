import { v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";

// ============================================
// AUDIT SNAPSHOTS - State Persistence
// ============================================

/**
 * Upsert (create or update) an audit snapshot for a session
 * Called on debounced auto-save as user edits in the Audit view
 */
export const upsertSnapshot = mutation({
    args: {
        sessionId: v.id("sessions"),
        editedSections: v.any(),
        excludedFileIds: v.array(v.string()),
        configOverrides: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        // Check if snapshot exists
        const existing = await ctx.db
            .query("auditSnapshots")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .first();

        if (existing) {
            await ctx.db.patch(existing._id, {
                editedSections: args.editedSections,
                excludedFileIds: args.excludedFileIds,
                configOverrides: args.configOverrides,
                updatedAt: Date.now(),
            });
            return existing._id;
        } else {
            return await ctx.db.insert("auditSnapshots", {
                sessionId: args.sessionId,
                editedSections: args.editedSections,
                excludedFileIds: args.excludedFileIds,
                configOverrides: args.configOverrides,
                updatedAt: Date.now(),
            });
        }
    },
});

/**
 * Get the current audit snapshot for a session
 */
export const getSnapshot = query({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("auditSnapshots")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .first();
    },
});

/**
 * Delete the audit snapshot after successful generation
 * (User can create new edits for next run)
 */
export const deleteSnapshot = internalMutation({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        const snapshot = await ctx.db
            .query("auditSnapshots")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .first();

        if (snapshot) {
            await ctx.db.delete(snapshot._id);
        }
    },
});
