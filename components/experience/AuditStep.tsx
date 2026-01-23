"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAction, useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Eye, Zap, Package, Map, Loader2, X, ArrowLeft, FileText, ArrowRight } from "lucide-react";
import { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface AuditStepProps {
    sessionId: Id<"sessions">;
    draftRunId?: Id<"generationRuns"> | null; // Optional draft run to save edits to
    savedConfig?: { excludedFileIds?: string[]; editedSections?: any; configOverrides?: any } | null; // Saved config from draft
    onComplete: (auditData: any) => void; // Pass audit data to parent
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

    // Track if user has ever made file inclusion choices (prevents auto-exclude from overwriting)
    // True if savedConfig was provided (user has prior choices from a draft)
    const [userHasMadeChoices, setUserHasMadeChoices] = useState(!!savedConfig);

    // Create default blueprint (since we skipped Strategy step)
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
            loadPreview(true); // skipProbe for fast initial load
        }
    }, [session]);

    // Auto-exclude ONLY vectorized files by default when preview data loads
    // Skip this if user has already made choices (from savedConfig or this session)
    useEffect(() => {
        // Only auto-exclude on first load with no prior choices
        if (userHasMadeChoices) return;
        if (confirmPreviewData?.contextFiles) {
            // Exclude only files that have been vectorized
            const vectorizedFileIds = new Set<string>(
                confirmPreviewData.contextFiles
                    .filter((f: any) => f.isVectorized)
                    .map((f: any) => f.id || f.name)
            );
            setExcludedFileIds(vectorizedFileIds);
            setUserHasMadeChoices(true); // Mark that defaults have been applied
        }
    }, [confirmPreviewData, userHasMadeChoices]);

    // Load preview (optionally skip probe for speed)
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

    // Full audit with RAG probe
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

    // Auto-save to draft version (debounced)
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
            // Silently fail - draft save is best-effort
            console.log("Draft save failed:", e.message);
        }
    }, [draftRunId, excludedFileIds, editableSections, editableConfig, updateDraftConfig]);

    // Debounced auto-save when edits change
    useEffect(() => {
        if (!draftRunId) return;
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = setTimeout(() => {
            saveDraftEdits();
        }, 1000); // Save 1 second after last change
        return () => {
            if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        };
    }, [excludedFileIds.size, Object.keys(editableSections).length, draftRunId]);

    // Toggle file exclusion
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

    // Edit prompt section
    const handleSectionEdit = (idx: number, value: string) => {
        setEditableSections(prev => ({ ...prev, [idx]: value }));
    };

    // Continue to Confirm step - pass all audit data
    const handleContinue = () => {
        if (!confirmPreviewData) {
            toast.error("Please wait for audit data to load");
            return;
        }

        // Pass complete audit data to parent
        onComplete({
            ...confirmPreviewData,
            excludedFileIds,
            editedSections: editableSections,
            config: editableConfig,
            contextFiles: confirmPreviewData.contextFiles
        });
    };

    return (
        <div className="h-full flex flex-col bg-slate-950">
            {/* Header with Stats */}
            <div className="shrink-0 px-5 py-4 border-b border-slate-800 bg-slate-900/50">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <h3 className="font-bold text-sm uppercase tracking-wider text-slate-200 flex items-center gap-2">
                            <Eye className="w-4 h-4 text-blue-400" />
                            System Audit
                        </h3>
                        {/* Status Badges */}
                        <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-blue-950/50 border border-blue-900/50">
                                <Package className="w-3 h-3 text-blue-400" />
                                <span className="text-[10px] font-mono text-blue-400">
                                    {(confirmPreviewData?.contextFiles?.length || 0) - excludedFileIds.size} / {confirmPreviewData?.contextFiles?.length || 0} PDFs
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-amber-950/50 border border-amber-900/50">
                                <Zap className="w-3 h-3 text-amber-400" />
                                <span className="text-[10px] font-mono text-amber-400">{confirmPreviewData?.vectorSources?.length || 0} Vectors</span>
                            </div>
                            {excludedFileIds.size > 0 && (
                                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-red-950/50 border border-red-900/50">
                                    <X className="w-3 h-3 text-red-400" />
                                    <span className="text-[10px] font-mono text-red-400">{excludedFileIds.size} Excluded</span>
                                </div>
                            )}
                        </div>
                    </div>
                    {/* Probe Button */}
                    <Button
                        onClick={handleProbeAudit}
                        disabled={isProbing || isLoading}
                        variant={confirmPreviewData?.isProbed ? "outline" : "default"}
                        size="sm"
                        className="gap-2"
                    >
                        {isProbing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                        {confirmPreviewData?.isProbed ? "Re-Audit" : "Probe RAG"}
                    </Button>
                </div>

                {/* Tab Navigation */}
                <div className="flex gap-1 mt-4">
                    <button
                        onClick={() => setAuditTab("context")}
                        className={cn(
                            "px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-t-lg transition-all",
                            auditTab === "context"
                                ? "bg-slate-800 text-slate-200 border-t border-l border-r border-slate-700"
                                : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/50"
                        )}
                    >
                        <Package className="w-3 h-3 inline mr-2" />
                        Context Sources
                    </button>
                    <button
                        onClick={() => setAuditTab("prompt")}
                        className={cn(
                            "px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-t-lg transition-all",
                            auditTab === "prompt"
                                ? "bg-slate-800 text-slate-200 border-t border-l border-r border-slate-700"
                                : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/50"
                        )}
                    >
                        <Map className="w-3 h-3 inline mr-2" />
                        Compiled Prompt
                    </button>
                </div>
            </div>

            {/* Loading State */}
            {isLoading && !confirmPreviewData && (
                <div className="flex-1 flex items-center justify-center">
                    <div className="text-center space-y-4">
                        <Loader2 className="w-8 h-8 animate-spin text-blue-400 mx-auto" />
                        <p className="text-sm text-slate-400">Loading audit data...</p>
                    </div>
                </div>
            )}

            {/* Tab Content */}
            {confirmPreviewData && (
                <div className="flex-1 overflow-hidden">
                    {auditTab === "context" ? (
                        <div className="h-full flex">
                            {/* PDFs Column */}
                            <div className="w-1/2 border-r border-slate-800 p-4 overflow-y-auto">
                                <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-800">
                                    <Package className="w-4 h-4 text-blue-400" />
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-400">Context Files (Toggle to include/exclude)</h4>
                                </div>
                                <div className="space-y-2">
                                    {confirmPreviewData?.contextFiles?.map((file: any) => {
                                        const isExcluded = excludedFileIds.has(file.id || file.name);
                                        return (
                                            <div
                                                key={file.id || file.name}
                                                className={cn(
                                                    "p-3 rounded-lg border transition-all flex items-center justify-between",
                                                    isExcluded
                                                        ? "border-red-900/50 bg-red-950/20"
                                                        : "border-slate-700 bg-slate-900/50 hover:border-blue-700"
                                                )}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <FileText className={cn("w-4 h-4", isExcluded ? "text-red-400" : "text-blue-400")} />
                                                    <span className={cn("text-xs font-medium", isExcluded ? "text-red-400 line-through" : "text-slate-300")}>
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
                                        <div className="text-center py-8 text-slate-500 text-xs">No context files attached</div>
                                    )}
                                </div>
                            </div>

                            {/* Vectors Column */}
                            <div className="w-1/2 p-4 overflow-y-auto bg-slate-900/30">
                                <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-800">
                                    <Zap className="w-4 h-4 text-amber-400" />
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">Vector Retrieval (RAG)</h4>
                                </div>
                                <div className="space-y-3">
                                    {confirmPreviewData?.vectorSources?.length > 0 ? (
                                        confirmPreviewData.vectorSources.map((vec: any, idx: number) => (
                                            <div key={idx} className="p-3 rounded-lg bg-slate-900/80 border border-amber-900/30">
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-[10px] font-bold text-slate-500 uppercase">Vector #{idx + 1}</span>
                                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-950 text-amber-400 font-bold">
                                                        {Math.round(vec.score * 100)}% Match
                                                    </span>
                                                </div>
                                                <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">"{vec.text}"</p>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-center py-8 border border-dashed border-slate-800 rounded-lg">
                                            {!confirmPreviewData?.isProbed ? (
                                                <button onClick={handleProbeAudit} className="text-blue-400 text-sm font-bold flex items-center gap-2 mx-auto">
                                                    <Zap className="w-4 h-4" />
                                                    Initiate System Probe
                                                </button>
                                            ) : (
                                                <span className="text-xs text-slate-500">No vectors retrieved</span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* Prompt Tab */
                        <ScrollArea className="h-full p-5">
                            <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-800">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-green-400 flex items-center gap-2">
                                    <Map className="w-4 h-4" />
                                    Editable Prompt Blocks
                                </h4>
                                <span className="text-[10px] text-slate-500">Click any block to edit</span>
                            </div>
                            <div className="space-y-5">
                                {confirmPreviewData?.promptSections?.map((section: any, idx: number) => (
                                    <div key={idx} className="flex gap-4">
                                        <div className="w-9 h-9 shrink-0 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono text-slate-400 font-bold flex items-center justify-center">
                                            {idx + 1}
                                        </div>
                                        <div className="flex-1 space-y-2">
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">{section.title}</span>
                                                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-500 font-mono">{section.source}</span>
                                            </div>
                                            <Textarea
                                                className="text-xs font-mono text-slate-300 whitespace-pre-wrap leading-relaxed p-4 bg-slate-900/70 rounded-lg border border-slate-700 focus:border-green-600 min-h-[120px] resize-y"
                                                value={editableSections[idx] ?? section.content}
                                                onChange={(e) => handleSectionEdit(idx, e.target.value)}
                                            />
                                        </div>
                                    </div>
                                ))}
                                {!confirmPreviewData?.promptSections?.length && (
                                    <div className="text-center py-8 text-slate-500 text-xs">No prompt sections available</div>
                                )}
                            </div>
                        </ScrollArea>
                    )}
                </div>
            )}

            {/* Activity Log Panel */}
            {logs.length > 0 && (
                <div className="shrink-0 border-t border-green-900/50 bg-black/50">
                    <ScrollArea className="h-24">
                        <div className="p-3 font-mono text-[10px] text-green-400/80 space-y-1">
                            {logs.map((log, i) => (
                                <div key={i}>
                                    <span className="opacity-50 mr-2">[{new Date().toLocaleTimeString()}]</span>
                                    &gt; {log}
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                </div>
            )}

            {/* Footer Actions */}
            <div className="shrink-0 border-t border-slate-800 bg-slate-900/80 px-6 py-4">
                <div className="flex justify-between">
                    <Button variant="outline" onClick={onBack} className="border-slate-700 text-slate-300">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Context
                    </Button>
                    <Button
                        onClick={handleContinue}
                        disabled={!confirmPreviewData}
                        size="lg"
                        className="bg-green-600 hover:bg-green-500 gap-2"
                    >
                        Review Final Prompt
                        <ArrowRight className="w-4 h-4" />
                    </Button>
                </div>
            </div>
        </div>
    );
}
