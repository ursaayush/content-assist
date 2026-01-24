"use node";

import { v } from "convex/values";
import { action } from "../_generated/server";
import { api } from "../_generated/api";
import { Id } from "../_generated/dataModel";
import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

// Types
interface SuggestedDocument {
    title: string;
    content: string;
    predictedTags: Record<string, { value: string; confidence: number }>;
    qualityScore: {
        density: number;
        focus: number;
        retrievability: number;
        schemaFit: number;
    };
    reasoning: string;
}

interface GapAnalysis {
    totalMatrixCoordinates: number;
    existingChunks: number;
    taggedChunks: number;
    newDocumentsCount: number;
    newCoverageHints: string[];
}

interface AnalysisResult {
    suggestedDocuments: SuggestedDocument[];
    removedContent: string;
    summary: string;
    gapAnalysis: GapAnalysis;
    schemasUsed: { id: string; name: string }[];
}

interface IngestResult {
    success: boolean;
    ingestedCount: number;
    documents: { fileId: Id<"factory_files">; chunkId: Id<"factory_chunks">; title: string }[];
}

// Analyze raw content and suggest schema-aware splits with pre-classification
export const analyzeContent = action({
    args: {
        rawContent: v.string(),
        schemaIds: v.array(v.id("taxonomy_schemas")),
        agentId: v.optional(v.id("agents")),
    },
    handler: async (ctx, args): Promise<AnalysisResult> => {
        // 1. Load schemas
        const schemaPromises = args.schemaIds.map((id) =>
            ctx.runQuery(api.factory.schemas.getSchema, { schemaId: id })
        );
        const schemas = await Promise.all(schemaPromises);
        const validSchemas = schemas.filter((s): s is NonNullable<typeof s> => s !== null);

        if (validSchemas.length === 0) {
            throw new Error("No valid schemas found");
        }

        // 2. Build schema context for AI
        const schemaContext = validSchemas.map((schema) => {
            const dimensions = schema.dimensions.map((d: { key: string; label: string; options: string[] }) =>
                `  - ${d.key} (${d.label}): Options = [${d.options.join(", ")}]`
            ).join("\n");
            return `Schema: ${schema.name}\n${dimensions}`;
        }).join("\n\n");

        // 3. Get AI provider config
        let provider = "openai";
        let model = "gpt-4o";

        if (args.agentId) {
            const agent = await ctx.runQuery(api.ai.getAgentDetails, { agentId: args.agentId });
            if (agent) {
                provider = agent.provider || "openai";
                model = agent.providerModel || agent.model || "gpt-4o";
            }
        }

        // 4. Build the analysis prompt
        const systemPrompt = `You are a content organization expert. Your job is to analyze raw, unstructured content and split it into focused, well-organized documents optimized for RAG (Retrieval-Augmented Generation) retrieval.

AVAILABLE TAXONOMY SCHEMAS:
${schemaContext}

RULES:
1. Split content by TOPIC, not by arbitrary length
2. Each document should cover ONE focused concept/topic
3. Use the schema dimensions to guide your splits - if content discusses different schema values, split it
4. Assign predicted tags for EACH document based on the schemas
5. Remove meta-content (instructions, system notes) - only keep actual knowledge
6. Score each document on quality (1-10 scale)

OUTPUT FORMAT (JSON):
{
  "suggestedDocuments": [
    {
      "title": "Descriptive title for this piece",
      "content": "The cleaned, focused content",
      "predictedTags": {
        "dimensionKey": { "value": "OPTION_VALUE", "confidence": 0.95 }
      },
      "qualityScore": {
        "density": 8,
        "focus": 9,
        "retrievability": 7,
        "schemaFit": 8
      },
      "reasoning": "Why this was split here and tagged this way"
    }
  ],
  "removedContent": "Any meta-content or low-value content that was removed",
  "summary": "Brief summary of what was found and organized"
}`;

        const userPrompt = `Analyze and organize this raw content:

---RAW CONTENT START---
${args.rawContent}
---RAW CONTENT END---

Split this into focused documents, classify each using the schemas, and score quality.`;

        // 5. Call AI for analysis
        let result: { suggestedDocuments?: SuggestedDocument[]; removedContent?: string; summary?: string };

        if (provider === "gemini") {
            const geminiModel = genAI.getGenerativeModel({
                model: model,
                generationConfig: { responseMimeType: "application/json" }
            });
            const response = await geminiModel.generateContent([
                { text: systemPrompt },
                { text: userPrompt }
            ]);
            const text = response.response.text();
            result = JSON.parse(text);
        } else {
            const response = await openai.chat.completions.create({
                model: model,
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userPrompt }
                ],
                response_format: { type: "json_object" },
                temperature: 0.3,
            });
            const text = response.choices[0]?.message?.content || "{}";
            result = JSON.parse(text);
        }

        // 6. Get gap analysis - compare with Diagnostic Matrix
        const gapAnalysis = await performGapAnalysis(ctx, result.suggestedDocuments || []);

        return {
            suggestedDocuments: result.suggestedDocuments || [],
            removedContent: result.removedContent || "",
            summary: result.summary || "",
            gapAnalysis,
            schemasUsed: validSchemas.map((s) => ({ id: s._id, name: s.name })),
        };
    },
});

// Helper: Analyze gaps in content coverage
async function performGapAnalysis(ctx: { runQuery: Function }, suggestedDocs: SuggestedDocument[]): Promise<GapAnalysis> {
    // Get all matrix rows to find required coordinates
    const matrixRows = await ctx.runQuery(api.factory.matrix.listMatrixRows, {}) as any[] | null;

    // Get existing chunks with their tags
    const existingStats = await ctx.runQuery(api.factory.chunks.getChunkStats, {}) as { totalChunks: number; taggedChunks: number } | null;

    // Extract unique coordinates from matrix
    const requiredCoordinates = new Set<string>();
    for (const row of matrixRows || []) {
        const coord = `${row.arena}/${row.energy}/${row.source}`;
        requiredCoordinates.add(coord);
    }

    // Extract what the new content covers
    const newCoverage = new Set<string>();
    for (const doc of suggestedDocs) {
        const tags = doc.predictedTags || {};
        const arena = tags.arena?.value || "UNKNOWN";
        const energy = tags.energy?.value || "UNKNOWN";

        // Map to coordinates if possible
        if (arena !== "UNKNOWN" && energy !== "UNKNOWN") {
            newCoverage.add(`${arena}/${energy}/*`);
        }
    }

    return {
        totalMatrixCoordinates: requiredCoordinates.size,
        existingChunks: existingStats?.totalChunks || 0,
        taggedChunks: existingStats?.taggedChunks || 0,
        newDocumentsCount: suggestedDocs.length,
        newCoverageHints: Array.from(newCoverage),
    };
}

// Direct ingest without PDF - creates chunks directly
export const directIngest = action({
    args: {
        documents: v.array(v.object({
            title: v.string(),
            content: v.string(),
            tags: v.any(),
            schemaIds: v.array(v.id("taxonomy_schemas")),
        })),
    },
    handler: async (ctx, args): Promise<IngestResult> => {
        const results: { fileId: Id<"factory_files">; chunkId: Id<"factory_chunks">; title: string }[] = [];

        for (const doc of args.documents) {
            // 1. Create a virtual "file" record for tracking
            const fileId: Id<"factory_files"> = await ctx.runMutation(api.factory.files.createVirtualFile, {
                name: `${doc.title}.txt`,
                contentLength: doc.content.length,
            });

            // 2. Generate embedding for the content
            const embeddingResponse = await openai.embeddings.create({
                model: "text-embedding-3-small",
                input: doc.content,
                dimensions: 768,
            });
            const embedding = embeddingResponse.data[0].embedding;

            // 3. Create chunk with embedding
            const chunkId: Id<"factory_chunks"> = await ctx.runMutation(api.factory.chunks.insertChunk, {
                fileId,
                text: doc.content,
                embedding,
                pageNumber: 1,
            });

            // 4. Apply pre-classified tags
            for (const schemaId of doc.schemaIds) {
                // Convert tags format for storage
                const tagData: Record<string, string> = {};
                for (const [key, value] of Object.entries(doc.tags)) {
                    if (typeof value === "object" && value !== null && "value" in value) {
                        tagData[key] = (value as { value: string }).value;
                    } else if (typeof value === "string") {
                        tagData[key] = value;
                    }
                }

                await ctx.runMutation(api.factory.chunks.tagChunk, {
                    chunkId,
                    schemaId,
                    tags: tagData,
                });
            }

            results.push({ fileId, chunkId, title: doc.title });
        }

        return {
            success: true,
            ingestedCount: results.length,
            documents: results,
        };
    },
});
