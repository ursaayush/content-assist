import { v } from "convex/values";
import { mutation } from "../_generated/server";

// Delete a script
export const deleteScript = mutation({
    args: {
        scriptId: v.id("factory_scripts"),
    },
    handler: async (ctx, args) => {
        await ctx.db.delete(args.scriptId);
    },
});
