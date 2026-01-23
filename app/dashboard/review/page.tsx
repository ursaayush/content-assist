"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useSearchParams, useRouter } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { FileText, CheckCircle, ArrowRight, Loader2, Copy, History, Clock, ChevronRight, Trash2, Eye, Brain, BookOpen, FileCode, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Id } from "@/convex/_generated/dataModel";

export default function ReviewPage() {
    const searchParams = useSearchParams();
    const sessionId = searchParams?.get("sessionId");
    const router = useRouter();

    // =============================================
    // VERSIONING: Fetch Generation Runs
    // =============================================
    const generationRuns = useQuery(api.generationRuns.listRuns,
        sessionId ? { sessionId: sessionId as Id<"sessions"> } : "skip"
    );
    const deleteRun = useMutation(api.generationRuns.deleteRun);

    // State for version history
    const [selectedRunId, setSelectedRunId] = useState<Id<"generationRuns"> | null>(null);
    const [showHistory, setShowHistory] = useState(true);

    // Auto-select latest run when data loads
    useEffect(() => {
        if (generationRuns && generationRuns.length > 0 && !selectedRunId) {
            setSelectedRunId(generationRuns[0]._id);
        }
    }, [generationRuns, selectedRunId]);

    // Fetch blocks filtered by selected run (or session)
    const sessionData = useQuery(api.scripts.getSession, sessionId ? { sessionId: sessionId as Id<"sessions"> } : "skip");
    const blocksForRun = useQuery(api.blocks.listBlocks,
        sessionId && selectedRunId
            ? { sessionId: sessionId as Id<"sessions">, generationRunId: selectedRunId }
            : sessionId
                ? { sessionId: sessionId as Id<"sessions"> }
                : "skip"
    );

    // State
    const [selectedTab, setSelectedTab] = useState("A");

    // Memoized Grouping
    const variations = useMemo(() => {
        const blocks = blocksForRun || sessionData?.blocks || [];
        if (!blocks.length) return {};

        const groups: Record<string, any[]> = {};
        blocks.forEach((block: any) => {
            const vid = block.variationId || "A"; // Default to A if missing (legacy)
            if (!groups[vid]) groups[vid] = [];
            groups[vid].push(block);
        });

        // Sort blocks within variation
        Object.keys(groups).forEach(key => {
            groups[key].sort((a, b) => a.orderIndex - b.orderIndex);
        });

        return groups;
    }, [blocksForRun, sessionData]);

    const variationKeys = Object.keys(variations).sort();

    // Reset tab when run changes
    useEffect(() => {
        if (variationKeys.length > 0 && !variationKeys.includes(selectedTab)) {
            setSelectedTab(variationKeys[0]);
        }
    }, [selectedRunId, variationKeys]);

    if (!sessionData) {
        return <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin" /></div>;
    }

    const currentBlocks = variations[selectedTab] || [];
    const selectedRun = generationRuns?.find(r => r._id === selectedRunId);

    const handleCopy = () => {
        const text = currentBlocks.map((b: any) => `## ${b.name}\n${b.generatedText}`).join("\n\n");
        navigator.clipboard.writeText(text);
        toast.success("Script copied to clipboard");
    };

    const handleSelect = async () => {
        toast.success(`Variation ${selectedTab} Selected for Production`);
        router.push(`/dashboard/export?sessionId=${sessionId}&variation=${selectedTab}`);
    };

    const handleDeleteRun = async (runId: Id<"generationRuns">, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm("Delete this generation run? This will remove all its variations.")) return;

        try {
            await deleteRun({ runId });
            toast.success("Generation run deleted");
            if (selectedRunId === runId) {
                setSelectedRunId(generationRuns?.find(r => r._id !== runId)?._id || null);
            }
        } catch (e: any) {
            toast.error("Failed to delete: " + e.message);
        }
    };

    const formatRunTime = (timestamp: number) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);

        if (diffMins < 1) return "Just now";
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
        return date.toLocaleDateString();
    };

    return (
        <div className="h-full flex max-w-[1800px] mx-auto">
            {/* Generation History Sidebar - Always visible */}
            {showHistory && (
                <div className="w-64 border-r border-border bg-muted/30 flex flex-col shrink-0">
                    <div className="p-4 border-b border-border">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                            <History className="w-4 h-4" />
                            Version History
                        </h3>
                        <p className="text-xs text-muted-foreground mt-1">
                            {generationRuns?.length || 0} generation{(generationRuns?.length || 0) !== 1 ? "s" : ""}
                        </p>
                    </div>
                    <ScrollArea className="flex-1">
                        <div className="p-2 space-y-1">
                            {/* No runs yet - show helpful message */}
                            {(!generationRuns || generationRuns.length === 0) && (
                                <div className="p-4 text-center text-xs text-muted-foreground">
                                    <div className="mb-2 opacity-50">📦</div>
                                    <p>No generation runs yet.</p>
                                    <p className="mt-1 text-[10px]">Generate variations to start versioning.</p>
                                    {sessionData?.blocks && sessionData.blocks.length > 0 && (
                                        <p className="mt-2 text-[10px] text-amber-500">
                                            (Legacy session - next generation will create Run #1)
                                        </p>
                                    )}
                                </div>
                            )}
                            {/* List runs */}
                            {generationRuns?.map((run, idx) => (
                                <div
                                    key={run._id}
                                    onClick={() => setSelectedRunId(run._id)}
                                    className={`group p-3 rounded-lg cursor-pointer transition-all ${selectedRunId === run._id
                                        ? "bg-primary/10 border border-primary/30"
                                        : "hover:bg-muted border border-transparent"
                                        }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className={`text-sm font-bold ${selectedRunId === run._id ? "text-primary" : "text-foreground"}`}>
                                                Run #{generationRuns.length - idx}
                                            </span>
                                            {idx === 0 && (
                                                <Badge variant="secondary" className="text-[9px] px-1.5 py-0">LATEST</Badge>
                                            )}
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                                            onClick={(e) => handleDeleteRun(run._id, e)}
                                        >
                                            <Trash2 className="w-3 h-3" />
                                        </Button>
                                    </div>
                                    <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                                        <Clock className="w-3 h-3" />
                                        {formatRunTime(run.createdAt)}
                                    </div>
                                    <div className="flex items-center gap-2 mt-2">
                                        <Badge variant={run.status === "COMPLETED" ? "default" : run.status === "FAILED" ? "destructive" : "secondary"} className="text-[9px]">
                                            {run.status}
                                        </Badge>
                                        <span className="text-[10px] text-muted-foreground">
                                            {run.variationCount} var{run.variationCount > 1 ? "s" : ""}
                                        </span>
                                    </div>
                                    {run.notes && (
                                        <p className="text-[10px] text-muted-foreground mt-2 line-clamp-2 italic">
                                            "{run.notes}"
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                </div>
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col p-6 space-y-6 min-w-0">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Variation Review</h1>
                        <p className="text-muted-foreground">
                            Compare the generated drafts and select the best candidate.
                            {selectedRun && generationRuns && generationRuns.length > 1 && (
                                <span className="ml-2 text-primary">
                                    (Viewing Run #{generationRuns.length - generationRuns.findIndex(r => r._id === selectedRunId)})
                                </span>
                            )}
                        </p>
                    </div>
                    <div className="flex gap-2">
                        {generationRuns && generationRuns.length > 1 && (
                            <Button variant="outline" size="sm" onClick={() => setShowHistory(!showHistory)}>
                                <History className="w-4 h-4 mr-2" />
                                {showHistory ? "Hide" : "Show"} History
                            </Button>
                        )}
                        <Button variant="ghost" onClick={() => router.push(`/dashboard/mission?sessionId=${sessionId}&edit=true`)}>Edit Parameters</Button>
                        <Button variant="outline" onClick={handleCopy}><Copy className="w-4 h-4 mr-2" /> Copy Text</Button>
                        <Button onClick={handleSelect} className="bg-primary text-primary-foreground">
                            Select Variation {selectedTab} <ArrowRight className="w-4 h-4 ml-2" />
                        </Button>
                    </div>
                </div>

                {variationKeys.length === 0 ? (
                    <div className="text-center p-12 border border-dashed rounded-lg text-muted-foreground">
                        No variations found. Please go back to Mission Control to generate.
                    </div>
                ) : (
                    <Tabs value={selectedTab} onValueChange={setSelectedTab} className="flex-1 flex flex-col min-h-0">
                        <TabsList className="w-full justify-start h-12 p-1 bg-muted/50">
                            {variationKeys.map(key => (
                                <TabsTrigger key={key} value={key} className="flex-1 text-sm font-bold data-[state=active]:bg-background data-[state=active]:shadow-sm">
                                    Variation {key}
                                    <Badge variant="secondary" className="ml-2 text-[10px]">{variations[key].length} Blocks</Badge>
                                </TabsTrigger>
                            ))}
                        </TabsList>

                        <div className="flex-1 mt-4 min-h-0 border rounded-xl bg-card shadow-sm overflow-hidden flex flex-col">
                            <ScrollArea className="flex-1 p-8">
                                <div className="max-w-3xl mx-auto space-y-8 pb-12">
                                    {/* Header for the Script */}
                                    <div className="text-center space-y-2 mb-12">
                                        <h2 className="text-2xl font-serif font-bold text-foreground">
                                            {sessionData.session?.title || "Untitled Session"}
                                        </h2>
                                        <Badge variant="outline" className="uppercase tracking-widest text-[10px]">
                                            Variation {selectedTab}
                                        </Badge>
                                    </div>

                                    {currentBlocks.map((block: any, i: number) => (
                                        <div key={block._id} className="space-y-4 prose prose-invert max-w-none">
                                            <div className="flex items-center gap-4 text-muted-foreground">
                                                <span className="text-xs font-mono bg-muted px-2 py-1 rounded">BLOCK {i + 1}</span>
                                                <span className="text-xs uppercase tracking-wider font-bold">{block.name}</span>
                                            </div>

                                            <div className="text-lg leading-relaxed font-serif text-foreground/90 whitespace-pre-wrap">
                                                {block.generatedText || <span className="italic opacity-50 text-base font-sans">Generating content...</span>}
                                            </div>

                                            {/* AUDIT TRAIL PANEL */}
                                            <Collapsible className="not-prose">
                                                <CollapsibleTrigger className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors cursor-pointer group">
                                                    <Eye className="w-3 h-3" />
                                                    <span>View Audit Trail</span>
                                                    <ChevronDown className="w-3 h-3 transition-transform group-data-[state=open]:rotate-180" />
                                                    {block.sources && block.sources.length > 0 && (
                                                        <Badge variant="secondary" className="text-[9px] ml-2">
                                                            {block.sources.length} sources
                                                        </Badge>
                                                    )}
                                                </CollapsibleTrigger>
                                                <CollapsibleContent className="mt-4 space-y-4 p-4 bg-muted/30 rounded-lg border border-border/50">
                                                    {/* AI Reasoning */}
                                                    {block.reasoning && (
                                                        <div className="space-y-2">
                                                            <h4 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-muted-foreground">
                                                                <Brain className="w-3 h-3 text-primary" />
                                                                AI Reasoning
                                                            </h4>
                                                            <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">
                                                                {block.reasoning}
                                                            </p>
                                                        </div>
                                                    )}

                                                    {/* Knowledge Sources */}
                                                    {block.sources && block.sources.length > 0 && (
                                                        <div className="space-y-2">
                                                            <h4 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-muted-foreground">
                                                                <BookOpen className="w-3 h-3 text-primary" />
                                                                Knowledge Sources
                                                            </h4>
                                                            <div className="space-y-2 max-h-64 overflow-y-auto">
                                                                {block.sources.map((source: any, idx: number) => (
                                                                    <div key={idx} className="text-xs p-3 bg-background rounded-lg border border-border/30">
                                                                        <div className="flex items-center gap-2 mb-2">
                                                                            <Badge
                                                                                variant={source.type === "RAG" ? "default" : source.type === "FILE" ? "secondary" : "outline"}
                                                                                className="text-[9px]"
                                                                            >
                                                                                {source.type}
                                                                            </Badge>
                                                                            {source.fileName && (
                                                                                <span className="text-muted-foreground">{source.fileName}</span>
                                                                            )}
                                                                            {source.score && (
                                                                                <Badge variant="outline" className="text-[9px] ml-auto">
                                                                                    Score: {source.score.toFixed(2)}
                                                                                </Badge>
                                                                            )}
                                                                        </div>
                                                                        {source.query && (
                                                                            <p className="text-[10px] text-muted-foreground mb-1">
                                                                                Query: &quot;{source.query}&quot;
                                                                            </p>
                                                                        )}
                                                                        <p className="text-muted-foreground line-clamp-3">
                                                                            {source.chunkText}
                                                                        </p>
                                                                        {source.citation && (
                                                                            <p className="text-primary/80 mt-1 italic">
                                                                                Usage: {source.citation}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Prompt Snapshot */}
                                                    {block.promptSnapshot && (
                                                        <details className="group">
                                                            <summary className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-muted-foreground cursor-pointer list-none">
                                                                <FileCode className="w-3 h-3 text-primary" />
                                                                View Full Prompt
                                                                <ChevronRight className="w-3 h-3 transition-transform group-open:rotate-90" />
                                                            </summary>
                                                            <pre className="mt-2 text-[10px] p-4 bg-black/50 rounded-lg overflow-auto max-h-64 text-green-400/80 font-mono whitespace-pre-wrap">
                                                                {block.promptSnapshot}
                                                            </pre>
                                                        </details>
                                                    )}

                                                    {/* No audit data message */}
                                                    {!block.reasoning && (!block.sources || block.sources.length === 0) && !block.promptSnapshot && (
                                                        <p className="text-xs text-muted-foreground italic text-center py-4">
                                                            No audit data available for this block (pre-existing generation)
                                                        </p>
                                                    )}
                                                </CollapsibleContent>
                                            </Collapsible>

                                            {i < currentBlocks.length - 1 && <hr className="border-border/50 my-8" />}
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </div>
                    </Tabs>
                )}
            </div>
        </div>
    );
}
