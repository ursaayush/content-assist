"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, Download, FileJson, FileText, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export default function ExportPage() {
    const searchParams = useSearchParams();
    const sessionId = searchParams?.get("sessionId");

    const variationId = searchParams?.get("variation") || "A";

    const session = useQuery(api.sessions.getSession, sessionId ? { id: sessionId as any } : "skip");
    const allBlocks = useQuery(api.blocks.listBlocks, sessionId ? { sessionId: sessionId as any } : "skip");

    const blocks = allBlocks?.filter((b: any) => (b.variationId || "A") === variationId) || [];
    const isReady = session && allBlocks;

    // Helper to Download File
    const downloadFile = (filename: string, content: string, type: string) => {
        const element = document.createElement("a");
        const file = new Blob([content], { type: type });
        element.href = URL.createObjectURL(file);
        element.download = filename;
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
    };

    const handleDownloadScript = () => {
        if (!session || !blocks) return;

        const date = new Date().toISOString().split("T")[0];
        const filename = `Session_${session.title?.replace(/\s+/g, "_") || "Untitled"}_${date}.md`;

        const content = `
# ${session.title || "Untitled Session"}
**Date:** ${date}
**Arena:** ${session.globalContext.arena}
**Goal:** ${session.masterGoal || "No goal defined"}

---

${blocks.map((b: any) => `
## Block ${b.orderIndex + 1}: ${b.name || "Untitled Block"}
**Directives:** ${b.customDirective}
**Agent:** ${b.assignedAgentId || "Orchestrator"}

${b.generatedText || "(Content Pending)"}

---
`).join("\n")}
        `.trim();

        downloadFile(filename, content, "text/markdown");
        toast.success("Script Downloaded");
    };

    const handleDownloadJSON = () => {
        if (!session || !blocks) return;

        const date = new Date().toISOString().split("T")[0];
        const filename = `Session_Assets_${session.title?.replace(/\s+/g, "_") || "Untitled"}_${date}.json`;

        const data = {
            metadata: {
                id: session._id,
                title: session.title,
                created_at: session.created_at,
                context: session.globalContext
            },
            blocks: blocks.map((b: any) => ({
                id: b._id,
                index: b.orderIndex,
                name: b.name,
                directive: b.customDirective,
                content: b.generatedText,
                reasoning: b.reasoning
            }))
        };

        downloadFile(filename, JSON.stringify(data, null, 2), "application/json");
        toast.success("Assets Downloaded");
    };

    if (!sessionId) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground space-y-4">
                <p>Please select a session to export.</p>
            </div>
        );
    }

    if (!isReady) {
        return (
            <div className="flex flex-col items-center justify-center h-full">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto space-y-8">
            <div className="space-y-2 text-center">
                <h1 className="text-3xl font-bold tracking-tight">Production Export</h1>
                <div className="flex items-center justify-center gap-2 text-muted-foreground">
                    <p>Ship the product. Download the assets.</p>
                    <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold border border-primary/20">
                        Variation {variationId}
                    </span>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Script Card */}
                <Card className="bg-card border-primary/20">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="w-5 h-5 text-primary" />
                            The Script
                        </CardTitle>
                        <CardDescription>
                            Clean Markdown file formatting the entire session into a readable script.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-2 text-sm text-muted-foreground mb-6">
                            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-500" /> Includes Global Context</li>
                            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-500" /> Formatted Headers</li>
                            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-500" /> Agent Directives visible</li>
                        </ul>
                        <Button className="w-full" onClick={handleDownloadScript}>
                            <Download className="w-4 h-4 mr-2" /> Download Markdown
                        </Button>
                    </CardContent>
                </Card>

                {/* Dev Card */}
                <Card className="bg-card border-primary/20">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <FileJson className="w-5 h-5 text-amber-500" />
                            Developer Assets
                        </CardTitle>
                        <CardDescription>
                            Raw JSON data containing all metadata, reasoning, and logic for implementation.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-2 text-sm text-muted-foreground mb-6">
                            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-500" /> Full Metadata Object</li>
                            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-500" /> Reasoning Logic included</li>
                            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-500" /> Block Order preserved</li>
                        </ul>
                        <Button variant="secondary" className="w-full" onClick={handleDownloadJSON}>
                            <Download className="w-4 h-4 mr-2" /> Download JSON
                        </Button>
                    </CardContent>
                </Card>
            </div>

            {/* Preview */}
            <div className="pt-8 border-t">
                <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-4">Script Preview</h3>
                <div className="bg-muted/30 p-6 rounded-lg font-mono text-xs whitespace-pre-wrap max-h-[400px] overflow-y-auto border">
                    {blocks.map((b: any) => `[BLOCK ${b.orderIndex + 1}: ${b.name}]\n${b.generatedText || "(Pending)"}\n`).join("\n")}
                </div>
            </div>
        </div>
    );
}
