"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useSearchParams } from "next/navigation";
import BiologyPanel from "@/app/assembly/BiologyPanel";
import TimelinePanel from "@/app/assembly/TimelinePanel";
import { useEffect } from "react";
import { useStudioStore } from "@/app/assembly/useStudioStore";
import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

export default function StudioPage() {
    const searchParams = useSearchParams();
    const sessionId = searchParams?.get("sessionId");

    // API
    const session = useQuery(api.sessions.getSession, sessionId ? { id: sessionId as any } : "skip");
    const { updateContext } = useStudioStore();

    // Sync Context
    useEffect(() => {
        if (session?.globalContext) {
            updateContext(session.globalContext);
        }
    }, [session, updateContext]);

    if (!sessionId) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground space-y-4">
                <div className="p-4 rounded-full bg-secondary/50">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
                <p>Please initialize a mission first.</p>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col space-y-4 overflow-hidden">
            {/* Top Bar: Biology / Context / HUD */}
            <div className="shrink-0">
                <BiologyPanel sessionId={sessionId} variant="horizontal" />
            </div>

            {/* Main Workspace */}
            <div className="flex-1 min-h-0 relative rounded-2xl border border-border bg-card/30 overflow-hidden shadow-inner">
                <TimelinePanel sessionId={sessionId} />
            </div>
        </div>
    );
}
