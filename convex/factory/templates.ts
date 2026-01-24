import { v } from "convex/values";
import { mutation, query } from "../_generated/server";

// ============================================
// BLOCK TEMPLATE MANAGEMENT
// ============================================

export const createTemplate = mutation({
    args: {
        name: v.string(),
        phase: v.string(),
        defaultWordBudget: v.number(),
        defaultPrompt: v.string(),
        orderIndex: v.number(),
        isRequired: v.boolean(),
        taxonomyFilters: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("block_templates", {
            ...args,
            isActive: true,
        });
    },
});

export const updateTemplate = mutation({
    args: {
        templateId: v.id("block_templates"),
        name: v.optional(v.string()),
        phase: v.optional(v.string()),
        defaultWordBudget: v.optional(v.number()),
        defaultPrompt: v.optional(v.string()),
        orderIndex: v.optional(v.number()),
        isRequired: v.optional(v.boolean()),
        isActive: v.optional(v.boolean()),
        taxonomyFilters: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        const { templateId, ...updates } = args;
        const filteredUpdates = Object.fromEntries(
            Object.entries(updates).filter(([_, v]) => v !== undefined)
        );
        await ctx.db.patch(templateId, filteredUpdates);
    },
});

export const listTemplates = query({
    args: { activeOnly: v.optional(v.boolean()) },
    handler: async (ctx, args) => {
        let templates = await ctx.db
            .query("block_templates")
            .withIndex("by_order")
            .collect();

        if (args.activeOnly) {
            templates = templates.filter(t => t.isActive);
        }

        return templates;
    },
});

export const getTemplate = query({
    args: { templateId: v.id("block_templates") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.templateId);
    },
});

export const deleteTemplate = mutation({
    args: { templateId: v.id("block_templates") },
    handler: async (ctx, args) => {
        // Soft delete
        await ctx.db.patch(args.templateId, { isActive: false });
    },
});

// Reorder templates
export const reorderTemplates = mutation({
    args: {
        templateIds: v.array(v.id("block_templates")),
    },
    handler: async (ctx, args) => {
        for (let i = 0; i < args.templateIds.length; i++) {
            await ctx.db.patch(args.templateIds[i], { orderIndex: i });
        }
    },
});

// Seed default templates
export const seedDefaultTemplates = mutation({
    args: {},
    handler: async (ctx) => {
        const existing = await ctx.db.query("block_templates").first();
        if (existing) {
            return { message: "Templates already exist, skipping seed" };
        }

        const defaultTemplates = [
            {
                name: "The Hook",
                phase: "OPENING",
                defaultWordBudget: 60,
                defaultPrompt: "Write an opening hook that validates the user's current emotional state. Use the 'Trap' phrase from the strategy. The listener should feel immediately seen and understood. Tone: Direct, no fluff.",
                orderIndex: 0,
                isRequired: true,
                isActive: true,
            },
            {
                name: "The Breath",
                phase: "REGULATION",
                defaultWordBudget: 80,
                defaultPrompt: "Guide a breathing exercise that matches the Vector. For 'Downregulate', use extended exhales. For 'Upregulate', use energizing breath patterns. Include 3 breath cycle cues.",
                orderIndex: 1,
                isRequired: true,
                isActive: true,
                taxonomyFilters: { contentType: ["BREATHWORK", "EXERCISE"] },
            },
            {
                name: "The Reframe",
                phase: "REFRAME",
                defaultWordBudget: 120,
                defaultPrompt: "Build a bridge from the current identity to the target identity. Include the Magic Question. Create an 'aha moment' that shifts perspective. Use metaphor and container words.",
                orderIndex: 2,
                isRequired: true,
                isActive: true,
                taxonomyFilters: { contentType: ["THEORY", "MAGIC_QUESTION"] },
            },
            {
                name: "The Activation",
                phase: "CLOSE",
                defaultWordBudget: 100,
                defaultPrompt: "Close with an identity anchoring statement. Reinforce the Target Identity. End with a grounding instruction that brings the listener back to their body.",
                orderIndex: 3,
                isRequired: false,
                isActive: true,
            },
        ];

        for (const template of defaultTemplates) {
            await ctx.db.insert("block_templates", template);
        }

        return { message: `Created ${defaultTemplates.length} default templates` };
    },
});
