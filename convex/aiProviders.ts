/**
 * convex/aiProviders.ts
 * Unified AI provider abstraction layer for multi-provider generation.
 * 
 * Supports: OpenAI, Gemini, Anthropic (Claude)
 */

"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { api } from "./_generated/api";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";

// =====================================
// TYPES
// =====================================

export type AIProvider = "openai" | "gemini" | "anthropic";

export interface GenerationRequest {
    provider: AIProvider;
    model: string;
    systemPrompt?: string;
    userPrompt: string;
    temperature?: number;
    maxTokens?: number;
}

export interface GenerationResponse {
    text: string;
    usage: {
        inputTokens: number;
        outputTokens: number;
        cachedTokens?: number;
    };
    model: string;
    provider: AIProvider;
}

export interface APIKeys {
    openai?: string;
    gemini?: string;
    anthropic?: string;
}

// =====================================
// PROVIDER IMPLEMENTATIONS
// =====================================

/**
 * Generate content using OpenAI GPT models
 */
async function generateWithOpenAI(
    apiKey: string,
    request: GenerationRequest
): Promise<GenerationResponse> {
    const openai = new OpenAI({ apiKey });

    const messages: OpenAI.ChatCompletionMessageParam[] = [];

    if (request.systemPrompt) {
        messages.push({ role: "system", content: request.systemPrompt });
    }
    messages.push({ role: "user", content: request.userPrompt });

    const response = await openai.chat.completions.create({
        model: request.model,
        messages,
        temperature: request.temperature ?? 0.7,
        max_tokens: request.maxTokens,
    });

    const choice = response.choices[0];
    const usage = response.usage;

    return {
        text: choice.message.content || "",
        usage: {
            inputTokens: usage?.prompt_tokens || 0,
            outputTokens: usage?.completion_tokens || 0,
            cachedTokens: (usage as any)?.prompt_tokens_details?.cached_tokens || 0,
        },
        model: request.model,
        provider: "openai",
    };
}

/**
 * Generate content using Google Gemini models
 */
async function generateWithGemini(
    apiKey: string,
    request: GenerationRequest,
    fileParts?: any[]
): Promise<GenerationResponse> {
    const genAI = new GoogleGenerativeAI(apiKey);

    const model = genAI.getGenerativeModel({
        model: request.model,
        generationConfig: {
            temperature: request.temperature ?? 0.7,
            maxOutputTokens: request.maxTokens,
        },
    });

    // Build content parts
    const contentParts: any[] = [];

    // Add file parts if provided (PDFs, images, etc.)
    if (fileParts && fileParts.length > 0) {
        contentParts.push(...fileParts);
    }

    // Build the text prompt
    let textContent = "";
    if (request.systemPrompt) {
        textContent += `${request.systemPrompt}\n\n`;
    }
    textContent += request.userPrompt;
    contentParts.push({ text: textContent });

    const result = await model.generateContent(contentParts);
    const response = result.response;
    const usage = response.usageMetadata;

    return {
        text: response.text(),
        usage: {
            inputTokens: usage?.promptTokenCount || 0,
            outputTokens: usage?.candidatesTokenCount || 0,
            cachedTokens: usage?.cachedContentTokenCount || 0,
        },
        model: request.model,
        provider: "gemini",
    };
}

/**
 * Generate content using Anthropic Claude models
 */
async function generateWithAnthropic(
    apiKey: string,
    request: GenerationRequest
): Promise<GenerationResponse> {
    const anthropic = new Anthropic({ apiKey });

    const response = await anthropic.messages.create({
        model: request.model,
        max_tokens: request.maxTokens || 4096,
        system: request.systemPrompt,
        messages: [
            { role: "user", content: request.userPrompt }
        ],
    });

    // Extract text from content blocks
    const textContent = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === "text")
        .map(block => block.text)
        .join("\n");

    return {
        text: textContent,
        usage: {
            inputTokens: response.usage.input_tokens,
            outputTokens: response.usage.output_tokens,
            cachedTokens: (response.usage as any).cache_read_input_tokens || 0,
        },
        model: request.model,
        provider: "anthropic",
    };
}

// =====================================
// MAIN ROUTING FUNCTION
// =====================================

/**
 * Generate content using the specified provider
 * Routes to the appropriate provider implementation
 */
export async function generateContent(
    apiKeys: APIKeys,
    request: GenerationRequest,
    fileParts?: any[] // Gemini-only: PDF/image parts
): Promise<GenerationResponse> {
    const { provider } = request;

    switch (provider) {
        case "openai": {
            if (!apiKeys.openai) {
                throw new Error("OpenAI API key not configured. Please add it in Settings.");
            }
            return generateWithOpenAI(apiKeys.openai, request);
        }

        case "gemini": {
            if (!apiKeys.gemini) {
                throw new Error("Gemini API key not configured. Please add it in Settings.");
            }
            return generateWithGemini(apiKeys.gemini, request, fileParts);
        }

        case "anthropic": {
            if (!apiKeys.anthropic) {
                throw new Error("Anthropic API key not configured. Please add it in Settings.");
            }
            return generateWithAnthropic(apiKeys.anthropic, request);
        }

        default:
            throw new Error(`Unknown AI provider: ${provider}`);
    }
}

// =====================================
// MODEL LISTING
// =====================================

/**
 * Get available models for a specific provider
 */
export async function getModelsForProvider(
    apiKey: string,
    provider: AIProvider
): Promise<string[]> {
    switch (provider) {
        case "openai": {
            // OpenAI models - curated list of most useful
            return [
                "gpt-4o",
                "gpt-4o-mini",
                "gpt-4-turbo",
                "gpt-4",
                "gpt-3.5-turbo",
            ];
        }

        case "gemini": {
            try {
                const response = await fetch(
                    `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
                );
                if (!response.ok) {
                    return ["gemini-1.5-flash-8b", "gemini-1.5-flash", "gemini-1.5-pro"];
                }
                const data = await response.json();
                return (data.models || [])
                    .filter((m: any) => m.supportedGenerationMethods?.includes("generateContent"))
                    .map((m: any) => m.name.replace("models/", ""))
                    .sort();
            } catch {
                return ["gemini-1.5-flash-8b", "gemini-1.5-flash", "gemini-1.5-pro"];
            }
        }

        case "anthropic": {
            // Anthropic models - curated list
            return [
                "claude-3-5-sonnet-20241022",
                "claude-3-5-haiku-20241022",
                "claude-3-opus-20240229",
                "claude-3-sonnet-20240229",
                "claude-3-haiku-20240307",
            ];
        }

        default:
            return [];
    }
}

/**
 * Validate that an API key is working
 */
export async function validateApiKey(
    apiKey: string,
    provider: AIProvider
): Promise<{ valid: boolean; error?: string }> {
    try {
        switch (provider) {
            case "openai": {
                const openai = new OpenAI({ apiKey });
                await openai.models.list();
                return { valid: true };
            }

            case "gemini": {
                const response = await fetch(
                    `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
                );
                if (response.ok) {
                    return { valid: true };
                }
                const error = await response.json();
                return { valid: false, error: error.error?.message || "Invalid API key" };
            }

            case "anthropic": {
                // Anthropic doesn't have a simple validation endpoint
                // We'll do a minimal request to check the key
                const anthropic = new Anthropic({ apiKey });
                await anthropic.messages.create({
                    model: "claude-3-haiku-20240307",
                    max_tokens: 1,
                    messages: [{ role: "user", content: "Hi" }],
                });
                return { valid: true };
            }

            default:
                return { valid: false, error: "Unknown provider" };
        }
    } catch (error: any) {
        return {
            valid: false,
            error: error.message || "Failed to validate API key"
        };
    }
}

// =====================================
// CONVEX ACTIONS
// =====================================

/**
 * List available models for a provider
 */
export const listModels = action({
    args: {
        provider: v.string(),
    },
    handler: async (ctx, args): Promise<string[]> => {
        const provider = args.provider as AIProvider;

        // Get API key from environment
        let apiKey = "";
        switch (provider) {
            case "openai":
                apiKey = process.env.OPENAI_API_KEY || "";
                break;
            case "gemini":
                apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "";
                break;
            case "anthropic":
                apiKey = process.env.ANTHROPIC_API_KEY || "";
                break;
        }

        if (!apiKey) {
            // Return default models if no key
            return getModelsForProvider("", provider);
        }

        return getModelsForProvider(apiKey, provider);
    }
});

/**
 * Validate an API key for a provider
 */
export const validateKey = action({
    args: {
        provider: v.string(),
        apiKey: v.string(),
    },
    handler: async (_, args): Promise<{ valid: boolean; error?: string }> => {
        return validateApiKey(args.apiKey, args.provider as AIProvider);
    }
});

/**
 * Generate content using specified provider (exposed as action)
 */
export const generate = action({
    args: {
        provider: v.string(),
        model: v.string(),
        systemPrompt: v.optional(v.string()),
        userPrompt: v.string(),
        temperature: v.optional(v.number()),
        maxTokens: v.optional(v.number()),
    },
    handler: async (_, args): Promise<GenerationResponse> => {
        const apiKeys: APIKeys = {
            openai: process.env.OPENAI_API_KEY,
            gemini: process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY,
            anthropic: process.env.ANTHROPIC_API_KEY,
        };

        return generateContent(apiKeys, {
            provider: args.provider as AIProvider,
            model: args.model,
            systemPrompt: args.systemPrompt,
            userPrompt: args.userPrompt,
            temperature: args.temperature,
            maxTokens: args.maxTokens,
        });
    }
});

// =====================================
// UTILITY FUNCTIONS
// =====================================

/**
 * Get default model for a provider
 */
export function getDefaultModel(provider: AIProvider): string {
    switch (provider) {
        case "openai":
            return "gpt-4o-mini";
        case "gemini":
            return "gemini-1.5-flash-8b";
        case "anthropic":
            return "claude-3-5-haiku-20241022";
        default:
            return "gemini-1.5-flash-8b";
    }
}

/**
 * Calculate estimated cost for a generation
 * Rough estimates based on current pricing (as of Jan 2025)
 */
export function estimateGenerationCost(
    provider: AIProvider,
    model: string,
    inputTokens: number,
    outputTokens: number
): number {
    // Prices per 1M tokens
    const pricing: Record<string, { input: number; output: number }> = {
        // OpenAI
        "gpt-4o": { input: 2.5, output: 10 },
        "gpt-4o-mini": { input: 0.15, output: 0.6 },
        "gpt-4-turbo": { input: 10, output: 30 },
        "gpt-4": { input: 30, output: 60 },
        "gpt-3.5-turbo": { input: 0.5, output: 1.5 },
        // Gemini
        "gemini-1.5-flash-8b": { input: 0.0375, output: 0.15 },
        "gemini-1.5-flash": { input: 0.075, output: 0.3 },
        "gemini-1.5-pro": { input: 1.25, output: 5 },
        // Anthropic
        "claude-3-5-sonnet-20241022": { input: 3, output: 15 },
        "claude-3-5-haiku-20241022": { input: 0.8, output: 4 },
        "claude-3-opus-20240229": { input: 15, output: 75 },
        "claude-3-sonnet-20240229": { input: 3, output: 15 },
        "claude-3-haiku-20240307": { input: 0.25, output: 1.25 },
    };

    const modelPricing = pricing[model] || { input: 1, output: 3 }; // Default fallback

    const inputCost = (inputTokens / 1_000_000) * modelPricing.input;
    const outputCost = (outputTokens / 1_000_000) * modelPricing.output;

    return inputCost + outputCost;
}
