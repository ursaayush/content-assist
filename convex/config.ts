import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// DEFAULT CONFIG (Synced with ai_actions.ts hardcoded values)
export const DEFAULTS = {
    global_mission: `=== ATAM STUDIO MISSION ===
    You are the AI Co-Pilot for "Atam Studio".
    GOAL: Help the user create content that acknowledges the "Autopilot" (Safety/Fear) and leads to the "Visionary" (True Self).`,

    methodology: `METHODOLOGY:
    1. Validate the safety mechanism (don't fight the fear).
    2. Use the 'Metaphor' to bridge the gap.
    3. Shift from 'Fighting/Fleeing' to 'Flowing'.`,

    output_format: `=== OUTPUT FORMAT ===
    Provide the answer directly. If asking for a list, provide a bulleted list.`,

    // AI Provider Settings
    default_ai_provider: "gemini",
    default_ai_model: "gemini-1.5-flash-8b",
    embedding_provider: "openai",
    embedding_model: "text-embedding-3-small",

    task_wrapper: `=== SPECIFIC TASK ===
    {{TASK}}`,

    batch_task_template: `=== VARIATION {{VARIATION_LABEL}} ===
    BLOCK {{BLOCK_INDEX}} / {{TOTAL_BLOCKS}}: "{{BLOCK_NAME}}"
    GOAL: {{BLOCK_GOAL}}
    
    DIRECTIVE: {{BLOCK_DIRECTIVE}}
    
    PRIOR NARRATIVE:
    {{PRIOR_NARRATIVE}}

    MASTER STRATEGY:
    "{{MASTER_STRATEGY}}"

    FULL BLUEPRINT (THE ASSEMBLY LINE):
    {{BLUEPRINT_SUMMARY}}

    INSTRUCTION:
    Write the script content for this block.
    - It must connect smoothly to the Prior Narrative.
    - It must achieve the Goal.
    - Adopt a unique flavor for Variation {{VARIATION_LABEL}}.
    
    OUTPUT FORMAT:
    Return JSON: { "content": "...", "reasoning": "..." }`
};

export const getSystemConfig = query({
    args: { key: v.string() },
    handler: async (ctx, args) => {
        const record = await ctx.db
            .query("system_config")
            .withIndex("by_key", (q) => q.eq("key", args.key))
            .first();
        // Return value or Default
        return record?.value || (DEFAULTS as any)[args.key];
    },
});

export const setSystemConfig = mutation({
    args: { key: v.string(), value: v.any() },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("system_config")
            .withIndex("by_key", (q) => q.eq("key", args.key))
            .first();

        if (existing) {
            await ctx.db.patch(existing._id, { value: args.value });
        } else {
            await ctx.db.insert("system_config", { key: args.key, value: args.value });
        }
    },
});

export const getAllConfig = query({
    args: {},
    handler: async (ctx) => {
        const all = await ctx.db.query("system_config").collect();
        const configMap: any = { ...DEFAULTS };
        for (const item of all) {
            configMap[item.key] = item.value;
        }
        // Return array for UI
        return Object.keys(configMap).map(key => ({
            key,
            value: configMap[key]
        }));
    }
});
