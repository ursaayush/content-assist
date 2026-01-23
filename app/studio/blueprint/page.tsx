"use client";

import { useEffect, useState } from "react";
import { useStudioStore, SHORT_BLOCKS, LONG_BLOCKS } from "../useStudioStore";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowRight, BrainCircuit, LayoutList, Users, Sparkles, Wand2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function StudioBlueprintPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const sessionId = searchParams.get("sessionId"); // Expecting passed from Diagnostics
    const { context, format, setFormat } = useStudioStore();

    // Data
    const agents = useQuery(api.ai.listAgents) || [];
    const finalizeBlueprint = useMutation(api.sessions.finalizeBlueprint);

    // AI Assistance
    const runAgent = useAction(api.ai_actions.runAgent);
    const [isSuggesting, setIsSuggesting] = useState(false);

    // Form State
    const [masterGoal, setMasterGoal] = useState("");
    const [selectedOrchestrator, setSelectedOrchestrator] = useState<string>("");
    const [selectedFormat, setSelectedFormat] = useState(format);

    // Auto-select orchestrator if available
    useEffect(() => {
        if (!selectedOrchestrator && agents.length > 0) {
            // Prefer "The Orchestrator" or similar
            const best = agents.find(a => a.name.includes("Orch")) || agents[0];
            if (best) setSelectedOrchestrator(best._id);
        }
    }, [agents]);

    // Suggest Goal
    const handleSuggestGoal = async () => {
        if (!selectedOrchestrator) return toast.error("Select an Orchestrator first");
        setIsSuggesting(true);
        try {
            const prompt = `
            Task: Propose a "Master Manifesto" (Goal) for this meditation script.
            Context:
            - Arena: ${context.arena}
            - Energy: ${context.energy} (Tactic: ${context.tactic})
            - User Identity Change: From "${context.currentIdentity || 'Autopilot'}" to "${context.newIdentity || 'Visionary'}"
            - Metaphor: ${context.metaphorPack}

            Output: A single, punchy, inspiring sentence that defines the outcome. (e.g. "To dismantle the fear of judgment and install the sovereign authority of the calm commander.")
            `;

            const result = await runAgent({
                agentId: selectedOrchestrator as any,
                userContext: context,
                taskPrompt: prompt,
                phase: "Blueprint Planning"
            });
            setMasterGoal(result.trim());
        } catch (e: any) {
            toast.error("Suggestion failed: " + e.message);
        } finally {
            setIsSuggesting(false);
        }
    };

    const handleFinalize = async () => {
        if (!sessionId) {
            toast.error("Missing Session ID. Please restart.");
            return;
        }
        if (!masterGoal) {
            toast.error("Please define a Master Goal.");
            return;
        }
        if (!selectedOrchestrator) {
            toast.error("Please select an Orchestrator.");
            return;
        }

        try {
            const blocks = selectedFormat === 'Quick Fix' ? SHORT_BLOCKS : LONG_BLOCKS;

            await finalizeBlueprint({
                sessionId: sessionId as any,
                masterGoal,
                orchestratorAgentId: selectedOrchestrator as any,
                blockStructure: blocks
            });

            // Update local store to match
            setFormat(selectedFormat);

            toast.success("Blueprint Locked. Assembly Line Starting...");
            router.push(`/assembly?sessionId=${sessionId}`);
        } catch (e: any) {
            toast.error("Failed to start assembly: " + e.message);
        }
    };

    return (
        <div className="min-h-screen bg-background flex flex-col items-center py-12 px-4 animate-in fade-in duration-500">
            <div className="max-w-4xl w-full space-y-8">

                {/* Header */}
                <div className="text-center space-y-4">
                    <div className="inline-flex items-center justify-center p-3 bg-primary/10 rounded-full mb-4">
                        <BrainCircuit className="w-8 h-8 text-primary" />
                    </div>
                    <h1 className="text-4xl font-extrabold tracking-tight">The Blueprint</h1>
                    <p className="text-xl text-muted-foreground">Define the mission before we build the machine.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

                    {/* LEFT: STRATEGY */}
                    <Card className="p-8 space-y-6 border-primary/20 bg-muted/5">
                        <div className="flex items-center gap-3 mb-2">
                            <Users className="w-5 h-5 text-teal-500" />
                            <h3 className="text-lg font-bold uppercase tracking-widest">Global Orchestrator</h3>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label>Select the Master Agent</Label>
                                <select
                                    className="w-full h-12 px-3 rounded-md border border-input bg-background/50 text-base"
                                    value={selectedOrchestrator}
                                    onChange={(e) => setSelectedOrchestrator(e.target.value)}
                                >
                                    <option value="">Select an Agent...</option>
                                    {agents.map(a => (
                                        <option key={a._id} value={a._id}>{a.name} ({a.role})</option>
                                    ))}
                                </select>
                                <p className="text-xs text-muted-foreground">This agent ensures all blocks follow the master philosophy.</p>
                            </div>

                            <div className="space-y-2 pt-4">
                                <div className="flex justify-between items-center">
                                    <Label>The Master Manifesto (Goal)</Label>
                                    <Button
                                        variant="ghost" size="sm" className="h-6 text-xs text-purple-400 hover:text-purple-300"
                                        onClick={handleSuggestGoal}
                                        disabled={isSuggesting}
                                    >
                                        <Sparkles className="w-3 h-3 mr-1" />
                                        {isSuggesting ? "Thinking..." : "Suggest"}
                                    </Button>
                                </div>
                                <Textarea
                                    placeholder="e.g. To lead the listener from the chemical fog of anxiety into the clear sky of their sovereign self."
                                    className="min-h-[140px] text-lg p-4 bg-background/80 resize-none font-medium leading-relaxed"
                                    value={masterGoal}
                                    onChange={(e) => setMasterGoal(e.target.value)}
                                />
                            </div>
                        </div>
                    </Card>

                    {/* RIGHT: STRUCTURE */}
                    <Card className="p-8 space-y-6 border-border bg-card">
                        <div className="flex items-center gap-3 mb-2">
                            <LayoutList className="w-5 h-5 text-blue-500" />
                            <h3 className="text-lg font-bold uppercase tracking-widest">Assembly Line Structure</h3>
                        </div>

                        <div className="space-y-4">
                            <div
                                onClick={() => setSelectedFormat('Quick Fix')}
                                className={cn(
                                    "p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between group",
                                    selectedFormat === 'Quick Fix' ? "border-primary bg-primary/5" : "border-muted hover:border-primary/50"
                                )}
                            >
                                <div>
                                    <h4 className="font-bold text-base">The Quick Fix (3 Min)</h4>
                                    <p className="text-sm text-muted-foreground">Verification + Regulation + Action</p>
                                </div>
                                <div className="flex gap-1">
                                    {[1, 2, 3].map(i => <div key={i} className="w-2 h-6 bg-muted-foreground/20 rounded-sm" />)}
                                </div>
                            </div>

                            <div
                                onClick={() => setSelectedFormat('Deep Rewire')}
                                className={cn(
                                    "p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between group",
                                    selectedFormat === 'Deep Rewire' ? "border-primary bg-primary/5" : "border-muted hover:border-primary/50"
                                )}
                            >
                                <div>
                                    <h4 className="font-bold text-base">The Deep Rewire (14 Min)</h4>
                                    <p className="text-sm text-muted-foreground">Targeted Identity Installation</p>
                                </div>
                                <div className="flex gap-1">
                                    {[1, 2, 3, 4, 5].map(i => <div key={i} className="w-2 h-6 bg-primary/40 rounded-sm" />)}
                                </div>
                            </div>
                        </div>

                        <div className="mt-8 pt-8 border-t">
                            <h4 className="text-xs font-bold uppercase text-muted-foreground mb-4">Sequence Preview</h4>
                            <div className="space-y-2">
                                {(selectedFormat === 'Quick Fix' ? SHORT_BLOCKS : LONG_BLOCKS).map((block, i) => (
                                    <div key={i} className="flex items-center gap-3 text-sm">
                                        <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-mono text-muted-foreground">
                                            {i + 1}
                                        </div>
                                        <span className="font-medium">{block}</span>
                                        {i === 0 && <span className="ml-auto text-[10px] bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded-full">Entry</span>}
                                        {i === (selectedFormat === 'Quick Fix' ? 2 : 4) && <span className="ml-auto text-[10px] bg-green-500/10 text-green-400 px-2 py-0.5 rounded-full">Exit</span>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </Card>

                </div>

                <div className="flex justify-end pt-4">
                    <Button
                        size="lg"
                        className="px-8 py-6 text-lg rounded-full font-bold shadow-2xl hover:scale-105 transition-transform"
                        onClick={handleFinalize}
                    >
                        Initialize Assembly <Wand2 className="ml-2 w-5 h-5" />
                    </Button>
                </div>

            </div>
        </div>
    );
}
