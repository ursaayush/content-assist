import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
    // ============================================
    // VERSIONING SYSTEM
    // ============================================

    // Tracks each "Generate" invocation with frozen state
    generationRuns: defineTable({
        sessionId: v.id("sessions"),

        // Frozen State (What was sent to AI - immutable after creation)
        frozenPrompt: v.string(),           // The full compiled prompt text
        frozenConfig: v.object({
            excludedFileIds: v.array(v.string()),
            editedSections: v.optional(v.any()),  // { index: content }
            configOverrides: v.optional(v.any()), // Global prompt, methodology, etc.
        }),
        frozenBlueprint: v.any(),           // The blocks definition used

        // Metadata
        variationCount: v.number(),         // How many variations generated (1-5)
        status: v.string(),                 // "PENDING" | "RUNNING" | "COMPLETED" | "FAILED"
        createdAt: v.number(),
        completedAt: v.optional(v.number()),

        // Token Usage (from Gemini API - for billing/audit)
        tokenUsage: v.optional(v.object({
            inputTokens: v.number(),
            outputTokens: v.number(),
            cachedTokens: v.number(),
            estimatedCost: v.number(),      // In dollars
            model: v.optional(v.string()),  // Which model was used
        })),

        // Optional: User notes for this run
        notes: v.optional(v.string()),      // "Tried more aggressive tone"
    })
        .index("by_session", ["sessionId"])
        .index("by_session_created", ["sessionId", "createdAt"]),

    // Stores the working state as user edits in the Audit view (before generation)
    auditSnapshots: defineTable({
        sessionId: v.id("sessions"),

        // Editable State (Current Working State)
        editedSections: v.any(),            // { index: content }
        excludedFileIds: v.array(v.string()),
        configOverrides: v.optional(v.any()),

        // Timestamp for auto-save
        updatedAt: v.number(),
    })
        .index("by_session", ["sessionId"]),

    // ============================================
    // CORE TABLES
    // ============================================

    master_variables: defineTable({
        category: v.string(), // e.g., "Metaphor", "Identity", "Sensation"
        pack_id: v.string(), // e.g., "Heat_Pack", "Water_Pack"
        value: v.string(), // e.g., "Shield"
        meta: v.optional(v.any()), // JSON: { part_of_speech: "noun" }
    })
        .index("by_category", ["category"])
        .index("by_pack", ["pack_id"]),

    system_config: defineTable({
        key: v.string(), // e.g. "global_prompt"
        value: v.any(),
    }).index("by_key", ["key"]),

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
        status: v.string(), // "INITIALIZED" | "PLANNING" | "ASSEMBLING" | "COMPLETED"
        jobStatus: v.optional(v.string()), // "Initializing...", "Generating Variation A..."
        logs: v.optional(v.array(v.string())), // Deprecated: Kept for backward compatibility

        // Planning Phase Data (The Blueprint)
        orchestratorAgentId: v.optional(v.id("agents")),
        masterGoal: v.optional(v.string()), // "The Manifesto" for this session

        globalAgentId: v.optional(v.id("agents")), // Legacy/Backup? Can likely deprecate in favor of orchestratorAgentId, but keeping for now.

        globalContext: v.object({
            arena: v.string(), // "Work" | "Home" | "Social" | "Self"
            energy: v.string(), // "Heavy" | "Steady" | "Flowing"

            // New Fields
            targetState: v.optional(v.string()),
            hook: v.optional(v.string()),
            constraints: v.optional(v.object({
                time: v.optional(v.string()),
                budget: v.optional(v.string()),
                taboos: v.optional(v.string()),
            })),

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
        // Track when session was last edited (for sorting)
        lastActivity: v.optional(v.number()),
    })
        .index("by_user_status", ["userId", "status"])
        .index("by_user_created", ["userId", "created_at"]),

    session_logs: defineTable({
        sessionId: v.id("sessions"),
        message: v.string(),
        timestamp: v.number(),
    }).index("by_session", ["sessionId", "timestamp"]),

    scriptBlocks: defineTable({
        sessionId: v.id("sessions"),
        generationRunId: v.optional(v.id("generationRuns")), // Links block to a specific generation run (version)
        templateId: v.optional(v.id("blockTemplates")),

        // Block Agent (The Worker)
        agentId: v.optional(v.id("agents")), // Specific agent for this block. If null, use Orchestrator.

        // Structural Metadata
        name: v.optional(v.string()), // Renamable (defaults to Template Name)
        expectedOutcome: v.optional(v.string()), // "What is this block supposed to achieve?"

        // Linking
        orderIndex: v.number(), // 0, 1, 2...
        variationId: v.optional(v.string()), // "A", "B", "C" or UUID
        variationLabel: v.optional(v.string()), // "Balanced", "Aggressive", etc.
        customDirective: v.string(),

        // Execution State
        generatedText: v.optional(v.string()),
        reasoning: v.optional(v.string()), // "Why did the AI write this?"
        status: v.string(), // "PENDING" | "RUNNING" | "COMPLETED" | "FAILED"
        isLocked: v.boolean(),

        // Audit Trail Fields (NEW)
        sources: v.optional(v.array(v.object({
            type: v.string(),                    // "RAG" | "FILE" | "CONTEXT"
            query: v.optional(v.string()),       // Search query used (for RAG)
            fileName: v.optional(v.string()),    // Source file name
            chunkText: v.string(),               // The actual text retrieved
            score: v.optional(v.number()),       // Similarity score (for RAG)
            citation: v.optional(v.string())     // How AI cited this in reasoning
        }))),
        promptSnapshot: v.optional(v.string()),  // The exact prompt sent for this block

        rating: v.optional(v.string()), // "THUMBS_UP" | "THUMBS_DOWN"
        feedback: v.optional(v.string()) // "Too robotic", "Missed tone"
    })
        .index("by_session", ["sessionId"])
        .index("by_generation_run", ["generationRunId"]),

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
        model: v.optional(v.string()), // Legacy - kept for backward compat
        provider: v.optional(v.string()), // "openai" | "gemini" | "anthropic"
        providerModel: v.optional(v.string()), // e.g., "gpt-4o", "gemini-1.5-pro", "claude-3-5-sonnet"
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
        dimensions: 1536, // Dimensions for OpenAI text-embedding-3-small
    })
        .index("by_fileId", ["fileId"]),

    // ============================================
    // SCRIPT FACTORY MODULE
    // ============================================

    // Factory-specific files (isolated from legacy)
    factory_files: defineTable({
        name: v.string(),
        mime_type: v.string(),
        storage_id: v.string(),
        gemini_uri: v.optional(v.string()),
        size_bytes: v.optional(v.number()),
        status: v.string(), // "uploaded" | "processing" | "ready" | "failed"
        chunkCount: v.optional(v.number()),
        createdAt: v.number(),
    }).index("by_status", ["status"]),

    // Factory settings (configurable options)
    factory_settings: defineTable({
        key: v.string(),
        value: v.any(),
        updatedAt: v.number(),
    }).index("by_key", ["key"]),

    // Taxonomy schemas (user-defined classification systems)
    taxonomy_schemas: defineTable({
        name: v.string(),
        version: v.number(),
        description: v.optional(v.string()),
        dimensions: v.array(v.object({
            key: v.string(),           // "reaction"
            label: v.string(),         // "Response Pattern"
            options: v.array(v.string()), // ["FIGHT", "FREEZE"]
            required: v.boolean(),
            allowMultiple: v.boolean(),
        })),
        isActive: v.boolean(),
        createdAt: v.number(),
    }).index("by_name", ["name"])
        .index("by_active", ["isActive"]),

    // Diagnostic matrix (Arena × Energy × Source → Strategy)
    diagnostic_matrix: defineTable({
        arena: v.string(),
        energy: v.string(),
        source: v.string(),
        // Outputs
        trap: v.string(),
        reaction: v.string(),
        vector: v.string(),
        targetIdentity: v.string(),
        magicQuestion: v.string(),
        sonicPalette: v.optional(v.string()),
        notes: v.optional(v.string()),
    }).index("by_coordinates", ["arena", "energy", "source"]),

    // Block templates (predefined but flexible structure)
    block_templates: defineTable({
        name: v.string(),
        phase: v.string(), // "OPENING" | "REGULATION" | "REFRAME" | "CLOSE"
        defaultWordBudget: v.number(),
        defaultPrompt: v.string(),
        orderIndex: v.number(),
        isRequired: v.boolean(),
        isActive: v.boolean(),
        taxonomyFilters: v.optional(v.any()), // Which tags to filter RAG by
    }).index("by_order", ["orderIndex"]),

    // Factory chunks (multi-taxonomy support)
    factory_chunks: defineTable({
        fileId: v.id("factory_files"),
        text: v.string(),
        embedding: v.array(v.number()),
        pageNumber: v.optional(v.number()),
        // Multi-schema taxonomies: { "schema_id": { key: value, ... } }
        taxonomies: v.optional(v.any()),
        taggedSchemas: v.optional(v.array(v.string())),
        createdAt: v.number(),
    }).vectorIndex("by_embedding", {
        vectorField: "embedding",
        dimensions: 1536,
    }).index("by_fileId", ["fileId"]),

    // Generated scripts
    factory_scripts: defineTable({
        title: v.string(),
        coordinates: v.object({
            arena: v.string(),
            energy: v.string(),
            source: v.string(),
        }),
        strategyRow: v.any(), // Snapshot of matrix row used
        schemaId: v.string(),
        blocksUsed: v.array(v.string()),
        content: v.string(),
        blocks: v.array(v.object({
            templateId: v.optional(v.string()),
            name: v.string(),
            content: v.string(),
            wordCount: v.number(),
        })),
        sidecar: v.optional(v.any()),
        ragSources: v.optional(v.array(v.any())),
        tokenUsage: v.optional(v.object({
            inputTokens: v.number(),
            outputTokens: v.number(),
            cachedTokens: v.optional(v.number()),
            model: v.optional(v.string()),
        })),
        status: v.string(), // "DRAFT" | "APPROVED" | "EXPORTED"
        createdAt: v.number(),
    }).index("by_created", ["createdAt"])
        .index("by_status", ["status"]),
});
