/**
 * Prompt construction utilities for AI agents.
 * Extracted from ai_actions.ts for better maintainability.
 */

/**
 * Construct a complete prompt with all context layers.
 * 
 * Prompt Structure:
 * 1. Global Mission (system_config)
 * 2. Methodology (system_config) 
 * 3. Director Instructions (parent agent)
 * 4. Agent Persona (system_prompt)
 * 5. User Context (session data)
 * 6. Task Instruction (specific task)
 * 7. Output Format (system_config)
 */
export function constructAgentPrompt(
    agent: any,
    userContext: any,
    taskPrompt: string,
    systemConfig: any,
    phase?: string,
    parentAgent?: any
): {
    textPrompt: string;
    fileParts: any[];
    promptSections: { title: string; content: string; source: string }[];
} {
    const sections: { title: string; content: string; source: string }[] = [];

    // 1. Global Mission
    const GLOBAL_CONTEXT = systemConfig.global_mission || "Global Mission Missing";
    sections.push({ title: "Global Mission", content: GLOBAL_CONTEXT, source: "System Config" });

    // 2. Methodology
    if (systemConfig.methodology) {
        sections.push({ title: "Methodology", content: systemConfig.methodology, source: "System Config" });
    }

    // 3. Parent Agent / Director Instructions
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

    // 4. Agent Persona
    const personaContext = `
    === YOUR PERSONA (SYSTEM PROMPT) ===
    ${agent.system_prompt}
    `;
    sections.push({ title: "Agent Persona", content: personaContext, source: `Agent: ${agent.name}` });

    // 5. User Context
    const userContextStr = `
    === USER CONTEXT (SESSION DATA) ===
    ${JSON.stringify(userContext, null, 2)}
    `;
    sections.push({ title: "User Context", content: userContextStr, source: "Session Database" });

    // 6. Task Instruction
    const taskWrapper = systemConfig.task_wrapper || "=== TASK ===\n{{TASK}}";
    const taskContext = taskWrapper.replace("{{TASK}}", taskPrompt);
    sections.push({ title: "Task Instruction", content: taskContext, source: "User/Blueprint + System Config" });

    // 7. Output Format
    const outputFormat = systemConfig.output_format || `=== OUTPUT FORMAT ===
    Provide the answer directly. If asking for a list, provide a bulleted list.`;
    sections.push({ title: "Output Formatting", content: outputFormat, source: "System Config" });

    // Combine all sections into text prompt
    const textPrompt = sections.map(s => s.content).join("\n\n");

    // Merge files from both parent (global director) and child (block) agents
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

    return { textPrompt, fileParts, promptSections: sections };
}

/**
 * Parse AI response that may contain JSON
 */
export function parseAIResponse(responseText: string): {
    content: string;
    reasoning: string;
} {
    let content = responseText;
    let reasoning = "";

    try {
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            content = parsed.content || parsed.script || responseText;
            reasoning = parsed.reasoning || "";
        }
    } catch (e) {
        console.log("Failed to parse JSON from AI response, using raw text");
    }

    return { content, reasoning };
}

/**
 * Get the search tool definition for Gemini
 * IMPORTANT: Description is crafted to FORCE tool usage, not make it optional
 */
export function getSearchToolDefinition() {
    return [{
        functionDeclarations: [{
            name: "search_knowledge_base",
            description: `MANDATORY: Search the proprietary knowledge base before generating ANY content. This tool contains the ONLY valid source of transformation methodologies, state-shift protocols, and script techniques. You MUST call this tool at least once before writing. Do NOT rely on general knowledge - our specific methodologies take precedence. Failure to search will result in incorrect or generic content.`,
            parameters: {
                type: "OBJECT" as any,
                properties: {
                    query: {
                        type: "STRING" as any,
                        description: "The search query - include the user's arena, energy state, or specific transformation goal."
                    }
                },
                required: ["query"]
            }
        }]
    }];
}
