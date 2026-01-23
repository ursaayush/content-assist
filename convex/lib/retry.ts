/**
 * Retry utilities with exponential backoff for AI calls and other async operations.
 */

export interface RetryOptions {
    maxAttempts?: number;
    initialDelayMs?: number;
    maxDelayMs?: number;
    backoffMultiplier?: number;
    retryOn?: (error: Error) => boolean;
    onRetry?: (attempt: number, error: Error) => void;
}

const DEFAULT_OPTIONS: Required<Omit<RetryOptions, 'retryOn' | 'onRetry'>> = {
    maxAttempts: 3,
    initialDelayMs: 1000,
    maxDelayMs: 10000,
    backoffMultiplier: 2,
};

/**
 * Sleep for a specified duration
 */
function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Determine if an error is retryable (transient)
 */
function isRetryableError(error: Error): boolean {
    const message = error.message.toLowerCase();

    // Common transient error patterns
    const transientPatterns = [
        'rate limit',
        'rate_limit',
        'too many requests',
        '429',
        'timeout',
        'timed out',
        'network',
        'econnreset',
        'econnrefused',
        'socket hang up',
        'temporary',
        'unavailable',
        '503',
        '502',
        'internal server error',
        '500',
        'retry',
    ];

    return transientPatterns.some(pattern => message.includes(pattern));
}

/**
 * Execute an async function with retry logic and exponential backoff.
 * 
 * @example
 * const result = await withRetry(
 *   () => model.generateContent(prompt),
 *   { maxAttempts: 3, initialDelayMs: 1000 }
 * );
 */
export async function withRetry<T>(
    fn: () => Promise<T>,
    options: RetryOptions = {}
): Promise<T> {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    let lastError: Error | null = null;
    let delay = opts.initialDelayMs;

    for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error instanceof Error ? error : new Error(String(error));

            // Check if we should retry
            const shouldRetry = opts.retryOn
                ? opts.retryOn(lastError)
                : isRetryableError(lastError);

            // Last attempt or non-retryable error
            if (attempt === opts.maxAttempts || !shouldRetry) {
                throw lastError;
            }

            // Notify about retry
            if (opts.onRetry) {
                opts.onRetry(attempt, lastError);
            }

            // Wait before next attempt
            await sleep(delay);

            // Exponential backoff with jitter
            const jitter = Math.random() * 0.1 * delay;
            delay = Math.min(delay * opts.backoffMultiplier + jitter, opts.maxDelayMs);
        }
    }

    throw lastError || new Error("Retry failed with unknown error");
}

/**
 * Wrapper for Gemini API calls with sensible retry defaults
 */
export async function withAIRetry<T>(
    fn: () => Promise<T>,
    onRetry?: (attempt: number, error: Error) => void
): Promise<T> {
    return withRetry(fn, {
        maxAttempts: 3,
        initialDelayMs: 1000,
        maxDelayMs: 8000,
        backoffMultiplier: 2,
        onRetry: onRetry || ((attempt, error) => {
            console.log(`[AI Retry] Attempt ${attempt} failed: ${error.message}. Retrying...`);
        }),
    });
}
