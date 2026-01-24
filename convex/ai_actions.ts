"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GoogleAIFileManager } from "@google/generative-ai/server";
import OpenAI from "openai";
import { writeFile, unlink } from "fs/promises";
import path from "path";
import os from "os";
import { Id } from "./_generated/dataModel";

// Utility imports for better code organization
import { withAIRetry } from "./lib/retry";
import { enforceRateLimit, RATE_LIMITS } from "./lib/rateLimit";
import { constructAgentPrompt as buildPrompt, parseAIResponse, getSearchToolDefinition } from "./lib/promptBuilder";
import { generateContent, type AIProvider, type APIKeys, getDefaultModel } from "./aiProviders";
import { EMBEDDING_MODEL } from "./embeddingProvider";

// Helper to construct prompt
// Helper to construct prompt
// Helper to construct prompt
const constructAgentPrompt = (agent: any, userContext: any, taskPrompt: string, systemConfig: any, phase?: string, parentAgent?: any, excludedFileIds?: string[], editedSections?: { [key: number]: string }): { textPrompt: string; fileParts: any[]; promptSections: any[] } => {
    const sections: any[] = [];

    const GLOBAL_CONTEXT = systemConfig.global_mission || "Global Mission Missing";
    sections.push({ title: "Global Mission", content: GLOBAL_CONTEXT, source: "System Config" });

    // Methodology (often appended to mission or handled separately, but let's check if we want it explicit)
    // If methodology is separate in config, we can add it.
    if (systemConfig.methodology) {
        sections.push({ title: "Methodology", content: systemConfig.methodology, source: "System Config" });
    }

    let parentContext = "";
    if (parentAgent) {
        parentContext = `
    === GLOBAL DIRECTOR INSTRUCTIONS (PARENT AGENT) ===
    You are working under the direction of "${parentAgent.name}".
    DIRECTOR'S ROLE: ${parentAgent.role}
    DIRECTOR'S INSTRUCTIONS TO YOU:
    ${parentAgent.system_prompt}
    
    Please adhere to the Director's instructions while applying your own persona.
        `;
        sections.push({ title: "Director Instructions", content: parentContext, source: `Parent: ${parentAgent.name}` });
    }

    const personaContext = `
    === YOUR PERSONA (SYSTEM PROMPT) ===
    ${agent.system_prompt}
    `;
    sections.push({ title: "Agent Persona", content: personaContext, source: `Agent: ${agent.name}` });

    const userContextStr = `
    === USER CONTEXT (SESSION DATA) ===
    ${JSON.stringify(userContext, null, 2)}
    `;
    sections.push({ title: "User Context", content: userContextStr, source: "Session Database" });

    const taskWrapper = systemConfig.task_wrapper || "=== TASK ===\n{{TASK}}";
    const taskContext = taskWrapper.replace("{{TASK}}", taskPrompt);

    sections.push({ title: "Task Instruction", content: taskContext, source: "User/Blueprint + System Config" });

    const outputFormat = systemConfig.output_format || `=== OUTPUT FORMAT ===
    Provide the answer directly. If asking for a list, provide a bulleted list.`;

    sections.push({ title: "Output Formatting", content: outputFormat, source: "System Config" });

    // Apply editedSections if provided (user edits from Audit tab)
    if (editedSections) {
        Object.entries(editedSections).forEach(([indexStr, editedContent]) => {
            const idx = parseInt(indexStr, 10);
            if (sections[idx] && editedContent !== undefined) {
                sections[idx].content = editedContent;
            }
        });
    }

    const textPrompt = sections.map(s => s.content).join("\n\n");

    // Merge files from both parent (global director) and child (block) agents
    // Parent agent files are typically "methodology PDFs" that should be available to all blocks
    // Filter out excluded files based on ID (as string) or name
    const excludedSet = new Set(excludedFileIds || []);

    // Helper to check if a file is excluded - compare both string _id and name
    const isExcluded = (f: any) => {
        const idStr = f._id ? String(f._id) : "";
        return excludedSet.has(idStr) || excludedSet.has(f.name);
    };

    const childFiles = agent.files?.filter((f: any) => !isExcluded(f)).map((f: any) => ({
        fileData: {
            mimeType: f.mime_type,
            fileUri: f.gemini_uri
        }
    })) || [];

    const parentFiles = parentAgent?.files?.filter((f: any) => !isExcluded(f)).map((f: any) => ({
        fileData: {
            mimeType: f.mime_type,
            fileUri: f.gemini_uri
        }
    })) || [];

    // Combine: parent files first (methodology), then child files (specific knowledge)
    const fileParts = [...parentFiles, ...childFiles];

    return { textPrompt, fileParts, promptSections: sections };
};

export const listAvailableModels = action({
    args: {},
    handler: async () => {
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

        // Fetch models via REST API as it's most reliable across SDK versions
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
        if (!response.ok) {
            console.error("Failed to fetch models", await response.text());
            return {
                generation: ["gemini-1.5-flash-8b", "gemini-1.5-flash", "gemini-1.5-pro"],
                embedding: ["text-embedding-004"]
            };
        }

        const data = await response.json();
        const allModels = data.models || [];

        const generation = allModels
            .filter((m: any) => m.supportedGenerationMethods?.includes("generateContent"))
            .map((m: any) => m.name.replace("models/", ""))
            .sort();

        const embedding = allModels
            .filter((m: any) => m.supportedGenerationMethods?.includes("embedContent"))
            .map((m: any) => m.name.replace("models/", ""))
            .sort();

        return {
            generation: generation.length > 0 ? generation : ["gemini-1.5-flash-8b"],
            embedding: embedding.length > 0 ? embedding : ["text-embedding-004"]
        };
    }
});

export const previewAgentRun = action({
    args: {
        agentId: v.id("agents"),
        userContext: v.any(),
        taskPrompt: v.string(),
        phase: v.optional(v.string())
    },
    handler: async (ctx, args): Promise<{
        agentName: string;
        model: string;
        systemPrompt: string;
        files: { name: string; mimeType: string }[];
        finalUserPrompt: string;
    }> => {
        const agent: any = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.agentId });
        if (!agent) throw new Error("Agent not found");

        const { textPrompt, fileParts } = constructAgentPrompt(agent, args.userContext, args.taskPrompt, args.phase);

        return {
            agentName: agent.name,
            model: agent.model || "gemini-1.5-flash-8b",
            systemPrompt: agent.system_prompt,
            files: agent.files?.map((f: any) => ({ name: f.name, mimeType: f.mime_type })) || [],
            finalUserPrompt: textPrompt
        };
    }
});

// MAIN AI ACTION - Multi-Provider Support
export const runAgent = action({
    args: {
        agentId: v.id("agents"),
        userContext: v.any(), // JSON context
        taskPrompt: v.string(),
        phase: v.optional(v.string()), // e.g. "Diagnostics", "Editor"
        generationModel: v.optional(v.string()),
        userId: v.optional(v.string()) // For rate limiting
    },
    handler: async (ctx, args) => {
        // Rate limiting (use agentId as fallback key if no userId)
        const rateLimitKey = `${args.userId || "anonymous"}:ai_generation`;
        enforceRateLimit(rateLimitKey, RATE_LIMITS.AI_GENERATION);

        // 1. Fetch Agent & Linked Files
        const agent: any = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.agentId });
        if (!agent) throw new Error("Agent not found");

        // 2. Determine provider and model (with backward compatibility)
        const provider = (agent.provider || "gemini") as AIProvider;
        const model = agent.providerModel || agent.model || getDefaultModel(provider);

        // 3. Get API keys
        const apiKeys: APIKeys = {
            openai: process.env.OPENAI_API_KEY,
            gemini: process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY,
            anthropic: process.env.ANTHROPIC_API_KEY,
        };

        // 4. Construct Prompt Logic
        const { textPrompt, fileParts } = constructAgentPrompt(agent, args.userContext, args.taskPrompt, args.phase);

        // 5. Generate with retry logic using multi-provider abstraction
        const result = await withAIRetry(async () => {
            // For Gemini, we can pass file parts directly
            // For other providers, we need to include file context differently
            if (provider === "gemini") {
                // Use Gemini directly for file support
                const genAI = new GoogleGenerativeAI(apiKeys.gemini!);
                const geminiModel = genAI.getGenerativeModel({ model });
                return geminiModel.generateContent([
                    ...fileParts,
                    { text: textPrompt }
                ]);
            } else {
                // For OpenAI/Claude, use the provider abstraction (no file parts)
                const response = await generateContent(apiKeys, {
                    provider,
                    model,
                    systemPrompt: agent.system_prompt,
                    userPrompt: textPrompt,
                });
                // Return in compatible format
                return { response: { text: () => response.text } };
            }
        });

        const response = await result.response;
        return response.text();
    },
});


export const processUploadedFile = action({
    args: {
        storageId: v.id("_storage"),
        fileName: v.string(),
        mimeType: v.string(),
    },
    handler: async (ctx, args) => {
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

        const fileManager = new GoogleAIFileManager(apiKey);

        // 1. Get file from Convex Storage
        const blob = await ctx.storage.get(args.storageId);
        if (!blob) throw new Error("File not found in storage");

        // 2. Write to Temp
        const arrayBuffer = await blob.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const tempPath = path.join(os.tmpdir(), args.fileName);

        await writeFile(tempPath, buffer);

        try {
            // 3. Upload to Gemini
            const uploadResponse = await fileManager.uploadFile(tempPath, {
                mimeType: args.mimeType,
                displayName: args.fileName,
            });

            // 4. Return metadata 
            return {
                gemini_uri: uploadResponse.file.uri,
                size: Number(uploadResponse.file.sizeBytes)
            };

        } finally {
            // Cleanup
            await unlink(tempPath).catch(() => { });
        }
    }
});

export const generateBlockContent = action({
    args: {
        sessionId: v.id("sessions"),
        blockId: v.id("scriptBlocks"),
        additionalInstructions: v.optional(v.string())
    },
    handler: async (ctx, args) => {
        // 1. Fetch Session & Blocks
        const data = await ctx.runQuery(api.scripts.getSession, { sessionId: args.sessionId });
        if (!data) throw new Error("Session not found");
        const { session, blocks } = data;
        const targetBlock = blocks.find((b: any) => b._id === args.blockId);
        if (!targetBlock) throw new Error("Block not found");

        // 2. Determine Agent (Block Specific > Orchestrator > Defaults)
        const effectiveAgentId = targetBlock.agentId || session.orchestratorAgentId || session.globalAgentId;

        if (!effectiveAgentId) throw new Error("No Agent assigned to this block (and no Orchestrator selected). Please select an Agent.");

        // 3. Fetch Agent
        const agent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: effectiveAgentId });
        if (!agent) throw new Error("Assigned Agent not found");

        // 4. Construct Narrative / Previous Context (SEQUENTIAL CHAINER)
        const previousBlocks = blocks
            .filter((b: any) => b.orderIndex < targetBlock.orderIndex)
            .map((b: any) => `[Block ${b.orderIndex + 1}]: ${b.generatedText || "(Not generated)"}`)
            .join("\n");

        const narrativeContext = previousBlocks ? `\n\n=== THE SCRIPT SO FAR (Previous Blocks) ===\n${previousBlocks}` : "";

        // Calculated Structural Context
        const totalBlocks = blocks.length;
        const currentBlockIndex = blocks.indexOf(targetBlock);
        const positionContext = `
        === STRUCTURAL POSITION ===
        You are generating Block ${currentBlockIndex + 1} of ${totalBlocks}.
        Your role is to function as part of this assembly line.
        `;

        // 5. Construct Task Prompt
        const masterGoalContext = session.masterGoal ? `
        === THE MASTER MANIFESTO (GOAL) ===
        The User and Orchestrator have defined the following outcome for this entire script:
        "${session.masterGoal}"
        
        EVERY WORD you write must align with this goal.
        ` : "";

        const taskPrompt = `
        ${masterGoalContext}

        ${positionContext}
        
        BLOCK NAME: "Block ${targetBlock.orderIndex + 1}"
        BLOCK DIRECTIVE: "${targetBlock.customDirective || 'Write content for this block based on the flow.'}"
        
        ${narrativeContext}
        
        INSTRUCTIONS:
        1. Analyze the Context (Previous Blocks + Master Goal).
        2. Determine the Logic/reasoning for your section based on your specific knowledge (PDFs) and the flow.
        3. Write the Script Content.
        4. Cite your specific sources if applicable.

        OUTPUT FORMAT:
        Return a valid JSON object:
        {
           "reasoning": "I chose [X] because [PDF] says...",
           "content": "The actual script text..."
        }
        
        CUSTOM INSTRUCTIONS FROM USER:
        "${args.additionalInstructions || "None"}"
        `;

        // 6. Run AI
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");
        const genAI = new GoogleGenerativeAI(apiKey);
        const modelId = agent.model || "gemini-1.5-flash-8b";
        const model = genAI.getGenerativeModel({ model: modelId });

        // Fetch Parent (Orchestrator) if this block has a specific agent that is DIFFERENT from the orchestrator
        let parentAgent = null;
        if (session.orchestratorAgentId && effectiveAgentId !== session.orchestratorAgentId) {
            parentAgent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: session.orchestratorAgentId });
        }

        // Fetch Config
        const configArray = await ctx.runQuery(api.config.getAllConfig);
        const systemConfig: any = {};
        configArray.forEach((c: any) => systemConfig[c.key] = c.value);

        const { textPrompt, fileParts } = constructAgentPrompt(agent, session.globalContext, taskPrompt, systemConfig, "Execution", parentAgent);

        const result = await model.generateContent([
            ...fileParts,
            { text: textPrompt }
        ]);
        const responseText = result.response.text();

        // Parse JSON
        let finalContent = responseText;
        let reasoning = "";

        try {
            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                finalContent = parsed.content || parsed.script || responseText;
                reasoning = parsed.reasoning || "Reasoning not explicit.";
            } else {
                console.log("No JSON found in response");
            }
        } catch (e) {
            console.log("Failed to parse JSON, using raw text");
        }

        // 7. Update Block
        await ctx.runMutation(api.scripts.updateBlockStatus, {
            blockId: args.blockId,
            status: "COMPLETED",
            generatedText: finalContent,
            reasoning: reasoning
        });

        return finalContent;
    }
});

export const previewBlockPrompt = action({
    args: {
        sessionId: v.id("sessions"),
        blockId: v.id("scriptBlocks"),
        additionalInstructions: v.optional(v.string())
    },
    handler: async (ctx, args): Promise<any> => {
        // 1. Fetch Session & Blocks
        const data: any = await ctx.runQuery(api.scripts.getSession, { sessionId: args.sessionId });
        if (!data) throw new Error("Session not found");
        const { session, blocks } = data;
        const targetBlock = blocks.find((b: any) => b._id === args.blockId);
        if (!targetBlock) throw new Error("Block not found");

        // 2. Determine Agent (Block Specific > Orchestrator > Defaults)
        const effectiveAgentId: Id<"agents"> | undefined = targetBlock.agentId || session.orchestratorAgentId || session.globalAgentId;
        if (!effectiveAgentId) throw new Error("No Agent assigned to this block (and no Orchestrator selected). Please select an Agent.");

        // 3. Fetch Agent
        const agent: any = await ctx.runQuery(api.ai.getAgentDetails, { agentId: effectiveAgentId });
        if (!agent) throw new Error("Assigned Agent not found");

        // 4. Construct Narrative / Previous Context
        const previousBlocks = blocks
            .filter((b: any) => b.orderIndex < targetBlock.orderIndex)
            .map((b: any) => `[Block ${b.orderIndex + 1}]: ${b.generatedText || "(Not generated)"}`)
            .join("\n");

        const narrativeContext = previousBlocks ? `\n\n=== THE SCRIPT SO FAR (Previous Blocks) ===\n${previousBlocks}` : "";

        // Calculated Structural Context
        const totalBlocks = blocks.length;
        const currentBlockIndex = blocks.indexOf(targetBlock);
        const positionContext = `
        === STRUCTURAL POSITION ===
        You are generating Block ${currentBlockIndex + 1} of ${totalBlocks}.
        Your role is to function as part of this assembly line.
        `;

        // 5. Construct Task Prompt
        const masterGoalContext = session.masterGoal ? `
        === THE MASTER MANIFESTO (GOAL) ===
        The User and Orchestrator have defined the following outcome for this entire script:
        "${session.masterGoal}"
        
        EVERY WORD you write must align with this goal.
        ` : "";

        const taskPrompt = `
        ${masterGoalContext}

        ${positionContext}
        
        BLOCK NAME: "Block ${targetBlock.orderIndex + 1}"
        BLOCK DIRECTIVE: "${targetBlock.customDirective || 'Write content for this block based on the flow.'}"
        
        ${narrativeContext}
        
        INSTRUCTIONS:
        - Generate the script content for this specific block (Block ${targetBlock.orderIndex + 1}).
        - Strictly follow the directive.
        - Use the provided User Context variables (sensation, persona, etc.) to fill in the variables in your mind or explicitly if requested.
        - Output ONLY the script text for this block. Do not output the directive or meta-talk.
        
        CUSTOM INSTRUCTIONS FROM USER:
        "${args.additionalInstructions || "None"}"
        `;

        // Fetch Parent (Orchestrator) if this block has a specific agent that is DIFFERENT from the orchestrator
        let parentAgent = null;
        if (session.orchestratorAgentId && effectiveAgentId !== session.orchestratorAgentId) {
            parentAgent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: session.orchestratorAgentId });
        }

        // Fetch Config
        const configArray = await ctx.runQuery(api.config.getAllConfig);
        const systemConfig: any = {};
        configArray.forEach((c: any) => systemConfig[c.key] = c.value);

        const { textPrompt, fileParts } = constructAgentPrompt(agent, session.globalContext, taskPrompt, systemConfig, "Execution", parentAgent);

        return {
            agentName: agent.name,
            model: agent.model || "gemini-1.5-flash-8b",
            systemPrompt: agent.system_prompt,

            // Structured Breakdown for UX
            context: {
                masterGoal: session.masterGoal,
                previousBlocksSummary: narrativeContext.length > 0 ? "Included" : "None",
                vectorContext: "Not active for this block (no RAG step)", // Can enhance later
                userVariables: session.globalContext
            },

            finalPrompt: textPrompt,

            files: agent.files?.map((f: any) => ({ name: f.name, mimeType: f.mime_type })) || [],
            parentAgent: parentAgent ? { name: parentAgent.name, prompt: parentAgent.system_prompt } : null
        };
    }
});

export const generateStrategy = action({
    args: {
        agentId: v.id("agents"),
        userContext: v.any(),
        embeddingModel: v.optional(v.string()),
        mode: v.optional(v.string()) // "DIRECTOR" or "ASSEMBLY"
    },
    handler: async (ctx, args) => {
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

        // 1. Fetch Agent
        const agent: any = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.agentId });
        if (!agent) throw new Error("Agent not found");

        const genAI = new GoogleGenerativeAI(apiKey);

        // 2. Perform Vector Search based on Context
        const ctxString = `${args.userContext.arena} ${args.userContext.energy} ${args.userContext.profile?.currentIdentity || ""} ${args.userContext.physics?.theme || ""}`;
        const embedModelName = args.embeddingModel || "text-embedding-004";
        const embedModel = genAI.getGenerativeModel({ model: embedModelName });
        const embedResult = await embedModel.embedContent(ctxString);

        const searchResults = await ctx.vectorSearch("chunks", "by_embedding", {
            vector: embedResult.embedding.values,
            limit: 8
        });

        const chunkIds = searchResults.map(r => r._id);
        const chunks: any[] = await ctx.runQuery(internal.vectors.getChunks, { ids: chunkIds });
        const knowledgeBase = chunks.map((c, i) => `[Source ${i + 1}]: ${c.text}`).join("\n\n");

        // 3. Construct Blueprint Prompt
        const isDirectorMode = args.mode === "DIRECTOR";

        const prompt = `
        === MISSION: ARCHITECTING THE BLUEPRINT ===
        You are the 'Director' of this experience.
        Your goal is to design a transformational session for the user based on their context.

        === USER CONTEXT ===
        Arena: ${args.userContext.arena}
        Energy: ${args.userContext.energy}
        Current Identity: ${args.userContext.profile?.currentIdentity || "Unknown"}
        Target Identity: ${args.userContext.profile?.targetIdentity || "Unknown"}
        Tactic: ${args.userContext.profile?.winningForce || "Unknown"}

        === KNOWLEDGE BASE (YOUR EXPERTISE) ===
        ${knowledgeBase}

        === YOUR PERSONA ===
        ${agent.system_prompt}

        === INSTRUCTIONS ===
        1. Analyze the User Context and Knowledge Base.
        2. Define a "Master Manifesto" (The Core Strategy Sentence).
        ${isDirectorMode
                ? `3. Since we are in DIRECTOR MODE, create a Blueprint with EXACTLY ONE block called "Complete Script".
                - This block will handle the entire generation in one go.
                - The outcome should be "Full Transformation from Context A to Context B".
                - Duration: "Full Session".`
                : `3. Design a Step-by-Step Block Structure (The Assembly Line) to achieve this shift.
                - Determine the optimal number of blocks (usually 3-5).
                - Define the specific goal/outcome for each block.
                - Give each block a creative name.`
            }

        OUTPUT FORMAT:
        Return a valid JSON object ONLY:
        {
          "manifesto": "The single strategy sentence...",
          "reasoning": "Why you designed this structure...",
          "blocks": [
            {
              "name": "Creative Name",
              "outcome": "Specific emotional/physiological goal...",
              "duration": "e.g. 2 mins"
            }
          ]
        }
        `;

        // 4. Generate
        const modelId = agent.model || "gemini-1.5-flash-8b";
        const model = genAI.getGenerativeModel({ model: modelId, generationConfig: { responseMimeType: "application/json" } });

        // Fetch Config
        const configArray = await ctx.runQuery(api.config.getAllConfig);
        const systemConfig: any = {};
        configArray.forEach((c: any) => systemConfig[c.key] = c.value);

        const { fileParts } = constructAgentPrompt(agent, args.userContext, "", systemConfig, "Strategy");

        const result = await model.generateContent([
            ...fileParts,
            { text: prompt }
        ]);

        return result.response.text();
    }
});

export const searchVectors = action({
    args: {
        query: v.string(),
        limit: v.optional(v.number()),
        fileIds: v.optional(v.array(v.id("files"))) // Optional filter by specific files
    },
    handler: async (ctx, args) => {
        // Use OpenAI for embeddings (consistent with ingestion)
        const openaiKey = process.env.OPENAI_API_KEY;
        if (!openaiKey) throw new Error("Missing OPENAI_API_KEY for embeddings");

        const openai = new OpenAI({ apiKey: openaiKey });

        // 1. Embed Query using OpenAI
        const embeddingResponse = await openai.embeddings.create({
            model: EMBEDDING_MODEL,
            input: args.query,
        });
        const embedding = embeddingResponse.data[0].embedding;

        // 2. Search with optional file filtering
        const searchResults = await ctx.vectorSearch("chunks", "by_embedding", {
            vector: embedding,
            limit: args.limit || 5
        });

        // 3. Fetch Data
        const chunkIds = searchResults.map(r => r._id);
        const chunks: any[] = await ctx.runQuery(internal.vectors.getChunks, { ids: chunkIds });

        // 4. Apply file filter if specified (post-filter since Convex vector search filter is limited)
        let filteredChunks = chunks;
        if (args.fileIds && args.fileIds.length > 0) {
            const fileIdSet = new Set(args.fileIds.map(id => id.toString()));
            filteredChunks = chunks.filter(c => fileIdSet.has(c.fileId?.toString()));
        }

        // Merge scores with filtered results
        return filteredChunks.map((c) => {
            const searchResult = searchResults.find(r => r._id.toString() === c._id?.toString());
            return {
                ...c,
                score: searchResult?._score
            };
        });
    }
});


export const generateBatchVariations = action({
    args: {
        sessionId: v.id("sessions"),
        blueprint: v.any(), // { blocks: [], manifesto: "" }
        variationCount: v.optional(v.number()),
        configOverrides: v.optional(v.any()),
        excludedFileIds: v.optional(v.array(v.string())), // Files to exclude from AI request
        editedSections: v.optional(v.any()), // Custom prompt section overrides { index: content }
        skipRag: v.optional(v.boolean()) // When true, skip RAG tools and use full PDF caching for cost savings
    },
    handler: async (ctx, args): Promise<{ success: boolean; count?: number; error?: string; message?: string; generationRunId?: Id<"generationRuns"> }> => {
        const checkSession = await ctx.runQuery(api.sessions.getSession, { id: args.sessionId });
        if (checkSession?.status === "COMPLETED") {
            console.log("Duplicate generation request ignored (already COMPLETED).");
            return { success: false, message: "Duplicate execution prevented." };
        }

        await ctx.runMutation(api.sessions.addSessionLog, { sessionId: args.sessionId, message: "Initializing Batch Generation Protocol..." });

        const count = args.variationCount || 3;
        const variations = ["A", "B", "C"].slice(0, count);

        // Fetch Config
        const configArray = await ctx.runQuery(api.config.getAllConfig);
        const systemConfig: any = {};
        configArray.forEach((c: any) => systemConfig[c.key] = c.value);

        // Apply Overrides
        if (args.configOverrides) {
            Object.assign(systemConfig, args.configOverrides);
        }

        // 1. Fetch Session Data
        const sessionData: any = await ctx.runQuery(api.sessions.getSession, { id: args.sessionId });
        if (!sessionData) throw new Error("Session not found");

        const { globalContext, orchestratorAgentId } = sessionData;
        const { blocks, manifesto } = args.blueprint;

        if (!blocks || blocks.length === 0) throw new Error("Blueprint has no blocks.");

        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");
        const genAI = new GoogleGenerativeAI(apiKey);

        // =============================================
        // VERSIONING: Create Generation Run
        // =============================================
        // Compile a "frozen" prompt for version history (first block as representative)
        const firstBlock = blocks[0];
        const firstAgentId = firstBlock.agentId || orchestratorAgentId;
        const firstAgent: any = firstAgentId ? await ctx.runQuery(api.ai.getAgentDetails, { agentId: firstAgentId }) : null;

        let frozenPrompt = "Prompt compilation unavailable";
        if (firstAgent) {
            const blueprintSummary = blocks.map((b: any, index: number) =>
                `Block ${index + 1}: ${b.name} (Goal: ${b.outcome})`
            ).join("\n");

            let taskPromptRaw = systemConfig.batch_task_template || "";
            const taskPrompt = taskPromptRaw
                .replace(/{{VARIATION_LABEL}}/g, "A")
                .replace(/{{BLOCK_INDEX}}/g, "1")
                .replace(/{{TOTAL_BLOCKS}}/g, blocks.length.toString())
                .replace(/{{BLOCK_NAME}}/g, firstBlock.name)
                .replace(/{{BLOCK_GOAL}}/g, firstBlock.outcome)
                .replace(/{{BLOCK_DIRECTIVE}}/g, firstBlock.customDirective || "Follow the goal.")
                .replace(/{{PRIOR_NARRATIVE}}/g, "(Opening block)")
                .replace(/{{MASTER_STRATEGY}}/g, manifesto || sessionData.masterGoal)
                .replace(/{{BLUEPRINT_SUMMARY}}/g, blueprintSummary);

            const { textPrompt } = constructAgentPrompt(firstAgent, globalContext, taskPrompt, systemConfig, "Variation A", null, args.excludedFileIds, args.editedSections);
            frozenPrompt = textPrompt;
        }

        // Create immutable generation run record
        const generationRunId: Id<"generationRuns"> = await ctx.runMutation(internal.generationRuns.createRun, {
            sessionId: args.sessionId,
            frozenPrompt,
            frozenConfig: {
                excludedFileIds: args.excludedFileIds || [],
                editedSections: args.editedSections,
                configOverrides: args.configOverrides,
            },
            frozenBlueprint: args.blueprint,
            variationCount: count,
        });

        await ctx.runMutation(api.sessions.addSessionLog, { sessionId: args.sessionId, message: `Created Generation Run: ${generationRunId}` });

        // Update run status to RUNNING
        await ctx.runMutation(internal.generationRuns.updateRunStatus, {
            runId: generationRunId,
            status: "RUNNING",
        });

        // =============================================
        // CONTEXT CACHING: Collect and cache all files upfront
        // =============================================
        // Collect all unique file URIs from all agents that will be used
        const allFileUris: Set<string> = new Set();
        const excludedSet = new Set(args.excludedFileIds || []);
        const isFileExcluded = (f: any) => {
            const idStr = f._id ? String(f._id) : "";
            return excludedSet.has(idStr) || excludedSet.has(f.name);
        };

        // Collect from orchestrator agent
        if (orchestratorAgentId) {
            const orchestrator: any = await ctx.runQuery(api.ai.getAgentDetails, { agentId: orchestratorAgentId });
            orchestrator?.files?.filter((f: any) => !isFileExcluded(f) && f.gemini_uri)
                .forEach((f: any) => allFileUris.add(f.gemini_uri));
        }

        // Collect from all block agents
        for (const block of blocks) {
            const blockAgentId = block.agentId || orchestratorAgentId;
            if (blockAgentId) {
                const blockAgent: any = await ctx.runQuery(api.ai.getAgentDetails, { agentId: blockAgentId });
                blockAgent?.files?.filter((f: any) => !isFileExcluded(f) && f.gemini_uri)
                    .forEach((f: any) => allFileUris.add(f.gemini_uri));
            }
        }

        // Create cache if we have files
        let cachedContentName: string | undefined;
        const modelId = firstAgent?.model || "gemini-1.5-flash-8b";

        if (allFileUris.size > 0) {
            try {
                await ctx.runMutation(api.sessions.addSessionLog, {
                    sessionId: args.sessionId,
                    message: `[CACHE] Creating context cache for ${allFileUris.size} files...`
                });

                const cacheResult = await ctx.runAction(api.cacheManager.getOrCreateContextCache, {
                    fileUris: Array.from(allFileUris),
                    modelName: modelId,
                    ttlSeconds: 28800 // 8 hours
                });

                cachedContentName = cacheResult.cacheName;
                await ctx.runMutation(api.sessions.addSessionLog, {
                    sessionId: args.sessionId,
                    message: `[CACHE] ${cacheResult.isNew ? "Created new" : "Reusing existing"} cache: ${cacheResult.tokenCount || "?"} tokens cached`
                });
            } catch (cacheError: any) {
                console.error("[CACHE] Failed to create cache, falling back to non-cached:", cacheError.message);
                await ctx.runMutation(api.sessions.addSessionLog, {
                    sessionId: args.sessionId,
                    message: `[CACHE] Cache failed, using direct upload (${cacheError.message})`
                });
            }
        }

        // Token usage accumulators for final summary
        let totalInputTokens = 0;
        let totalOutputTokens = 0;
        let totalCachedTokens = 0;

        try {
            const variationPromises = variations.map(async (variationLabel) => {
                console.log(`Starting Variation ${variationLabel}...`);
                await ctx.runMutation(api.sessions.addSessionLog, { sessionId: args.sessionId, message: `Starting Variation stream ${variationLabel}...` });

                let chainContext = "";
                const createdBlocksPayload: any[] = [];

                for (let i = 0; i < blocks.length; i++) {
                    const blockDef = blocks[i];
                    const blockOrder = i + 1;

                    await ctx.runMutation(api.sessions.addSessionLog, { sessionId: args.sessionId, message: `[Var ${variationLabel}] Processing Block ${blockOrder}: ${blockDef.name}...` });

                    // Determine Agent
                    const agentId = blockDef.agentId || orchestratorAgentId;
                    if (!agentId) throw new Error(`No agent for block ${blockOrder}`);

                    const agent: any = await ctx.runQuery(api.ai.getAgentDetails, { agentId });
                    const modelId = agent.model || "gemini-1.5-flash-8b";

                    // Calculate Blueprint Summary
                    const blueprintSummary = blocks.map((b: any, index: number) =>
                        `Block ${index + 1}: ${b.name} (Goal: ${b.outcome})`
                    ).join("\n");

                    // Construct Prompt from Template
                    let taskPrompt = systemConfig.batch_task_template || "";
                    taskPrompt = taskPrompt
                        .replace(/{{VARIATION_LABEL}}/g, variationLabel)
                        .replace(/{{BLOCK_INDEX}}/g, blockOrder.toString())
                        .replace(/{{TOTAL_BLOCKS}}/g, blocks.length.toString())
                        .replace(/{{BLOCK_NAME}}/g, blockDef.name)
                        .replace(/{{BLOCK_GOAL}}/g, blockDef.outcome)
                        .replace(/{{BLOCK_DIRECTIVE}}/g, blockDef.customDirective || "Follow the goal.")
                        .replace(/{{PRIOR_NARRATIVE}}/g, chainContext || "(No prior content - this is the opening)")
                        .replace(/{{MASTER_STRATEGY}}/g, manifesto || sessionData.masterGoal)
                        .replace(/{{BLUEPRINT_SUMMARY}}/g, blueprintSummary);

                    // Fetch Parent
                    let parentAgent = null;
                    if (orchestratorAgentId && agentId !== orchestratorAgentId) {
                        parentAgent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: orchestratorAgentId });
                    }

                    const { textPrompt, fileParts } = constructAgentPrompt(agent, globalContext, taskPrompt, systemConfig, `Variation ${variationLabel}`, parentAgent, args.excludedFileIds, args.editedSections);

                    // LOG: Show the FULL prompt being sent (with file names)
                    const fileNamesAttached = fileParts.length > 0
                        ? fileParts.map((fp: any) => {
                            const uri = fp.fileData?.fileUri || "unknown";
                            // Extract filename from URI (last part after /)
                            const parts = uri.split('/');
                            return parts[parts.length - 1] || uri;
                        }).join(", ")
                        : "(No files attached)";

                    // Debug log for excluded files
                    const excludedCount = args.excludedFileIds?.length || 0;
                    const totalAgentFiles = (agent.files?.length || 0) + (parentAgent?.files?.length || 0);

                    // Log FULL prompt without truncation
                    await ctx.runMutation(api.sessions.addSessionLog, {
                        sessionId: args.sessionId,
                        message: `[Var ${variationLabel}] 📋 MASTER PROMPT (${textPrompt.length} chars):\n${"=".repeat(60)}\n${textPrompt}\n${"=".repeat(60)}\n📎 FILES: ${fileParts.length}/${totalAgentFiles} attached (${excludedCount} excluded)\n📎 ATTACHED: ${fileNamesAttached}`
                    });


                    // Generate with Tool Loop (Max 3 turns)
                    // Use Chat API for proper multi-turn function calling

                    // AUDIT TRAIL: Track sources retrieved during this block
                    const blockSources: any[] = [];

                    // Capture file context as sources - ONLY NON-EXCLUDED FILES
                    const excludedSet = new Set(args.excludedFileIds || []);
                    const isExcluded = (f: any) => {
                        const idStr = f._id ? String(f._id) : "";
                        return excludedSet.has(idStr) || excludedSet.has(f.name);
                    };

                    const agentFiles = agent.files || [];
                    const parentFiles = parentAgent?.files || [];
                    [...parentFiles, ...agentFiles]
                        .filter((f: any) => !isExcluded(f)) // Only include non-excluded files
                        .forEach((f: any) => {
                            blockSources.push({
                                type: "FILE",
                                fileName: f.name,
                                chunkText: `[Full file attached: ${f.name}]`,
                            });
                        });

                    // =============================================
                    // SKIP RAG MODE vs RAG MODE
                    // =============================================
                    const useSkipRag = args.skipRag !== false; // Default to true for cost savings

                    let finalResponseText = "";
                    let toolTrace = "";

                    if (useSkipRag) {
                        // SKIP RAG MODE: Use caching, no tools
                        // This gives 80-90% cost reduction
                        const model = genAI.getGenerativeModel({ model: modelId });

                        // Build content - use cache if available
                        const contents: any[] = [];
                        if (cachedContentName) {
                            contents.push({ role: "user", parts: [{ text: textPrompt }] });
                        } else {
                            contents.push({ role: "user", parts: [...fileParts, { text: textPrompt }] });
                        }

                        await ctx.runMutation(api.sessions.addSessionLog, {
                            sessionId: args.sessionId,
                            message: `[Var ${variationLabel}] Generating (Skip RAG mode${cachedContentName ? ' + CACHED' : ''})...`
                        });

                        const generateConfig: any = { contents };
                        if (cachedContentName) {
                            generateConfig.cachedContent = cachedContentName;
                        }

                        const result = await model.generateContent(generateConfig);
                        const response = result.response;

                        // TOKEN INSTRUMENTATION - data directly from Gemini API
                        const usage = response.usageMetadata;
                        if (usage) {
                            const cachedTokens = (usage as any).cachedContentTokenCount || 0;
                            // Accumulate for final summary
                            totalInputTokens += usage.promptTokenCount || 0;
                            totalOutputTokens += usage.candidatesTokenCount || 0;
                            totalCachedTokens += cachedTokens;

                            await ctx.runMutation(api.sessions.addSessionLog, {
                                sessionId: args.sessionId,
                                message: `[TOKENS] In: ${usage.promptTokenCount} | Out: ${usage.candidatesTokenCount} | Cached: ${cachedTokens} | Total: ${usage.totalTokenCount}`
                            });
                        }

                        finalResponseText = response.text();
                        toolTrace = "[Skip RAG Mode - Direct PDF context]";

                    } else {
                        // RAG MODE: Use tools, no caching (Gemini limitation)
                        const tools = [{
                            functionDeclarations: [{
                                name: "search_knowledge_base",
                                description: `MANDATORY: Search the proprietary knowledge base before generating ANY content.`,
                                parameters: {
                                    type: "OBJECT" as any,
                                    properties: {
                                        query: { type: "STRING" as any, description: "The search query." }
                                    },
                                    required: ["query"]
                                }
                            }]
                        }];

                        const model = genAI.getGenerativeModel({ model: modelId, tools: tools });
                        const contents: any[] = [];
                        contents.push({ role: "user", parts: [...fileParts, { text: textPrompt }] });

                        // Turn Loop for tool calls
                        for (let turn = 0; turn < 3; turn++) {
                            await ctx.runMutation(api.sessions.addSessionLog, {
                                sessionId: args.sessionId,
                                message: `[Var ${variationLabel}] Neural processing (Turn ${turn + 1})...`
                            });

                            const result = await model.generateContent({ contents });
                            const response = result.response;

                            // TOKEN INSTRUMENTATION - data directly from Gemini API
                            const usage = response.usageMetadata;
                            if (usage) {
                                const cachedTokens = (usage as any).cachedContentTokenCount || 0;
                                // Accumulate for final summary
                                totalInputTokens += usage.promptTokenCount || 0;
                                totalOutputTokens += usage.candidatesTokenCount || 0;
                                totalCachedTokens += cachedTokens;

                                await ctx.runMutation(api.sessions.addSessionLog, {
                                    sessionId: args.sessionId,
                                    message: `[TOKENS] In: ${usage.promptTokenCount} | Out: ${usage.candidatesTokenCount} | Cached: ${cachedTokens} | Total: ${usage.totalTokenCount}`
                                });
                            }

                            const calls = response.functionCalls();

                            if (calls && calls.length > 0) {
                                const call = calls[0];
                                if (call.name === "search_knowledge_base") {
                                    const query = (call.args as any).query;
                                    toolTrace += `[Turn ${turn}] Searched: "${query}"\n`;
                                    await ctx.runMutation(api.sessions.addSessionLog, {
                                        sessionId: args.sessionId,
                                        message: `[Var ${variationLabel}] Agent invoking Tool: Search("${query}")...`
                                    });

                                    // Perform Search
                                    const embedModel = genAI.getGenerativeModel({ model: "text-embedding-004" });
                                    const embedResult = await embedModel.embedContent(query);
                                    const searchResults = await ctx.vectorSearch("chunks", "by_embedding", {
                                        vector: embedResult.embedding.values,
                                        limit: 5
                                    });
                                    const chunkIds = searchResults.map(r => r._id);
                                    const chunks: any[] = await ctx.runQuery(internal.vectors.getChunks, { ids: chunkIds });
                                    const knowledgeResponse = chunks.map(c => c.text).join("\n\n");

                                    // Add to sources
                                    chunks.forEach((chunk, idx) => {
                                        blockSources.push({
                                            type: "RAG",
                                            query: query,
                                            fileName: "Knowledge Base",
                                            chunkText: chunk.text.substring(0, 500),
                                            score: searchResults[idx]._score,
                                        });
                                    });

                                    // Continue conversation
                                    contents.push({
                                        role: "model",
                                        parts: [{ functionCall: { name: call.name, args: call.args } }]
                                    });
                                    contents.push({
                                        role: "user",
                                        parts: [{
                                            functionResponse: {
                                                name: "search_knowledge_base",
                                                response: { content: knowledgeResponse }
                                            }
                                        }]
                                    });
                                }
                            } else {
                                finalResponseText = response.text();
                                break;
                            }
                        }

                        if (!finalResponseText) finalResponseText = "Agent failed to generate text after tool loop.";
                    }

                    await ctx.runMutation(api.sessions.addSessionLog, { sessionId: args.sessionId, message: `[Var ${variationLabel}] Parsing neural response...` });

                    // Parse - extract content, reasoning, and citations
                    let content = finalResponseText;
                    let reasoning = toolTrace; // Start with tool trace
                    let aiCitations: any[] = [];

                    try {
                        const jsonMatch = finalResponseText.match(/\{[\s\S]*\}/);
                        if (jsonMatch) {
                            const parsed = JSON.parse(jsonMatch[0]);
                            content = parsed.content || parsed.script || finalResponseText;
                            reasoning = parsed.reasoning || toolTrace;

                            // Extract AI-provided citations if present
                            if (parsed.citations && Array.isArray(parsed.citations)) {
                                aiCitations = parsed.citations;
                                // Merge AI citations into sources
                                aiCitations.forEach((cit: any) => {
                                    blockSources.push({
                                        type: "CITATION",
                                        fileName: cit.source || "AI Reference",
                                        chunkText: cit.excerpt || cit.text || "",
                                        citation: cit.usage || cit.how_used || "",
                                    });
                                });
                            }
                        }
                    } catch (e) { console.log("JSON parse fail", e); }

                    // Update Chain Context
                    chainContext += `\n\n[Block ${blockOrder}]: ${content}`;

                    // Payload - Include generationRunId for version tracking + AUDIT TRAIL
                    createdBlocksPayload.push({
                        sessionId: args.sessionId,
                        generationRunId, // Link to version history
                        name: blockDef.name,
                        expectedOutcome: blockDef.outcome,
                        orderIndex: i,
                        variationId: variationLabel,
                        variationLabel: `Option ${variationLabel}`,
                        customDirective: blockDef.customDirective || "",
                        generatedText: content,
                        reasoning: reasoning,
                        status: "COMPLETED",
                        agentId: agentId,
                        isLocked: false,
                        templateId: undefined, // Explicitly undefined if not using templates
                        // AUDIT TRAIL FIELDS
                        sources: blockSources,
                        promptSnapshot: textPrompt.substring(0, 8000), // Truncate to avoid storage bloat
                    });
                }
                return createdBlocksPayload;
            });

            // 3. Wait for all variations
            await ctx.runMutation(api.sessions.addSessionLog, { sessionId: args.sessionId, message: "Awaiting parallel processing streams..." });
            const nestedResults: any[][] = await Promise.all(variationPromises);
            const allNewBlocks: any[] = nestedResults.flat();

            await ctx.runMutation(api.sessions.addSessionLog, { sessionId: args.sessionId, message: "Persisting blocks to database..." });

            // 4. Save to DB
            for (const block of allNewBlocks) {
                await ctx.runMutation(api.scripts.createBlockRaw, block);
            }

            // =============================================
            // FINAL TOKEN USAGE SUMMARY - from Gemini API
            // =============================================
            const inputCost = (totalInputTokens / 1_000_000) * 3.50; // $3.50 per 1M input tokens
            const outputCost = (totalOutputTokens / 1_000_000) * 10.50; // $10.50 per 1M output tokens
            const cachedSavings = (totalCachedTokens / 1_000_000) * 2.625; // 75% discount on cached
            const totalCost = inputCost + outputCost - cachedSavings;

            await ctx.runMutation(api.sessions.addSessionLog, {
                sessionId: args.sessionId,
                message: `\n═══════════════════════════════════════\n📊 GENERATION COMPLETE - TOKEN SUMMARY\n═══════════════════════════════════════\n📥 Input Tokens: ${totalInputTokens.toLocaleString()}\n📤 Output Tokens: ${totalOutputTokens.toLocaleString()}\n💾 Cached Tokens: ${totalCachedTokens.toLocaleString()}\n💰 Estimated Cost: $${totalCost.toFixed(4)}\n   (Input: $${inputCost.toFixed(4)} | Output: $${outputCost.toFixed(4)} | Saved: $${cachedSavings.toFixed(4)})\n═══════════════════════════════════════`
            });

            await ctx.runMutation(api.sessions.addSessionLog, { sessionId: args.sessionId, message: "Mission Execution Successful." });

            // =============================================
            // VERSIONING: Mark run as completed with token usage
            // =============================================
            await ctx.runMutation(internal.generationRuns.updateRunStatus, {
                runId: generationRunId,
                status: "COMPLETED",
                completedAt: Date.now(),
                tokenUsage: {
                    inputTokens: totalInputTokens,
                    outputTokens: totalOutputTokens,
                    cachedTokens: totalCachedTokens,
                    estimatedCost: totalCost,
                    model: modelId || "gemini-pro-latest",
                },
            });

            // Clear the audit snapshot (user starts fresh for next run)
            await ctx.runMutation(internal.auditSnapshots.deleteSnapshot, {
                sessionId: args.sessionId,
            });

            await ctx.runMutation(api.sessions.markSessionComplete, { sessionId: args.sessionId });

            return { success: true, count: allNewBlocks.length, generationRunId };
        } catch (e: any) {
            console.error("Failure in Generation Prompt", e);
            await ctx.runMutation(api.sessions.addSessionLog, { sessionId: args.sessionId, message: `CRITICAL FAILURE: ${e.message}` });

            // Mark run as failed
            await ctx.runMutation(internal.generationRuns.updateRunStatus, {
                runId: generationRunId,
                status: "FAILED",
                completedAt: Date.now(),
            });

            // Mark session complete anyway so user can retry
            await ctx.runMutation(api.sessions.markSessionComplete, { sessionId: args.sessionId });
            return { success: false, error: e.message, generationRunId };
        }
    }
});

export const compilePreviewPrompt = action({
    args: {
        agentId: v.id("agents"),
        userContext: v.any(),
        blockName: v.string(),
        blockOutcome: v.string(),
        blockDirective: v.string(),
        masterGoal: v.string(),
        orchestratorAgentId: v.optional(v.id("agents"))
    },
    handler: async (ctx, args) => {
        // 1. Fetch Agent
        const agent: any = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.agentId });
        if (!agent) throw new Error("Agent not found");

        const masterGoalContext = args.masterGoal ? `
        === THE MASTER MANIFESTO (GOAL) ===
        The User and Orchestrator have defined the following outcome for this entire script:
        "${args.masterGoal}"
        
        EVERY WORD you write must align with this goal.
        ` : "";

        const taskPrompt = `
        ${masterGoalContext}
        
        === STRUCTURAL POSITION ===
        You are simulating a block generation in the "Factory Flow".
        
        BLOCK NAME: "${args.blockName}"
        GOAL: "${args.blockOutcome}"
        
        DIRECTIVE: "${args.blockDirective}"
        
        INSTRUCTIONS:
        - Generate the script content for this specific block.
        - Strictly follow the directive.
        - Use the provided User Context variables (sensation, persona, etc.) to fill in the variables in your mind or explicitly if requested.
        - Output ONLY the script text for this block.
        `;

        // Fetch Parent (Orchestrator) if this block has a specific agent that is DIFFERENT from the orchestrator
        let parentAgent = null;
        if (args.orchestratorAgentId && args.agentId !== args.orchestratorAgentId) {
            parentAgent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.orchestratorAgentId });
        }

        // Fetch Config
        const configArray = await ctx.runQuery(api.config.getAllConfig);
        const systemConfig: any = {};
        configArray.forEach((c: any) => systemConfig[c.key] = c.value);

        const { textPrompt } = constructAgentPrompt(agent, args.userContext, taskPrompt, systemConfig, "Preview", parentAgent);

        return {
            agentName: agent.name,
            systemPrompt: agent.system_prompt,
            finalUserPrompt: textPrompt
        };
    }
});

export const previewBatchConstruct = action({
    args: {
        sessionId: v.id("sessions"),
        blueprint: v.any(), // { blocks: [], manifesto: "" }
        mode: v.optional(v.string()), // "DIRECTOR" or "ASSEMBLY"
        configOverrides: v.optional(v.any()),
        skipProbe: v.optional(v.boolean())
    },
    handler: async (ctx, args) => {
        console.log(`[PreviewBatch] Called with mode=${args.mode}, skipProbe=${args.skipProbe}`);

        // Fetch Config
        const configArray = await ctx.runQuery(api.config.getAllConfig);
        const systemConfig: any = {};
        configArray.forEach((c: any) => systemConfig[c.key] = c.value);

        // Apply Overrides
        if (args.configOverrides) {
            Object.assign(systemConfig, args.configOverrides);
        }

        // 1. Fetch Session Data
        const sessionData: any = await ctx.runQuery(api.sessions.getSession, { id: args.sessionId });
        if (!sessionData) throw new Error("Session not found");

        const { globalContext, orchestratorAgentId } = sessionData;
        if (!args.blueprint) return { fullPrompt: "No blueprint provided." };
        const { blocks, manifesto } = args.blueprint;

        if (!blocks || blocks.length === 0) return { fullPrompt: "No blocks defined in blueprint." };

        // 2. Select the "Representative" Block (usually the first one)
        // In Director Mode, there's only one block anyway.
        const firstBlock = blocks[0];
        const agentId = firstBlock.agentId || orchestratorAgentId;

        if (!agentId) return { fullPrompt: "No agent assigned to the first block." };

        const agent: any = await ctx.runQuery(api.ai.getAgentDetails, { agentId });
        if (!agent) return { fullPrompt: "Agent details not found." };

        // 3. Construct the exact prompt structure as used in generateBatchVariations
        const variationLabel = "A";

        // Calculate Blueprint Summary
        const blueprintSummary = blocks.map((b: any, index: number) =>
            `Block ${index + 1}: ${b.name} (Goal: ${b.outcome})`
        ).join("\n");

        const taskPromptRaw = systemConfig.batch_task_template || "";
        const taskPrompt = taskPromptRaw
            .replace(/{{VARIATION_LABEL}}/g, variationLabel)
            .replace(/{{BLOCK_INDEX}}/g, "1")
            .replace(/{{TOTAL_BLOCKS}}/g, blocks.length.toString())
            .replace(/{{BLOCK_NAME}}/g, firstBlock.name)
            .replace(/{{BLOCK_GOAL}}/g, firstBlock.outcome)
            .replace(/{{BLOCK_DIRECTIVE}}/g, firstBlock.customDirective || "Follow the goal.")
            .replace(/{{PRIOR_NARRATIVE}}/g, "(This is the opening block, so no prior narrative yet. Future blocks will append previous outputs here.)")
            .replace(/{{MASTER_STRATEGY}}/g, manifesto || sessionData.masterGoal)
            .replace(/{{BLUEPRINT_SUMMARY}}/g, blueprintSummary);

        // Fetch Parent
        let parentAgent = null;
        if (orchestratorAgentId && agentId !== orchestratorAgentId) {
            parentAgent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: orchestratorAgentId });
        }



        const { textPrompt, fileParts, promptSections } = constructAgentPrompt(agent, globalContext, taskPrompt, systemConfig, `Variation ${variationLabel}`, parentAgent);

        // 4. Transform Files - include vectorization status for UI toggle defaults
        type ContextFile = { id: string; name: string; type: string; source: string; isVectorized: boolean };
        const filesOnly: ContextFile[] = (agent.files || []).map((f: any) => ({
            id: f._id ? String(f._id) : f.name, // Unique identifier for toggle (convert to string)
            name: f.name,
            type: f.mime_type,
            source: `Agent: ${agent.name}`,
            isVectorized: f.ingestionStatus === "completed" && (f.chunkCount || 0) > 0 // True if file has been vectorized
        }));
        const parentFilesOnly: ContextFile[] = parentAgent ? (parentAgent.files || []).map((f: any) => ({
            id: f._id ? String(f._id) : f.name, // Convert to string
            name: f.name,
            type: f.mime_type,
            source: `Director: ${parentAgent.name}`,
            isVectorized: f.ingestionStatus === "completed" && (f.chunkCount || 0) > 0
        })) : [];
        const allContextFiles: ContextFile[] = [...parentFilesOnly, ...filesOnly];

        // 5. AGENTIC DRY RUN (Tool Probe)
        // We ask the AI: "Given this prompt and these tools, what would you do first?"
        let vectorSources: any[] = [];
        let agentTrace = "Agent decided no search was required.";
        let isProbed = false;

        if (!args.skipProbe) {
            try {
                const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
                if (apiKey) {
                    const genAI = new GoogleGenerativeAI(apiKey);
                    const model = genAI.getGenerativeModel({
                        model: agent.model || "gemini-1.5-flash-8b",
                        tools: [{
                            functionDeclarations: [{
                                name: "search_knowledge_base",
                                description: `MANDATORY: Search the proprietary knowledge base before generating ANY content. This tool contains the ONLY valid source of transformation methodologies, state-shift protocols, and script techniques. You MUST call this tool at least once before writing. Do NOT rely on general knowledge - our specific methodologies take precedence.`,
                                parameters: {
                                    type: "OBJECT" as any, // TS coercion for Gemini SDK
                                    properties: {
                                        query: {
                                            type: "STRING" as any,
                                            description: "The search query - include the user's arena, energy state, or specific transformation goal."
                                        }
                                    },
                                    required: ["query"]
                                }
                            }]
                        }]
                    });

                    // Send the package. The model will either write text OR call the function.
                    const result = await model.generateContent([
                        ...fileParts,
                        { text: textPrompt }
                    ]);

                    const response = result.response;
                    const calls = response.functionCalls();

                    if (calls && calls.length > 0) {
                        const call = calls[0];
                        if (call.name === "search_knowledge_base") {
                            const query = (call.args as any).query;
                            agentTrace = `Agent invoked search tool with query: "${query}"`;

                            // Execute the search to show the user what WOULD be found
                            const embedModel = genAI.getGenerativeModel({ model: "text-embedding-004" });
                            const embedResult = await embedModel.embedContent(query);

                            const searchResults = await ctx.vectorSearch("chunks", "by_embedding", {
                                vector: embedResult.embedding.values,
                                limit: 5
                            });

                            const chunkIds = searchResults.map(r => r._id);
                            const chunks: any[] = await ctx.runQuery(internal.vectors.getChunks, { ids: chunkIds });

                            vectorSources = chunks.map((c, i) => ({
                                text: c.text.substring(0, 150) + "...",
                                fullText: c.text,
                                score: searchResults[i]._score,
                                source: `Tool: "${query}"`
                            }));
                        }
                    }
                    isProbed = true;
                }
            } catch (e) {
                console.error("Dry Run Failed", e);
                agentTrace = "Dry Run Error: " + (e as Error).message;
            }
        } else {
            agentTrace = "Standby: Click 'Initiate Audit' to probe agent tool usage.";
            isProbed = false;
        }

        return {
            agentName: agent.name,
            systemPrompt: agent.system_prompt,
            fullPrompt: textPrompt,
            contextFiles: allContextFiles, // PDF Context
            vectorSources: vectorSources,   // RAG Context (from Tool)
            toolTrace: agentTrace,          // Audit Log
            promptSections: promptSections,
            config: systemConfig,
            isProbed: isProbed
        };
    }
});
