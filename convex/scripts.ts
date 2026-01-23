import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const createScriptSession = mutation({
    args: {
        title: v.string(),
        directorAgentId: v.id("agents"),
        blockCount: v.number(),
    },
    handler: async (ctx, args) => {
        const sessionId = await ctx.db.insert("sessions", {
            title: args.title,
            userId: "default_user", // TODO: Auth
            status: "PLANNING",
            orchestratorAgentId: args.directorAgentId,
            globalContext: {
                arena: "General",
                energy: "Neutral",
                profile: {
                    persona: "Default",
                    reaction: "None",
                    winningForce: "None",
                    currentIdentity: "None",
                    targetIdentity: "None",
                },
                physics: {
                    theme: "None",
                    sensation: "None",
                    breathType: "None",
                }
            },
            created_at: Date.now(),
        });

        // Create empty blocks based on default template names (simple placeholder logic for now)
        // In a real app, 'blockCount' might imply specific templates, but here we just use generic names.
        const defaultNames = ["The Mirror", "The Breath", "The Shift", "The Integration", "The Bridge"];

        for (let i = 0; i < args.blockCount; i++) {
            const name = defaultNames[i] || `Block ${i + 1}`;
            await ctx.db.insert("scriptBlocks", {
                sessionId,
                orderIndex: i,
                name: name,
                expectedOutcome: "Define the goal for this step...",
                customDirective: "",
                status: "PENDING",
                isLocked: false,
            });
        }

        return sessionId;
    }
});

export const getSession = query({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        const session = await ctx.db.get(args.sessionId);
        if (!session) return null;

        const blocks = await ctx.db
            .query("scriptBlocks")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();

        // Sort by orderIndex
        blocks.sort((a, b) => a.orderIndex - b.orderIndex);

        return { session, blocks };
    }
});

export const updateBlockAgent = mutation({
    args: {
        blockId: v.id("scriptBlocks"),
        agentId: v.id("agents")
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.blockId, { agentId: args.agentId });
    }
});

export const startScript = mutation({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.sessionId, { status: "RUNNING" });
    }
});

export const updateBlockStatus = mutation({
    args: {
        blockId: v.id("scriptBlocks"),
        status: v.optional(v.string()), // Made optional to allow just updating metadata
        generatedText: v.optional(v.string()),
        reasoning: v.optional(v.string()),

        // Structural
        name: v.optional(v.string()),
        expectedOutcome: v.optional(v.string()),
        customDirective: v.optional(v.string()),

        // Feedback
        rating: v.optional(v.string()),
        feedback: v.optional(v.string())
    },
    handler: async (ctx, args) => {
        const updates: any = {};
        if (args.status) updates.status = args.status;
        if (args.generatedText !== undefined) updates.generatedText = args.generatedText;
        if (args.reasoning !== undefined) updates.reasoning = args.reasoning;

        if (args.name !== undefined) updates.name = args.name;
        if (args.expectedOutcome !== undefined) updates.expectedOutcome = args.expectedOutcome;
        if (args.customDirective !== undefined) updates.customDirective = args.customDirective;

        if (args.rating !== undefined) updates.rating = args.rating;
        if (args.feedback !== undefined) updates.feedback = args.feedback;

        await ctx.db.patch(args.blockId, updates);
    }
});

export const resetSubsequentBlocks = mutation({
    args: {
        sessionId: v.id("sessions"),
        startOrderIndex: v.number() // The index of the block being regenerated (so we reset > this index)
    },
    handler: async (ctx, args) => {
        const blocks = await ctx.db
            .query("scriptBlocks")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();

        // Filter for blocks that come AFTER the current one
        const blocksToReset = blocks.filter(b => b.orderIndex > args.startOrderIndex);

        for (const block of blocksToReset) {
            await ctx.db.patch(block._id, {
                status: "PENDING",
                generatedText: undefined, // Clear content as it is now stale
                reasoning: undefined
            });
        }
    }
});

// Deleting a block
export const deleteBlock = mutation({
    args: { blockId: v.id("scriptBlocks"), sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        const block = await ctx.db.get(args.blockId);
        if (!block) return;

        await ctx.db.delete(args.blockId);

        // Re-order remaining blocks
        const remaining = await ctx.db
            .query("scriptBlocks")
            .withIndex("by_session", q => q.eq("sessionId", args.sessionId))
            .collect();

        remaining.sort((a, b) => a.orderIndex - b.orderIndex);

        for (let i = 0; i < remaining.length; i++) {
            if (remaining[i].orderIndex !== i) {
                await ctx.db.patch(remaining[i]._id, { orderIndex: i });
            }
        }
    }
});

// Inserting a block
export const insertBlock = mutation({
    args: {
        sessionId: v.id("sessions"),
        atIndex: v.number()
    },
    handler: async (ctx, args) => {
        // Shift logical indices down
        const existing = await ctx.db
            .query("scriptBlocks")
            .withIndex("by_session", q => q.eq("sessionId", args.sessionId))
            .collect();

        // Shift everyone at or after 'atIndex' up by 1
        for (const b of existing) {
            if (b.orderIndex >= args.atIndex) {
                await ctx.db.patch(b._id, { orderIndex: b.orderIndex + 1 });
            }
        }

        // Insert new
        await ctx.db.insert("scriptBlocks", {
            sessionId: args.sessionId,
            orderIndex: args.atIndex,
            name: "New Step",
            expectedOutcome: "Define outcome...",
            customDirective: "",
            status: "PENDING",
            isLocked: false
        });
    }
});

export const createBlockRaw = mutation({
    args: {
        sessionId: v.id("sessions"),
        generationRunId: v.optional(v.id("generationRuns")), // Links to version history
        name: v.optional(v.string()),
        expectedOutcome: v.optional(v.string()),
        orderIndex: v.number(),
        variationId: v.optional(v.string()),
        variationLabel: v.optional(v.string()),
        customDirective: v.string(),
        generatedText: v.optional(v.string()),
        reasoning: v.optional(v.string()),
        status: v.string(),
        agentId: v.optional(v.id("agents")),
        isLocked: v.boolean(),
        templateId: v.optional(v.id("blockTemplates")),
        // Audit Trail Fields (NEW)
        sources: v.optional(v.array(v.object({
            type: v.string(),
            query: v.optional(v.string()),
            fileName: v.optional(v.string()),
            chunkText: v.string(),
            score: v.optional(v.number()),
            citation: v.optional(v.string())
        }))),
        promptSnapshot: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        await ctx.db.insert("scriptBlocks", {
            sessionId: args.sessionId,
            generationRunId: args.generationRunId,
            name: args.name,
            expectedOutcome: args.expectedOutcome,
            orderIndex: args.orderIndex,
            variationId: args.variationId,
            variationLabel: args.variationLabel,
            customDirective: args.customDirective,
            generatedText: args.generatedText,
            reasoning: args.reasoning,
            status: args.status,
            agentId: args.agentId,
            isLocked: args.isLocked,
            templateId: args.templateId,
            // Audit Trail Fields
            sources: args.sources,
            promptSnapshot: args.promptSnapshot,
        });
    }
});
