"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import BiologyPanel from "./BiologyPanel";
import TimelinePanel from "./TimelinePanel";
import Navigation from "./ConsoleNav";
import { useStudioStore } from "./useStudioStore";
import { useEffect } from "react";

export default function AssemblyPage() {
    // Session Loading Logic 
    // In a real app, this would come from the URL slug /assembly/[sessionId]
    // For now we grab the latest active session or most recent
    const sessions = useQuery(api.sessions.listSessions, { userId: "demo_user" });
    const latestSession = sessions?.[0];
    const { updateContext } = useStudioStore();

    // Sync Store (Hydration)
    useEffect(() => {
        if (latestSession?.globalContext) {
            updateContext(latestSession.globalContext);
        }
    }, [latestSession, updateContext]);

    // Layout: Single Column "Flow" (Responsive)
    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden font-sans">
            {/* 1. Global Navigation */}
            <Navigation />

            {/* 2. Main Content Area */}
            <div className="flex-1 flex flex-col overflow-y-auto">

                {/* Section A: Head's Up Display (Biology Context) */}
                <BiologyPanel sessionId={latestSession?._id} variant="horizontal" />

                {/* Section B: The Assembly Floor */}
                <div className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8">
                    <div className="rounded-2xl border bg-card/50 shadow-sm overflow-hidden min-h-[600px] h-full flex flex-col">
                        <TimelinePanel sessionId={latestSession?._id} />
                    </div>
                </div>

                {/* Footer / Status Bar could go here */}
            </div>
        </div>
    );
}
