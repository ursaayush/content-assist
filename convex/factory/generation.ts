import { v } from "convex/values";
import { action, mutation } from "../_generated/server";
import { api } from "../_generated/api";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";

// ============================================
// SCRIPT GENERATION PIPELINE
// ============================================

interface GenerationConfig {
    coordinates: { arena: string; energy: string; source: string };
    schemaId: string;
    blockTemplateIds: string[];
    model: string;
    provider: "openai" | "gemini" | "anthropic";
}

interface ScriptBlock {
    templateId?: string;
    name: string;
    content: string;
    wordCount: number;
}

interface GenerateScriptResult {
    scriptId: string;
    content: string;
    blocks: ScriptBlock[];
}

// Main generation action
export const generateScript = action({
    args: {
        title: v.string(),
        arena: v.string(),
        energy: v.string(),
        source: v.string(),
        schemaId: v.string(),
        blockTemplateIds: v.array(v.string()),
        // NEW: Optional agentId to use Brain agent config
        agentId: v.optional(v.id("agents")),
        // Legacy: direct provider/model (fallback if no agent)
        provider: v.optional(v.string()),
        model: v.optional(v.string()),
    },
    handler: async (ctx, args): Promise<GenerateScriptResult> => {
        // Load agent config if provided
        let provider = args.provider || "openai";
        let model = args.model || "gpt-4o";
        let agentSystemPrompt = "";
        let agentName = "";
        let agentFiles: Array<{ mime_type: string; gemini_uri: string }> = [];

        if (args.agentId) {
            const agent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.agentId });
            if (agent) {
                agentName = agent.name;
                provider = agent.provider || "gemini"; // Default to gemini like legacy
                model = agent.providerModel || agent.model || "gemini-1.5-pro";
                agentSystemPrompt = agent.system_prompt || "";
                // Extract attached files for Gemini context
                agentFiles = (agent.files || [])
                    .filter((f: any) => f && f.gemini_uri)
                    .map((f: any) => ({ mime_type: f.mime_type, gemini_uri: f.gemini_uri }));
            }
        }

        // 1. Get strategy from diagnostic matrix ($0 lookup)
        const strategyResult = await ctx.runQuery(api.factory.matrix.getStrategy, {
            arena: args.arena,
            energy: args.energy,
            source: args.source,
        });

        if (!strategyResult) {
            throw new Error(`No strategy found for ${args.arena}/${args.energy}/${args.source}`);
        }
        const strategy = strategyResult as Record<string, any>;

        // 2. Get block templates
        const allTemplatesResult = await ctx.runQuery(api.factory.templates.listTemplates, { activeOnly: true });
        const allTemplates = (allTemplatesResult || []) as Array<{ _id: string; name: string; defaultPrompt: string; defaultWordBudget: number }>;
        const templates = allTemplates.filter((t) =>
            args.blockTemplateIds.includes(t._id)
        );

        // 3. Get filtered RAG context
        const contextResult = await ctx.runAction(api.factory.retrieval.buildGenerationContext, {
            schemaId: args.schemaId,
            reaction: strategy.reaction,
            energy: args.energy,
            contentTypes: ["THEORY", "BREATHWORK", "MAGIC_QUESTION"],
            targetWordCount: templates.reduce((sum: number, t) => sum + t.defaultWordBudget, 0),
        });
        const context = contextResult as { chunks: Array<{ text: string; score: number; tags: Record<string, string> }> };

        // 4. Build prompt (with optional agent system prompt)
        const prompt = buildGenerationPrompt(strategy, templates, context, agentSystemPrompt);

        // 5. Generate script using agent's provider/model
        let generatedText: string;
        let tokenUsage: { inputTokens: number; outputTokens: number } | undefined;

        if (provider === "openai") {
            const result = await generateWithOpenAI(prompt, model);
            generatedText = result.text;
            tokenUsage = result.usage;
        } else if (provider === "anthropic") {
            const result = await generateWithAnthropic(prompt, model);
            generatedText = result.text;
            tokenUsage = result.usage;
        } else {
            // Gemini: Include agent files for context (philosophy, methodology)
            const result = await generateWithGemini(prompt, model, agentFiles);
            generatedText = result.text;
        }

        // 6. Parse blocks from generated text
        const blocks = parseBlocks(generatedText, templates);

        // 7. Save script
        const scriptId = await ctx.runMutation(api.factory.generation.saveScript, {
            title: args.title,
            coordinates: { arena: args.arena, energy: args.energy, source: args.source },
            strategyRow: strategy,
            schemaId: args.schemaId,
            blocksUsed: args.blockTemplateIds,
            content: generatedText,
            blocks,
            ragSources: context.chunks.map((c) => ({
                text: c.text.substring(0, 200) + "...",
                score: c.score,
                tags: c.tags,
            })),
            tokenUsage,
        });

        return { scriptId: scriptId as string, content: generatedText, blocks };
    },
});

// ============================================
// PREVIEW / AUDIT GENERATION (No AI call)
// ============================================

interface GenerationPreview {
    // What will be sent to AI
    fullPrompt: string;

    // Breakdown for transparency
    agentConfig: {
        name: string | null;
        provider: string;
        model: string;
        systemPrompt: string;
        files: Array<{ name: string; mime_type: string }>;
    };

    strategy: {
        arena: string;
        energy: string;
        source: string;
        reaction: string;
        vector: string;
        trap: string;
        targetIdentity: string;
        magicQuestion: string;
    } | null;

    templates: Array<{
        id: string;
        name: string;
        wordBudget: number;
        prompt: string;
    }>;

    ragContext: Array<{
        text: string;
        score: number;
        tags: Record<string, string>;
    }>;

    estimatedCost: {
        inputTokens: number;
        outputTokens: number;
        formattedCost: string;
    };
}

// Preview generation without calling AI
export const previewGeneration = action({
    args: {
        title: v.string(),
        arena: v.string(),
        energy: v.string(),
        source: v.string(),
        schemaId: v.string(),
        blockTemplateIds: v.array(v.string()),
        agentId: v.optional(v.id("agents")),
        provider: v.optional(v.string()),
        model: v.optional(v.string()),
        filterMode: v.optional(v.string()), // "require_any" | "require_all" | "boost_only"
    },
    handler: async (ctx, args): Promise<GenerationPreview> => {
        // Load agent config if provided
        let provider = args.provider || "openai";
        let model = args.model || "gpt-4o";
        let agentSystemPrompt = "";
        let agentName: string | null = null;
        let agentFiles: Array<{ name: string; mime_type: string }> = [];

        if (args.agentId) {
            const agent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.agentId });
            if (agent) {
                agentName = agent.name;
                provider = agent.provider || "gemini";
                model = agent.providerModel || agent.model || "gemini-1.5-pro";
                agentSystemPrompt = agent.system_prompt || "";
                // Extract file info for preview
                agentFiles = (agent.files || [])
                    .filter((f: any) => f && f.gemini_uri)
                    .map((f: any) => ({ name: f.name, mime_type: f.mime_type }));
            }
        }

        // 1. Get strategy from diagnostic matrix
        const strategyResult = await ctx.runQuery(api.factory.matrix.getStrategy, {
            arena: args.arena,
            energy: args.energy,
            source: args.source,
        });

        const strategy = strategyResult as Record<string, any> | null;

        // 2. Get block templates
        const allTemplatesResult = await ctx.runQuery(api.factory.templates.listTemplates, { activeOnly: true });
        const allTemplates = (allTemplatesResult || []) as Array<{ _id: string; name: string; defaultPrompt: string; defaultWordBudget: number }>;
        const templates = allTemplates.filter((t) =>
            args.blockTemplateIds.includes(t._id)
        );

        // 3. Get filtered RAG context
        let ragChunks: Array<{ text: string; score: number; tags: Record<string, string> }> = [];

        if (strategy) {
            const contextResult = await ctx.runAction(api.factory.retrieval.buildGenerationContext, {
                schemaId: args.schemaId,
                reaction: strategy.reaction,
                energy: args.energy,
                contentTypes: ["THEORY", "BREATHWORK", "MAGIC_QUESTION"],
                targetWordCount: templates.reduce((sum: number, t) => sum + t.defaultWordBudget, 0),
                filterMode: args.filterMode || "require_any",
            });
            const context = contextResult as { chunks: Array<{ text: string; score: number; tags: Record<string, string> }> };
            ragChunks = context.chunks || [];
        }

        // 4. Build the exact prompt that would be sent to AI
        const fullPrompt = strategy
            ? buildGenerationPrompt(strategy, templates, { chunks: ragChunks }, agentSystemPrompt)
            : "ERROR: No strategy found for these coordinates. Generation would fail.";

        // 5. Estimate tokens and cost
        const inputTokens = Math.ceil(fullPrompt.length / 4);
        const outputTokens = templates.reduce((sum, t) => sum + t.defaultWordBudget * 1.5, 0); // Rough estimate

        // Rough pricing (simplified)
        const pricing: Record<string, { input: number; output: number }> = {
            "gpt-4o": { input: 0.005 / 1000, output: 0.015 / 1000 },
            "gpt-4o-mini": { input: 0.00015 / 1000, output: 0.0006 / 1000 },
            "gemini-1.5-pro": { input: 0.00125 / 1000, output: 0.005 / 1000 },
            "gemini-2.0-flash": { input: 0.000075 / 1000, output: 0.0003 / 1000 },
        };
        const modelPricing = pricing[model] || { input: 0.001 / 1000, output: 0.003 / 1000 };
        const estimatedCost = inputTokens * modelPricing.input + outputTokens * modelPricing.output;

        return {
            fullPrompt,
            agentConfig: {
                name: agentName,
                provider,
                model,
                systemPrompt: agentSystemPrompt,
                files: agentFiles,
            },
            strategy: strategy ? {
                arena: strategy.arena,
                energy: strategy.energy,
                source: strategy.source,
                reaction: strategy.reaction,
                vector: strategy.vector,
                trap: strategy.trap,
                targetIdentity: strategy.targetIdentity,
                magicQuestion: strategy.magicQuestion,
            } : null,
            templates: templates.map(t => ({
                id: t._id,
                name: t.name,
                wordBudget: t.defaultWordBudget,
                prompt: t.defaultPrompt,
            })),
            ragContext: ragChunks,
            estimatedCost: {
                inputTokens,
                outputTokens: Math.ceil(outputTokens),
                formattedCost: `$${estimatedCost.toFixed(6)}`,
            },
        };
    },
});

// Build the generation prompt
function buildGenerationPrompt(
    strategy: any,
    templates: any[],
    context: { chunks: any[] },
    agentSystemPrompt: string = ""
) {
    const blockInstructions = templates.map(t =>
        `### ${t.name.toUpperCase()} (${t.defaultWordBudget} words)
${t.defaultPrompt}`
    ).join("\n\n");

    const ragContext = context.chunks.map(c => c.text).join("\n\n---\n\n");

    // Include agent's system prompt if provided
    const agentContext = agentSystemPrompt
        ? `\n## AGENT PERSONALITY\n${agentSystemPrompt}\n`
        : "";

    return `You are creating a transformational script for a guided audio experience.
${agentContext}
## STRATEGY CONTEXT
- **Arena:** ${strategy.arena}
- **Energy:** ${strategy.energy}
- **Source:** ${strategy.source}
- **Reaction Pattern:** ${strategy.reaction}
- **Vector:** ${strategy.vector}
- **Trap Statement:** "${strategy.trap}"
- **Target Identity:** ${strategy.targetIdentity}
- **Magic Question:** "${strategy.magicQuestion}"

## KNOWLEDGE CONTEXT
${ragContext || "No specific context provided."}

## SCRIPT STRUCTURE
Generate a complete script with the following blocks. Mark each block with a header.

${blockInstructions}

## REQUIREMENTS
1. Write in second person ("you")
2. Use the Trap Statement in the opening hook
3. Include the Magic Question in the Reframe section
4. End with the Target Identity as an anchoring statement
5. Keep each block within its word budget
6. Use a warm, direct, conversational tone

Generate the complete script now:`;
}

// OpenAI generation
async function generateWithOpenAI(prompt: string, model: string) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("Missing OPENAI_API_KEY");

    const openai = new OpenAI({ apiKey });
    const response = await openai.chat.completions.create({
        model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 2000,
    });

    return {
        text: response.choices[0].message.content || "",
        usage: {
            inputTokens: response.usage?.prompt_tokens || 0,
            outputTokens: response.usage?.completion_tokens || 0,
        },
    };
}

// Anthropic generation
async function generateWithAnthropic(prompt: string, model: string) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("Missing ANTHROPIC_API_KEY");

    const anthropic = new Anthropic({ apiKey });
    const response = await anthropic.messages.create({
        model,
        max_tokens: 2000,
        messages: [{ role: "user", content: prompt }],
    });

    const textBlock = response.content.find(b => b.type === "text");
    return {
        text: textBlock?.type === "text" ? textBlock.text : "",
        usage: {
            inputTokens: response.usage.input_tokens,
            outputTokens: response.usage.output_tokens,
        },
    };
}

// Gemini generation with optional file attachments
async function generateWithGemini(
    prompt: string,
    model: string,
    files: Array<{ mime_type: string; gemini_uri: string }> = []
) {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

    const genAI = new GoogleGenerativeAI(apiKey);
    const genModel = genAI.getGenerativeModel({ model });

    // Build content parts: files first, then text prompt
    const contentParts: any[] = [];

    // Add file attachments (philosophy docs, methodology, etc.)
    for (const file of files) {
        contentParts.push({
            fileData: {
                mimeType: file.mime_type,
                fileUri: file.gemini_uri
            }
        });
    }

    // Add text prompt
    contentParts.push({ text: prompt });

    const response = await genModel.generateContent(contentParts);

    return { text: response.response.text() };
}

// Parse blocks from generated text
function parseBlocks(text: string, templates: any[]) {
    const blocks: { templateId?: string; name: string; content: string; wordCount: number }[] = [];

    // Split by headers (### BLOCK NAME)
    const parts = text.split(/###\s*/);

    for (const part of parts) {
        if (!part.trim()) continue;

        const lines = part.split("\n");
        const headerLine = lines[0].trim();
        const content = lines.slice(1).join("\n").trim();

        // Find matching template
        const template = templates.find(t =>
            headerLine.toLowerCase().includes(t.name.toLowerCase())
        );

        blocks.push({
            templateId: template?._id,
            name: headerLine.replace(/\(.*\)/, "").trim(),
            content,
            wordCount: content.split(/\s+/).length,
        });
    }

    return blocks;
}

// Save generated script
export const saveScript = mutation({
    args: {
        title: v.string(),
        coordinates: v.object({
            arena: v.string(),
            energy: v.string(),
            source: v.string(),
        }),
        strategyRow: v.any(),
        schemaId: v.string(),
        blocksUsed: v.array(v.string()),
        content: v.string(),
        blocks: v.array(v.object({
            templateId: v.optional(v.string()),
            name: v.string(),
            content: v.string(),
            wordCount: v.number(),
        })),
        ragSources: v.optional(v.array(v.any())),
        tokenUsage: v.optional(v.object({
            inputTokens: v.number(),
            outputTokens: v.number(),
        })),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("factory_scripts", {
            ...args,
            status: "DRAFT",
            createdAt: Date.now(),
        });
    },
});

// Generate sidecar JSON
export const generateSidecar = action({
    args: {
        scriptId: v.id("factory_scripts"),
    },
    handler: async (ctx, args): Promise<Record<string, any>> => {
        const scriptResult = await ctx.runQuery(api.factory.generation.getScript, { scriptId: args.scriptId });
        if (!scriptResult) throw new Error("Script not found");
        const script = scriptResult as Record<string, any>;

        // Extract haptic cues from content
        const hapticKeywords = {
            "breathe in": { type: "haptic", pattern: "gentle_pulse", duration: 4000 },
            "breathe out": { type: "haptic", pattern: "gentle_pulse", duration: 6000 },
            "exhale": { type: "haptic", pattern: "soft_buzz", duration: 4000 },
            "inhale": { type: "haptic", pattern: "soft_buzz", duration: 3000 },
            "pause": { type: "haptic", pattern: "hold", duration: 2000 },
            "feel": { type: "haptic", pattern: "gentle_pulse", duration: 1000 },
        };

        const cues: any[] = [];
        const content = script.content.toLowerCase();

        for (const [keyword, cue] of Object.entries(hapticKeywords)) {
            let index = 0;
            while ((index = content.indexOf(keyword, index)) !== -1) {
                cues.push({
                    timestamp: Math.round(index / 10), // Rough estimate
                    ...cue,
                    keyword,
                });
                index += keyword.length;
            }
        }

        // Sort by timestamp
        cues.sort((a, b) => a.timestamp - b.timestamp);

        const sidecar = {
            scriptId: args.scriptId,
            version: "1.0",
            coordinates: script.coordinates,
            strategy: {
                reaction: script.strategyRow.reaction,
                vector: script.strategyRow.vector,
                targetIdentity: script.strategyRow.targetIdentity,
            },
            blocks: script.blocks.map((b: any) => ({
                name: b.name,
                wordCount: b.wordCount,
                estimatedDuration: Math.round(b.wordCount / 2.5), // seconds
            })),
            hapticCues: cues,
            totalDuration: Math.round(script.content.split(/\s+/).length / 2.5),
            generatedAt: new Date().toISOString(),
        };

        // Save sidecar to script
        await ctx.runMutation(api.factory.generation.updateScriptSidecar, {
            scriptId: args.scriptId,
            sidecar,
        });

        return sidecar;
    },
});

// Query to get a script
import { query } from "../_generated/server";

export const getScript = query({
    args: { scriptId: v.id("factory_scripts") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.scriptId);
    },
});

export const listScripts = query({
    args: { limit: v.optional(v.number()) },
    handler: async (ctx, args) => {
        const scripts = await ctx.db
            .query("factory_scripts")
            .withIndex("by_created")
            .order("desc")
            .collect();
        return args.limit ? scripts.slice(0, args.limit) : scripts;
    },
});

export const updateScriptSidecar = mutation({
    args: {
        scriptId: v.id("factory_scripts"),
        sidecar: v.any(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.scriptId, { sidecar: args.sidecar });
    },
});

export const updateScriptStatus = mutation({
    args: {
        scriptId: v.id("factory_scripts"),
        status: v.string(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.scriptId, { status: args.status });
    },
});

export const deleteScript = mutation({
    args: {
        scriptId: v.id("factory_scripts"),
    },
    handler: async (ctx, args) => {
        await ctx.db.delete(args.scriptId);
    },
});

