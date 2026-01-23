"use client";

/**
 * Mission Page Router
 * 
 * This file routes between the legacy implementation (20+ useState hooks)
 * and the new refactored implementation (Zustand store with optimistic updates).
 * 
 * Use the URL parameter ?version=new to test the refactored version.
 * Remove this router once the refactored version is stable.
 */

import { useSearchParams } from "next/navigation";
import LegacyMissionPage from "./LegacyMissionPage";
import MissionPageRefactored from "./MissionPageRefactored";

// Feature flag for the new implementation
const USE_NEW_BY_DEFAULT = false; // Set to true when ready to roll out

export default function MissionPage() {
    const searchParams = useSearchParams();
    const versionParam = searchParams?.get("version");

    // Use new version if:
    // 1. URL param ?version=new is set, OR
    // 2. USE_NEW_BY_DEFAULT is true AND version param is not "legacy"
    const useNewVersion =
        versionParam === "new" ||
        (USE_NEW_BY_DEFAULT && versionParam !== "legacy");

    if (useNewVersion) {
        return <MissionPageRefactored />;
    }

    return <LegacyMissionPage />;
}
