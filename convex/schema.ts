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

    sessions: defineTable({
        created_at: v.number(), // timestamp
        context: v.any(), // JSON Dump of ScriptContext
        final_script: v.string(),
        format: v.string(), // "Short" | "Long"
    }).index("by_created", ["created_at"]),

    files: defineTable({
        name: v.string(),
        storageId: v.optional(v.string()), // Convex Storage ID
        gemini_uri: v.string(),
        mime_type: v.string(),
        size: v.number(),
    }).index("by_name", ["name"]),

    agents: defineTable({
        name: v.string(), // e.g., "The Diagnostician"
        role: v.string(), // e.g., "diagnostics", "editor"
        model: v.optional(v.string()), // e.g., "gemini-1.5-flash-8b"
        system_prompt: v.string(),
        file_ids: v.array(v.id("files")), // Context files
    }).index("by_role", ["role"]),
});
