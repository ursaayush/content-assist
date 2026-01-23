import { query } from "./_generated/server";
import { v } from "convex/values";

export const inspectStuckSession = query({
    args: {},
    handler: async (ctx) => {
        // Find latest ASSEMBLING session
        const session = await ctx.db
            .query("sessions")
            .filter(q => q.eq(q.field("status"), "ASSEMBLING"))
            .order("desc")
            .first();

        if (!session) return "No Stuck Session Found";

        // Get recent logs
        const logs = await ctx.db
            .query("session_logs")
            .withIndex("by_session", q => q.eq("sessionId", session._id))
            .order("desc")
            .take(5);

        return {
            sessionVal: session,
            lastLogs: logs.map(l => l.message)
        };
    }
});
