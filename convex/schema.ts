import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
    master_variables: defineTable({
        category: v.string(), // e.g., "Metaphor", "Identity", "Sensation"
        pack_id: v.string(), // e.g., "Heat_Pack", "Water_Pack"
        value: v.string(), // e.g., "Shield"
        meta: v.optional(v.any()), // JSON: { part_of_speech: "noun" }
    })
        .index("by_category", ["category"])
        .index("by_pack", ["pack_id"]),

    logic_rules: defineTable({
        rule_name: v.string(), // e.g., "Heavy People Rule"
        trigger_conditions: v.any(), // JSON: { energy: "Heavy", category: "People" }
        effects: v.any(), // JSON: { set_tactic: "Fight", lock_tone: "Commander" }
    }).index("by_rule_name", ["rule_name"]),

    script_templates: defineTable({
        block_type: v.string(), // e.g., "Intro", "Breath"
        variation_style: v.optional(v.string()), // e.g., "Environmental"
        template_text: v.string(), // Handlebars format
        tags: v.array(v.string()), // ["Somatic", "Direct"]
    }).index("by_block_type", ["block_type"]),

    blockTemplates: defineTable({
        name: v.string(), // e.g., "The Mirror"
        defaultDirective: v.string(),
        phase: v.string(), // "VALIDATION" | "REGULATION" | "ACTIVATION"
        defaultConstraints: v.object({
            wordBudget: v.number(),
            tone: v.string(),
        }),
        inputRequirements: v.array(v.string()), // e.g., ["sensation", "target_identity"]
        agentId: v.optional(v.id("agents")), // Link to the specific AI Agent
    }),

    sessions: defineTable({
        title: v.optional(v.string()), // e.g. "Work - Heavy - Fight Script"
        userId: v.string(),
        status: v.string(), // "CONFIGURING" | "PLANNING" | "ASSEMBLING" | "COMPLETED"

        // Planning Phase Data (The Blueprint)
        orchestratorAgentId: v.optional(v.id("agents")),
        masterGoal: v.optional(v.string()), // "The Manifesto" for this session

        globalAgentId: v.optional(v.id("agents")), // Legacy/Backup? Can likely deprecate in favor of orchestratorAgentId, but keeping for now.

        globalContext: v.object({
            arena: v.string(), // "Work" | "Home" | "Social" | "Self"
            energy: v.string(), // "Heavy" | "Steady" | "Flowing"
            profile: v.object({
                persona: v.string(),
                reaction: v.string(),
                winningForce: v.string(),
                currentIdentity: v.string(),
                targetIdentity: v.string(),
            }),
            physics: v.object({
                theme: v.string(),
                sensation: v.string(),
                breathType: v.string(),
            }),
        }),
        // Keeping created_at for sorting/debugging
        created_at: v.number(),
    })
        .index("by_user_status", ["userId", "status"])
        .index("by_user_created", ["userId", "created_at"]),

    scriptBlocks: defineTable({
        sessionId: v.id("sessions"),
        templateId: v.optional(v.id("blockTemplates")),

        // Block Agent (The Worker)
        agentId: v.optional(v.id("agents")), // Specific agent for this block. If null, use Orchestrator.

        orderIndex: v.number(), // 0, 1, 2...
        customDirective: v.string(),
        generatedText: v.optional(v.string()),
        status: v.string(), // "PENDING" | "RUNNING" | "COMPLETED" | "FAILED"
        isLocked: v.boolean(),
    }).index("by_session", ["sessionId"]),

    files: defineTable({
        name: v.string(),
        storageId: v.optional(v.string()), // Convex Storage ID
        gemini_uri: v.string(),
        mime_type: v.string(),
        size: v.number(),
        ingestionStatus: v.optional(v.string()), // "pending", "processing", "completed", "failed"
        ingestionProgress: v.optional(v.number()), // 0 - 100
        chunkCount: v.optional(v.number()),
        embeddingModel: v.optional(v.string()),
        extractionModel: v.optional(v.string()),
    }).index("by_name", ["name"]),

    agents: defineTable({
        name: v.string(), // e.g., "The Diagnostician"
        role: v.string(), // e.g., "diagnostics", "editor"
        model: v.optional(v.string()), // e.g., "gemini-1.5-flash-8b"
        system_prompt: v.string(),
        file_ids: v.array(v.id("files")), // Context files
    }).index("by_role", ["role"]),

    chunks: defineTable({
        fileId: v.id("files"),
        text: v.string(),
        embedding: v.array(v.number()),
        pageNumber: v.number(),
        metadata: v.optional(v.any()), // Extended metadata
    }).vectorIndex("by_embedding", {
        vectorField: "embedding",
        dimensions: 768, // Dimensions for text-embedding-004
    })
        .index("by_fileId", ["fileId"]),
});
