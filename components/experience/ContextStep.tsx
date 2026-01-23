"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Target, Sparkles, ArrowRight } from "lucide-react";
import { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";

interface ContextStepProps {
    sessionId: Id<"sessions">;
    onComplete: () => void;
}

export default function ContextStep({ sessionId, onComplete }: ContextStepProps) {
    // Queries
    const session = useQuery(api.sessions.getSession, { id: sessionId });
    const agents = useQuery(api.ai.listAgents) || [];

    // Mutations
    const updateSessionContext = useMutation(api.sessions.updateSessionContext);

    // State - Context Fields
    const [arena, setArena] = useState("");
    const [energy, setEnergy] = useState("");
    const [targetState, setTargetState] = useState("");
    const [hook, setHook] = useState("");
    const [constraintTime, setConstraintTime] = useState("");
    const [constraintBudget, setConstraintBudget] = useState("");
    const [constraintTaboos, setConstraintTaboos] = useState("");
    const [currentIdentity, setCurrentIdentity] = useState("");
    const [rootFear, setRootFear] = useState("");
    const [directorId, setDirectorId] = useState<string>("");

    // Load existing context from session
    useEffect(() => {
        if (session?.globalContext) {
            const ctx = session.globalContext;
            setArena(ctx.arena || "");
            setEnergy(ctx.energy || "");
            setTargetState(ctx.targetState || "");
            setHook(ctx.hook || "");
            setConstraintTime(ctx.constraints?.time || "");
            setConstraintBudget(ctx.constraints?.budget || "");
            setConstraintTaboos(ctx.constraints?.taboos || "");
            setCurrentIdentity(ctx.profile?.currentIdentity || "");
            setRootFear(ctx.physics?.sensation || "");
        }
        if (session?.orchestratorAgentId) {
            setDirectorId(session.orchestratorAgentId);
        }
    }, [session]);

    // Auto-select director if not set
    useEffect(() => {
        if (!directorId && agents.length > 0 && !session?.orchestratorAgentId) {
            const best = agents.find((a: any) => a.name.includes("Orch") || a.role.toLowerCase().includes("director"));
            if (best) setDirectorId(best._id);
            else if (agents[0]) setDirectorId(agents[0]._id);
        }
    }, [agents, directorId, session]);

    // Autosave Context on blur
    const handleContextBlur = async () => {
        await updateSessionContext({
            sessionId,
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
                    winningForce: "Presence"
                },
                physics: { sensation: rootFear }
            },
            directorId: directorId as Id<"agents"> | undefined
        });
    };

    // Continue to Strategy
    const handleContinue = async () => {
        if (!arena || !energy || !currentIdentity) {
            toast.error("Please fill in Context, Energy, and Current Identity");
            return;
        }
        await handleContextBlur();
        onComplete();
    };

    return (
        <div className="h-full flex flex-col">
            <div className="flex-1 overflow-y-auto p-6">
                <div className="max-w-4xl mx-auto space-y-8">
                    {/* Header */}
                    <div className="flex items-center gap-3 border-b border-border pb-4">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <Target className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold">Project Coordinates</h2>
                            <p className="text-sm text-muted-foreground">Define the current state and target state</p>
                        </div>
                    </div>

                    {/* Form Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                        {/* COLUMN 1: Current Reality */}
                        <div className="space-y-6">
                            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-red-500" /> Current Reality
                            </h3>
                            <div className="space-y-4">
                                <div className="space-y-1">
                                    <Label className="text-xs">Context / Arena *</Label>
                                    <Input placeholder="e.g. Work Conflict" className="bg-input/50" value={arena} onChange={e => setArena(e.target.value)} onBlur={handleContextBlur} />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs">Energy State *</Label>
                                    <Input placeholder="e.g. Heavy, Anxious" className="bg-input/50" value={energy} onChange={e => setEnergy(e.target.value)} onBlur={handleContextBlur} />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs">Current Identity *</Label>
                                    <Input placeholder="e.g. The Victim" className="bg-input/50" value={currentIdentity} onChange={e => setCurrentIdentity(e.target.value)} onBlur={handleContextBlur} />
                                </div>
                            </div>
                        </div>

                        {/* COLUMN 2: Target Reality */}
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

                        {/* COLUMN 3: Constraints */}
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

                        {/* COLUMN 4: The Hook */}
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

                    {/* Director Selection */}
                    <div className="border-t border-border pt-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">AI Director</h3>
                                <p className="text-xs text-muted-foreground mt-1">Select the agent that will orchestrate this experience</p>
                            </div>
                            <Select value={directorId} onValueChange={setDirectorId}>
                                <SelectTrigger className="w-[240px]">
                                    <SelectValue placeholder="Select Director" />
                                </SelectTrigger>
                                <SelectContent>
                                    {agents.map((agent: any) => (
                                        <SelectItem key={agent._id} value={agent._id}>
                                            {agent.name} ({agent.role})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </div>
            </div>

            {/* Footer Actions */}
            <div className="shrink-0 border-t border-border bg-background/80 backdrop-blur-sm px-6 py-4">
                <div className="max-w-4xl mx-auto flex justify-end gap-3">
                    <Button onClick={handleContinue} size="lg">
                        Continue to Strategy
                        <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                </div>
            </div>
        </div>
    );
}
