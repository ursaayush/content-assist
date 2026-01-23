"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { api } from "./_generated/api";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GoogleAIFileManager } from "@google/generative-ai/server";
import { writeFile, unlink } from "fs/promises";
import path from "path";
import os from "os";
import { Id } from "./_generated/dataModel";

// Helper to construct prompt
const constructAgentPrompt = (agent: any, userContext: any, taskPrompt: string, phase?: string, parentAgent?: any): { textPrompt: string; fileParts: any[] } => {
    const GLOBAL_CONTEXT = `
    === ATAM STUDIO MISSION ===
    You are the AI Co-Pilot for "Atam Studio".
    GOAL: Help the user create content that acknowledges the "Autopilot" (Safety/Fear) and leads to the "Visionary" (True Self).
    METHODOLOGY:
    1. Validate the safety mechanism (don't fight the fear).
    2. Use the 'Metaphor' to bridge the gap.
    3. Shift from 'Fighting/Fleeing' to 'Flowing'.
    `;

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
    }

    const textPrompt = `
    ${GLOBAL_CONTEXT}

    ${parentContext}

    === WORKFLOW CONTEXT ===
    CURRENT PHASE: ${phase || "General"}

    === YOUR PERSONA (SYSTEM PROMPT) ===
    ${agent.system_prompt}

    === USER CONTEXT (SESSION DATA) ===
    ${JSON.stringify(userContext, null, 2)}

    === SPECIFIC TASK ===
    ${taskPrompt}

    === OUTPUT FORMAT ===
    Provide the answer directly. If asking for a list, provide a bulleted list.
    `;

    // Merge files from both parent (global director) and child (block) agents
    // Parent agent files are typically "methodology PDFs" that should be available to all blocks
    const childFiles = agent.files?.map((f: any) => ({
        fileData: {
            mimeType: f.mime_type,
            fileUri: f.gemini_uri
        }
    })) || [];

    const parentFiles = parentAgent?.files?.map((f: any) => ({
        fileData: {
            mimeType: f.mime_type,
            fileUri: f.gemini_uri
        }
    })) || [];

    // Combine: parent files first (methodology), then child files (specific knowledge)
    const fileParts = [...parentFiles, ...childFiles];

    return { textPrompt, fileParts };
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
            return ["gemini-1.5-flash-8b", "gemini-1.5-pro"]; // Fallback
        }

        const data = await response.json();
        const models = data.models
            ?.filter((m: any) => m.supportedGenerationMethods?.includes("generateContent"))
            ?.map((m: any) => m.name.replace("models/", ""))
            || [];

        return models.length > 0 ? models : ["gemini-1.5-flash-8b"];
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

// MAIN AI ACTION
export const runAgent = action({
    args: {
        agentId: v.id("agents"),
        userContext: v.any(), // JSON context
        taskPrompt: v.string(),
        phase: v.optional(v.string()), // e.g. "Diagnostics", "Editor"
        generationModel: v.optional(v.string())
    },
    handler: async (ctx, args) => {
        // 1. Fetch Agent & Linked Files
        const agent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.agentId });
        if (!agent) throw new Error("Agent not found");

        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

        const genAI = new GoogleGenerativeAI(apiKey);
        const modelId = agent.model || "gemini-1.5-flash-8b";
        const model = genAI.getGenerativeModel({ model: modelId });

        // 2. Construct Prompt Logic
        const { textPrompt, fileParts } = constructAgentPrompt(agent, args.userContext, args.taskPrompt, args.phase);

        // 3. Generate
        const result = await model.generateContent([
            ...fileParts,
            { text: textPrompt }
        ]);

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

        // 6. Run AI
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");
        const genAI = new GoogleGenerativeAI(apiKey);
        const modelId = agent.model || "gemini-1.5-flash-8b";
        const model = genAI.getGenerativeModel({ model: modelId });

        // Fetch Parent (Orchestrator) if this block has a specific agent that is DIFFERENT from the orchestrator
        // If the block agent IS the orchestrator, we don't need a parent context (it is the parent).
        let parentAgent = null;
        if (session.orchestratorAgentId && effectiveAgentId !== session.orchestratorAgentId) {
            parentAgent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: session.orchestratorAgentId });
        }

        const { textPrompt, fileParts } = constructAgentPrompt(agent, session.globalContext, taskPrompt, "Execution", parentAgent);

        const result = await model.generateContent([
            ...fileParts,
            { text: textPrompt }
        ]);
        const responseText = result.response.text();

        // 6. Update Block
        await ctx.runMutation(api.scripts.updateBlockStatus, {
            blockId: args.blockId,
            status: "COMPLETED",
            generatedText: responseText
        });

        return responseText;

    }
});

export const previewBlockPrompt = action({
    args: {
        sessionId: v.id("sessions"),
        blockId: v.id("scriptBlocks"),
        additionalInstructions: v.optional(v.string())
    },
    handler: async (ctx, args) => {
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

        const { textPrompt, fileParts } = constructAgentPrompt(agent, session.globalContext, taskPrompt, "Execution", parentAgent);

        return {
            agentName: agent.name,
            model: agent.model || "gemini-1.5-flash-8b",
            systemPrompt: agent.system_prompt,
            files: agent.files?.map((f: any) => ({ name: f.name, mimeType: f.mime_type })) || [],
            finalUserPrompt: textPrompt
        };
    }
});
