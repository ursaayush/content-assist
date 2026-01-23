"use client";

import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Loader2, Plus, ChevronRight, Layers, FileText, ArrowRight, Trash2, Terminal,
    ChevronDown, ChevronUp, Zap, Map, Package, Eye, Brain, BookOpen, FileCode,
    MoreHorizontal, Pencil, X, Check, Search, ArrowUpDown
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { getCurrentUserId } from "@/lib/user";

// Step Components
import ContextStep from "@/components/experience/ContextStep";
import AuditStep from "@/components/experience/AuditStep";

// 6-step workflow: Context → Audit → Confirm → Generate → Review → Export
const WORKFLOW_STEPS = [
    { id: "context", label: "Context", description: "Define the situation" },
    { id: "audit", label: "Audit", description: "Review sources & prompt" },
    { id: "confirm", label: "Confirm", description: "Final prompt review" },
    { id: "generate", label: "Generate", description: "AI generation in progress" },
    { id: "review", label: "Review", description: "View variations" },
    { id: "export", label: "Export", description: "Export selected variation" },
] as const;

type StepId = typeof WORKFLOW_STEPS[number]["id"];

export default function ExperiencePage() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const userId = getCurrentUserId();

    const sessionId = searchParams?.get("sessionId") as Id<"sessions"> | null;
    const stepParam = (searchParams?.get("step") || "review") as StepId;

    // State
    const [currentStep, setCurrentStep] = useState<StepId>(stepParam);
    const [selectedVersionId, setSelectedVersionId] = useState<Id<"generationRuns"> | null>(null);
    const [selectedVariation, setSelectedVariation] = useState("A");
    const [showLogs, setShowLogs] = useState(false);

    // Inline editing state
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingTitle, setEditingTitle] = useState("");

    // Search and sort state
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState<"recent" | "name" | "versions">("recent");

    // Audit data (passed from Audit to Confirm step)
    const [auditData, setAuditData] = useState<any>(null);
    const [finalPromptData, setFinalPromptData] = useState<{ prompt: string; files: string[] } | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);

    // Queries
    const sessions = useQuery(api.sessions.listSessions, { userId });
    const session = useQuery(api.sessions.getSession, sessionId ? { id: sessionId } : "skip");
    const generationRuns = useQuery(api.generationRuns.listRuns, sessionId ? { sessionId } : "skip");
    const logs = useQuery(api.sessions.getLogs, sessionId ? { sessionId } : "skip");

    // Fetch blocks for selected version
    const blocksForVersion = useQuery(api.blocks.listBlocks,
        sessionId && selectedVersionId
            ? { sessionId, generationRunId: selectedVersionId }
            : sessionId
                ? { sessionId }
                : "skip"
    );

    // Mutations and Actions
    const createSession = useMutation(api.sessions.createSession);
    const deleteSession = useMutation(api.sessions.deleteSession);
    const renameSession = useMutation(api.sessions.renameSession);
    const deleteRun = useMutation(api.generationRuns.deleteRun);
    const resetSession = useMutation(api.sessions.resetSession);
    const createPendingRun = useMutation(api.generationRuns.createPendingRun);
    const generateBatchVariations = useAction(api.ai_actions.generateBatchVariations);

    // Sync step from URL on mount
    useEffect(() => {
        if (stepParam && stepParam !== currentStep) {
            setCurrentStep(stepParam);
        }
    }, [stepParam]);

    // Auto-select latest version on load
    useEffect(() => {
        if (generationRuns && generationRuns.length > 0 && !selectedVersionId) {
            const latestRun = generationRuns[0];
            setSelectedVersionId(latestRun._id);
            if (!searchParams?.get("step")) {
                setCurrentStep("review");
            }
        }
    }, [generationRuns, selectedVersionId]);

    // Filtered and sorted sessions
    const filteredSessions = useMemo(() => {
        if (!sessions) return [];

        let filtered = sessions.filter((s: any) => {
            const title = (s.title || "Untitled").toLowerCase();
            return title.includes(searchQuery.toLowerCase());
        });

        // Sort
        filtered.sort((a: any, b: any) => {
            if (sortBy === "recent") {
                return (b.lastActivity || b.created_at) - (a.lastActivity || a.created_at);
            } else if (sortBy === "name") {
                return (a.title || "Untitled").localeCompare(b.title || "Untitled");
            } else if (sortBy === "versions") {
                return (b.versionCount || 0) - (a.versionCount || 0);
            }
            return 0;
        });

        return filtered;
    }, [sessions, searchQuery, sortBy]);

    // Determine session state
    const hasVersions = generationRuns && generationRuns.length > 0;

    // Get current draft run (only if selected version is PENDING)
    const currentDraftRun = useMemo(() => {
        if (!selectedVersionId || !generationRuns) return null;
        const run = generationRuns.find(r => r._id === selectedVersionId);
        return run?.status === "PENDING" ? run : null;
    }, [selectedVersionId, generationRuns]);

    // Group blocks by variation
    const variations = useMemo(() => {
        if (!blocksForVersion) return {};
        const groups: Record<string, any[]> = {};
        blocksForVersion.forEach((block: any) => {
            const vid = block.variationId || "A";
            if (!groups[vid]) groups[vid] = [];
            groups[vid].push(block);
        });
        Object.keys(groups).forEach(key => {
            groups[key].sort((a, b) => a.orderIndex - b.orderIndex);
        });
        return groups;
    }, [blocksForVersion]);

    const variationKeys = Object.keys(variations).sort();
    const currentBlocks = variations[selectedVariation] || [];

    // Navigate to step (update URL)
    const navigateToStep = (step: StepId) => {
        setCurrentStep(step);
        const url = new URL(window.location.href);
        url.searchParams.set("step", step);
        router.push(url.pathname + url.search);
    };

    // Create new experience
    const handleCreateExperience = async () => {
        try {
            const id = await createSession({
                userId,
                title: `Experience ${new Date().toLocaleDateString()}`,
                globalContext: {
                    arena: "", energy: "",
                    profile: { persona: "Autopilot", reaction: "Observe", winningForce: "Presence", currentIdentity: "", targetIdentity: "Visionary" },
                    physics: { theme: "General", sensation: "", breathType: "Deep" }
                }
            });
            router.push(`/dashboard/experience?sessionId=${id}&step=context`);
            toast.success("Experience created");
        } catch (e) {
            toast.error("Failed to create experience");
        }
    };

    // Delete version
    const handleDeleteVersion = async (runId: Id<"generationRuns">) => {
        if (!confirm("Delete this version? This will remove all its variations.")) return;
        try {
            await deleteRun({ runId });
            toast.success("Version deleted");
            if (selectedVersionId === runId) {
                setSelectedVersionId(generationRuns?.find(r => r._id !== runId)?._id || null);
            }
        } catch (e: any) {
            toast.error("Failed to delete: " + e.message);
        }
    };

    // Prepare final prompt from audit data
    const prepareAndShowFinalPrompt = (data: any) => {
        setAuditData(data);

        // Compile prompt from sections
        let fullPrompt = "";
        if (data.promptSections && data.promptSections.length > 0) {
            fullPrompt = data.promptSections
                .map((section: any, idx: number) => {
                    const content = data.editedSections?.[idx] ?? section.content;
                    return `=== ${section.title} ===\n${content}`;
                })
                .join("\n\n");
        } else {
            fullPrompt = data.fullPrompt || "(No prompt available)";
        }

        // Get files being sent
        const filesBeingSent = (data.contextFiles || [])
            .filter((f: any) => !data.excludedFileIds?.has(f.id || f.name))
            .map((f: any) => f.name);

        setFinalPromptData({ prompt: fullPrompt, files: filesBeingSent });
        navigateToStep("confirm");
    };

    // Confirm and start generation
    const confirmBatchGeneration = async () => {
        if (!sessionId || !auditData) return;

        setIsGenerating(true);
        navigateToStep("generate");

        try {
            // Reset session for fresh generation
            await resetSession({ sessionId });

            // Build a default blueprint since we skipped Strategy step
            const blueprint = {
                manifesto: "Context-Driven Generation",
                blocks: [{
                    name: "Complete Session Script",
                    outcome: "Full Transformation",
                    duration: "Full",
                    customDirective: "Generate the entire script based on the context.",
                    agentId: session?.orchestratorAgentId
                }]
            };

            await generateBatchVariations({
                sessionId,
                blueprint,
                variationCount: 3,
                configOverrides: auditData.config,
                excludedFileIds: Array.from(auditData.excludedFileIds || []),
                editedSections: auditData.editedSections
            });

            // Clean up the PENDING draft run (a new COMPLETED run was created)
            if (currentDraftRun) {
                await deleteRun({ runId: currentDraftRun._id });
            }

            toast.success("Generation Complete!");
            setIsGenerating(false);
            // Reset selectedVersionId so auto-select effect picks up the new version
            setSelectedVersionId(null);
            navigateToStep("review");
        } catch (e: any) {
            toast.error("Generation failed: " + e.message);
            setIsGenerating(false);
        }
    };

    // Format time helper
    const formatTime = (timestamp: number) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMins = Math.floor((now.getTime() - date.getTime()) / 60000);
        if (diffMins < 1) return "Just now";
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
        return date.toLocaleDateString();
    };

    // ================================================
    // NO SESSION SELECTED - SHOW DASHBOARD
    // ================================================
    if (!sessionId) {
        return (
            <div className="h-full flex flex-col">
                <div className="shrink-0 border-b border-border/50 px-8 py-8 bg-gradient-to-r from-primary/10 via-violet-500/5 to-transparent relative overflow-hidden">
                    {/* Background decoration */}
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
                    <div className="flex items-center justify-between relative z-10">
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text">Experiences</h1>
                            <p className="text-muted-foreground/80 mt-2">Create and manage AI-generated transformational experiences</p>
                        </div>
                        <Button onClick={handleCreateExperience} variant="gradient" size="lg" className="gap-2">
                            <Plus className="w-4 h-4" />
                            New Experience
                        </Button>
                    </div>
                </div>

                <div className="flex-1 p-8 overflow-auto">
                    {sessions && sessions.length > 0 ? (
                        <div className="max-w-4xl">
                            {/* Search and Sort Controls */}
                            <div className="flex items-center gap-3 mb-6">
                                <div className="relative flex-1 max-w-sm">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search experiences..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-9 h-9"
                                    />
                                </div>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="outline" size="sm" className="gap-2 h-9">
                                            <ArrowUpDown className="w-3.5 h-3.5" />
                                            {sortBy === "recent" ? "Recent" : sortBy === "name" ? "Name" : "Versions"}
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem onClick={() => setSortBy("recent")}>
                                            Most Recent
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => setSortBy("name")}>
                                            Name (A-Z)
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => setSortBy("versions")}>
                                            Most Versions
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                                <span className="text-sm text-muted-foreground">
                                    {filteredSessions.length} of {sessions.length}
                                </span>
                            </div>

                            {/* List Header */}
                            <div className="flex items-center gap-4 px-4 py-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground border-b border-border/50 mb-2">
                                <span className="flex-1">Name</span>
                                <span className="w-24 text-center">Status</span>
                                <span className="w-32 text-right">Last Activity</span>
                                <span className="w-20"></span>
                            </div>

                            {/* List Items */}
                            <div className="space-y-1">
                                {filteredSessions.map((s: any) => (
                                    <div
                                        key={s._id}
                                        className="group flex items-center gap-4 px-4 py-3.5 rounded-lg hover:bg-secondary/40 cursor-pointer transition-all duration-150"
                                        onClick={() => {
                                            if (editingId !== s._id) {
                                                router.push(`/dashboard/experience?sessionId=${s._id}`);
                                            }
                                        }}
                                    >
                                        {/* Title */}
                                        <div className="flex-1 min-w-0">
                                            {editingId === s._id ? (
                                                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                                    <Input
                                                        autoFocus
                                                        value={editingTitle}
                                                        onChange={(e) => setEditingTitle(e.target.value)}
                                                        className="h-8 text-sm font-medium max-w-xs"
                                                        onKeyDown={(e) => {
                                                            if (e.key === "Enter") {
                                                                renameSession({ sessionId: s._id, title: editingTitle });
                                                                setEditingId(null);
                                                                toast.success("Renamed");
                                                            } else if (e.key === "Escape") {
                                                                setEditingId(null);
                                                            }
                                                        }}
                                                    />
                                                    <Button size="icon" variant="ghost" className="h-7 w-7 text-emerald-500" onClick={(e) => { e.stopPropagation(); renameSession({ sessionId: s._id, title: editingTitle }); setEditingId(null); toast.success("Renamed"); }}>
                                                        <Check className="w-4 h-4" />
                                                    </Button>
                                                    <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground" onClick={(e) => { e.stopPropagation(); setEditingId(null); }}>
                                                        <X className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            ) : (
                                                <span className="font-medium text-foreground group-hover:text-primary transition-colors truncate block">
                                                    {s.title || "Untitled Experience"}
                                                </span>
                                            )}
                                        </div>

                                        {/* Status */}
                                        <div className="w-24 text-center">
                                            <Badge
                                                variant={s.versionCount > 0 ? "default" : "secondary"}
                                                className={cn(
                                                    "text-[10px] px-2.5",
                                                    s.versionCount > 0 && "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                                )}
                                            >
                                                {s.versionCount > 0 ? `${s.versionCount} ver.` : "Draft"}
                                            </Badge>
                                        </div>

                                        {/* Time */}
                                        <div className="w-32 text-right text-sm text-muted-foreground">
                                            {formatTime(s.lastActivity || s.created_at)}
                                        </div>

                                        {/* Actions */}
                                        <div className="w-20 flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                                onClick={() => { setEditingTitle(s.title || ""); setEditingId(s._id); }}
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                            </Button>
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                                onClick={() => { if (confirm(`Delete "${s.title || "Untitled"}"?`)) { deleteSession({ sessionId: s._id }); toast.success("Deleted"); } }}
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="max-w-md mx-auto text-center py-20">
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-violet-500/10 flex items-center justify-center mx-auto mb-6">
                                <Layers className="w-8 h-8 text-primary" />
                            </div>
                            <h3 className="text-xl font-semibold">No experiences yet</h3>
                            <p className="text-muted-foreground mt-2 text-sm">
                                Create your first experience to get started
                            </p>
                            <Button onClick={handleCreateExperience} variant="gradient" className="mt-6 gap-2">
                                <Plus className="w-4 h-4" />
                                New Experience
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // Loading
    if (!session) {
        return (
            <div className="h-full flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    // ================================================
    // SESSION SELECTED - UNIFIED EXPERIENCE VIEW
    // ================================================
    return (
        <div className="h-full flex flex-col">
            {/* Header with Session Title */}
            <div className="shrink-0 border-b border-border/50 bg-background/70 backdrop-blur-xl px-8 py-5">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">{session.title || "Untitled Experience"}</h1>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground mt-2">
                            <Badge
                                variant={session.status === "COMPLETED" ? "default" : "secondary"}
                                className={cn(
                                    "text-[10px] px-2.5",
                                    session.status === "COMPLETED" && "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                )}
                            >
                                {session.status}
                            </Badge>
                            <span className="text-border">•</span>
                            <span className="font-medium">{generationRuns?.length || 0} version{(generationRuns?.length || 0) !== 1 ? "s" : ""}</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="outline" size="sm" onClick={() => router.push(`/dashboard/export?sessionId=${sessionId}`)} className="gap-2">
                            <FileText className="w-4 h-4" />
                            Export
                        </Button>
                    </div>
                </div>
            </div>

            {/* Version Ribbon */}
            <div className="shrink-0 border-b border-border/50 bg-gradient-to-r from-secondary/40 via-secondary/20 to-transparent px-8 py-4">
                <div className="flex items-center gap-3 overflow-x-auto">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground shrink-0">Versions:</span>

                    {!hasVersions ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground italic">
                            <span>No versions yet</span>
                        </div>
                    ) : (
                        <div className="flex items-center gap-1">
                            {generationRuns?.slice().reverse().map((run, idx) => (
                                <div key={run._id} className="relative group">
                                    <button
                                        onClick={() => {
                                            setSelectedVersionId(run._id);
                                            // If it's a pending draft, go to context to continue editing
                                            if (run.status === "PENDING") {
                                                navigateToStep("context");
                                            } else {
                                                navigateToStep("review");
                                            }
                                        }}
                                        className={cn(
                                            "px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                                            run.status === "PENDING" && "border border-dashed border-amber-500 bg-amber-950/30 text-amber-400",
                                            run.status !== "PENDING" && selectedVersionId === run._id && "bg-primary text-primary-foreground shadow-sm",
                                            run.status !== "PENDING" && selectedVersionId !== run._id && "bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground"
                                        )}
                                    >
                                        v{idx + 1}
                                        {run.status === "PENDING" ? (
                                            <span className="ml-1 text-[9px]">(draft)</span>
                                        ) : idx === (generationRuns?.length || 0) - 1 ? (
                                            <span className="ml-1 text-[9px] opacity-70">(latest)</span>
                                        ) : null}
                                    </button>
                                    <button
                                        onClick={() => handleDeleteVersion(run._id)}
                                        className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-destructive text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                                    >
                                        <Trash2 className="w-2.5 h-2.5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    <Button
                        size="sm"
                        variant="ghost"
                        className="shrink-0 h-7 text-xs gap-1 text-primary hover:text-primary hover:bg-primary/10"
                        onClick={async () => {
                            if (sessionId) {
                                await createPendingRun({ sessionId });
                                navigateToStep("context");
                            }
                        }}
                    >
                        <Plus className="w-3 h-3" />
                        New Version
                    </Button>
                </div>
            </div>

            {/* Workflow Stepper */}
            <div className="shrink-0 border-b border-border/50 px-8 py-5 bg-background/50 backdrop-blur-sm">
                <div className="flex items-center justify-center gap-0 overflow-x-auto">
                    {WORKFLOW_STEPS.map((step, idx) => {
                        const isActive = currentStep === step.id;
                        const stepIdx = WORKFLOW_STEPS.findIndex(s => s.id === currentStep);
                        const isComplete = idx < stepIdx;

                        // Determine if step is accessible
                        const canNavigate = () => {
                            // Always allow going back
                            if (idx <= stepIdx) return true;
                            // Allow review/export if we have completed versions
                            if ((step.id === "review" || step.id === "export") && hasVersions) return true;
                            // Allow context, audit, confirm if we have a draft
                            if (currentDraftRun && ["context", "audit", "confirm"].includes(step.id)) return true;
                            return false;
                        };
                        const isNavigable = canNavigate();

                        return (
                            <div key={step.id} className="flex items-center shrink-0">
                                <button
                                    onClick={() => {
                                        if (isNavigable) {
                                            navigateToStep(step.id);
                                        }
                                    }}
                                    disabled={!isNavigable}
                                    className={cn(
                                        "flex items-center gap-2 px-3 py-2 rounded-lg transition-all",
                                        isActive && "bg-primary/10 text-primary",
                                        !isActive && isComplete && "text-foreground",
                                        !isActive && !isComplete && "text-muted-foreground",
                                        !isNavigable && "opacity-50 cursor-not-allowed",
                                        isNavigable && "hover:bg-secondary/50"
                                    )}
                                >
                                    <div className={cn(
                                        "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300",
                                        isActive && "bg-gradient-to-br from-primary to-violet-600 text-white shadow-md shadow-primary/30",
                                        isComplete && !isActive && "bg-emerald-500 text-white",
                                        !isActive && !isComplete && "bg-muted text-muted-foreground"
                                    )}>
                                        {isComplete && !isActive ? "✓" : idx + 1}
                                    </div>
                                    <span className="text-sm font-medium">{step.label}</span>
                                </button>

                                {idx < WORKFLOW_STEPS.length - 1 && (
                                    <ChevronRight className={cn(
                                        "w-4 h-4 mx-1 shrink-0",
                                        idx < stepIdx ? "text-foreground" : "text-muted-foreground/50"
                                    )} />
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
                {/* CONTEXT STEP */}
                {currentStep === "context" && (
                    <ContextStep
                        sessionId={sessionId}
                        onComplete={() => navigateToStep("audit")}
                    />
                )}

                {/* AUDIT STEP */}
                {currentStep === "audit" && (
                    <AuditStep
                        sessionId={sessionId}
                        draftRunId={currentDraftRun?._id}
                        savedConfig={currentDraftRun?.frozenConfig}
                        onComplete={prepareAndShowFinalPrompt}
                        onBack={() => navigateToStep("context")}
                        logs={logs || []}
                    />
                )}

                {/* CONFIRM STEP - Final Prompt Review */}
                {currentStep === "confirm" && (
                    <div className="h-full flex flex-col bg-slate-950">
                        <div className="shrink-0 p-6 border-b border-slate-800">
                            <div className="flex items-center gap-3">
                                <Eye className="w-6 h-6 text-green-400" />
                                <div>
                                    <h2 className="text-xl font-bold text-white">Final Prompt Audit</h2>
                                    <p className="text-sm text-slate-400">Review the exact prompt that will be sent to Gemini</p>
                                </div>
                            </div>
                        </div>

                        {finalPromptData && (
                            <div className="flex-1 overflow-hidden flex flex-col gap-4 p-6">
                                {/* Files being attached */}
                                <div className="shrink-0 p-4 bg-blue-950/30 rounded-lg border border-blue-900/50">
                                    <div className="text-xs font-bold text-blue-400 mb-2 flex items-center gap-2">
                                        <Package className="w-4 h-4" />
                                        FILES BEING ATTACHED ({finalPromptData.files.length})
                                    </div>
                                    {finalPromptData.files.length > 0 ? (
                                        <div className="flex flex-wrap gap-2">
                                            {finalPromptData.files.map((name, i) => (
                                                <span key={i} className="text-xs px-2 py-1 bg-blue-950 text-blue-300 rounded border border-blue-800">
                                                    📎 {name}
                                                </span>
                                            ))}
                                        </div>
                                    ) : (
                                        <span className="text-xs text-slate-500">(No files attached)</span>
                                    )}
                                </div>

                                {/* Full prompt text */}
                                <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                                    <div className="text-xs font-bold text-green-400 mb-2 flex items-center gap-2">
                                        <Map className="w-4 h-4" />
                                        FULL PROMPT TEXT
                                    </div>
                                    <ScrollArea className="flex-1 p-4 bg-slate-900 rounded-lg border border-slate-800">
                                        <pre className="text-xs font-mono text-slate-300 whitespace-pre-wrap leading-relaxed">
                                            {finalPromptData.prompt}
                                        </pre>
                                    </ScrollArea>
                                    <div className="mt-2 text-right text-xs text-slate-500">
                                        {finalPromptData.prompt.length.toLocaleString()} characters
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Footer Actions */}
                        <div className="shrink-0 flex justify-between items-center p-6 border-t border-slate-800 bg-slate-900">
                            <Button variant="ghost" onClick={() => navigateToStep("audit")} className="text-slate-300">
                                ← Back to Edit
                            </Button>
                            <Button
                                onClick={confirmBatchGeneration}
                                className="bg-green-600 hover:bg-green-500 text-white font-mono tracking-wider shadow-lg gap-2"
                            >
                                <Zap className="w-4 h-4" />
                                CONFIRM & SEND &gt;&gt;
                            </Button>
                        </div>
                    </div>
                )}

                {/* GENERATE STEP - Terminal View */}
                {currentStep === "generate" && (
                    <div className="h-full flex flex-col bg-black">
                        <div className="shrink-0 p-6 border-b border-green-900/50">
                            <div className="flex items-center gap-3">
                                <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
                                <h2 className="text-xl font-mono font-bold text-green-400">
                                    &gt;&gt; EXECUTING MISSION PROTOCOL...
                                </h2>
                            </div>
                        </div>

                        <div className="flex-1 p-6 overflow-hidden">
                            <div className="h-full bg-black/50 border border-green-900/50 rounded-lg p-6 overflow-hidden">
                                <ScrollArea className="h-full">
                                    <div className="space-y-2 text-green-400/80 font-mono text-xs leading-relaxed">
                                        {logs && logs.length > 0 ? (
                                            logs.map((log: string, i: number) => (
                                                <div key={i} className="animate-in slide-in-from-left-2 duration-300">
                                                    <span className="opacity-50 mr-2">[{new Date().toLocaleTimeString()}]</span>
                                                    &gt; {log}
                                                </div>
                                            ))
                                        ) : (
                                            <div className="animate-pulse">&gt; ESTABLISHING UPLINK...</div>
                                        )}
                                        <div className="animate-pulse text-green-500 mt-2">_</div>
                                    </div>
                                </ScrollArea>
                            </div>
                        </div>

                        {!isGenerating && (
                            <div className="shrink-0 p-6 border-t border-green-900/50">
                                <Button onClick={() => navigateToStep("review")} className="w-full">
                                    Continue to Review
                                    <ArrowRight className="w-4 h-4 ml-2" />
                                </Button>
                            </div>
                        )}
                    </div>
                )}

                {/* REVIEW STEP */}
                {currentStep === "review" && (
                    <>
                        {!hasVersions ? (
                            <div className="flex-1 flex items-center justify-center">
                                <div className="text-center space-y-4 max-w-md">
                                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                                        <Layers className="w-8 h-8 text-primary" />
                                    </div>
                                    <h2 className="text-xl font-bold">No Versions Yet</h2>
                                    <p className="text-muted-foreground">
                                        Create your first version by going through the workflow.
                                    </p>
                                    <Button onClick={() => navigateToStep("context")}>
                                        <Plus className="w-4 h-4 mr-2" />
                                        Create First Version
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Variation Tabs */}
                                {variationKeys.length > 0 && (
                                    <div className="shrink-0 px-6 py-3 border-b border-border bg-background">
                                        <Tabs value={selectedVariation} onValueChange={setSelectedVariation}>
                                            <TabsList className="h-9">
                                                {variationKeys.map(key => (
                                                    <TabsTrigger key={key} value={key} className="text-xs px-4">
                                                        Variation {key}
                                                        <Badge variant="secondary" className="ml-2 text-[9px]">{variations[key]?.length || 0}</Badge>
                                                    </TabsTrigger>
                                                ))}
                                            </TabsList>
                                        </Tabs>
                                    </div>
                                )}

                                {/* Content Area */}
                                <ScrollArea className="flex-1">
                                    <div className="max-w-3xl mx-auto p-8 space-y-8">
                                        {/* Header */}
                                        <div className="text-center space-y-2">
                                            <h2 className="text-2xl font-serif font-bold">
                                                {session.title || "Untitled Session"}
                                            </h2>
                                            <Badge variant="outline" className="uppercase tracking-widest text-[10px]">
                                                Version {generationRuns ? generationRuns.length - generationRuns.findIndex(r => r._id === selectedVersionId) : 1} • Variation {selectedVariation}
                                            </Badge>
                                        </div>

                                        {/* Blocks */}
                                        {currentBlocks.length === 0 ? (
                                            <div className="text-center py-16 text-muted-foreground">
                                                No content in this variation
                                            </div>
                                        ) : (
                                            currentBlocks.map((block: any, i: number) => (
                                                <div key={block._id} className="space-y-4">
                                                    <div className="flex items-center gap-4 text-muted-foreground">
                                                        <span className="text-xs font-mono bg-muted px-2 py-1 rounded">BLOCK {i + 1}</span>
                                                        <span className="text-xs uppercase tracking-wider font-bold">{block.name}</span>
                                                    </div>

                                                    <div className="text-lg leading-relaxed font-serif text-foreground/90 whitespace-pre-wrap">
                                                        {block.generatedText || <span className="italic opacity-50 text-base font-sans">No content generated</span>}
                                                    </div>

                                                    {/* AUDIT TRAIL PANEL */}
                                                    <Collapsible>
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
                                            ))
                                        )}
                                    </div>
                                </ScrollArea>

                                {/* Export Button Footer */}
                                <div className="shrink-0 border-t border-border bg-background/80 backdrop-blur-sm px-6 py-4">
                                    <div className="flex justify-end">
                                        <Button onClick={() => navigateToStep("export")} size="lg" className="gap-2">
                                            <FileText className="w-4 h-4" />
                                            Export Variation {selectedVariation}
                                            <ArrowRight className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            </>
                        )}
                    </>
                )}

                {/* EXPORT STEP */}
                {currentStep === "export" && (
                    <div className="flex-1 flex flex-col">
                        <div className="shrink-0 p-6 border-b border-border">
                            <h2 className="text-2xl font-bold flex items-center gap-3">
                                <FileText className="w-6 h-6 text-primary" />
                                Export Variation {selectedVariation}
                            </h2>
                            <p className="text-muted-foreground mt-1">
                                Export the selected variation in your preferred format
                            </p>
                        </div>

                        <div className="flex-1 p-6 overflow-auto">
                            <div className="max-w-2xl mx-auto space-y-6">
                                {/* Export Options */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <Button
                                        variant="outline"
                                        className="h-32 flex flex-col gap-2 hover:border-primary"
                                        onClick={() => {
                                            // Copy to clipboard
                                            const text = currentBlocks.map((b: any) => `## ${b.name}\n\n${b.generatedText}`).join("\n\n---\n\n");
                                            navigator.clipboard.writeText(text);
                                            toast.success("Copied to clipboard!");
                                        }}
                                    >
                                        <FileText className="w-8 h-8" />
                                        <span className="font-medium">Copy to Clipboard</span>
                                        <span className="text-xs text-muted-foreground">Plain text format</span>
                                    </Button>

                                    <Button
                                        variant="outline"
                                        className="h-32 flex flex-col gap-2 hover:border-primary"
                                        onClick={() => {
                                            // Download as markdown
                                            const text = currentBlocks.map((b: any) => `## ${b.name}\n\n${b.generatedText}`).join("\n\n---\n\n");
                                            const blob = new Blob([text], { type: "text/markdown" });
                                            const url = URL.createObjectURL(blob);
                                            const a = document.createElement("a");
                                            a.href = url;
                                            a.download = `variation-${selectedVariation}-${new Date().toISOString().slice(0, 10)}.md`;
                                            a.click();
                                            URL.revokeObjectURL(url);
                                            toast.success("Downloaded!");
                                        }}
                                    >
                                        <ArrowRight className="w-8 h-8" />
                                        <span className="font-medium">Download Markdown</span>
                                        <span className="text-xs text-muted-foreground">.md file</span>
                                    </Button>
                                </div>

                                {/* Preview */}
                                <div className="mt-8">
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-4">Preview</h3>
                                    <div className="p-6 bg-muted/30 rounded-xl border border-border max-h-[400px] overflow-y-auto">
                                        {currentBlocks.map((block: any, i: number) => (
                                            <div key={block._id || i} className="mb-6 last:mb-0">
                                                <h4 className="font-bold text-lg mb-2">{block.name}</h4>
                                                <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                                                    {block.generatedText?.slice(0, 300)}
                                                    {(block.generatedText?.length || 0) > 300 && "..."}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="shrink-0 border-t border-border bg-background px-6 py-4">
                            <div className="flex justify-between">
                                <Button variant="outline" onClick={() => navigateToStep("review")}>
                                    ← Back to Review
                                </Button>
                                <Button variant="ghost" onClick={() => router.push("/dashboard/experience")}>
                                    Done
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
