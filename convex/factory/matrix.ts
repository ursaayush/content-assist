import { v } from "convex/values";
import { mutation, query, action } from "../_generated/server";
import { api } from "../_generated/api";
import OpenAI from "openai";

// ============================================
// DIAGNOSTIC MATRIX MANAGEMENT
// ============================================

// Valid options for matrix coordinates
export const ARENAS = ["Work", "Home", "Social", "Self"] as const;
export const ENERGIES = ["Heavy", "Steady", "Flowing"] as const;
export const SOURCES = ["People", "Money", "Time", "Self"] as const;
export const REACTIONS = ["Fight", "Freeze", "Flee", "Fawn"] as const;
export const VECTORS = ["Upregulate", "Downregulate", "Balance"] as const;

export const createMatrixRow = mutation({
    args: {
        arena: v.string(),
        energy: v.string(),
        source: v.string(),
        trap: v.string(),
        reaction: v.string(),
        vector: v.string(),
        targetIdentity: v.string(),
        magicQuestion: v.string(),
        sonicPalette: v.optional(v.string()),
        notes: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        // Check if row already exists
        const existing = await ctx.db
            .query("diagnostic_matrix")
            .withIndex("by_coordinates", (q) =>
                q.eq("arena", args.arena)
                    .eq("energy", args.energy)
                    .eq("source", args.source)
            )
            .first();

        if (existing) {
            throw new Error(`Matrix row already exists for ${args.arena}/${args.energy}/${args.source}. Use update instead.`);
        }

        return await ctx.db.insert("diagnostic_matrix", args);
    },
});

export const updateMatrixRow = mutation({
    args: {
        rowId: v.id("diagnostic_matrix"),
        trap: v.optional(v.string()),
        reaction: v.optional(v.string()),
        vector: v.optional(v.string()),
        targetIdentity: v.optional(v.string()),
        magicQuestion: v.optional(v.string()),
        sonicPalette: v.optional(v.string()),
        notes: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const { rowId, ...updates } = args;
        const filteredUpdates = Object.fromEntries(
            Object.entries(updates).filter(([_, v]) => v !== undefined)
        );
        await ctx.db.patch(rowId, filteredUpdates);
    },
});

// The core lookup function - $0 cost, no LLM
export const getStrategy = query({
    args: {
        arena: v.string(),
        energy: v.string(),
        source: v.string(),
    },
    handler: async (ctx, args) => {
        const row = await ctx.db
            .query("diagnostic_matrix")
            .withIndex("by_coordinates", (q) =>
                q.eq("arena", args.arena)
                    .eq("energy", args.energy)
                    .eq("source", args.source)
            )
            .first();

        return row;
    },
});

export const listMatrixRows = query({
    args: {
        arena: v.optional(v.string()),
        energy: v.optional(v.string()),
        source: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        let rows = await ctx.db.query("diagnostic_matrix").collect();

        // Apply filters
        if (args.arena) {
            rows = rows.filter(r => r.arena === args.arena);
        }
        if (args.energy) {
            rows = rows.filter(r => r.energy === args.energy);
        }
        if (args.source) {
            rows = rows.filter(r => r.source === args.source);
        }

        return rows;
    },
});

export const deleteMatrixRow = mutation({
    args: { rowId: v.id("diagnostic_matrix") },
    handler: async (ctx, args) => {
        await ctx.db.delete(args.rowId);
    },
});

// Get matrix statistics
export const getMatrixStats = query({
    args: {},
    handler: async (ctx) => {
        const rows = await ctx.db.query("diagnostic_matrix").collect();

        // Count coverage
        const totalPossible = ARENAS.length * ENERGIES.length * SOURCES.length;

        // Group by reaction
        const byReaction = rows.reduce((acc, row) => {
            acc[row.reaction] = (acc[row.reaction] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        return {
            totalRows: rows.length,
            totalPossible,
            coverage: `${Math.round((rows.length / totalPossible) * 100)}%`,
            byReaction,
        };
    },
});

// Bulk upsert for seeding
export const bulkUpsertMatrix = mutation({
    args: {
        rows: v.array(v.object({
            arena: v.string(),
            energy: v.string(),
            source: v.string(),
            trap: v.string(),
            reaction: v.string(),
            vector: v.string(),
            targetIdentity: v.string(),
            magicQuestion: v.string(),
            sonicPalette: v.optional(v.string()),
            notes: v.optional(v.string()),
        })),
    },
    handler: async (ctx, args) => {
        let created = 0;
        let updated = 0;

        for (const row of args.rows) {
            const existing = await ctx.db
                .query("diagnostic_matrix")
                .withIndex("by_coordinates", (q) =>
                    q.eq("arena", row.arena)
                        .eq("energy", row.energy)
                        .eq("source", row.source)
                )
                .first();

            if (existing) {
                await ctx.db.patch(existing._id, row);
                updated++;
            } else {
                await ctx.db.insert("diagnostic_matrix", row);
                created++;
            }
        }

        return { created, updated };
    },
});

// ============================================
// AI-POWERED EXTRACTION
// ============================================

export const extractMatrixFromText = action({
    args: {
        text: v.string(), // Raw text from PDF or CSV
        source: v.optional(v.string()), // "pdf" or "csv" hint
        agentId: v.optional(v.id("agents")), // Optional agent for AI config
    },
    handler: async (ctx, args): Promise<{
        success: boolean;
        rows: Array<{
            arena: string;
            energy: string;
            source: string;
            trap: string;
            reaction: string;
            vector: string;
            targetIdentity: string;
            magicQuestion: string;
            sonicPalette?: string;
            notes?: string;
            confidence: number;
        }>;
        rawResponse?: string;
        error?: string;
    }> => {
        // Load agent config if provided
        let provider = "openai";
        let model = "gpt-4o";

        if (args.agentId) {
            const agent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.agentId });
            if (agent) {
                provider = agent.provider || "openai";
                model = agent.providerModel || agent.model || "gpt-4o";
            }
        }

        // For now, extraction only supports OpenAI due to JSON mode requirement
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
            return { success: false, rows: [], error: "Missing OPENAI_API_KEY" };
        }

        const openai = new OpenAI({ apiKey });

        const systemPrompt = `You are an expert data extractor. Your job is to extract Diagnostic Matrix rows from the provided text.

The Diagnostic Matrix has these EXACT field requirements:
- arena: Must be one of: Work, Home, Social, Self
- energy: Must be one of: Heavy, Steady, Flowing
- source: Must be one of: People, Money, Time, Self
- trap: A statement describing the emotional/mental trap (e.g., "I carry this entire team")
- reaction: Must be one of: Fight, Freeze, Flee, Fawn
- vector: Must be one of: Upregulate, Downregulate, Balance
- targetIdentity: A positive identity statement (e.g., "The Standard")
- magicQuestion: A transformational question (e.g., "Are you leading them, or fighting them?")
- sonicPalette: (optional) Audio/sonic theme
- notes: (optional) Additional context

Your task:
1. Read the provided text carefully
2. Extract ALL rows that contain matrix data
3. Map values to the exact allowed options when possible
4. Return a JSON array of extracted rows
5. Include a confidence score (0.0-1.0) for each row

If a value doesn't match exactly, try to infer the closest match. For example:
- "heavy energy" → energy: "Heavy"
- "work stress" → arena: "Work"
- "fight response" → reaction: "Fight"

Return ONLY valid JSON in this exact format:
{
  "rows": [
    {
      "arena": "Work",
      "energy": "Heavy",
      "source": "People",
      "trap": "I carry this entire team",
      "reaction": "Fight",
      "vector": "Downregulate",
      "targetIdentity": "The Standard",
      "magicQuestion": "Are you leading them, or fighting them?",
      "sonicPalette": "The Ocean",
      "notes": "",
      "confidence": 0.95
    }
  ]
}`;

        try {
            const response = await openai.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: `Extract matrix rows from this text:\n\n${args.text}` }
                ],
                response_format: { type: "json_object" },
                temperature: 0.2,
            });

            const content = response.choices[0]?.message?.content;
            if (!content) {
                return { success: false, rows: [], error: "No response from AI" };
            }

            const parsed = JSON.parse(content);
            const rows = parsed.rows || [];

            // Validate and clean rows
            const validatedRows = rows.filter((row: any) => {
                const validArenas = ["Work", "Home", "Social", "Self"];
                const validEnergies = ["Heavy", "Steady", "Flowing"];
                const validSources = ["People", "Money", "Time", "Self"];
                const validReactions = ["Fight", "Freeze", "Flee", "Fawn"];
                const validVectors = ["Upregulate", "Downregulate", "Balance"];

                return (
                    validArenas.includes(row.arena) &&
                    validEnergies.includes(row.energy) &&
                    validSources.includes(row.source) &&
                    validReactions.includes(row.reaction) &&
                    validVectors.includes(row.vector) &&
                    row.trap &&
                    row.targetIdentity &&
                    row.magicQuestion
                );
            });

            return {
                success: true,
                rows: validatedRows,
                rawResponse: content,
            };
        } catch (error: any) {
            return { success: false, rows: [], error: error.message };
        }
    },
});
