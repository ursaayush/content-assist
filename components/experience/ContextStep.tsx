"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Target, Sparkles, ArrowRight, Compass, Crosshair, AlertTriangle, Anchor } from "lucide-react";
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
        <div className="h-full flex flex-col bg-gradient-to-b from-background via-background to-background/95">
            <div className="flex-1 overflow-y-auto p-8">
                <div className="max-w-5xl mx-auto space-y-10">
                    {/* Header */}
                    <div className="flex items-center gap-4 border-b border-border/50 pb-6">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary/20 to-violet-500/10 flex items-center justify-center shadow-lg shadow-primary/10">
                            <Target className="w-6 h-6 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold tracking-tight">Project Coordinates</h2>
                            <p className="text-muted-foreground/80 mt-1">Define your current reality and target transformation</p>
                        </div>
                    </div>

                    {/* Form Grid - 2 columns */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* COLUMN 1: Current Reality */}
                        <Card variant="glass" className="overflow-hidden">
                            <div className="p-5 border-b border-border/50 bg-gradient-to-r from-red-500/5 to-transparent">
                                <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2.5">
                                    <div className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-lg shadow-red-500/50" />
                                    <Compass className="w-4 h-4 text-red-400" />
                                    Current Reality
                                </h3>
                                <p className="text-xs text-muted-foreground mt-1">Where are you now?</p>
                            </div>
                            <CardContent className="p-6 space-y-5">
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-muted-foreground">Context / Arena <span className="text-red-400">*</span></Label>
                                    <Input
                                        placeholder="e.g. Work Conflict, Relationship, Career Decision"
                                        value={arena}
                                        onChange={e => setArena(e.target.value)}
                                        onBlur={handleContextBlur}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-muted-foreground">Energy State <span className="text-red-400">*</span></Label>
                                    <Input
                                        placeholder="e.g. Heavy, Anxious, Stuck, Frustrated"
                                        value={energy}
                                        onChange={e => setEnergy(e.target.value)}
                                        onBlur={handleContextBlur}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-muted-foreground">Current Identity <span className="text-red-400">*</span></Label>
                                    <Input
                                        placeholder="e.g. The Victim, The People Pleaser"
                                        value={currentIdentity}
                                        onChange={e => setCurrentIdentity(e.target.value)}
                                        onBlur={handleContextBlur}
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        {/* COLUMN 2: Target Reality */}
                        <Card variant="glass" className="overflow-hidden">
                            <div className="p-5 border-b border-border/50 bg-gradient-to-r from-emerald-500/5 to-transparent">
                                <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2.5">
                                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/50" />
                                    <Crosshair className="w-4 h-4 text-emerald-400" />
                                    Target Reality
                                </h3>
                                <p className="text-xs text-muted-foreground mt-1">Where do you want to be?</p>
                            </div>
                            <CardContent className="p-6 space-y-5">
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-muted-foreground">Desired State</Label>
                                    <Input
                                        placeholder="e.g. Sovereign Leader, Grounded, Clear"
                                        value={targetState}
                                        onChange={e => setTargetState(e.target.value)}
                                        onBlur={handleContextBlur}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-muted-foreground">The Winning Force</Label>
                                    <Input
                                        disabled
                                        value="Presence"
                                        className="bg-muted/50 text-muted-foreground border-border/30"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-muted-foreground">Root Sensation</Label>
                                    <Input
                                        placeholder="e.g. Tight Chest, Racing Heart, Knot in Stomach"
                                        value={rootFear}
                                        onChange={e => setRootFear(e.target.value)}
                                        onBlur={handleContextBlur}
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        {/* COLUMN 3: Constraints */}
                        <Card variant="glass" className="overflow-hidden">
                            <div className="p-5 border-b border-border/50 bg-gradient-to-r from-amber-500/5 to-transparent">
                                <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2.5">
                                    <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-lg shadow-amber-500/50" />
                                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                                    Constraints
                                </h3>
                                <p className="text-xs text-muted-foreground mt-1">Any boundaries or limitations?</p>
                            </div>
                            <CardContent className="p-6">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label className="text-xs font-medium text-muted-foreground">Time Limit</Label>
                                        <Input
                                            placeholder="e.g. 5 mins"
                                            value={constraintTime}
                                            onChange={e => setConstraintTime(e.target.value)}
                                            onBlur={handleContextBlur}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-xs font-medium text-muted-foreground">Budget / Resources</Label>
                                        <Input
                                            placeholder="e.g. None"
                                            value={constraintBudget}
                                            onChange={e => setConstraintBudget(e.target.value)}
                                            onBlur={handleContextBlur}
                                        />
                                    </div>
                                    <div className="col-span-2 space-y-2">
                                        <Label className="text-xs font-medium text-muted-foreground">Taboos (What to avoid)</Label>
                                        <Input
                                            placeholder="e.g. No spiritual jargon, No clichés"
                                            value={constraintTaboos}
                                            onChange={e => setConstraintTaboos(e.target.value)}
                                            onBlur={handleContextBlur}
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* COLUMN 4: The Hook */}
                        <Card variant="glass" className="overflow-hidden">
                            <div className="p-5 border-b border-border/50 bg-gradient-to-r from-blue-500/5 to-transparent">
                                <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2.5">
                                    <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-lg shadow-blue-500/50" />
                                    <Anchor className="w-4 h-4 text-blue-400" />
                                    The Hook
                                </h3>
                                <p className="text-xs text-muted-foreground mt-1">Why does this really matter?</p>
                            </div>
                            <CardContent className="p-6">
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-muted-foreground">Stakes & Motivation</Label>
                                    <Textarea
                                        placeholder="e.g. If I don't fix this, I lose the contract. This is my chance to prove myself."
                                        className="h-[132px] resize-none"
                                        value={hook}
                                        onChange={e => setHook(e.target.value)}
                                        onBlur={handleContextBlur}
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Director Selection */}
                    <Card variant="glass" className="overflow-hidden">
                        <div className="p-6 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-primary/10 flex items-center justify-center">
                                    <Sparkles className="w-5 h-5 text-primary" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold">AI Director</h3>
                                    <p className="text-xs text-muted-foreground mt-0.5">Select the agent that will orchestrate this experience</p>
                                </div>
                            </div>
                            <Select value={directorId} onValueChange={setDirectorId}>
                                <SelectTrigger className="w-[280px]">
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
                    </Card>
                </div>
            </div>

            {/* Footer Actions */}
            <div className="shrink-0 border-t border-border/50 bg-background/80 backdrop-blur-xl px-8 py-5">
                <div className="max-w-5xl mx-auto flex justify-end gap-3">
                    <Button onClick={handleContinue} variant="gradient" size="lg" className="gap-2">
                        Continue to Audit
                        <ArrowRight className="w-4 h-4" />
                    </Button>
                </div>
            </div>
        </div>
    );
}
