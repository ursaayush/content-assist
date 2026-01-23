/**
 * Simple rate limiter for Convex actions.
 * Tracks usage per user/key and enforces limits.
 * 
 * Uses in-memory tracking (resets on function cold start).
 * For production, consider using a persistent store like Redis.
 */

interface RateLimitConfig {
    /** Max requests per window */
    limit: number;
    /** Window duration in milliseconds */
    windowMs: number;
}

interface RateLimitResult {
    ok: boolean;
    remaining: number;
    resetAt: number;
    retryAfterMs?: number;
}

// In-memory store for rate limit tracking
// Key: userId or custom key, Value: { count, windowStart }
const rateLimitStore = new Map<string, { count: number; windowStart: number }>();

/**
 * Default rate limits
 */
export const RATE_LIMITS = {
    // AI generation calls
    AI_GENERATION: { limit: 20, windowMs: 60 * 1000 },  // 20 per minute
    AI_GENERATION_HOURLY: { limit: 100, windowMs: 60 * 60 * 1000 },  // 100 per hour

    // Vector operations
    VECTOR_SEARCH: { limit: 50, windowMs: 60 * 1000 },  // 50 per minute

    // File uploads
    FILE_UPLOAD: { limit: 10, windowMs: 60 * 1000 },  // 10 per minute
};

/**
 * Check if a request is allowed under the rate limit.
 * 
 * @param key Unique key for the rate limit (e.g., userId + action)
 * @param config Rate limit configuration
 * @returns Result indicating if request is allowed and remaining quota
 * 
 * @example
 * const result = checkRateLimit(`user123:ai_generation`, RATE_LIMITS.AI_GENERATION);
 * if (!result.ok) {
 *   throw new Error(`Rate limited. Try again in ${result.retryAfterMs}ms`);
 * }
 */
export function checkRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
    const now = Date.now();
    const entry = rateLimitStore.get(key);

    // Check if we have an existing window
    if (entry) {
        const windowEnd = entry.windowStart + config.windowMs;

        // Window still active
        if (now < windowEnd) {
            if (entry.count >= config.limit) {
                return {
                    ok: false,
                    remaining: 0,
                    resetAt: windowEnd,
                    retryAfterMs: windowEnd - now,
                };
            }

            // Increment count
            entry.count++;
            rateLimitStore.set(key, entry);

            return {
                ok: true,
                remaining: config.limit - entry.count,
                resetAt: windowEnd,
            };
        }
    }

    // Start new window
    rateLimitStore.set(key, { count: 1, windowStart: now });

    return {
        ok: true,
        remaining: config.limit - 1,
        resetAt: now + config.windowMs,
    };
}

/**
 * Rate limit decorator for action handlers.
 * Throws an error if rate limit is exceeded.
 * 
 * @example
 * // In your action handler:
 * await enforceRateLimit(`${userId}:ai_generation`, RATE_LIMITS.AI_GENERATION);
 * // ... rest of handler
 */
export function enforceRateLimit(key: string, config: RateLimitConfig): void {
    const result = checkRateLimit(key, config);

    if (!result.ok) {
        const retryAfterSec = Math.ceil((result.retryAfterMs || 0) / 1000);
        throw new Error(
            `Rate limit exceeded. Please try again in ${retryAfterSec} seconds.`
        );
    }
}

/**
 * Get current rate limit status without incrementing counter.
 */
export function getRateLimitStatus(key: string, config: RateLimitConfig): {
    used: number;
    limit: number;
    remaining: number;
    resetAt: number;
} {
    const now = Date.now();
    const entry = rateLimitStore.get(key);

    if (!entry || now >= entry.windowStart + config.windowMs) {
        return {
            used: 0,
            limit: config.limit,
            remaining: config.limit,
            resetAt: now + config.windowMs,
        };
    }

    return {
        used: entry.count,
        limit: config.limit,
        remaining: Math.max(0, config.limit - entry.count),
        resetAt: entry.windowStart + config.windowMs,
    };
}

/**
 * Clear rate limit for a specific key (useful for testing or admin overrides)
 */
export function clearRateLimit(key: string): void {
    rateLimitStore.delete(key);
}

/**
 * Clear all rate limits (useful for testing)
 */
export function clearAllRateLimits(): void {
    rateLimitStore.clear();
}
