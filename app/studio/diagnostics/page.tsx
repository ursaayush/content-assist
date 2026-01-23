"use client";

import { useStudioStore } from "../useStudioStore";
import { ContextViewer } from "../ContextViewer";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowRight, ArrowLeft, BrainCircuit, Lightbulb, Zap, Sparkles, Eye } from "lucide-react";
import { RequestPreviewDialog } from "../RequestPreviewDialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useAction, useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { toast } from "sonner";
import { useState } from "react";

export default function StudioDiagnosticsPage() {
    const { context, updateContext } = useStudioStore();
    const router = useRouter();

    // AI Integration
    const agents = useQuery(api.ai.listAgents) || [];
    const [selectedAgentId, setSelectedAgentId] = useState<string>("");
    const runAgent = useAction(api.ai_actions.runAgent);
    const [isGenerating, setIsGenerating] = useState<string | null>(null);

    // Auto-select 'diagnostics' agent if available and nothing selected
    if (!selectedAgentId && agents.length > 0) {
        const defaultAgent = agents.find(a => a.role === "diagnostics");
        if (defaultAgent) setSelectedAgentId(defaultAgent._id);
    }

    const [previewData, setPreviewData] = useState<any>(null);
    const previewAgent = useAction(api.ai_actions.previewAgentRun);

    const handlePreview = async (field: string) => {
        if (!selectedAgentId) return toast.error("Select an agent first");
        try {
            const prompt = `
            CONTEXT AWARENESS TASK:
            You are assisting the user in filling out the "${field}" section of the Diagnostics Phase.
            
            USER SITUATION:
            - Tactic: ${context.tactic}
            - Metaphor: ${context.metaphorPack}
            
            INSTRUCTION:
            Suggest 3 distinct options for "${field}". Keep them concise and emotionally resonant.
            `;

            const data = await previewAgent({
                agentId: selectedAgentId as any,
                userContext: context,
                taskPrompt: prompt,
                phase: "Phase 2: Diagnostics"
            });
            setPreviewData(data);
        } catch (e: any) {
            toast.error("Preview failed: " + e.message);
        }
    };

    const handleAskAgent = async (field: string) => {
        if (!selectedAgentId) {
            toast.error("Please select an Agent first.");
            return;
        }
        setIsGenerating(field);
        try {
            // Wiring: Explicitly telling the agent its specific UI task
            const prompt = `
            CONTEXT AWARENESS TASK:
            You are assisting the user in filling out the "${field}" section of the Diagnostics Phase.
            
            USER SITUATION:
            - Tactic: ${context.tactic}
            - Metaphor: ${context.metaphorPack}
            
            INSTRUCTION:
            Suggest 3 distinct options for "${field}". Keep them concise and emotionally resonant.
            `;

            const result = await runAgent({
                agentId: selectedAgentId as any,
                userContext: context,
                taskPrompt: prompt,
                phase: "Phase 2: Diagnostics (The Gap)"
            });

            updateContext({ [field]: (context[field] || "") + "\n\n" + result });
            toast.success("Agent suggestions added!");
        } catch (err: any) {
            toast.error("Agent failed: " + err.message);
        } finally {
            setIsGenerating(null);
        }
    };

    // Session Creation
    const createSession = useMutation(api.sessions.createSession);
    const [isCreating, setIsCreating] = useState(false);

    const handleEnterConsole = async () => {
        setIsCreating(true);
        try {
            const newSessionId = await createSession({
                userId: "demo_user", // Hardcoded for now
                globalContext: {
                    arena: context.arena,
                    energy: context.energy || "Heavy",
                    profile: {
                        persona: context.surfaceThought || "Unknown", // Mapping thought to persona for now
                        reaction: context.tactic || "Fight",
                        winningForce: "Survival",
                        currentIdentity: "Autopilot",
                        targetIdentity: context.newIdentity || "Visionary"
                    },
                    physics: {
                        theme: context.metaphorPack || "General",
                        sensation: context.rootFear || "Tension",
                        breathType: "Deep"
                    }
                }
            });
            toast.success("Session Initialized");
            router.push(`/studio/blueprint?sessionId=${newSessionId}`);
        } catch (e: any) {
            toast.error("Failed to create session: " + e.message);
            setIsCreating(false);
        }
    };

    const canProceed =
        context.surfaceThought &&
        context.rootFear &&
        context.visionaryWant;

    return (
        <div className="h-screen w-screen overflow-hidden flex flex-col bg-background">

            {/* Header */}
            <div className="flex-none p-6 border-b flex justify-between items-center bg-background z-10">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" onClick={() => router.back()}><ArrowLeft className="w-4 h-4" /></Button>
                    <h1 className="text-2xl font-bold tracking-tight">Phase 2: The Diagnostics</h1>
                </div>
                <div className="flex items-center gap-4">

                    {/* Agent Selector */}
                    <div className="flex items-center gap-2">
                        <Label className="text-xs text-muted-foreground uppercase">Co-Pilot:</Label>
                        <select
                            className="text-sm bg-transparent border rounded px-2 py-1 max-w-[150px]"
                            value={selectedAgentId}
                            onChange={(e) => setSelectedAgentId(e.target.value)}
                        >
                            <option value="">Select Agent...</option>
                            {agents.map(a => (
                                <option key={a._id} value={a._id}>{a.name}</option>
                            ))}
                        </select>
                        <ContextViewer context={context} />
                    </div>

                    <p className="text-sm text-muted-foreground uppercase tracking-widest font-mono">
                        Status: <span className={cn("font-bold",
                            context.tactic === "Fight" ? "text-red-500" :
                                context.tactic === "Flight" ? "text-blue-500" :
                                    "text-teal-500")}>{context.tactic}</span>
                    </p>
                    <Button variant="outline" onClick={() => router.push("/studio/brain")} className="gap-2">
                        <BrainCircuit className="w-4 h-4" /> Config Brain
                    </Button>
                    <Button onClick={handleEnterConsole} disabled={!canProceed || isCreating}>
                        {isCreating ? <Sparkles className="w-4 h-4 animate-spin mr-2" /> : <ArrowRight className="ml-2 w-4 h-4" />}
                        Enter Console
                    </Button>
                </div>
            </div>

            {/* Split Screen Content */}
            <div className="flex-1 grid grid-cols-2">

                {/* LEFT: THE AUTOPILOT */}
                <div className="relative border-r p-12 bg-muted/10 flex flex-col justify-center space-y-8">
                    <div className="absolute top-6 left-6 flex items-center gap-2 text-muted-foreground opacity-50">
                        <BrainCircuit className="w-6 h-6" />
                        <span className="text-sm font-bold uppercase tracking-widest">The Autopilot (Current State)</span>
                    </div>

                    <div className="space-y-6 max-w-lg mx-auto w-full animate-in slide-in-from-left duration-700">
                        <div className="space-y-2">
                            <div className="flex justify-between">
                                <Label className="text-lg font-semibold text-muted-foreground">Autopilot Thought</Label>
                                <div className="flex items-center gap-1">
                                    <Button
                                        variant="ghost" size="sm" className="h-6 text-xs gap-1"
                                        onClick={() => handleAskAgent("surfaceThought")}
                                        disabled={!!isGenerating}
                                    >
                                        <Sparkles className="w-3 h-3 text-purple-500" />
                                        {isGenerating === "surfaceThought" ? "Thinking..." : "Ask Agent"}
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handlePreview("surfaceThought")}>
                                        <Eye className="w-3 h-3 text-muted-foreground" />
                                    </Button>
                                </div>
                            </div>
                            <Textarea
                                placeholder='"They are disrespecting me..."'
                                className="min-h-[120px] text-xl p-6 bg-background shadow-sm resize-none"
                                value={context.surfaceThought || ""}
                                onChange={(e) => updateContext({ surfaceThought: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <div className="flex justify-between">
                                <Label className="text-lg font-semibold text-muted-foreground">The Primal Fear</Label>
                                <div className="flex items-center gap-1">
                                    <Button
                                        variant="ghost" size="sm" className="h-6 text-xs gap-1"
                                        onClick={() => handleAskAgent("rootFear")}
                                        disabled={!!isGenerating}
                                    >
                                        <Sparkles className="w-3 h-3 text-purple-500" />
                                        {isGenerating === "rootFear" ? "Thinking..." : "Ask Agent"}
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handlePreview("rootFear")}>
                                        <Eye className="w-3 h-3 text-muted-foreground" />
                                    </Button>
                                </div>
                            </div>
                            <Input
                                placeholder='"I am powerless."'
                                className="h-14 text-xl px-6 bg-background shadow-sm"
                                value={context.rootFear || ""}
                                onChange={(e) => updateContext({ rootFear: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="absolute bottom-12 left-12 text-muted-foreground/30 font-mono text-9xl font-black select-none z-0">
                        {context.tactic?.toUpperCase()}
                    </div>
                </div>

                {/* RIGHT: THE VISIONARY */}
                <div className="relative p-12 bg-gradient-to-br from-background to-accent/20 flex flex-col justify-center space-y-8">
                    <div className="absolute top-6 left-6 flex items-center gap-2 text-primary opacity-80">
                        <Lightbulb className="w-6 h-6" />
                        <span className="text-sm font-bold uppercase tracking-widest">The Visionary (Target State)</span>
                    </div>

                    <div className="space-y-6 max-w-lg mx-auto w-full animate-in slide-in-from-right duration-700">
                        <div className="space-y-2">
                            <div className="flex justify-between">
                                <Label className="text-lg font-semibold text-primary">True Desire</Label>
                                <div className="flex items-center gap-1">
                                    <Button
                                        variant="ghost" size="sm" className="h-6 text-xs gap-1"
                                        onClick={() => handleAskAgent("visionaryWant")}
                                        disabled={!!isGenerating}
                                    >
                                        <Sparkles className="w-3 h-3 text-purple-500" />
                                        {isGenerating === "visionaryWant" ? "Thinking..." : "Ask Agent"}
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handlePreview("visionaryWant")}>
                                        <Eye className="w-3 h-3 text-muted-foreground" />
                                    </Button>
                                </div>
                            </div>
                            <Textarea
                                placeholder='"To lead with calm authority..."'
                                className="min-h-[120px] text-xl p-6 bg-background/80 shadow-sm border-primary/20 focus-visible:ring-primary resize-none"
                                value={context.visionaryWant || ""}
                                onChange={(e) => updateContext({ visionaryWant: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-lg font-semibold text-primary">Who is the New Identity?</Label>
                            <Input
                                placeholder='"The Sovereign"'
                                className="h-14 text-xl px-6 bg-background/80 shadow-sm border-primary/20 focus-visible:ring-primary"
                                value={context.newIdentity || ""}
                                onChange={(e) => updateContext({ newIdentity: e.target.value })}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <RequestPreviewDialog
                isOpen={!!previewData}
                onClose={() => setPreviewData(null)}
                data={previewData}
            />
        </div >
    );
}
