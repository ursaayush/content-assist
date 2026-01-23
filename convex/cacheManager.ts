/**
 * convex/cacheManager.ts
 * Convex Actions for managing Gemini context caches.
 * 
 * NOTE: All cache operations are inlined here to avoid Convex bundling issues
 * with @google/generative-ai/server imports in lib files.
 */

"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { GoogleAICacheManager } from "@google/generative-ai/server";

// =====================================
// TYPES
// =====================================

interface CacheEntry {
    name: string;
    model: string;
    expiresAt: number;
    fileUris: string[];
    tokenCount?: number;
}

// In-memory registry (lives within Convex action runtime)
const cacheRegistry = new Map<string, CacheEntry>();

// =====================================
// INTERNAL CACHE FUNCTIONS
// =====================================

function getCacheKey(fileUris: string[], model: string): string {
    return `${model}:${fileUris.sort().join('|')}`;
}

async function getOrCreateCacheInternal(
    apiKey: string,
    fileUris: string[],
    modelName: string,
    systemInstruction?: string,
    ttlSeconds: number = 28800 // 8 hours default
): Promise<{ cacheName: string; isNew: boolean; tokenCount?: number }> {
    if (fileUris.length === 0) {
        throw new Error("Cannot create cache with no files");
    }

    const cacheKey = getCacheKey(fileUris, modelName);
    const existing = cacheRegistry.get(cacheKey);

    // Check in-memory registry first
    if (existing && existing.expiresAt > Date.now()) {
        console.log(`[CACHE HIT] Reusing from registry: ${existing.name}`);
        return {
            cacheName: existing.name,
            isNew: false,
            tokenCount: existing.tokenCount
        };
    }

    // Check Gemini API for existing caches (cross-session reuse)
    const cacheManager = new GoogleAICacheManager(apiKey);
    try {
        const cachedList = await cacheManager.list();
        const targetModel = `models/${modelName}`;

        for await (const cache of cachedList.cachedContents || []) {
            // Check if cache is for same model and not expired
            if (cache.name && cache.model === targetModel && cache.expireTime) {
                const expiresAt = new Date(cache.expireTime).getTime();
                if (expiresAt > Date.now()) {
                    console.log(`[CACHE HIT] Found existing Gemini cache: ${cache.name}`);

                    // Store in local registry for faster lookups
                    cacheRegistry.set(cacheKey, {
                        name: cache.name,
                        model: modelName,
                        expiresAt,
                        fileUris,
                        tokenCount: (cache as any).usageMetadata?.totalTokenCount
                    });

                    return {
                        cacheName: cache.name,
                        isNew: false,
                        tokenCount: (cache as any).usageMetadata?.totalTokenCount
                    };
                }
            }
        }
    } catch (listError: any) {
        console.warn(`[CACHE] Could not list existing caches: ${listError.message}`);
    }

    // No existing cache found - create new one
    console.log(`[CACHE MISS] Creating new cache for ${fileUris.length} files...`);

    const contentParts = fileUris.map(uri => ({
        fileData: {
            mimeType: "application/pdf",
            fileUri: uri
        }
    }));

    const cached = await cacheManager.create({
        model: `models/${modelName}`,
        contents: [{
            role: "user",
            parts: contentParts
        }],
        systemInstruction: systemInstruction,
        ttlSeconds: ttlSeconds
    });

    const entry: CacheEntry = {
        name: cached.name!,
        model: modelName,
        expiresAt: Date.now() + (ttlSeconds * 1000),
        fileUris,
        tokenCount: (cached as any).usageMetadata?.totalTokenCount
    };

    cacheRegistry.set(cacheKey, entry);
    console.log(`[CACHE CREATED] ${cached.name} | ${entry.tokenCount || 'unknown'} tokens`);

    return {
        cacheName: cached.name!,
        isNew: true,
        tokenCount: entry.tokenCount
    };
}

async function listCachesInternal(apiKey: string): Promise<CacheEntry[]> {
    const cacheManager = new GoogleAICacheManager(apiKey);
    const result: CacheEntry[] = [];

    try {
        const caches = await cacheManager.list();
        for await (const cache of caches.cachedContents || []) {
            if (cache.name && cache.expireTime) {
                result.push({
                    name: cache.name,
                    model: cache.model || 'unknown',
                    expiresAt: new Date(cache.expireTime).getTime(),
                    fileUris: [],
                    tokenCount: (cache as any).usageMetadata?.totalTokenCount
                });
            }
        }
    } catch (error: any) {
        console.error(`[CACHE LIST ERROR] ${error.message}`);
    }

    return result;
}

async function deleteCacheInternal(apiKey: string, cacheName: string): Promise<boolean> {
    const cacheManager = new GoogleAICacheManager(apiKey);

    try {
        await cacheManager.delete(cacheName);
        console.log(`[CACHE DELETED] ${cacheName}`);

        for (const [key, entry] of cacheRegistry.entries()) {
            if (entry.name === cacheName) {
                cacheRegistry.delete(key);
                break;
            }
        }

        return true;
    } catch (error: any) {
        console.error(`[CACHE DELETE ERROR] ${error.message}`);
        return false;
    }
}

async function clearAllCachesInternal(apiKey: string): Promise<number> {
    const caches = await listCachesInternal(apiKey);
    let deleted = 0;

    for (const cache of caches) {
        if (await deleteCacheInternal(apiKey, cache.name)) {
            deleted++;
        }
    }

    cacheRegistry.clear();
    console.log(`[CACHE CLEARED] Deleted ${deleted} caches`);
    return deleted;
}

function formatTimeRemaining(expiresAt: number): string {
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) return "Expired";

    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
}

// =====================================
// PUBLIC API ACTIONS
// =====================================

/**
 * List all active Gemini context caches
 */
export const listContextCaches = action({
    args: {},
    handler: async (): Promise<{
        caches: Array<{
            name: string;
            model: string;
            expiresAt: number;
            tokenCount?: number;
            expiresIn: string;
        }>;
    }> => {
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

        const caches = await listCachesInternal(apiKey);

        return {
            caches: caches.map(c => ({
                name: c.name,
                model: c.model,
                expiresAt: c.expiresAt,
                tokenCount: c.tokenCount,
                expiresIn: formatTimeRemaining(c.expiresAt)
            }))
        };
    }
});

/**
 * Delete a specific cache by name
 */
export const deleteContextCache = action({
    args: {
        cacheName: v.string()
    },
    handler: async (_, args): Promise<{ success: boolean }> => {
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

        const success = await deleteCacheInternal(apiKey, args.cacheName);
        return { success };
    }
});

/**
 * Clear all caches
 */
export const clearAllContextCaches = action({
    args: {},
    handler: async (): Promise<{ deletedCount: number }> => {
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

        const deletedCount = await clearAllCachesInternal(apiKey);
        return { deletedCount };
    }
});

/**
 * Get or create a cache for files (used by generateBatchVariations)
 */
export const getOrCreateContextCache = action({
    args: {
        fileUris: v.array(v.string()),
        modelName: v.string(),
        systemInstruction: v.optional(v.string()),
        ttlSeconds: v.optional(v.number())
    },
    handler: async (_, args): Promise<{ cacheName: string; isNew: boolean; tokenCount?: number }> => {
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

        return await getOrCreateCacheInternal(
            apiKey,
            args.fileUris,
            args.modelName,
            args.systemInstruction,
            args.ttlSeconds || 14400
        );
    }
});
