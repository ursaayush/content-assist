import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const createSession = mutation({
    args: {
        userId: v.string(),
        globalContext: v.object({
            arena: v.string(),
            energy: v.string(),
            profile: v.object({
                persona: v.string(),
                reaction: v.string(),
                winningForce: v.string(),
                currentIdentity: v.string(),
                targetIdentity: v.string(),
            }),
            physics: v.object({
                theme: v.string(),
                sensation: v.string(),
                breathType: v.string(),
            }),
        }),
    },
    handler: async (ctx, args) => {
        // Just create the shell. No blocks yet. This allows "Planning Mode".
        const sessionId = await ctx.db.insert("sessions", {
            userId: args.userId,
            status: "PLANNING",
            globalContext: args.globalContext,
            created_at: Date.now(),
        });

        return sessionId;
    },
});

export const finalizeBlueprint = mutation({
    args: {
        sessionId: v.id("sessions"),
        masterGoal: v.string(),
        orchestratorAgentId: v.id("agents"),
        blockStructure: v.array(v.string()), // e.g. ["The Mirror", "The Interrupt"]
    },
    handler: async (ctx, args) => {
        const session = await ctx.db.get(args.sessionId);
        if (!session) throw new Error("Session not found");

        // 1. Lock the Blueprint
        await ctx.db.patch(args.sessionId, {
            status: "ASSEMBLING",
            masterGoal: args.masterGoal,
            orchestratorAgentId: args.orchestratorAgentId,
            globalAgentId: args.orchestratorAgentId, // syncing for backward compat if needed
        });

        // 2. Fetch Templates to map names -> IDs
        // Note: Ideally blockTemplates has a "key" or "slug". For now using Name matching or assuming seeded order is risky.
        // Let's filtering by name.
        const allTemplates = await ctx.db.query("blockTemplates").collect();
        const templateMap = new Map(allTemplates.map(t => [t.name, t]));

        // 3. Create Script Blocks (The Assembly Line)
        // Clear existing just in case
        const existing = await ctx.db.query("scriptBlocks").withIndex("by_session", q => q.eq("sessionId", args.sessionId)).collect();
        for (const e of existing) await ctx.db.delete(e._id);

        for (let i = 0; i < args.blockStructure.length; i++) {
            const blockName = args.blockStructure[i];
            const template = templateMap.get(blockName);

            if (!template) {
                console.warn(`Template '${blockName}' not found in DB. Skipping.`);
                continue;
            }

            await ctx.db.insert("scriptBlocks", {
                sessionId: args.sessionId,
                templateId: template._id,
                orderIndex: i,
                customDirective: template.defaultDirective,
                agentId: args.orchestratorAgentId, // Default to Orchestrator until overridden? Or should we leave undefined? Schema says optional.
                // Actually, let's leave it undefined so it inherits from session unless explicitly assigned.
                // But wait, the schema update comment said "Ensure agentId is required (or falls back)".
                // Updated schema kept it optional. Let's pass the orchestrator ID if we want specific control, or inherit. 
                // Let's inherit for now to keep it clean.
                // agentId: args.orchestratorAgentId, 
                isLocked: false,
                status: "PENDING",
            });
        }
    }
});

export const getSession = query({
    args: { id: v.id("sessions") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    }
});

export const listSessions = query({
    args: { userId: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("sessions")
            .withIndex("by_user_created", (q) => q.eq("userId", args.userId))
            .order("desc")
            .take(20);
    }
});

export const updateGlobalAgent = mutation({
    args: {
        sessionId: v.id("sessions"),
        agentId: v.id("agents"),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.sessionId, {
            orchestratorAgentId: args.agentId,
            globalAgentId: args.agentId
        });
    },
});

// Atomic Save: Upsert Session + Replace Blocks
export const saveAssembly = mutation({
    args: {
        sessionId: v.optional(v.string()), // Optional ID (if editing existing)
        title: v.string(),
        userId: v.string(), // In real app, use ctx.auth
        globalAgentId: v.optional(v.id("agents")),
        blocks: v.array(v.object({
            templateId: v.string(), // We store string from UI, convert to ID
            agentId: v.optional(v.id("agents")),
            content: v.optional(v.string()),
            name: v.string(),
            customDirective: v.optional(v.string()),
        }))
    },
    handler: async (ctx, args) => {
        let sessionId: any = args.sessionId;

        // 1. Create or Update Session
        const sessionData = {
            title: args.title,
            userId: args.userId,
            status: "BUILDING",
            orchestratorAgentId: args.globalAgentId,
            globalAgentId: args.globalAgentId, // Sync
            // Default global context if creating new (could be improved)
            // Note: This legacy saveAssembly might bypass the Blueprint phase. 
            // We should allow it for "Quick Saves" but ideally users follow the flow.
            globalContext: {
                arena: "Work", energy: "Heavy",
                profile: { persona: "The Leader", reaction: "Fight", winningForce: "Drive", currentIdentity: "Burned Out", targetIdentity: "Sovereign" },
                physics: { theme: "Weight", sensation: "Pressure", breathType: "Venting" }
            },
            created_at: Date.now(),
        };

        if (sessionId) {
            await ctx.db.patch(sessionId, {
                title: args.title,
                globalAgentId: args.globalAgentId,
                orchestratorAgentId: args.globalAgentId
            });
        } else {
            sessionId = await ctx.db.insert("sessions", sessionData);
        }

        // 2. Handle Blocks: Delete existing for this session, then insert new. 
        // (Primitive but effective for "Save" button logic).
        const existingBlocks = await ctx.db
            .query("scriptBlocks")
            .withIndex("by_session", q => q.eq("sessionId", sessionId))
            .collect();

        for (const b of existingBlocks) {
            await ctx.db.delete(b._id);
        }

        // 3. Insert New Blocks
        for (let i = 0; i < args.blocks.length; i++) {
            const b = args.blocks[i];
            await ctx.db.insert("scriptBlocks", {
                sessionId,
                templateId: b.templateId as any, // ID string
                orderIndex: i,
                customDirective: b.customDirective || "",
                agentId: b.agentId,
                generatedText: b.content,
                isLocked: false,
                status: "PENDING",
            });
        }

        return sessionId;
    }
});
