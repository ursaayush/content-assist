/**
 * User utilities for AATM Studio
 * 
 * IMPORTANT: This is a placeholder implementation.
 * Replace with actual auth when implementing Clerk/NextAuth.
 * 
 * See: https://docs.convex.dev/auth
 */

// Default demo user ID - replace with auth provider
const DEMO_USER_ID = "demo_user";

/**
 * Get the current user ID.
 * In production, this should come from your auth provider.
 * 
 * @example
 * // With Clerk (future implementation):
 * import { useUser } from "@clerk/nextjs";
 * const { user } = useUser();
 * const userId = user?.id;
 */
export function getCurrentUserId(): string {
    // TODO: Replace with actual auth
    // import { useUser } from "@clerk/nextjs";
    // const { user } = useUser();
    // return user?.id ?? null;

    return DEMO_USER_ID;
}

/**
 * Check if user is authenticated
 * Always returns true for demo mode
 */
export function isAuthenticated(): boolean {
    // TODO: Replace with actual auth check
    return true;
}

/**
 * Validate a Convex ID string
 */
export function isValidId(id: string | null | undefined): id is string {
    return typeof id === "string" && id.length > 0;
}

/**
 * Safe ID parser - returns null if invalid
 */
export function parseId<T extends string>(
    id: string | null | undefined
): T | null {
    if (!isValidId(id)) return null;
    return id as T;
}
