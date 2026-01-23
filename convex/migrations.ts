import { mutation } from "./_generated/server";

export const backfillBlockStatus = mutation({
    args: {},
    handler: async (ctx) => {
        const blocks = await ctx.db.query("scriptBlocks").collect();
        let count = 0;
        for (const block of blocks) {
            if ((block as any).status === undefined) {
                await ctx.db.patch(block._id, { status: "PENDING" });
                count++;
            }
        }
        return `Backfilled ${count} blocks`;
    },
});
