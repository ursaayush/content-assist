"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAction, useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Eye, Zap, Package, Map, Loader2, X, ArrowLeft, FileText, ArrowRight, Terminal, Database, Cpu } from "lucide-react";
import { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import CacheManager from "./CacheManager";

interface AuditStepProps {
    sessionId: Id<"sessions">;
    draftRunId?: Id<"generationRuns"> | null;
    savedConfig?: { excludedFileIds?: string[]; editedSections?: any; configOverrides?: any } | null;
    onComplete: (auditData: any) => void;
    onBack: () => void;
    logs: string[];
}

export default function AuditStep({ sessionId, draftRunId, savedConfig, onComplete, onBack, logs }: AuditStepProps) {
    // Queries
    const session = useQuery(api.sessions.getSession, { id: sessionId });

    // Actions & Mutations
    const previewBatch = useAction(api.ai_actions.previewBatchConstruct);
    const updateDraftConfig = useMutation(api.generationRuns.updateDraftConfig);

    // State - initialize from savedConfig if available
    const [auditTab, setAuditTab] = useState<"context" | "prompt">("context");
    const [confirmPreviewData, setConfirmPreviewData] = useState<any>(null);
    const [editableConfig, setEditableConfig] = useState<any>(savedConfig?.configOverrides || null);
    const [excludedFileIds, setExcludedFileIds] = useState<Set<string>>(
        new Set(savedConfig?.excludedFileIds || [])
    );
    const [editableSections, setEditableSections] = useState<{ [key: number]: string }>(
        savedConfig?.editedSections || {}
    );
    const [isLoading, setIsLoading] = useState(false);
    const [isProbing, setIsProbing] = useState(false);
    const [skipRag, setSkipRag] = useState(true); // Default ON for cost savings

    const [userHasMadeChoices, setUserHasMadeChoices] = useState(!!savedConfig);

    // Create default blueprint
    const defaultBlueprint = {
        manifesto: "Context-Driven Generation",
        blocks: [{
            name: "Complete Session Script",
            outcome: "Full Transformation",
            duration: "Full",
            customDirective: "Generate the entire script based on the context.",
            agentId: session?.orchestratorAgentId
        }]
    };

    // Load preview data on mount
    useEffect(() => {
        if (session && !confirmPreviewData) {
            loadPreview(true);
        }
    }, [session]);

    // Auto-exclude vectorized files
    useEffect(() => {
        if (userHasMadeChoices) return;
        if (confirmPreviewData?.contextFiles) {
            const vectorizedFileIds = new Set<string>(
                confirmPreviewData.contextFiles
                    .filter((f: any) => f.isVectorized)
                    .map((f: any) => f.id || f.name)
            );
            setExcludedFileIds(vectorizedFileIds);
            setUserHasMadeChoices(true);
        }
    }, [confirmPreviewData, userHasMadeChoices]);

    const loadPreview = async (skipProbe: boolean = false) => {
        if (!session) return;
        setIsLoading(true);
        try {
            const result = await previewBatch({
                sessionId,
                blueprint: defaultBlueprint,
                mode: "ASSEMBLY",
                skipProbe
            });
            setConfirmPreviewData(result);
            setEditableConfig(result.config);
        } catch (e: any) {
            toast.error("Preview failed: " + e.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleProbeAudit = async () => {
        if (!session) return;
        setIsProbing(true);
        try {
            const result = await previewBatch({
                sessionId,
                blueprint: defaultBlueprint,
                mode: "ASSEMBLY",
                skipProbe: false
            });
            setConfirmPreviewData(result);
            setEditableConfig(result.config);
            toast.success("System probe complete");
        } catch (e: any) {
            toast.error("Audit failed: " + e.message);
        } finally {
            setIsProbing(false);
        }
    };

    // Auto-save to draft
    const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const saveDraftEdits = useCallback(async () => {
        if (!draftRunId) return;
        try {
            await updateDraftConfig({
                runId: draftRunId,
                excludedFileIds: Array.from(excludedFileIds),
                editedSections: Object.keys(editableSections).length > 0 ? editableSections : undefined,
                configOverrides: editableConfig,
            });
        } catch (e: any) {
            console.log("Draft save failed:", e.message);
        }
    }, [draftRunId, excludedFileIds, editableSections, editableConfig, updateDraftConfig]);

    useEffect(() => {
        if (!draftRunId) return;
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = setTimeout(() => {
            saveDraftEdits();
        }, 1000);
        return () => {
            if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        };
    }, [excludedFileIds.size, Object.keys(editableSections).length, draftRunId]);

    const toggleFileExclusion = (fileId: string) => {
        setExcludedFileIds(prev => {
            const next = new Set(prev);
            if (next.has(fileId)) {
                next.delete(fileId);
            } else {
                next.add(fileId);
            }
            return next;
        });
    };

    const handleSectionEdit = (idx: number, value: string) => {
        setEditableSections(prev => ({ ...prev, [idx]: value }));
    };

    const handleContinue = () => {
        if (!confirmPreviewData) {
            toast.error("Please wait for audit data to load");
            return;
        }
        onComplete({
            ...confirmPreviewData,
            excludedFileIds,
            editedSections: editableSections,
            config: editableConfig,
            contextFiles: confirmPreviewData.contextFiles,
            skipRag // Pass the toggle value
        });
    };

    const activeFilesCount = (confirmPreviewData?.contextFiles?.length || 0) - excludedFileIds.size;
    const totalFilesCount = confirmPreviewData?.contextFiles?.length || 0;

    return (
        <div className="h-full flex flex-col bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900">
            {/* Premium Header with Stats */}
            <div className="shrink-0 px-6 py-5 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-5">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/10 flex items-center justify-center shadow-lg shadow-blue-500/10">
                                <Terminal className="w-5 h-5 text-blue-400" />
                            </div>
                            <div>
                                <h3 className="font-bold text-base text-white">System Audit</h3>
                                <p className="text-xs text-slate-400">Review sources & prompt configuration</p>
                            </div>
                        </div>

                        {/* Status Badges */}
                        <div className="flex items-center gap-2">
                            <Badge variant="outline" className={cn(
                                "text-[10px] px-2.5 py-1 font-mono",
                                activeFilesCount > 0
                                    ? "bg-blue-950/50 border-blue-500/30 text-blue-400"
                                    : "bg-slate-800/50 border-slate-700 text-slate-500"
                            )}>
                                <Package className="w-3 h-3 mr-1.5" />
                                {activeFilesCount}/{totalFilesCount} PDFs
                            </Badge>
                            <Badge variant="outline" className={cn(
                                "text-[10px] px-2.5 py-1 font-mono",
                                (confirmPreviewData?.vectorSources?.length || 0) > 0
                                    ? "bg-amber-950/50 border-amber-500/30 text-amber-400"
                                    : "bg-slate-800/50 border-slate-700 text-slate-500"
                            )}>
                                <Database className="w-3 h-3 mr-1.5" />
                                {confirmPreviewData?.vectorSources?.length || 0} Vectors
                            </Badge>
                            {confirmPreviewData?.isProbed && (
                                <Badge variant="outline" className="text-[10px] px-2.5 py-1 font-mono bg-emerald-950/50 border-emerald-500/30 text-emerald-400">
                                    <Cpu className="w-3 h-3 mr-1.5" />
                                    Probed
                                </Badge>
                            )}
                        </div>
                    </div>

                    {/* Skip RAG Toggle + Probe Button */}
                    <div className="flex items-center gap-4">
                        {/* Skip RAG Toggle */}
                        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800/50 border border-slate-700/50">
                            <div className="text-right">
                                <p className="text-[10px] font-bold text-white">Skip RAG</p>
                                <p className="text-[9px] text-emerald-400">{skipRag ? "~90% cheaper" : "Uses vectors"}</p>
                            </div>
                            <Switch
                                checked={skipRag}
                                onCheckedChange={setSkipRag}
                            />
                        </div>

                        {/* Probe Button - only show if RAG is enabled */}
                        {!skipRag && (
                            <Button
                                onClick={handleProbeAudit}
                                disabled={isProbing || isLoading}
                                variant={confirmPreviewData?.isProbed ? "outline" : "gradient"}
                                size="sm"
                                className="gap-2"
                            >
                                {isProbing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                                {confirmPreviewData?.isProbed ? "Re-Probe" : "Probe RAG"}
                            </Button>
                        )}
                    </div>
                </div>

                {/* Tab Navigation */}
                <div className="flex gap-1 mt-5">
                    <button
                        onClick={() => setAuditTab("context")}
                        className={cn(
                            "px-5 py-2.5 text-xs font-bold uppercase tracking-wider rounded-t-lg transition-all duration-200",
                            auditTab === "context"
                                ? "bg-slate-800/80 text-white border-t border-l border-r border-slate-700/50 shadow-lg"
                                : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/30"
                        )}
                    >
                        <Package className="w-3.5 h-3.5 inline mr-2" />
                        Context Sources
                    </button>
                    <button
                        onClick={() => setAuditTab("prompt")}
                        className={cn(
                            "px-5 py-2.5 text-xs font-bold uppercase tracking-wider rounded-t-lg transition-all duration-200",
                            auditTab === "prompt"
                                ? "bg-slate-800/80 text-white border-t border-l border-r border-slate-700/50 shadow-lg"
                                : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/30"
                        )}
                    >
                        <Map className="w-3.5 h-3.5 inline mr-2" />
                        Compiled Prompt
                    </button>
                </div>
            </div>

            {/* Loading State */}
            {isLoading && !confirmPreviewData && (
                <div className="flex-1 flex items-center justify-center">
                    <div className="text-center space-y-4">
                        <div className="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center mx-auto">
                            <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
                        </div>
                        <p className="text-sm text-slate-400">Initializing system audit...</p>
                    </div>
                </div>
            )}

            {/* Tab Content */}
            {confirmPreviewData && (
                <div className="flex-1 overflow-hidden">
                    {auditTab === "context" ? (
                        <div className="h-full flex">
                            {/* PDFs Column */}
                            <div className="w-1/2 border-r border-slate-800/80 p-5 overflow-y-auto">
                                <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-slate-800/50">
                                    <Package className="w-4 h-4 text-blue-400" />
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-400">Context Files</h4>
                                    <span className="text-[10px] text-slate-500 ml-auto">Toggle to include/exclude</span>
                                </div>
                                <div className="space-y-2.5">
                                    {confirmPreviewData?.contextFiles?.map((file: any) => {
                                        const isExcluded = excludedFileIds.has(file.id || file.name);
                                        return (
                                            <div
                                                key={file.id || file.name}
                                                className={cn(
                                                    "p-4 rounded-xl border transition-all duration-200 flex items-center justify-between",
                                                    isExcluded
                                                        ? "border-red-900/40 bg-red-950/20 opacity-60"
                                                        : "border-slate-700/50 bg-slate-900/50 hover:border-blue-700/50 hover:bg-slate-800/50"
                                                )}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className={cn(
                                                        "w-8 h-8 rounded-lg flex items-center justify-center",
                                                        isExcluded ? "bg-red-950/50" : "bg-blue-950/50"
                                                    )}>
                                                        <FileText className={cn("w-4 h-4", isExcluded ? "text-red-400" : "text-blue-400")} />
                                                    </div>
                                                    <span className={cn(
                                                        "text-sm font-medium",
                                                        isExcluded ? "text-red-400 line-through" : "text-slate-300"
                                                    )}>
                                                        {file.name}
                                                    </span>
                                                </div>
                                                <Switch
                                                    checked={!isExcluded}
                                                    onCheckedChange={() => toggleFileExclusion(file.id || file.name)}
                                                />
                                            </div>
                                        );
                                    })}
                                    {(!confirmPreviewData?.contextFiles || confirmPreviewData.contextFiles.length === 0) && (
                                        <div className="text-center py-12 text-slate-500 text-sm">No context files attached</div>
                                    )}
                                </div>
                            </div>

                            {/* Vectors Column */}
                            <div className="w-1/2 p-5 overflow-y-auto bg-slate-900/30">
                                <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-slate-800/50">
                                    <Zap className="w-4 h-4 text-amber-400" />
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">Vector Retrieval (RAG)</h4>
                                </div>
                                <div className="space-y-3">
                                    {confirmPreviewData?.vectorSources?.length > 0 ? (
                                        confirmPreviewData.vectorSources.map((vec: any, idx: number) => (
                                            <div key={idx} className="p-4 rounded-xl bg-slate-900/80 border border-amber-900/30 shadow-lg shadow-amber-950/20">
                                                <div className="flex items-center justify-between mb-2.5">
                                                    <span className="text-[10px] font-bold text-slate-500 uppercase font-mono">Chunk #{idx + 1}</span>
                                                    <Badge variant="outline" className="text-[10px] px-2 bg-amber-950/50 border-amber-500/30 text-amber-400 font-mono">
                                                        {Math.round(vec.score * 100)}% Match
                                                    </Badge>
                                                </div>
                                                <p className="text-sm text-slate-400 leading-relaxed line-clamp-3 italic">"{vec.text}"</p>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-center py-12 border border-dashed border-slate-800 rounded-xl">
                                            {!confirmPreviewData?.isProbed ? (
                                                <button onClick={handleProbeAudit} className="text-blue-400 text-sm font-bold flex items-center gap-2 mx-auto hover:text-blue-300 transition-colors">
                                                    <Zap className="w-4 h-4" />
                                                    Initiate System Probe
                                                </button>
                                            ) : (
                                                <span className="text-sm text-slate-500">No vectors retrieved</span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Cache Manager - Full Width */}
                            <div className="p-5 border-t border-slate-800/80">
                                <CacheManager />
                            </div>
                        </div>
                    ) : (
                        /* Prompt Tab */
                        <ScrollArea className="h-full p-6">
                            <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-800/50">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                                    <Map className="w-4 h-4" />
                                    Editable Prompt Blocks
                                </h4>
                                <span className="text-[10px] text-slate-500">Click any block to edit</span>
                            </div>
                            <div className="space-y-6">
                                {confirmPreviewData?.promptSections?.map((section: any, idx: number) => (
                                    <div key={idx} className="flex gap-4">
                                        <div className="w-10 h-10 shrink-0 rounded-xl bg-slate-800/80 border border-slate-700/50 text-xs font-mono text-slate-400 font-bold flex items-center justify-center shadow-lg">
                                            {idx + 1}
                                        </div>
                                        <div className="flex-1 space-y-2.5">
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">{section.title}</span>
                                                <Badge variant="outline" className="text-[10px] px-2 bg-slate-800/50 border-slate-700 text-slate-500 font-mono">
                                                    {section.source}
                                                </Badge>
                                            </div>
                                            <Textarea
                                                className="text-sm font-mono text-slate-300 whitespace-pre-wrap leading-relaxed p-4 bg-slate-900/70 rounded-xl border border-slate-700/50 focus:border-emerald-600 focus:ring-emerald-500/20 min-h-[140px] resize-y"
                                                value={editableSections[idx] ?? section.content}
                                                onChange={(e) => handleSectionEdit(idx, e.target.value)}
                                            />
                                        </div>
                                    </div>
                                ))}
                                {!confirmPreviewData?.promptSections?.length && (
                                    <div className="text-center py-12 text-slate-500 text-sm">No prompt sections available</div>
                                )}
                            </div>
                        </ScrollArea>
                    )}
                </div>
            )}

            {/* Activity Log Panel */}
            {logs.length > 0 && (
                <div className="shrink-0 border-t border-emerald-900/30 bg-black/60">
                    <ScrollArea className="h-24">
                        <div className="p-4 font-mono text-[11px] text-emerald-400/80 space-y-1">
                            {logs.map((log, i) => (
                                <div key={i} className="animate-fade-in-up">
                                    <span className="opacity-50 mr-2">[{new Date().toLocaleTimeString()}]</span>
                                    &gt; {log}
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                </div>
            )}

            {/* Footer Actions */}
            <div className="shrink-0 border-t border-slate-800/80 bg-slate-950/90 backdrop-blur-xl px-6 py-4">
                <div className="flex justify-between">
                    <Button variant="outline" onClick={onBack} className="border-slate-700 text-slate-300 hover:bg-slate-800 gap-2">
                        <ArrowLeft className="w-4 h-4" />
                        Back to Context
                    </Button>
                    <Button
                        onClick={handleContinue}
                        disabled={!confirmPreviewData}
                        variant="gradient"
                        size="lg"
                        className="gap-2"
                    >
                        Review Final Prompt
                        <ArrowRight className="w-4 h-4" />
                    </Button>
                </div>
            </div>
        </div>
    );
}
