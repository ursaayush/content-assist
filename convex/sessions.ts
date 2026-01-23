import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const createSession = mutation({
    args: {
        userId: v.string(),
        title: v.optional(v.string()),
        globalContext: v.object({
            arena: v.string(),
            energy: v.string(),
            targetState: v.optional(v.string()), // Added
            hook: v.optional(v.string()), // Added
            constraints: v.optional(v.object({ // Added
                time: v.optional(v.string()),
                budget: v.optional(v.string()),
                taboos: v.optional(v.string()),
            })),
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
            title: args.title,
            status: "INITIALIZED",
            globalContext: args.globalContext,
            created_at: Date.now(),
        });

        return sessionId;
    },
});

export const updateSessionContext = mutation({
    args: {
        sessionId: v.id("sessions"),
        context: v.object({
            arena: v.string(),
            energy: v.string(),
            targetState: v.optional(v.string()), // Added
            hook: v.optional(v.string()), // Added
            constraints: v.optional(v.object({ // Added
                time: v.optional(v.string()),
                budget: v.optional(v.string()),
                taboos: v.optional(v.string()),
            })),
            profile: v.object({
                currentIdentity: v.string(),
                winningForce: v.string(),
                persona: v.optional(v.string()),
                reaction: v.optional(v.string()),
                targetIdentity: v.optional(v.string()),
            }),
            physics: v.object({
                sensation: v.string(),
                theme: v.optional(v.string()),
                breathType: v.optional(v.string()),
            }),
        }),
        directorId: v.optional(v.id("agents"))
    },
    handler: async (ctx, args) => {
        const patch: any = {
            globalContext: {
                ...args.context,
                profile: {
                    ...args.context.profile,
                    persona: args.context.profile.persona || "Autopilot",
                    reaction: args.context.profile.reaction || "Observe",
                    targetIdentity: args.context.profile.targetIdentity || "Visionary"
                },
                physics: {
                    ...args.context.physics,
                    theme: args.context.physics.theme || "General",
                    breathType: args.context.physics.breathType || "Deep"
                }
            },
            lastActivity: Date.now(), // Update last activity on edit
        };

        if (args.directorId) {
            patch.orchestratorAgentId = args.directorId;
            patch.globalAgentId = args.directorId;
        }

        await ctx.db.patch(args.sessionId, patch);
    }
});

export const finalizeBlueprint = mutation({
    args: {
        sessionId: v.id("sessions"),
        masterGoal: v.string(),
        orchestratorAgentId: v.id("agents"),
        // Dynamic Blocks from AI
        blocks: v.array(v.object({
            name: v.string(),
            outcome: v.string(),
            duration: v.optional(v.string())
        })),
    },
    handler: async (ctx, args) => {
        const session = await ctx.db.get(args.sessionId);
        if (!session) throw new Error("Session not found");

        // 1. Lock the Blueprint
        await ctx.db.patch(args.sessionId, {
            status: "ASSEMBLING",
            masterGoal: args.masterGoal,
            orchestratorAgentId: args.orchestratorAgentId,
            globalAgentId: args.orchestratorAgentId,
        });

        // 2. Create Script Blocks (The Assembly Line)
        // Clear existing just in case
        const existing = await ctx.db.query("scriptBlocks").withIndex("by_session", q => q.eq("sessionId", args.sessionId)).collect();
        for (const e of existing) await ctx.db.delete(e._id);

        for (let i = 0; i < args.blocks.length; i++) {
            const blockData = args.blocks[i];

            await ctx.db.insert("scriptBlocks", {
                sessionId: args.sessionId,
                orderIndex: i,
                name: blockData.name,
                expectedOutcome: blockData.outcome,
                customDirective: blockData.duration ? `Duration: ${blockData.duration}` : "", // Store duration in directive for now or enhance schema

                agentId: args.orchestratorAgentId, // Inherit Orchestrator by default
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
        const sessions = await ctx.db
            .query("sessions")
            .withIndex("by_user_created", (q) => q.eq("userId", args.userId))
            .order("desc")
            .take(50);

        // Enrich with version counts and last activity
        const enrichedSessions = await Promise.all(sessions.map(async (session) => {
            const runs = await ctx.db
                .query("generationRuns")
                .withIndex("by_session", (q) => q.eq("sessionId", session._id))
                .collect();

            // Find the most recent completed run for last activity time
            const completedRuns = runs.filter(r => r.status === "COMPLETED");
            const lastActivity = completedRuns.length > 0
                ? Math.max(...completedRuns.map(r => r.createdAt))
                : session.created_at;

            return {
                ...session,
                versionCount: completedRuns.length,
                lastActivity,
            };
        }));

        // Sort by last activity (most recent first)
        enrichedSessions.sort((a, b) => b.lastActivity - a.lastActivity);

        return enrichedSessions;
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

// Rename a session
export const renameSession = mutation({
    args: {
        sessionId: v.id("sessions"),
        title: v.string(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.sessionId, {
            title: args.title,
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



export const updateSessionStrategy = mutation({
    args: {
        sessionId: v.id("sessions"),
        strategy: v.string(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.sessionId, {
            masterGoal: args.strategy,
            status: "PLANNING" // Strategy Generated -> Planning Phase
        });
    }
});
export const addSessionLog = mutation({
    args: { sessionId: v.id("sessions"), message: v.string() },
    handler: async (ctx, args) => {
        // APPEND ONLY - no reads to avoid OCC conflicts in parallel operations
        // Log rotation is handled separately to prevent concurrent mutation conflicts
        await ctx.db.insert("session_logs", {
            sessionId: args.sessionId,
            message: args.message,
            timestamp: Date.now()
        });
    }
});

// Separate mutation for log cleanup - call this when session completes or periodically
export const cleanupSessionLogs = mutation({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        const existingLogs = await ctx.db
            .query("session_logs")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();

        // Keep only last 200 logs
        const MAX_LOGS = 200;
        if (existingLogs.length > MAX_LOGS) {
            const sortedLogs = existingLogs.sort((a, b) => a.timestamp - b.timestamp);
            const logsToDelete = sortedLogs.slice(0, existingLogs.length - MAX_LOGS);
            for (const log of logsToDelete) {
                await ctx.db.delete(log._id);
            }
        }
    }
});


export const getLogs = query({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        const logs = await ctx.db
            .query("session_logs")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .order("asc")
            .collect();
        return logs.map(l => l.message);
    }
});

export const markSessionComplete = mutation({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.sessionId, {
            status: "COMPLETED",
            jobStatus: "Complete"
        });

        // Cleanup logs now that no parallel writes are happening
        const existingLogs = await ctx.db
            .query("session_logs")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();

        const MAX_LOGS = 200;
        if (existingLogs.length > MAX_LOGS) {
            const sortedLogs = existingLogs.sort((a, b) => a.timestamp - b.timestamp);
            const logsToDelete = sortedLogs.slice(0, existingLogs.length - MAX_LOGS);
            for (const log of logsToDelete) {
                await ctx.db.delete(log._id);
            }
        }
    }
});

export const resetSession = mutation({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        // 1. Reset Session Status
        await ctx.db.patch(args.sessionId, {
            status: "ASSEMBLING",
            jobStatus: "Initializing Re-Generation..."
        });

        // 2. Clear Logs
        const logs = await ctx.db
            .query("session_logs")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();
        for (const log of logs) {
            await ctx.db.delete(log._id);
        }

        // 3. Clear Blocks (Regenerating fresh)
        const blocks = await ctx.db
            .query("scriptBlocks")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();
        for (const block of blocks) {
            await ctx.db.delete(block._id);
        }
    }
});

export const abortSession = mutation({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        // 1. Reset Session Status and Clear Strategy
        await ctx.db.patch(args.sessionId, {
            status: "INITIALIZED",
            jobStatus: "Reset by User",
            masterGoal: "", // Clear strategy to force UI back to Context view
        });

        // 2. Delete all script blocks (Result of previous planning)
        const blocks = await ctx.db
            .query("scriptBlocks")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();
        for (const block of blocks) {
            await ctx.db.delete(block._id);
        }
    }
});

// Delete an entire session with all its related data
export const deleteSession = mutation({
    args: { sessionId: v.id("sessions") },
    handler: async (ctx, args) => {
        // 1. Delete all session logs
        const logs = await ctx.db
            .query("session_logs")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();
        for (const log of logs) {
            await ctx.db.delete(log._id);
        }

        // 2. Delete all script blocks
        const blocks = await ctx.db
            .query("scriptBlocks")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();
        for (const block of blocks) {
            await ctx.db.delete(block._id);
        }

        // 3. Delete all generation runs
        const runs = await ctx.db
            .query("generationRuns")
            .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
            .collect();
        for (const run of runs) {
            await ctx.db.delete(run._id);
        }

        // 4. Finally delete the session itself
        await ctx.db.delete(args.sessionId);
    }
});
