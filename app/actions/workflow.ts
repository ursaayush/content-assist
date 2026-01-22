"use server";

import { genAI, fileManager } from "@/lib/gemini";

// Using Gemini 3 Pro Preview as requested
const model = genAI.getGenerativeModel({
    model: "gemini-3-pro-preview",
    generationConfig: { responseMimeType: "application/json" }
});

const SYSTEM_PROMPT = `
You are an expert Creative Director and Music Supervisor.
Your goal is to take a user's request for content (e.g. a video script, a social post) and generate it using the provided Knowledge Base files as context/truth.

You must output a JSON object with this structure:
{
  "script": "The full script text...",
  "script_notes": "Explanation of why you wrote it this way...",
  "music_suggestion": {
     "genre": "...",
     "tempo": "...",
     "mood": "...",
     "description": "Detailed description of the background music that would fit..."
  }
}

Use the style, tone, and facts found in the attached files.
`;

export async function runWorkflow(userPrompt: string) {
    try {
        // 1. Fetch all files from KB to use as context
        // In a real app with 1000s of files, we'd use Retrieval. 
        // For personal workflows, passing all < 1M tokens is better/smarter.
        const listFilesResponse = await fileManager.listFiles();
        const activeFiles = (listFilesResponse.files || []).filter(f => f.state === "ACTIVE");

        // 2. Construct the content parts
        // We map each file to a Part object
        const fileParts = activeFiles.map(f => ({
            fileData: {
                mimeType: f.mimeType,
                fileUri: f.uri
            }
        }));

        // 3. Generate
        const result = await model.generateContent([
            SYSTEM_PROMPT,
            ...fileParts,
            `User Request: ${userPrompt}`
        ]);

        const response = await result.response;
        const jsonText = response.text();

        return { success: true, data: JSON.parse(jsonText) };

    } catch (error) {
        console.error("Workflow error:", error);
        return { success: false, error: error instanceof Error ? error.message : "Failed to generate content" };
    }
}
