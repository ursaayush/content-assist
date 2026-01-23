"use node";

import { action } from "../_generated/server";
import { v } from "convex/values";
import { api } from "../_generated/api";
import OpenAI from "openai";

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

// 1. THE KNOWLEDGE BASE INJECTION
// 1. THE KNOWLEDGE BASE INJECTION
import { getMasterSystemPrompt } from "../lib/knowledge";

// We remove the local getSystemPrompt helper since we use the imported one.
// But the imported one doesn't have the "FORMAT" instructions which are critical for the app logic (raw text).
// We should append the format instructions to the master prompt.

function getSystemPrompt() {
    return getMasterSystemPrompt() + `
FORMAT:
- Output only the script text.
- Use [PAUSE] to indicate timing.
- No JSON, no markdown blocks. Just the raw script.
`;
}

// 2. THE PROMPT COMPILER
const compilePrompt = (template: string, context: any) => {
    let compiled = template;

    // Flatten context for easier access if needed, or just look through the structure
    // We'll walk through the known paths:
    // {{sensation}} -> globalContext.physics.sensation
    // {{target_identity}} -> globalContext.profile.targetIdentity
    const replacements: Record<string, string> = {
        "{{sensation}}": context.physics?.sensation || "sensation",
        "{{breathType}}": context.physics?.breathType || "breath",
        "{{theme}}": context.physics?.theme || "theme",
        "{{targetIdentity}}": context.profile?.targetIdentity || "Target Identity",
        "{{currentIdentity}}": context.profile?.currentIdentity || "Current Identity",
        "{{persona}}": context.profile?.persona || "Persona",
        "{{winningForce}}": context.profile?.winningForce || "Winning Force",
        "{{reaction}}": context.profile?.reaction || "Reaction",
        "{{arena}}": context.arena || "Arena",
    };

    // Replace all occurrences
    for (const [key, value] of Object.entries(replacements)) {
        // Use a global regex to replace all instances
        // Escape the {{ and }} for regex if not using exact string matching in a loop
        // Simple string replaceAll if available or split/join
        compiled = compiled.split(key.replace("{{", "").replace("}}", "")).join(value); // This is risky if keys overlap, but simpler:
        // Better:
    }

    // Actually, let's do a more robust regex replacement for {{ key }}
    compiled = compiled.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
        // Map keys to the context paths manually or flattened
        // We map the "short keys" used in templates to the deep paths
        const map: Record<string, string> = {
            sensation: context.physics?.sensation,
            target_identity: context.profile?.targetIdentity,
            targetIdentity: context.profile?.targetIdentity, // Handle both snake and camel just in case
            breathType: context.physics?.breathType,
            theme: context.physics?.theme,
            currentIdentity: context.profile?.currentIdentity,
            persona: context.profile?.persona,
            winningForce: context.profile?.winningForce,
            reaction: context.profile?.reaction,
            arena: context.arena,
        };
        return map[key] || `[MISSING: ${key}]`;
    });

    return compiled;
};

export const generateBlockText = action({
    args: {
        sessionId: v.id("sessions"),
        blockId: v.id("scriptBlocks"),
    },
    handler: async (ctx, args) => {
        if (!process.env.OPENAI_API_KEY) {
            throw new Error("Missing OPENAI_API_KEY");
        }

        // A. FETCH DATA
        // 1. Get the session (for Global Context)
        const session = await ctx.runQuery(api.blocks.getSession, { sessionId: args.sessionId });
        if (!session) throw new Error("Session not found");

        // 2. Get all blocks (for "Previous Script Context" and to find current block)
        const allBlocks: any[] = await ctx.runQuery(api.blocks.listBlocks, { sessionId: args.sessionId });

        const currentBlock = allBlocks.find((b: any) => b._id === args.blockId);
        if (!currentBlock) throw new Error("Block not found");

        // 3. Get the template for the current block
        // We cast to any because getTemplate returns generic Document or null
        const template: any = await ctx.runQuery(api.blocks.getTemplate, { templateId: currentBlock.templateId });
        if (!template) throw new Error("Template not found");

        // B. BUILD CONTEXT
        const previousBlocks = allBlocks.filter((b: any) => b.orderIndex < currentBlock.orderIndex);
        const previousScript = previousBlocks
            .map((b: any) => `[Block ${b.orderIndex}]: ${b.generatedText || "(Empty)"}`)
            .join("\n\n");

        const globalContext = session.globalContext;

        // C. COMPILE PROMPT
        const directiveSource = currentBlock.customDirective || template.defaultDirective;
        const compiledDirective = compilePrompt(directiveSource, globalContext);

        const userPrompt = `
CURRENT MISSION:
Write the script for Block ${currentBlock.orderIndex} ("${template.name}").
PHASE: ${template.phase}

CONTEXT SO FAR:
${previousScript}

YOUR DIRECTIVE:
${compiledDirective}

CONSTRAINTS:
- Word Budget: ${template.defaultConstraints.wordBudget} words (approx).
- Tone: ${template.defaultConstraints.tone}.
`;

        // D. CALL AI
        const completion = await openai.chat.completions.create({
            messages: [
                { role: "system", content: getSystemPrompt() },
                { role: "user", content: userPrompt }
            ],
            model: "gpt-4-turbo",
        });

        const generatedText = completion.choices[0].message.content || "";

        // E. SAVE RESULT
        await ctx.runMutation(api.blocks.updateBlock, {
            blockId: args.blockId,
            generatedText: generatedText,
        });

        return generatedText;
    },
});
