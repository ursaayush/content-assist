"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useAction, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Loader2, Sparkles, ArrowRight, Map, Zap, User, Target, Plus, Trash2, Eye, RefreshCw, Hammer, Package, X, LayoutGrid, ChevronLeft } from "lucide-react";
import { useStudioStore, SHORT_BLOCKS, LONG_BLOCKS } from "@/lib/useStudioStore";
import { Badge } from "@/components/ui/badge";

export default function MissionPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const sessionId = searchParams?.get("sessionId");
    const stepParam = searchParams?.get("step"); // Read step from URL

    // Global Store
    const { setFormat, updateContext } = useStudioStore();

    // API
    const session = useQuery(api.sessions.getSession, sessionId ? { id: sessionId as any } : "skip");
    const storedBlocks = useQuery(api.blocks.listBlocks, sessionId ? { sessionId: sessionId as any } : "skip");
    const logs = useQuery(api.sessions.getLogs, sessionId ? { sessionId: sessionId as any } : "skip");
    const agents = useQuery(api.ai.listAgents) || [];
    const generateStrategy = useAction(api.ai_actions.generateStrategy);
    const createSession = useMutation(api.sessions.createSession);
    const updateSessionContext = useMutation(api.sessions.updateSessionContext);
    const updateSessionStrategy = useMutation(api.sessions.updateSessionStrategy);
    const finalizeBlueprint = useMutation(api.sessions.finalizeBlueprint);
    const resetSession = useMutation(api.sessions.resetSession);
    const abortSession = useMutation(api.sessions.abortSession);
    const generateBatchVariations = useAction(api.ai_actions.generateBatchVariations);

    // State - Initialize from URL param if provided
    const getInitialStep = (): "CONTEXT" | "STRATEGY" | "AUDIT" => {
        if (stepParam === "context") return "CONTEXT";
        if (stepParam === "strategy") return "STRATEGY";
        if (stepParam === "audit") return "AUDIT";
        return "CONTEXT"; // Default
    };
    const [step, setStep] = useState<"CONTEXT" | "STRATEGY" | "AUDIT">(getInitialStep());
    const [isGenerating, setIsGenerating] = useState(false);
    const [isCreating, setIsCreating] = useState(false);

    // Context Fields
    const [arena, setArena] = useState("");
    const [energy, setEnergy] = useState("");

    // New Fields
    const [targetState, setTargetState] = useState("");
    const [hook, setHook] = useState("");
    const [constraintTime, setConstraintTime] = useState("");
    const [constraintBudget, setConstraintBudget] = useState("");
    const [constraintTaboos, setConstraintTaboos] = useState("");

    const [currentIdentity, setCurrentIdentity] = useState("");
    const [rootFear, setRootFear] = useState("");
    const [directorId, setDirectorId] = useState<string>("");

    // Strategy State: Blueprint (JSON)
    const [generatedBlueprint, setGeneratedBlueprint] = useState<any>(null);
    const [rawStrategy, setRawStrategy] = useState("");
    const [strategyMode, setStrategyMode] = useState<"ASSEMBLY" | "DIRECTOR">("ASSEMBLY");

    // Preview State
    const [previewData, setPreviewData] = useState<any>(null);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [previewLoading, setPreviewLoading] = useState<string | null>(null);

    // Audit State
    const [auditTab, setAuditTab] = useState<"context" | "prompt">("context");
    const [excludedFileIds, setExcludedFileIds] = useState<Set<string>>(new Set()); // Files to exclude from AI request
    const [editableSections, setEditableSections] = useState<Record<number, string>>({}); // Editable prompt sections

    // Final Prompt Confirmation State
    const [showFinalPrompt, setShowFinalPrompt] = useState(false);
    const [finalPromptData, setFinalPromptData] = useState<{ prompt: string; files: string[] } | null>(null);

    // State for Editable Config (moved here for proper hook ordering)
    const [editableConfig, setEditableConfig] = useState<any>({});

    const compilePreview = useAction(api.ai_actions.compilePreviewPrompt);

    // =============================================
    // VERSIONING: Audit Snapshot Persistence
    // =============================================
    const auditSnapshot = useQuery(api.auditSnapshots.getSnapshot,
        sessionId ? { sessionId: sessionId as any } : "skip"
    );
    const saveAuditSnapshot = useMutation(api.auditSnapshots.upsertSnapshot);
    const [snapshotLoaded, setSnapshotLoaded] = useState(false);

    // Load snapshot once on mount (restore previous edits)
    useEffect(() => {
        if (auditSnapshot && !snapshotLoaded) {
            if (auditSnapshot.editedSections) {
                setEditableSections(auditSnapshot.editedSections);
            }
            if (auditSnapshot.excludedFileIds) {
                setExcludedFileIds(new Set(auditSnapshot.excludedFileIds));
            }
            if (auditSnapshot.configOverrides) {
                setEditableConfig(auditSnapshot.configOverrides);
            }
            setSnapshotLoaded(true);
        }
    }, [auditSnapshot, snapshotLoaded]);

    // Auto-save audit state on changes (debounced)
    useEffect(() => {
        if (step !== "AUDIT" || !sessionId || !snapshotLoaded) return;

        const timer = setTimeout(async () => {
            try {
                await saveAuditSnapshot({
                    sessionId: sessionId as any,
                    editedSections: editableSections, // Using editableSections (state name)
                    excludedFileIds: Array.from(excludedFileIds),
                    configOverrides: editableConfig,
                });
            } catch (e) {
                // Silently fail - we don't want to spam errors on every keystroke
                console.log("Audit snapshot save failed:", e);
            }
        }, 1500); // 1.5s debounce to avoid too many writes

        return () => clearTimeout(timer);
    }, [step, sessionId, editableSections, excludedFileIds, editableConfig, snapshotLoaded]);


    // EFFECT: Create Session if None Exists (Guardrail)
    useEffect(() => {
        if (!sessionId && !isCreating) {
            // We could redirect back to home, OR create a new one here.
            // For now, let's assume the flow starts at Home. 
            // If user manually navigates here, we can show a "Start New" button or redirect.
        }
    }, [sessionId]);

    // EFFECT: Load Session Data (Resume)
    useEffect(() => {
        if (session && session.globalContext) {
            setArena(session.globalContext.arena || "");
            setEnergy(session.globalContext.energy || "");
            setCurrentIdentity(session.globalContext.profile?.currentIdentity || "");
            setRootFear(session.globalContext.physics?.sensation || "");

            // Load New Fields
            setTargetState(session.globalContext.targetState || "");
            setHook(session.globalContext.hook || "");
            if (session.globalContext.constraints) {
                setConstraintTime(session.globalContext.constraints.time || "");
                setConstraintBudget(session.globalContext.constraints.budget || "");
                setConstraintTaboos(session.globalContext.constraints.taboos || "");
            }

            if (session.orchestratorAgentId) {
                setDirectorId(session.orchestratorAgentId);
            }

            // Restore Strategy
            if (session.masterGoal) {
                try {
                    const parsed = JSON.parse(session.masterGoal);
                    if (parsed.manifesto && parsed.blocks) {
                        setGeneratedBlueprint(parsed);
                        setRawStrategy(parsed.manifesto);
                    } else {
                        setRawStrategy(session.masterGoal);
                    }
                } catch {
                    setRawStrategy(session.masterGoal);
                }
            }

            // Restore Blueprint from DB Blocks (Preferred)
            if (storedBlocks && storedBlocks.length > 0) {
                const reconstructed = {
                    manifesto: session.masterGoal,
                    blocks: storedBlocks.map((b: any) => ({
                        name: b.name,
                        outcome: b.expectedOutcome,
                        duration: "",
                        customDirective: b.customDirective,
                        agentId: b.agentId
                    }))
                };
                setGeneratedBlueprint(reconstructed);
            }

            // Restore Step based on Status
            // INITIALIZED -> CONTEXT
            // PLANNING -> STRATEGY
            // ASSEMBLING -> AUDIT
            // COMPLETED -> REVIEW (Redirect)

            const status = session.status;
            const isFinished = status === "COMPLETED";

            if (isFinished) {
                if (!searchParams?.get("edit")) {
                    router.push(`/dashboard/experience?sessionId=${sessionId}`);
                    return;
                }
                setStep("AUDIT");
                setIsCreating(false);
            } else if (status === "ASSEMBLING") {
                setStep("AUDIT");
                setIsCreating(true);
            } else if (status === "PLANNING") {
                setStep("STRATEGY");
            } else {
                setStep("CONTEXT");
            }
        }
    }, [session, storedBlocks, logs]);

    // EFFECT: Auto-Select Director if new
    useEffect(() => {
        if (!directorId && agents.length > 0 && !session?.orchestratorAgentId) {
            const best = agents.find((a: any) => a.name.includes("Orch") || a.role.toLowerCase().includes("director"));
            if (best) setDirectorId(best._id);
            else setDirectorId(agents[0]._id);
        }
    }, [agents, directorId, session]);

    // HANDLER: Autosave Context
    const handleContextBlur = async () => {
        if (!sessionId) return;
        await updateSessionContext({
            sessionId: sessionId as any,
            context: {
                arena, energy,
                targetState, hook,
                constraints: {
                    time: constraintTime,
                    budget: constraintBudget,
                    taboos: constraintTaboos
                },
                profile: {
                    currentIdentity,
                    winningForce: "Presence" // Required by schema
                },
                physics: { sensation: rootFear }
            },
            directorId: directorId as any
        });
    };

    // HANDLER 1: Generate Strategy (Flight Plan)
    const handleGenerateStrategy = async () => {
        if (!arena || !energy || !currentIdentity) {
            toast.error("Please fill in the core coordinate fields.");
            return;
        }
        setIsGenerating(true);
        try {
            await handleContextBlur();

            const context = {
                arena, energy,
                targetState, hook,
                constraints: { time: constraintTime, budget: constraintBudget, taboos: constraintTaboos },
                profile: { currentIdentity, winningForce: "Presence" },
                physics: { sensation: rootFear }
            };

            // Call AI
            const strategyJSON = await generateStrategy({
                agentId: directorId as any,
                userContext: context,
                mode: strategyMode
            });

            try {
                // Parse JSON
                const cleanJson = strategyJSON.replace(/```json/g, "").replace(/```/g, "").trim();
                const parsed = JSON.parse(cleanJson);

                setGeneratedBlueprint(parsed);
                setRawStrategy(parsed.manifesto || "Manifesto Generated");

                // Save immediately - This now sets status to PLANNING
                if (sessionId) {
                    await updateSessionStrategy({
                        sessionId: sessionId as any,
                        strategy: cleanJson
                    });
                }
            } catch (jsonError) {
                console.error("JSON Parse Failed", jsonError);
                toast.error("AI output invalid JSON. Falling back to raw text.");
                setRawStrategy(strategyJSON);
                setGeneratedBlueprint({ manifesto: strategyJSON, blocks: [] });
            }

            setStep("STRATEGY"); // Move to Strategy Phase
        } catch (e: any) {
            toast.error("Failed to generate strategy: " + e.message);
        } finally {
            setIsGenerating(false);
        }
    };

    // ...

    // HELPER: Update Block Field
    const handleUpdateBlock = (index: number, field: string, value: any) => {
        const newBlocks = [...(generatedBlueprint?.blocks || [])];
        newBlocks[index] = { ...newBlocks[index], [field]: value };
        setGeneratedBlueprint({ ...generatedBlueprint, blocks: newBlocks });
    };

    // HELPER: Add New Block
    const handleAddBlock = () => {
        const newBlocks = [...(generatedBlueprint?.blocks || [])];
        newBlocks.push({
            name: "New Step",
            outcome: "Define goal...",
            duration: "2 mins",
            customDirective: "",
            agentId: directorId
        });
        setGeneratedBlueprint({ ...generatedBlueprint, blocks: newBlocks });
    };

    // HELPER: Delete Block
    const handleDeleteBlock = (index: number) => {
        const newBlocks = [...(generatedBlueprint?.blocks || [])];
        newBlocks.splice(index, 1);
        setGeneratedBlueprint({ ...generatedBlueprint, blocks: newBlocks });
    };

    // HELPER: Preview Prompt
    const handlePreviewPrompt = async (index: number) => {
        const block = generatedBlueprint?.blocks?.[index];
        if (!block) return;

        setPreviewLoading(block.name);
        try {
            const result = await compilePreview({
                agentId: (block.agentId || directorId) as any,
                userContext: {
                    arena, energy,
                    profile: { currentIdentity, targetIdentity: targetState, winningForce: "Presence" },
                    physics: { sensation: rootFear }
                },
                blockName: block.name,
                blockOutcome: block.outcome,
                blockDirective: block.customDirective || "",
                masterGoal: generatedBlueprint.manifesto,
                orchestratorAgentId: directorId as any
            });

            setPreviewData(result);
            setIsPreviewOpen(true);
        } catch (e: any) {
            toast.error("Preview failed: " + e.message);
        } finally {
            setPreviewLoading(null);
        }
    };


    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [confirmPreviewData, setConfirmPreviewData] = useState<any>(null);
    const previewBatch = useAction(api.ai_actions.previewBatchConstruct);

    // HANDLER 2a: Go to Audit (from Step 2)
    const handleGenerateVariations = () => {
        setStep("AUDIT");
    };



    // EFFECT: Load Config into State when Preview Loads
    useEffect(() => {
        if (confirmPreviewData?.config) {
            setEditableConfig((prev: any) => ({ ...confirmPreviewData.config, ...prev })); // Keep edits if re-previewing
        }
        // Also initialize editable sections from preview data
        if (confirmPreviewData?.promptSections) {
            const sections: Record<number, string> = {};
            confirmPreviewData.promptSections.forEach((s: any, i: number) => {
                sections[i] = s.content;
            });
            setEditableSections(sections);
        }
        // Auto-exclude vectorized files by default (they're accessible via RAG instead)
        if (confirmPreviewData?.contextFiles) {
            const vectorizedFiles = confirmPreviewData.contextFiles
                .filter((f: any) => f.isVectorized)
                .map((f: any) => f.id || f.name);
            if (vectorizedFiles.length > 0) {
                setExcludedFileIds(new Set(vectorizedFiles));
            }
        }
    }, [confirmPreviewData]);

    const handleConfigChange = (key: string, value: string) => {
        setEditableConfig((prev: any) => ({ ...prev, [key]: value }));
    };

    // Toggle file inclusion/exclusion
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

    // Handle inline section editing
    const handleSectionEdit = (index: number, content: string) => {
        setEditableSections(prev => ({ ...prev, [index]: content }));
    };


    // HANDLER: Refresh Compile (No AI Probe - just recompile prompts with config changes)
    const handleRefreshPreview = () => {
        if (!sessionId) return;
        setConfirmPreviewData(null);
        previewBatch({
            sessionId: sessionId as any,
            blueprint: generatedBlueprint,
            mode: strategyMode,
            configOverrides: editableConfig,
            skipProbe: true // COMPILE ONLY - no AI call
        }).then(setConfirmPreviewData).catch(e => toast.error("Preview failed:" + e.message));
    };

    // HANDLER: Initiate Audit (Full AI Probe - checks if RAG is needed)
    const handleInitiateAudit = () => {
        if (!sessionId) return;
        setConfirmPreviewData(null);
        previewBatch({
            sessionId: sessionId as any,
            blueprint: generatedBlueprint,
            mode: strategyMode,
            configOverrides: editableConfig,
            skipProbe: false // FULL AI PROBE
        }).then(setConfirmPreviewData).catch(e => toast.error("Audit failed:" + e.message));
    };

    // HANDLER 3: Direct Launch from Step 1
    const handleDirectLaunch = async () => {
        if (!arena || !energy || !currentIdentity) {
            toast.error("Please fill in the core coordinate fields.");
            return;
        }

        // 1. Save Context
        await handleContextBlur();

        // 2. Ensure a Blueprint Exists (Default if skipping strategy)
        let blueprint = generatedBlueprint;
        if (!blueprint || !blueprint.blocks || blueprint.blocks.length === 0) {
            const defaultBlueprint = {
                manifesto: "Context-Driven Generation",
                blocks: [{
                    name: "Complete Session Script",
                    outcome: "Full Transformation",
                    duration: "Full",
                    customDirective: "Generate the entire script based on the context.",
                    agentId: directorId
                }]
            };
            setGeneratedBlueprint(defaultBlueprint);
            blueprint = defaultBlueprint;
        }

        // 3. Go to Audit
        setStep("AUDIT");
    };

    // OVERRIDE Effect to include configOverrides in initial preview? 
    // Actually the existing effect handles initial load without overrides.
    // We need to update the Effect to NOT trigger if we are just typing?
    // The existing effect relies on `generatedBlueprint` and `sessionId`.
    // We should separate the "Open Modal" logic from "Fetching Preview".

    // UPDATED EFFECT: Trigger Preview when entering AUDIT step
    useEffect(() => {
        // [RESTORED] Auto-run STATIC COMPILATION only (Instant Load). 
        // We skip the Probe (slow) until manual trigger.
        if (step === "AUDIT" && sessionId && generatedBlueprint && !confirmPreviewData) {
            previewBatch({
                sessionId: sessionId as any,
                blueprint: generatedBlueprint,
                mode: strategyMode,
                skipProbe: true // FAST MODE
            }).then(val => {
                setConfirmPreviewData(val);
                setEditableConfig(val.config);
            }).catch(e => toast.error("Preview failed:" + e.message));
        }
    }, [step, sessionId, generatedBlueprint, strategyMode]);

    // STEP 1: Prepare and show the final prompt for user approval
    const prepareAndShowFinalPrompt = () => {
        console.log("prepareAndShowFinalPrompt called", { confirmPreviewData, editableSections, excludedFileIds });

        if (!confirmPreviewData) {
            toast.error("No preview data available");
            return;
        }

        // Compile the full prompt from editable sections OR use fullPrompt directly
        let fullPrompt = "";
        if (confirmPreviewData.promptSections && confirmPreviewData.promptSections.length > 0) {
            fullPrompt = confirmPreviewData.promptSections
                .map((section: any, idx: number) => {
                    const content = editableSections[idx] ?? section.content;
                    return `=== ${section.title} ===\n${content}`;
                })
                .join("\n\n");
        } else {
            fullPrompt = confirmPreviewData.fullPrompt || "(No prompt available)";
        }

        // Get list of files that WILL be sent (not excluded)
        const filesBeingSent = (confirmPreviewData.contextFiles || [])
            .filter((f: any) => !excludedFileIds.has(f.id || f.name))
            .map((f: any) => f.name);

        console.log("Setting final prompt data", { fullPrompt: fullPrompt.substring(0, 200), filesBeingSent });

        setFinalPromptData({
            prompt: fullPrompt,
            files: filesBeingSent
        });
        setShowFinalPrompt(true);
    };

    // STEP 2: Execute Batch after user confirms the prompt
    const confirmBatchGeneration = async () => {
        if (!sessionId) return;
        setShowFinalPrompt(false); // Close the confirmation dialog
        setIsCreating(true);
        try {
            await updateSessionStrategy({
                sessionId: sessionId as any,
                strategy: generatedBlueprint.manifesto || rawStrategy
            });

            // RESET for Re-Run (Clear logs/blocks so UI doesn't think we are finished)
            await resetSession({ sessionId: sessionId as any });

            await generateBatchVariations({
                sessionId: sessionId as any,
                blueprint: generatedBlueprint,
                variationCount: strategyMode === "DIRECTOR" ? 1 : 3,
                configOverrides: editableConfig,
                excludedFileIds: Array.from(excludedFileIds), // Files to exclude from AI request
                editedSections: Object.keys(editableSections).length > 0 ? editableSections : undefined // Custom prompt edits
            });

            updateContext({ arena, energy, profile: { currentIdentity } } as any);
            toast.success("Generation Complete!");
            router.push(`/dashboard/review?sessionId=${sessionId}`);

        } catch (e: any) {
            toast.error("Generation failed: " + e.message);
            setIsCreating(false);
            setIsConfirmOpen(false); // keep open on error?
        }
    };


    const isAudit = step === "AUDIT";

    return (
        <div className={isAudit ? "fixed inset-0 z-[100] bg-background flex flex-col" : "w-full max-w-[1600px] mx-auto h-full flex flex-col justify-center px-6"}>
            {!isAudit && (
                <div className="mb-8 text-center space-y-2">
                    <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-primary via-purple-300 to-primary bg-clip-text text-transparent">
                        Mission Control
                    </h1>
                    <p className="text-muted-foreground">Define the coordinates. The Architect will chart the path.</p>
                    {session?.title && <div className="text-xs font-mono text-primary/70 uppercase tracking-widest">Running Session: {session.title}</div>}
                </div>
            )}

            <Card className={isAudit ? "border-none shadow-none bg-background h-full flex flex-col rounded-none" : "bg-card/50 border-border backdrop-blur-sm shadow-xl flex-1 flex flex-col"}>

                <CardHeader className={isAudit ? "border-b border-border shrink-0 py-4" : ""}>
                    <CardTitle className="flex items-center gap-2 text-xl">
                        {step === "CONTEXT" && <Target className="w-5 h-5 text-primary" />}
                        {step === "STRATEGY" && <Map className="w-5 h-5 text-primary" />}
                        {step === "AUDIT" && <Eye className="w-5 h-5 text-primary" />}

                        {step === "CONTEXT" && "Current Coordinates"}
                        {step === "STRATEGY" && "Strategic Flight Plan"}
                        {step === "AUDIT" && (
                            isCreating ?
                                <span className="animate-pulse text-green-500 font-mono">&gt;&gt; EXECUTING MISSION PROTOCOL...</span> :
                                (confirmPreviewData?.agentName ? `System Audit: ${confirmPreviewData.agentName}` : "System Audit")
                        )}
                    </CardTitle>
                    <CardDescription>
                        {step === "CONTEXT" && "Where are you now? Be honest with the system."}
                        {step === "STRATEGY" && "Review and approve the generated strategy before assembly."}
                        {step === "AUDIT" && (isCreating ? "Connection established. Ingesting vectors." : "Final verification of the injection stack.")}
                    </CardDescription>
                </CardHeader>

                <CardContent className={`space-y-6 ${isAudit ? "flex-1 overflow-hidden p-0" : "flex-1 overflow-y-auto"}`}>
                    {step === "CONTEXT" ? (
                        <>
                            {/* ... (Inputs same as before) ... */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                                {/* COLUMN 1 */}
                                <div className="space-y-6">
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-red-500" /> Current Reality
                                    </h3>
                                    <div className="space-y-4">
                                        <div className="space-y-1">
                                            <Label className="text-xs">Context / Arena</Label>
                                            <Input placeholder="e.g. Work Conflict" className="bg-input/50" value={arena} onChange={e => setArena(e.target.value)} onBlur={handleContextBlur} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs">Energy State</Label>
                                            <Input placeholder="e.g. Heavy, Anxious" className="bg-input/50" value={energy} onChange={e => setEnergy(e.target.value)} onBlur={handleContextBlur} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs">Current Identity</Label>
                                            <Input placeholder="e.g. The Victim" className="bg-input/50" value={currentIdentity} onChange={e => setCurrentIdentity(e.target.value)} onBlur={handleContextBlur} />
                                        </div>
                                    </div>
                                </div>

                                {/* COLUMN 2 */}
                                <div className="space-y-6">
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-green-500" /> Target Reality
                                    </h3>
                                    <div className="space-y-4">
                                        <div className="space-y-1">
                                            <Label className="text-xs">Desired State</Label>
                                            <Input placeholder="e.g. Sovereign Leader" className="bg-input/50" value={targetState} onChange={e => setTargetState(e.target.value)} onBlur={handleContextBlur} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs">The Winning Force</Label>
                                            <Input disabled value="Presence" className="bg-muted text-muted-foreground" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs">Root Sensation</Label>
                                            <Input placeholder="e.g. Tight Chest" className="bg-input/50" value={rootFear} onChange={e => setRootFear(e.target.value)} onBlur={handleContextBlur} />
                                        </div>
                                    </div>
                                </div>

                                {/* COLUMN 3 */}
                                <div className="space-y-6">
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-amber-500" /> Constraints
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <Label className="text-xs">Time Limit</Label>
                                            <Input placeholder="e.g. 5 mins" className="bg-input/50" value={constraintTime} onChange={e => setConstraintTime(e.target.value)} onBlur={handleContextBlur} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs">Budget/Resources</Label>
                                            <Input placeholder="e.g. None" className="bg-input/50" value={constraintBudget} onChange={e => setConstraintBudget(e.target.value)} onBlur={handleContextBlur} />
                                        </div>
                                        <div className="col-span-2 space-y-1">
                                            <Label className="text-xs">Taboos (Don't do)</Label>
                                            <Input placeholder="e.g. No spiritual jargon" className="bg-input/50" value={constraintTaboos} onChange={e => setConstraintTaboos(e.target.value)} onBlur={handleContextBlur} />
                                        </div>
                                    </div>
                                </div>

                                {/* COLUMN 4 */}
                                <div className="space-y-6">
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-blue-500" /> The Hook
                                    </h3>
                                    <div className="space-y-1">
                                        <Label className="text-xs">Why does this matter?</Label>
                                        <Textarea
                                            placeholder="e.g. If I don't fix this, I lose the contract."
                                            className="h-[132px] bg-input/50 resize-none"
                                            value={hook}
                                            onChange={e => setHook(e.target.value)}
                                            onBlur={handleContextBlur}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="pt-8 border-t border-border">
                                <Label className="mb-2 block">Mission Director</Label>
                                <Select value={directorId} onValueChange={(val) => { setDirectorId(val); handleContextBlur(); }}>
                                    <SelectTrigger className="bg-input border-border">
                                        <SelectValue placeholder="Select Director" />
                                    </SelectTrigger>
                                    <SelectContent className="bg-popover border-border">
                                        {agents.map((agent: any) => (
                                            <SelectItem key={agent._id} value={agent._id}>{agent.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="pt-6 border-t border-border">
                                <Label className="mb-2 block">Architecture Mode</Label>
                                <div className="grid grid-cols-2 gap-4">
                                    <div onClick={() => setStrategyMode("ASSEMBLY")} className={`cursor-pointer border rounded-lg p-6 text-center transition-all ${strategyMode === "ASSEMBLY" ? "bg-primary/10 border-primary ring-1 ring-primary" : "bg-card hover:bg-muted"}`}>
                                        <BrainCircuit className={`w-8 h-8 mx-auto mb-3 ${strategyMode === "ASSEMBLY" ? "text-primary" : "text-muted-foreground"}`} />
                                        <div className="font-bold text-base">Assembly Line</div>
                                        <div className="text-xs text-muted-foreground mt-1">Multi-Step Flow (Default)</div>
                                    </div>
                                    <div onClick={() => setStrategyMode("DIRECTOR")} className={`cursor-pointer border rounded-lg p-6 text-center transition-all ${strategyMode === "DIRECTOR" ? "bg-primary/10 border-primary ring-1 ring-primary" : "bg-card hover:bg-muted"}`}>
                                        <User className={`w-8 h-8 mx-auto mb-3 ${strategyMode === "DIRECTOR" ? "text-primary" : "text-muted-foreground"}`} />
                                        <div className="font-bold text-base">Director Mode</div>
                                        <div className="text-xs text-muted-foreground mt-1">Single-Shot Generation</div>
                                    </div>
                                </div>
                            </div>
                        </>
                    ) : step === "STRATEGY" ? (
                        <div className="space-y-6">
                            <div className="grid grid-cols-3 gap-8 h-full">
                                {/* MANIFESTO */}
                                <div className="col-span-1 space-y-4">
                                    <h3 className="font-bold uppercase tracking-wider text-muted-foreground text-sm flex items-center gap-2">
                                        <Map className="w-4 h-4 text-primary" /> The Manifesto
                                    </h3>
                                    <Textarea
                                        value={rawStrategy}
                                        onChange={(e) => setRawStrategy(e.target.value)}
                                        className="h-[400px] font-mono text-sm bg-muted/30 leading-relaxed resize-none"
                                        placeholder="Generating strategy..."
                                    />
                                    <Button onClick={async () => {
                                        setIsGenerating(true);
                                        await updateSessionStrategy({ sessionId: sessionId as any, strategy: rawStrategy });
                                        setIsGenerating(false);
                                        toast.success("Manifesto Saved");
                                    }} variant="outline" size="sm" className="w-full">Save Changes</Button>
                                </div>

                                {/* BLOCKS */}
                                <div className="col-span-2 space-y-4 flex flex-col h-full">
                                    <h3 className="font-bold uppercase tracking-wider text-muted-foreground text-sm flex items-center justify-between">
                                        <div className="flex items-center gap-2"><LayoutGrid className="w-4 h-4 text-primary" /> Architecture Blocks</div>
                                        <Button size="sm" variant="ghost" onClick={handleAddBlock}><Plus className="w-4 h-4 mr-2" /> Add Step</Button>
                                    </h3>
                                    <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                                        {generatedBlueprint?.blocks?.map((block: any, idx: number) => (
                                            <div key={idx} className="p-4 rounded-xl border border-border bg-card hover:border-primary/50 transition-all group relative">
                                                <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                                    <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-primary" onClick={() => handlePreviewPrompt(idx)}><Eye className="w-3 h-3" /></Button>
                                                    <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteBlock(idx)}><Trash2 className="w-3 h-3" /></Button>
                                                </div>
                                                <div className="flex gap-4">
                                                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0 border border-primary/20">
                                                        {idx + 1}
                                                    </div>
                                                    <div className="flex-1 space-y-2">
                                                        <Input
                                                            value={block.name}
                                                            onChange={(e) => handleUpdateBlock(idx, "name", e.target.value)}
                                                            className="font-bold border-none p-0 h-auto focus-visible:ring-0 bg-transparent text-lg"
                                                            placeholder="Step Name"
                                                        />
                                                        <Input
                                                            value={block.outcome}
                                                            onChange={(e) => handleUpdateBlock(idx, "outcome", e.target.value)}
                                                            className="text-sm text-muted-foreground border-none p-0 h-auto focus-visible:ring-0 bg-transparent"
                                                            placeholder="Expected Outcome"
                                                        />
                                                        <div className="flex gap-2 pt-2">
                                                            <div className="bg-secondary/50 rounded px-2 py-1 text-[10px] font-mono text-muted-foreground flex items-center">
                                                                <User className="w-3 h-3 mr-1" />
                                                                Director
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                        {(!generatedBlueprint?.blocks || generatedBlueprint.blocks.length === 0) && (
                                            <div className="border border-dashed border-border rounded-xl p-8 text-center text-muted-foreground text-sm">
                                                No steps defined. Add a step or regenerate.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        // STEP 3: AUDIT
                        <div className="flex flex-col h-full bg-slate-950">
                            {/* TOOLBAR (Hidden if creating) */}
                            {!isCreating && (
                                <div className="flex items-center justify-between p-4 border-b border-border bg-background shrink-0">
                                    <div className="flex items-center gap-2">
                                        <div className="text-sm font-mono text-muted-foreground uppercase tracking-wider">
                                            // SYSTEM AUDIT
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button variant="ghost" size="icon" onClick={async () => {
                                            if (abortSession && sessionId) await abortSession({ sessionId: sessionId as any });
                                            setStep("CONTEXT");
                                        }} className="text-muted-foreground hover:text-destructive transition-colors">
                                            <X className="w-5 h-5" />
                                        </Button>
                                        <div className="h-4 w-px bg-border mx-2" />
                                        <Button variant="ghost" size="sm" onClick={() => router.push(`/dashboard/studio?sessionId=${sessionId}`)} className="text-muted-foreground hover:text-primary">
                                            <Hammer className="w-4 h-4 mr-2" /> Studio
                                        </Button>
                                        <Button variant="ghost" size="sm" onClick={() => router.push(`/dashboard/export?sessionId=${sessionId}`)} className="text-muted-foreground hover:text-primary">
                                            <Package className="w-4 h-4 mr-2" /> Export
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {isCreating ? (
                                // EXECUTION MODE VIEW
                                <div className="flex-1 flex flex-col items-center justify-center p-12 space-y-8 font-mono relative">
                                    <Button variant="ghost" size="sm" onClick={async () => {
                                        if (abortSession && sessionId) await abortSession({ sessionId: sessionId as any });
                                        setStep("CONTEXT");
                                    }} className="absolute top-4 right-4 text-muted-foreground hover:text-destructive z-50">
                                        <X className="w-4 h-4 mr-2" /> Abort Mission
                                    </Button>
                                    <div className="w-24 h-24 rounded-full border-4 border-green-500/20 flex items-center justify-center relative">
                                        <div className="absolute inset-0 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
                                        <Zap className="w-8 h-8 text-green-500 animate-pulse" />
                                    </div>

                                    <div className="max-w-6xl w-full space-y-4 flex flex-col h-full max-h-[800px]">
                                        <div className="flex-1 bg-black/50 border border-green-900/50 rounded-lg p-6 font-mono text-xs overflow-hidden relative shadow-2xl flex flex-col">
                                            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-green-500/50 to-transparent opacity-50" />
                                            <div className="space-y-2 text-green-400/80 font-mono text-[10px] leading-relaxed h-full overflow-y-auto flex flex-col-reverse fade-in">
                                                {/* Render Logs in Reverse Order (Newest at Bottom physically, but flex-col-reverse puts them at bottom? No, flex-col with auto scroll is better. Let's stick to standard map) */}
                                                {/* Actually, let's just map them. */}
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
                                                {/* Cursor */}
                                                <div className="animate-pulse text-green-500 mt-2">_</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                // AUDIT MODE VIEW - SIMPLIFIED (Full width, editable prompts, file toggles)
                                <div className="flex-1 bg-slate-950 overflow-hidden flex flex-col">
                                    {/* Dashboard Header with Stats */}
                                    <div className="px-5 py-4 border-b border-slate-800 bg-slate-900/50 shrink-0">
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
                                            {/* Audit Action Button */}
                                            <button
                                                onClick={handleInitiateAudit}
                                                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg uppercase tracking-wider transition-all ${confirmPreviewData?.isProbed
                                                    ? "bg-green-900/50 text-green-400 hover:bg-green-800/50 border border-green-700/50"
                                                    : "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20"
                                                    }`}
                                            >
                                                <Zap className="w-4 h-4" />
                                                {confirmPreviewData?.isProbed ? "Re-Audit" : "Probe RAG"}
                                            </button>
                                        </div>

                                        {/* Tab Navigation */}
                                        <div className="flex gap-1 mt-4">
                                            <button
                                                onClick={() => setAuditTab("context")}
                                                className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-t-lg transition-all ${auditTab === "context"
                                                    ? "bg-slate-800 text-slate-200 border-t border-l border-r border-slate-700"
                                                    : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/50"
                                                    }`}
                                            >
                                                <Package className="w-3 h-3 inline mr-2" />
                                                Context Sources
                                            </button>
                                            <button
                                                onClick={() => setAuditTab("prompt")}
                                                className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-t-lg transition-all ${auditTab === "prompt"
                                                    ? "bg-slate-800 text-slate-200 border-t border-l border-r border-slate-700"
                                                    : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/50"
                                                    }`}
                                            >
                                                <Map className="w-3 h-3 inline mr-2" />
                                                Compiled Prompt (Editable)
                                            </button>
                                        </div>
                                    </div>

                                    {/* Tab Content */}
                                    <div className="flex-1 overflow-hidden">
                                        {auditTab === "context" ? (
                                            /* CONTEXT SOURCES TAB */
                                            <div className="h-full flex">
                                                {/* PDFs Column - WITH TOGGLE SWITCHES */}
                                                <div className="w-1/2 border-r border-slate-800 p-4 overflow-y-auto">
                                                    <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800">
                                                        <div className="flex items-center gap-2">
                                                            <Package className="w-4 h-4 text-blue-400" />
                                                            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-400">Context Injection (PDFs)</h4>
                                                        </div>
                                                        <span className="text-[10px] text-slate-500">Toggle files to include/exclude from AI request</span>
                                                    </div>
                                                    <div className="space-y-3">
                                                        {confirmPreviewData?.contextFiles && Array.isArray(confirmPreviewData.contextFiles) && confirmPreviewData?.contextFiles.length > 0 ? (
                                                            confirmPreviewData.contextFiles.map((file: any, idx: number) => {
                                                                const fileId = file.id || file.name || `file-${idx}`;
                                                                const isExcluded = excludedFileIds.has(fileId);
                                                                return (
                                                                    <div
                                                                        key={idx}
                                                                        className={`p-3 rounded-lg border transition-all cursor-pointer ${isExcluded
                                                                            ? "bg-slate-950 border-slate-800 opacity-50"
                                                                            : "bg-slate-900/80 border-blue-800 hover:border-blue-600"
                                                                            }`}
                                                                        onClick={() => toggleFileExclusion(fileId)}
                                                                    >
                                                                        <div className="flex items-start gap-3">
                                                                            {/* Toggle Switch */}
                                                                            <div className={`w-10 h-6 rounded-full flex items-center px-0.5 transition-colors shrink-0 ${isExcluded ? "bg-slate-700" : "bg-blue-600"
                                                                                }`}>
                                                                                <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${isExcluded ? "translate-x-0" : "translate-x-4"
                                                                                    }`} />
                                                                            </div>
                                                                            <div className="flex-1 min-w-0">
                                                                                <div className={`text-sm font-medium truncate ${isExcluded ? "text-slate-500 line-through" : "text-slate-200"}`}>
                                                                                    {file.name}
                                                                                </div>
                                                                                <div className="flex items-center gap-2 mt-1">
                                                                                    <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase ${isExcluded ? "bg-slate-800 text-slate-600" : "bg-blue-950 text-blue-400"
                                                                                        }`}>
                                                                                        {file.type?.split('/')[1] || 'file'}
                                                                                    </span>
                                                                                    {file.isVectorized && (
                                                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950/50 text-amber-400 border border-amber-900/50">
                                                                                            VECTORIZED
                                                                                        </span>
                                                                                    )}
                                                                                    <span className="text-[10px] text-slate-600 truncate">{file.source}</span>
                                                                                </div>
                                                                            </div>
                                                                            {isExcluded && (
                                                                                <span className={`text-[10px] px-2 py-0.5 rounded ${file.isVectorized ? "text-amber-400 bg-amber-950/50" : "text-red-400 bg-red-950/50"}`}>
                                                                                    {file.isVectorized ? "RAG ONLY" : "EXCLUDED"}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })
                                                        ) : (
                                                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                                                <Package className="w-8 h-8 text-slate-700 mb-2" />
                                                                <span className="text-xs text-slate-600">No files attached to agent</span>
                                                            </div>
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
                                                        {confirmPreviewData?.vectorSources && Array.isArray(confirmPreviewData.vectorSources) && confirmPreviewData?.vectorSources.length > 0 ? (
                                                            <>
                                                                <div className="text-xs text-amber-500/80 mb-3 px-2 py-1 bg-amber-950/30 rounded border border-amber-900/30">
                                                                    {confirmPreviewData.toolTrace || "Dynamic Search Results:"}
                                                                </div>
                                                                {confirmPreviewData.vectorSources.map((vec: any, idx: number) => (
                                                                    <div key={idx} className="p-3 rounded-lg bg-slate-900/80 border border-amber-900/30 hover:border-amber-700 transition-colors">
                                                                        <div className="flex items-start justify-between gap-2 mb-2">
                                                                            <div className="flex items-center gap-2">
                                                                                <Zap className="w-3 h-3 text-amber-500" />
                                                                                <span className="text-[10px] font-bold text-slate-500 uppercase">Vector #{idx + 1}</span>
                                                                            </div>
                                                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-950 text-amber-400 font-bold">
                                                                                {Math.round(vec.score * 100)}% Match
                                                                            </span>
                                                                        </div>
                                                                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-4">"{vec.text}"</p>
                                                                    </div>
                                                                ))}
                                                            </>
                                                        ) : (
                                                            <div className="flex flex-col items-center justify-center py-12 text-center border border-dashed border-slate-800 rounded-lg">
                                                                {!confirmPreviewData?.isProbed ? (
                                                                    <button onClick={handleInitiateAudit} className="text-blue-400 text-sm font-bold tracking-wider hover:text-blue-300 flex items-center gap-2">
                                                                        <Zap className="w-4 h-4" />
                                                                        Initiate System Probe
                                                                    </button>
                                                                ) : (
                                                                    <>
                                                                        <Zap className="w-8 h-8 text-slate-700 mb-2" />
                                                                        <span className="text-xs text-slate-500 mb-2">{confirmPreviewData?.toolTrace || "No relevant chunks found"}</span>
                                                                        {confirmPreviewData?.toolTrace?.includes("no search") && (
                                                                            <span className="text-[10px] text-green-500 bg-green-950/30 px-2 py-1 rounded">Agent Confident (No RAG needed)</span>
                                                                        )}
                                                                    </>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            /* COMPILED PROMPT TAB - NOW EDITABLE */
                                            <div className="h-full p-5 overflow-y-auto">
                                                <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-800">
                                                    <h4 className="text-xs font-bold uppercase tracking-wider text-green-400 flex items-center gap-2">
                                                        <Map className="w-4 h-4" />
                                                        Editable Prompt Blocks
                                                    </h4>
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-[10px] text-slate-500">Click any block to edit • Changes apply on launch</span>
                                                        <div className="flex gap-1">
                                                            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                                            <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse delay-75" />
                                                            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse delay-150" />
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="space-y-5">
                                                    {confirmPreviewData ? (
                                                        confirmPreviewData.promptSections?.map((section: any, idx: number) => (
                                                            <div key={idx} className="relative group">
                                                                {idx < (confirmPreviewData.promptSections.length - 1) && (
                                                                    <div className="absolute left-[18px] top-10 bottom-[-20px] w-px bg-gradient-to-b from-slate-700 to-transparent" />
                                                                )}
                                                                <div className="relative z-10 flex gap-4">
                                                                    <div className="w-9 h-9 shrink-0 rounded-lg bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 text-xs font-mono text-slate-400 font-bold flex items-center justify-center shadow-lg">
                                                                        {idx + 1}
                                                                    </div>
                                                                    <div className="flex-1 space-y-2">
                                                                        <div className="flex justify-between items-center">
                                                                            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">{section.title}</span>
                                                                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-500 font-mono">{section.source}</span>
                                                                        </div>
                                                                        <Textarea
                                                                            className="text-xs font-mono text-slate-300 whitespace-pre-wrap leading-relaxed p-4 bg-slate-900/70 rounded-lg border border-slate-700 focus:border-green-600 focus:ring-1 focus:ring-green-600 min-h-[120px] resize-y"
                                                                            value={editableSections[idx] ?? section.content}
                                                                            onChange={(e) => handleSectionEdit(idx, e.target.value)}
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <div className="flex flex-col items-center justify-center py-20 text-center">
                                                            <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mb-4">
                                                                <Map className="w-6 h-6 text-slate-600" />
                                                            </div>
                                                            <span className="text-slate-500 font-mono text-sm tracking-wider animate-pulse">{'>'} SYSTEM STANDBY</span>
                                                            <span className="text-[10px] text-slate-700 mt-2">Waiting for audit initiation...</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </CardContent>

                {/* PREVIEW DIALOG */}
                <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
                    <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                        <DialogHeader><DialogTitle>Prompt Preview</DialogTitle><DialogDescription>Instruction set for this step.</DialogDescription></DialogHeader>
                        {previewData && (
                            <div className="space-y-4 text-xs font-mono">
                                <div className="p-3 bg-muted rounded border"><div className="font-bold text-primary mb-1">AGENT: {previewData.agentName}</div><div className="whitespace-pre-wrap text-muted-foreground">{previewData.systemPrompt}</div></div>
                                <div className="p-3 bg-slate-950 text-slate-50 rounded border border-slate-800"><div className="font-bold text-green-400 mb-1">USER PROMPT (Constructed):</div><div className="whitespace-pre-wrap">{previewData.finalUserPrompt}</div></div>
                            </div>
                        )}
                    </DialogContent>
                </Dialog>

                {/* FINAL PROMPT CONFIRMATION - Fixed overlay */}
                {showFinalPrompt && (
                    <div className="fixed inset-0 z-[999] bg-black/80 flex items-center justify-center p-4">
                        <div className="bg-background border border-border rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                            <div className="p-6 border-b border-border shrink-0">
                                <h2 className="text-lg font-bold flex items-center gap-2 text-green-400">
                                    <Eye className="w-5 h-5" />
                                    Final Prompt Audit
                                </h2>
                                <p className="text-sm text-muted-foreground mt-1">
                                    Review the exact prompt that will be sent to Gemini.
                                </p>
                            </div>

                            {finalPromptData && (
                                <div className="flex-1 overflow-hidden flex flex-col gap-4 p-6">
                                    <div className="shrink-0 p-3 bg-blue-950/30 rounded-lg border border-blue-900/50">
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
                                    <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                                        <div className="text-xs font-bold text-green-400 mb-2 flex items-center gap-2">
                                            <Map className="w-4 h-4" />
                                            FULL PROMPT TEXT
                                        </div>
                                        <div className="flex-1 overflow-y-auto p-4 bg-slate-950 rounded-lg border border-slate-800">
                                            <pre className="text-xs font-mono text-slate-300 whitespace-pre-wrap leading-relaxed">
                                                {finalPromptData.prompt}
                                            </pre>
                                        </div>
                                    </div>
                                    <div className="shrink-0 text-right text-xs text-slate-500">
                                        {finalPromptData.prompt.length.toLocaleString()} characters
                                    </div>
                                </div>
                            )}

                            <div className="shrink-0 flex justify-between items-center p-6 border-t border-border">
                                <Button variant="ghost" onClick={() => setShowFinalPrompt(false)}>
                                    ← Back to Edit
                                </Button>
                                <Button onClick={confirmBatchGeneration} className="bg-green-600 hover:bg-green-500 text-white font-mono tracking-wider shadow-lg">
                                    <Zap className="mr-2 w-4 h-4" />
                                    CONFIRM & SEND &gt;&gt;
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* DELETED THE isConfirmOpen MODAL COMPLETELY as it is now inline */}


                <CardFooter className={`${isAudit ? "border-t border-border p-6 mt-auto bg-background shrink-0" : "flex justify-between border-t border-border pt-6 pb-6"}`}>
                    {step === "CONTEXT" ? (
                        <div className="flex gap-2 w-full justify-between">
                            <Button variant="ghost" onClick={() => router.push("/")} className="text-muted-foreground">Exit</Button>
                            <div className="flex gap-2">
                                <Button variant="ghost" onClick={handleGenerateStrategy} className="text-muted-foreground hover:text-primary">
                                    Draft Flight Plan
                                </Button>
                                <Button onClick={handleDirectLaunch} className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20">
                                    <Zap className="mr-2 w-4 h-4" /> Launch Mission
                                </Button>
                            </div>
                        </div>
                    ) : step === "STRATEGY" ? (
                        <div className="flex gap-2 w-full justify-between">
                            <Button variant="ghost" onClick={() => setStep("CONTEXT")} className="text-muted-foreground">
                                <ArrowRight className="w-4 h-4 mr-2 rotate-180" /> Back to Context
                            </Button>
                            <Button onClick={() => setStep("AUDIT")} className="bg-gradient-to-r from-primary to-purple-500 hover:from-primary/90 hover:to-purple-500/90 text-white shadow-lg shadow-primary/20">
                                <Zap className="mr-2 w-4 h-4" /> Approve & Assemble
                            </Button>
                        </div>
                    ) : (
                        // AUDIT FOOTER (Step 3)
                        !isCreating && ( // Only show footer buttons if NOT creating
                            <div className="flex justify-end w-full gap-3">
                                {!confirmPreviewData && (
                                    <span className="text-xs text-amber-500 self-center">Loading preview...</span>
                                )}
                                <Button
                                    onClick={() => {
                                        console.log("Button clicked!", { confirmPreviewData });
                                        prepareAndShowFinalPrompt();
                                    }}
                                    disabled={isCreating}
                                    size="lg"
                                    className="bg-green-600 hover:bg-green-500 text-white min-w-[240px] font-mono tracking-wider shadow-lg shadow-green-500/20"
                                >
                                    <Zap className="mr-2 w-4 h-4" />
                                    REVIEW_FINAL_PROMPT &gt;&gt;
                                </Button>
                            </div>
                        )
                    )}
                </CardFooter>
            </Card>
        </div >
    );
}

// Helper component for icon
function BrainCircuit(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
            <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
            <path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" />
            <path d="M17.599 6.5a3 3 0 0 0 .399-1.375" />
            <path d="M6.003 5.125A3 3 0 0 0 6.401 6.5" />
            <path d="M3.477 10.896a4 4 0 0 1 .585-.396" />
            <path d="M19.938 10.5a4 4 0 0 1 .585.396" />
            <path d="M6 18a4 4 0 0 1-1.97-1.375" />
            <path d="M19.97 16.625A4.002 4.002 0 0 1 18 18" />
        </svg>
    )
}
