import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const seedDefaults = mutation({
    handler: async (ctx) => {
        // 1. CLEAR EXISTING DATA (Optional - mostly for dev)
        // await ctx.db.delete(...) - skip for safety unless requested

        // ============================================================
        // PART A: THE VARIABLE BANK (The Lego Bricks)
        // ============================================================
        const variables = [
            // --- PACK A: HEAT / PRESSURE (The "Fight" Response) ---
            { category: "Metaphor", pack_id: "Heat_Pressure", value: "Shield", meta: { type: "Noun" } },
            { category: "Metaphor", pack_id: "Heat_Pressure", value: "Armor", meta: { type: "Noun" } },
            { category: "Metaphor", pack_id: "Heat_Pressure", value: "Burning Coal", meta: { type: "Noun" } },
            { category: "Sensation", pack_id: "Heat_Pressure", value: "Burning face", meta: { type: "Noun Phrase" } },
            { category: "Sensation", pack_id: "Heat_Pressure", value: "Tight fists", meta: { type: "Noun Phrase" } },
            { category: "ElementAction", pack_id: "Heat_Pressure", value: "Boiling", meta: { type: "Verb" } },
            { category: "ElementAction", pack_id: "Heat_Pressure", value: "Exploding", meta: { type: "Verb" } },
            { category: "BreathType", pack_id: "Heat_Pressure", value: "Strong Double-Inhale", meta: { desc: "Vent the heat" } },
            { category: "ReleaseAction", pack_id: "Heat_Pressure", value: "Unclench your jaw", meta: { type: "Instruction" } },
            { category: "NewIdentity", pack_id: "Heat_Pressure", value: "The Sovereign", meta: { vibe: "Control" } },

            // --- PACK B: WIND / SPINNING (The "Flight" Response) ---
            { category: "Metaphor", pack_id: "Wind_Spinning", value: "Tight Mask", meta: { type: "Noun" } },
            { category: "Metaphor", pack_id: "Wind_Spinning", value: "Running Shoes", meta: { type: "Noun" } },
            { category: "Metaphor", pack_id: "Wind_Spinning", value: "Tornado", meta: { type: "Noun" } },
            { category: "Sensation", pack_id: "Wind_Spinning", value: "Racing heart", meta: { type: "Noun Phrase" } },
            { category: "Sensation", pack_id: "Wind_Spinning", value: "Shallow chest", meta: { type: "Noun Phrase" } },
            { category: "ElementAction", pack_id: "Wind_Spinning", value: "Spinning", meta: { type: "Verb" } },
            { category: "ElementAction", pack_id: "Wind_Spinning", value: "Drifting", meta: { type: "Verb" } },
            { category: "BreathType", pack_id: "Wind_Spinning", value: "Slow Box Breathing", meta: { desc: "Stabilize" } },
            { category: "ReleaseAction", pack_id: "Wind_Spinning", value: "Feel your feet on the floor", meta: { type: "Instruction" } },
            { category: "NewIdentity", pack_id: "Wind_Spinning", value: "The Mountain", meta: { vibe: "Stability" } },

            // --- PACK C: COLD / WEIGHT (The "Freeze" Response) ---
            { category: "Metaphor", pack_id: "Cold_Weight", value: "Wet Coat", meta: { type: "Noun" } },
            { category: "Metaphor", pack_id: "Cold_Weight", value: "Heavy Blanket", meta: { type: "Noun" } },
            { category: "Metaphor", pack_id: "Cold_Weight", value: "Iron Chains", meta: { type: "Noun" } },
            { category: "Sensation", pack_id: "Cold_Weight", value: "Knot in stomach", meta: { type: "Noun Phrase" } },
            { category: "Sensation", pack_id: "Cold_Weight", value: "Heavy limbs", meta: { type: "Noun Phrase" } },
            { category: "ElementAction", pack_id: "Cold_Weight", value: "Sinking", meta: { type: "Verb" } },
            { category: "ElementAction", pack_id: "Cold_Weight", value: "Freezing", meta: { type: "Verb" } },
            { category: "BreathType", pack_id: "Cold_Weight", value: "Continuous Flow", meta: { desc: "Create movement" } },
            { category: "ReleaseAction", pack_id: "Cold_Weight", value: "Open your chest", meta: { type: "Instruction" } },
            { category: "NewIdentity", pack_id: "Cold_Weight", value: "The Adult", meta: { vibe: "Capability" } },
        ];

        // ============================================================
        // PART B: THE LOGIC RULES (The Brain)
        // ============================================================
        // These rules map the "Context" (Arena/Energy) to the "Biology" (Pack)
        // Source: PDF [131, 137, 144]
        const rules = [
            // Rule 1: Anger/Conflict -> Fight Mode
            {
                rule_name: "Heavy People Rule (Conflict)",
                trigger_conditions: { energy: "Heavy", category: "People" },
                effects: {
                    set_tactic: "Fight",
                    lock_tone: "The Commander",
                    required_pack: "Heat_Pressure"
                }
            },
            // Rule 2: Anxiety/Future -> Flight Mode
            {
                rule_name: "Heavy Future Rule (Anxiety)",
                trigger_conditions: { energy: "Heavy", category: "Future" },
                effects: {
                    set_tactic: "Flight",
                    lock_tone: "The Mountain",
                    required_pack: "Wind_Spinning"
                }
            },
            // Rule 3: Burnout/Tasks -> Freeze Mode
            {
                rule_name: "Heavy Task Rule (Overwhelm)",
                trigger_conditions: { energy: "Heavy", category: "Task" },
                effects: {
                    set_tactic: "Freeze",
                    lock_tone: "The Healer",
                    required_pack: "Cold_Weight"
                }
            },
            // Rule 4: Steady State (Maintenance) -> The Architect
            {
                rule_name: "Steady State Rule",
                trigger_conditions: { energy: "Steady" },
                effects: {
                    set_tactic: "Build",
                    lock_tone: "The Architect",
                    required_pack: "Structure_Pack" // You can add this pack later
                }
            }
        ];

        // ============================================================
        // PART C: THE TEMPLATES (The Skeleton)
        // ============================================================
        // Source: PDF [161, 166, 172]
        const templates = [
            // INTRO VARIATIONS
            {
                block_type: "Intro",
                variation_style: "Environmental",
                template_text: "You are in {{Arena}}. The air feels {{Energy}}. And I know that story: '{{SurfaceThought}}'.",
                tags: ["Core"]
            },
            {
                block_type: "Intro",
                variation_style: "Somatic",
                template_text: "Take a breath. I can feel the {{PhysicalSensation}} sitting in your chest. That sensation is loud right now because {{Arena}} feels unsafe.",
                tags: ["Core"]
            },

            // BREATH VARIATIONS
            {
                block_type: "Breath",
                variation_style: "Command",
                template_text: "We need to break this cycle. Breathe with me. {{BreathType}}. In... and release.",
                tags: ["Core"]
            },
            {
                block_type: "Breath",
                variation_style: "Invitation",
                template_text: "Let's step away from the noise. {{ReleaseAction}}. Now, inhale slowly... {{BreathType}}.",
                tags: ["Core"]
            },

            // INSIGHT VARIATIONS
            {
                block_type: "Insight",
                variation_style: "Narrative",
                template_text: "You picked up this {{MetaphorObject}} because {{RootFear}}. But {{NewIdentity}} doesn't need it. Drop it.",
                tags: ["Core"]
            }
        ];

        // ============================================================
        // PART D: THE AGENTS (The Crew)
        // ============================================================
        const diagnosticAgentId = await ctx.db.insert("agents", {
            name: "The Diagnostician",
            role: "diagnostics", // Phase 2
            system_prompt: "You are The Diagnostician. Your role is to validate the user's emotional state without judgment. You analyze the 'heavy', 'steady', or 'flowing' energy and mirror it back using the State +1 principle.",
            file_ids: [],
        });

        const editorAgentId = await ctx.db.insert("agents", {
            name: "The Editor",
            role: "editor", // Phase 3
            system_prompt: "You are The Editor. Your goal is to construct a powerful script. You take raw emotional inputs and structure them into a coherent narrative using the specific Metaphor Pack variables provided.",
            file_ids: [],
        });

        // ============================================================
        // PART E: THE BLOCK TEMPLATES (The Assembly Line)
        // ============================================================
        const blockTemplates = [
            {
                name: "The Mirror",
                defaultDirective: "Validate the user's current state using the 'State +1' principle. Acknowledge the {{sensation}} and the {{persona}} without judgment.",
                phase: "VALIDATION",
                defaultConstraints: { wordBudget: 50, tone: "Empathetic" },
                inputRequirements: ["sensation", "persona"],
                agentId: diagnosticAgentId,
            },
            {
                name: "The Interrupt",
                defaultDirective: "Disrupt the autopilot. Use the {{breathType}} to create a physiological shift. Command attention.",
                phase: "REGULATION",
                defaultConstraints: { wordBudget: 30, tone: "Direct" },
                inputRequirements: ["breathType"],
                agentId: editorAgentId,
            },
            {
                name: "The Pivot",
                defaultDirective: "Create cognitive separation. Contrast the {{currentIdentity}} with the {{targetIdentity}}. Use the {{theme}} metaphor.",
                phase: "REGULATION",
                defaultConstraints: { wordBudget: 40, tone: "Analytical" },
                inputRequirements: ["currentIdentity", "targetIdentity", "theme"],
                agentId: editorAgentId,
            },
            {
                name: "The Installation",
                defaultDirective: "Install the new program. Affirm the {{winningForce}} and the {{targetIdentity}}.",
                phase: "ACTIVATION",
                defaultConstraints: { wordBudget: 50, tone: "Inspiring" },
                inputRequirements: ["winningForce", "targetIdentity"],
                agentId: editorAgentId,
            },
            {
                name: "The Bridge",
                defaultDirective: "Call to action. What is the immediate step in the {{arena}}? Move from thought to motion.",
                phase: "ACTIVATION",
                defaultConstraints: { wordBudget: 30, tone: "Action-Oriented" },
                inputRequirements: ["arena"],
                agentId: editorAgentId,
            },
        ];

        // INSERTING DATA
        for (const v of variables) await ctx.db.insert("master_variables", v);
        for (const r of rules) await ctx.db.insert("logic_rules", r);
        for (const t of templates) await ctx.db.insert("script_templates", t);
        for (const b of blockTemplates) await ctx.db.insert("blockTemplates", b);

        return "Seed Complete: Atam Engine is Primed.";
    },
});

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
            templateId: (await ctx.db.query("blockTemplates").first())?._id!,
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
