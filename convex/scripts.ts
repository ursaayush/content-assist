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

        // Create empty blocks
        for (let i = 0; i < args.blockCount; i++) {
            await ctx.db.insert("scriptBlocks", {
                sessionId,
                orderIndex: i,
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
        status: v.string(),
        generatedText: v.optional(v.string())
    },
    handler: async (ctx, args) => {
        const updates: any = { status: args.status };
        if (args.generatedText !== undefined) {
            updates.generatedText = args.generatedText;
        }
        await ctx.db.patch(args.blockId, updates);
    }
});
