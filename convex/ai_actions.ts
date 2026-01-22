"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { api } from "./_generated/api";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GoogleAIFileManager } from "@google/generative-ai/server";
import { writeFile, unlink } from "fs/promises";
import path from "path";
import os from "os";

// Helper to construct prompt
const constructAgentPrompt = (agent: any, userContext: any, taskPrompt: string, phase?: string): { textPrompt: string; fileParts: any[] } => {
    const GLOBAL_CONTEXT = `
    === ATAM STUDIO MISSION ===
    You are the AI Co-Pilot for "Atam Studio".
    GOAL: Help the user create content that acknowledges the "Autopilot" (Safety/Fear) and leads to the "Visionary" (True Self).
    METHODOLOGY:
    1. Validate the safety mechanism (don't fight the fear).
    2. Use the 'Metaphor' to bridge the gap.
    3. Shift from 'Fighting/Fleeing' to 'Flowing'.
    `;

    const textPrompt = `
    ${GLOBAL_CONTEXT}

    === WORKFLOW CONTEXT ===
    CURRENT PHASE: ${phase || "General"}

    === AGENT PERSONA (SYSTEM PROMPT) ===
    ${agent.system_prompt}

    === USER CONTEXT (SESSION DATA) ===
    ${JSON.stringify(userContext, null, 2)}

    === SPECIFIC TASK ===
    ${taskPrompt}

    === OUTPUT FORMAT ===
    Provide the answer directly. If asking for a list, provide a bulleted list.
    `;

    const fileParts = agent.files?.map((f: any) => ({
        fileData: {
            mimeType: f.mime_type,
            fileUri: f.gemini_uri
        }
    })) || [];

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
        phase: v.optional(v.string()) // e.g. "Diagnostics", "Editor"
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
