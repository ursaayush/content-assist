"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useAction, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, Sparkles, ArrowRight, Target, Globe, Zap, User } from "lucide-react";
import { useStudioStore, SHORT_BLOCKS, LONG_BLOCKS } from "@/app/assembly/useStudioStore"; // Importing shared constants/state

export default function NewSessionDialog({ trigger }: { trigger?: React.ReactNode }) {
    const router = useRouter();
    const { setFormat, updateContext } = useStudioStore(); // We sync with global store on create

    // API
    const agents = useQuery(api.ai.listAgents) || [];
    const generateStrategy = useAction(api.ai_actions.generateStrategy);
    const createSession = useMutation(api.sessions.createSession);
    const finalizeBlueprint = useMutation(api.sessions.finalizeBlueprint);

    // Local State (Form)
    const [step, setStep] = useState<"CONTEXT" | "STRATEGY">("CONTEXT");
    const [isGenerating, setIsGenerating] = useState(false);
    const [isCreating, setIsCreating] = useState(false);

    // Context Fields
    const [arena, setArena] = useState("");
    const [energy, setEnergy] = useState("");
    const [currentIdentity, setCurrentIdentity] = useState("");
    const [rootFear, setRootFear] = useState("");
    const [directorId, setDirectorId] = useState<string>("");

    // Strategy State
    const [generatedStrategy, setGeneratedStrategy] = useState("");
    const [selectedFormat, setSelectedFormat] = useState<"Quick Fix" | "Deep Rewire">("Deep Rewire");

    // Auto-Select Director
    useEffect(() => {
        if (!directorId && agents.length > 0) {
            const best = agents.find(a => a.name.includes("Orch") || a.role.toLowerCase().includes("director"));
            if (best) setDirectorId(best._id);
            else setDirectorId(agents[0]._id);
        }
    }, [agents, directorId]);

    // HANDLER 1: Generate Strategy (Flight Plan)
    const handleGenerateStrategy = async () => {
        if (!arena || !energy || !currentIdentity) {
            toast.error("Please fill in the core coordinate fields.");
            return;
        }
        setIsGenerating(true);
        try {
            const context = {
                arena, energy,
                profile: { currentIdentity, winningForce: "Presence" },
                physics: { sensation: rootFear }
            };

            const strategy = await generateStrategy({
                agentId: directorId as any,
                userContext: context
            });

            setGeneratedStrategy(strategy.trim());
            setStep("STRATEGY");
        } catch (e: any) {
            toast.error("Failed to generate strategy: " + e.message);
        } finally {
            setIsGenerating(false);
        }
    };

    // HANDLER 2: Create Session & Redirect
    const handleCreateSession = async () => {
        if (!generatedStrategy) return;
        setIsCreating(true);
        try {
            // 1. Create Session Record
            const sessionId = await createSession({
                userId: "demo_user",
                title: `${arena} - ${currentIdentity} Shift`,
                globalContext: {
                    arena,
                    energy,
                    profile: {
                        persona: "Autopilot",
                        reaction: "Observe",
                        winningForce: "Presence",
                        currentIdentity: currentIdentity,
                        targetIdentity: "Visionary" // simplified
                    },
                    physics: {
                        theme: "General",
                        sensation: rootFear,
                        breathType: "Deep"
                    }
                }
            });

            // 2. Finalize (Create Blocks)
            await finalizeBlueprint({
                sessionId,
                masterGoal: generatedStrategy,
                orchestratorAgentId: directorId as any,
                blocks: (selectedFormat === "Quick Fix" ? SHORT_BLOCKS : LONG_BLOCKS).map(name => ({
                    name,
                    outcome: "Standard Outcome",
                    duration: "2 mins"
                }))
            });

            // 3. Sync Client Store & Redirect
            updateContext({ arena, energy, profile: { currentIdentity } } as any); // Partial sync
            setFormat(selectedFormat);

            toast.success("Mission Initialized");
            router.push(`/assembly?sessionId=${sessionId}`);

        } catch (e: any) {
            toast.error("Optimization failed: " + e.message);
            setIsCreating(false);
        }
    };

    return (
        <Dialog>
            <DialogTrigger asChild>
                {trigger || <Button size="lg" className="bg-white text-black hover:bg-neutral-200">Start Experience Design</Button>}
            </DialogTrigger>
            <DialogContent className="max-w-2xl bg-neutral-950 border-neutral-800 text-neutral-100">
                <DialogHeader>
                    <DialogTitle className="text-xl font-light">
                        {step === "CONTEXT" ? "Initialize Coordinates" : "Confirm Flight Plan"}
                    </DialogTitle>
                </DialogHeader>

                {step === "CONTEXT" ? (
                    <div className="space-y-6 py-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Arena (Where?)</Label>
                                <Input
                                    placeholder="e.g. Work, Relationship..."
                                    className="bg-neutral-900 border-neutral-800"
                                    value={arena}
                                    onChange={e => setArena(e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Energy (State?)</Label>
                                <Input
                                    placeholder="e.g. Heavy, Anxious..."
                                    className="bg-neutral-900 border-neutral-800"
                                    value={energy}
                                    onChange={e => setEnergy(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>Current Identity (Who is acting?)</Label>
                            <Input
                                placeholder="e.g. The People Pleaser"
                                className="bg-neutral-900 border-neutral-800"
                                value={currentIdentity}
                                onChange={e => setCurrentIdentity(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Root Fear (Optional)</Label>
                            <Input
                                placeholder="e.g. Fear of rejection"
                                className="bg-neutral-900 border-neutral-800"
                                value={rootFear}
                                onChange={e => setRootFear(e.target.value)}
                            />
                        </div>

                        <div className="pt-4 border-t border-neutral-800">
                            <Label>Director Agent</Label>
                            <Select value={directorId} onValueChange={setDirectorId}>
                                <SelectTrigger className="mt-2 bg-neutral-900 border-neutral-800">
                                    <SelectValue placeholder="Select Director" />
                                </SelectTrigger>
                                <SelectContent className="bg-neutral-900 border-neutral-800 text-neutral-100">
                                    {agents.map((agent: any) => (
                                        <SelectItem key={agent._id} value={agent._id}>{agent.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <DialogFooter>
                            <Button
                                onClick={handleGenerateStrategy}
                                disabled={isGenerating}
                                className="w-full bg-teal-600 hover:bg-teal-700 text-white"
                            >
                                {isGenerating ? <Loader2 className="animate-spin mr-2" /> : <Sparkles className="mr-2 w-4 h-4" />}
                                Generate Strategy
                            </Button>
                        </DialogFooter>
                    </div>
                ) : (
                    // STEP 2: STRATEGY REVIEW
                    <div className="space-y-6 py-4">
                        <div className="p-6 bg-teal-500/10 border border-teal-500/30 rounded-xl relative">
                            <Label className="text-teal-400 text-xs font-bold uppercase tracking-wider mb-2 block">Proposed Master Manifesto</Label>
                            <Textarea
                                className="text-lg font-serif italic bg-transparent border-none resize-none focus-visible:ring-0 text-white leading-relaxed h-32"
                                value={generatedStrategy}
                                onChange={e => setGeneratedStrategy(e.target.value)}
                            />
                            <Sparkles className="absolute top-4 right-4 text-teal-500/50 w-6 h-6" />
                        </div>

                        <div className="space-y-3">
                            <Label>Assembly Format</Label>
                            <div className="grid grid-cols-2 gap-4">
                                <div
                                    className={`p-4 rounded-lg border cursor-pointer transition-all ${selectedFormat === "Quick Fix" ? "bg-white text-black border-white" : "bg-neutral-900 border-neutral-800 hover:border-neutral-700"}`}
                                    onClick={() => setSelectedFormat("Quick Fix")}
                                >
                                    <div className="font-bold text-sm">Quick Fix</div>
                                    <div className="text-xs opacity-70">3 Blocks • Rapid Shift</div>
                                </div>
                                <div
                                    className={`p-4 rounded-lg border cursor-pointer transition-all ${selectedFormat === "Deep Rewire" ? "bg-white text-black border-white" : "bg-neutral-900 border-neutral-800 hover:border-neutral-700"}`}
                                    onClick={() => setSelectedFormat("Deep Rewire")}
                                >
                                    <div className="font-bold text-sm">Deep Rewire</div>
                                    <div className="text-xs opacity-70">5 Blocks • Full Transformation</div>
                                </div>
                            </div>
                        </div>

                        <DialogFooter className="gap-2">
                            <Button variant="ghost" onClick={() => setStep("CONTEXT")}>Back</Button>
                            <Button
                                onClick={handleCreateSession}
                                disabled={isCreating}
                                className="bg-white text-black hover:bg-neutral-200"
                            >
                                {isCreating ? <Loader2 className="animate-spin mr-2" /> : <ArrowRight className="mr-2 w-4 h-4" />}
                                Enter Studio
                            </Button>
                        </DialogFooter>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
