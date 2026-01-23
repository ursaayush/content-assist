import { mutation } from "./_generated/server";
import { v } from "convex/values";

// SEED DATA: Create a Demo Project with 3-Block Assembly Line
export const seedDemoProject = mutation({
    handler: async (ctx) => {
        // 1. Create the Project (Session)
        const sessionId = await ctx.db.insert("sessions", {
            title: "Demo: Work - Heavy - The Mirror",
            userId: "demo_user",
            status: "BUILDING",
            globalContext: {
                arena: "Work",
                energy: "Heavy",
                profile: {
                    currentIdentity: "The Burned Out",
                    targetIdentity: "The Sovereign",
                    winningForce: "Precision",
                    persona: "The Manager",
                    reaction: "Fight",
                },
                physics: {
                    theme: "The Weight",
                    sensation: "Pressure in chest",
                    breathType: "Venting",
                },
            },
            created_at: Date.now(),
        });

        // 2. Create the Blocks (Assembly Line Stations)
        // Block 1 (Mirror)
        await ctx.db.insert("scriptBlocks", {
            sessionId,
            orderIndex: 0,
            isLocked: false,
            // We use a dummy template ID or fetch one if strict, but for demo we might skip standard templates
            // However, our schema requires templateId. Let's fetch the first one or create a dummy one logic.
            // For simplicity in this specific "Seed" request which implies a fresh start, I'll fetch any template.
            templateId: (await ctx.db.query("blockTemplates").first())?._id!, // Risky if empty, but we ran seed.ts
            customDirective: "Validate the user's heavy energy in the Work arena. Use the 'Phantom Subject' technique.",
            status: "PENDING",
        });

        // Block 2 (Breath)
        await ctx.db.insert("scriptBlocks", {
            sessionId,
            orderIndex: 1,
            isLocked: false,
            templateId: (await ctx.db.query("blockTemplates").first())?._id!,
            customDirective: "Transition them to a breathing exercise. Since energy is Heavy, use 'Venting'.",
            status: "PENDING",
        });

        // Block 3 (Identity)
        await ctx.db.insert("scriptBlocks", {
            sessionId,
            orderIndex: 2,
            isLocked: false,
            templateId: (await ctx.db.query("blockTemplates").first())?._id!,
            customDirective: "Install the identity: 'The Sovereign'.",
            status: "PENDING",
        });

        return sessionId;
    }
});

export const backfillBlockStatus = mutation({
    handler: async (ctx) => {
        const blocks = await ctx.db.query("scriptBlocks").collect();
        let count = 0;
        for (const block of blocks) {
            // @ts-ignore
            if (block.status === undefined) {
                await ctx.db.patch(block._id, { status: "PENDING" });
                count++;
            }
        }
        return `Backfilled ${count} blocks`;
    },
});
