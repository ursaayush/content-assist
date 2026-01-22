"use client";

import { useScriptStore } from "../useScriptStore";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, RefreshCw, Settings2, Shield, Wind, Snowflake, Hammer, Activity } from "lucide-react"; // Icons for props
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export default function TheStoryboard() {
    const { context, logicState, updateContext, setView } = useScriptStore();
    const variables = useQuery(api.variables.list);

    // Helpers to filter variables based on logic
    const getVariablesByCategory = (category: string) => {
        if (!variables) return [];
        let filtered = variables.filter(v => v.category === category);
        // Apply strict pack checking if a pack is required by logic state
        const requiredPack = logicState.activeEffects?.required_pack;
        if (requiredPack) {
            filtered = filtered.filter(v => v.pack_id === requiredPack);
        }
        return filtered;
    };

    // Auto-select defaults if empty (simple randomizer for demo)
    // In a real app, this might happen in useEffect or store logic
    const ensureContext = (key: string, category: string) => {
        if (!context[key] && variables) {
            const options = getVariablesByCategory(category);
            if (options.length > 0) {
                updateContext({ [key]: options[0].value });
            }
        }
    };

    // Ensure we have defaults for everything we need
    ensureContext('metaphor', 'Metaphor');
    ensureContext('sensation', 'Sensation');
    ensureContext('breathType', 'BreathType');
    ensureContext('releaseAction', 'ReleaseAction');
    ensureContext('identity', 'NewIdentity'); // Using NewIdentity as category for Identity for now based on seed

    // Render a "Prop" Editor Card
    const RenderProp = ({
        label,
        valueKey,
        category,
        icon: Icon
    }: {
        label: string,
        valueKey: string,
        category: string,
        icon: any
    }) => {
        const options = getVariablesByCategory(category);
        return (
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold uppercase text-muted-foreground">{label}</Label>
                    <Icon className="w-4 h-4 text-muted-foreground" />
                </div>
                <Select
                    value={context[valueKey] || ""}
                    onValueChange={(val) => updateContext({ [valueKey]: val })}
                >
                    <SelectTrigger className="w-full bg-background/50 backdrop-blur-sm border-primary/20 hover:border-primary/50 transition-colors">
                        <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                        {options.map((v) => (
                            <SelectItem key={v._id} value={v.value}>
                                {v.value}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full min-h-[80vh] w-full max-w-[100vw] overflow-hidden">

            {/* Header / Nav */}
            <div className="flex items-center justify-between px-8 py-6 bg-background/95 backdrop-blur z-10 border-b">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => setView('SLATE')}>
                        <ArrowLeft className="w-5 h-5" />
                    </Button>
                    <div>
                        <h2 className="text-xl font-bold tracking-tight">The Storyboard</h2>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            {context.arena} <span className="text-xs">•</span> {context.energy} <span className="text-xs">•</span> {context.source}
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <Badge variant="outline" className={cn(
                        "text-xs px-3 py-1 uppercase tracking-widest",
                        context.tactic === "Fight" ? "bg-red-950/30 text-red-500 border-red-900" :
                            context.tactic === "Flight" ? "bg-blue-950/30 text-blue-500 border-blue-900" :
                                "bg-slate-950/30 text-slate-500 border-slate-900"
                    )}>
                        Mode: {context.tactic || "Analyzing..."}
                    </Badge>
                    <Button onClick={() => setView('DAILIES')}>
                        Approve & Generate <ArrowRight className="ml-2 w-4 h-4" />
                    </Button>
                </div>
            </div>

            {/* Scrollable Storyboard */}
            <ScrollArea className="flex-1 w-full whitespace-nowrap px-4 py-8 bg-muted/20">
                <div className="flex space-x-6 px-4 pb-4 items-start h-full">

                    {/* CARD 1: CONNECTION (Matching the Heat/Energy) */}
                    <Card className="w-[350px] shrink-0 border-t-4 border-t-orange-500 shadow-lg bg-card/50 backdrop-blur">
                        <CardHeader>
                            <CardTitle className="flex items-center justify-between text-lg">
                                01. Connection
                                <Badge variant="secondary" className="text-[10px]">VALIDATION</Badge>
                            </CardTitle>
                            <CardDescription>Match the intensity to build trust.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <RenderProp label="Metaphor Object" valueKey="metaphor" category="Metaphor" icon={Shield} />
                            <RenderProp label="Sensation" valueKey="sensation" category="Sensation" icon={Activity} />
                        </CardContent>
                    </Card>

                    {/* CARD 2: INTERRUPT (Biological Stabilization) */}
                    <Card className="w-[350px] shrink-0 border-t-4 border-t-blue-500 shadow-lg bg-card/50 backdrop-blur">
                        <CardHeader>
                            <CardTitle className="flex items-center justify-between text-lg">
                                02. Interrupt
                                <Badge variant="secondary" className="text-[10px]">STABILIZATION</Badge>
                            </CardTitle>
                            <CardDescription>Break the pattern physically.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <RenderProp label="Breath Pattern" valueKey="breathType" category="BreathType" icon={Wind} />
                            {/* ElementAction (e.g., Boiling/Spinning) might be relevant here or in Connection, putting generic 'Release' here */}
                            <RenderProp label="Release Action" valueKey="releaseAction" category="ReleaseAction" icon={Snowflake} />
                        </CardContent>
                    </Card>

                    {/* CARD 3: DIAGNOSIS (Separation) */}
                    <Card className="w-[350px] shrink-0 border-t-4 border-t-purple-500 shadow-lg bg-card/50 backdrop-blur">
                        <CardHeader>
                            <CardTitle className="flex items-center justify-between text-lg">
                                03. Diagnosis
                                <Badge variant="secondary" className="text-[10px]">SEPARATION</Badge>
                            </CardTitle>
                            <CardDescription>Name the lie to separate from it.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {/* Using hardcoded inputs or generic text inputs for now as 'The Lie' might be custom */}
                            <div className="space-y-2">
                                <Label className="text-xs font-bold uppercase text-muted-foreground">The Lie</Label>
                                <div className="p-3 rounded border text-sm text-muted-foreground bg-muted/50 italic">
                                    "That you are small..." (Auto-generated)
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs font-bold uppercase text-muted-foreground">The Enemy</Label>
                                <div className="p-3 rounded border text-sm text-muted-foreground bg-muted/50 italic">
                                    "The noise..." (Auto-generated)
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* CARD 4: INSTALLATION (Identity Shift) - Only if Deep Rewire */}
                    {context.format === 'Deep Rewire' && (
                        <Card className="w-[350px] shrink-0 border-t-4 border-t-emerald-500 shadow-lg bg-card/50 backdrop-blur">
                            <CardHeader>
                                <CardTitle className="flex items-center justify-between text-lg">
                                    04. Installation
                                    <Badge variant="secondary" className="text-[10px]">IDENTITY SHIFT</Badge>
                                </CardTitle>
                                <CardDescription>Install the new sovereign identity.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <RenderProp label="New Identity" valueKey="identity" category="NewIdentity" icon={Hammer} />
                            </CardContent>
                        </Card>
                    )}

                </div>
                <ScrollBar orientation="horizontal" />
            </ScrollArea>
        </div>
    );
}

