"use client";
import { useEffect } from "react";

import { useStudioStore } from "../useStudioStore";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { evaluateRules } from "../LogicEngine"; // Reusing engine
import { useRouter } from "next/navigation";
import { Briefcase, Home, User, Users, List, Mountain, Zap, Activity, Waves, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function StudioSlatePage() {
    const { context, updateContext, format, setFormat, reset } = useStudioStore();
    const rules = useQuery(api.rules.list);
    const router = useRouter();

    // Reset on mount to ensure fresh session
    useEffect(() => {
        reset();
    }, []);

    const handleNext = () => {
        if (!rules) return;

        // 1. Trigger Logic
        const { activeEffects, matchedRules } = evaluateRules({
            energy: context.energy,
            category: context.source // Logic expects "category" to match Source values (People/Task/Future)
        }, rules);

        // 2. Store Logic Results
        updateContext({
            tactic: activeEffects.set_tactic || "Fight", // Default fallback
            tone: activeEffects.lock_tone || "The Commander",
            metaphorPack: activeEffects.required_pack || "Heat_Pressure",
            // Debugging
            _matchedRules: matchedRules
        });

        // 3. Navigate
        router.push("/studio/diagnostics");
    };

    const arenas = [
        { id: "Work", icon: Briefcase, label: "Work" },
        { id: "Home", icon: Home, label: "Home" },
        { id: "Self", icon: User, label: "Self" },
    ];

    const energies = [
        { id: "Heavy", icon: Activity, label: "Heavy", color: "from-red-900 to-red-700", border: 'border-red-500' },
        { id: "Steady", icon: Waves, label: "Steady", color: "from-blue-900 to-blue-700", border: 'border-blue-500' },
        { id: "Flowing", icon: Zap, label: "Flowing", color: "from-yellow-700 to-yellow-500", border: 'border-yellow-500' },
    ];

    const sources = [
        { id: "People", icon: Users, label: "People" },
        { id: "Task", icon: List, label: "Task" },
        { id: "Future", icon: Mountain, label: "Future" },
    ];

    const canProceed = context.arena && context.energy && context.source;

    return (
        <div className="min-h-screen bg-background flex flex-col items-center py-12 px-4 animate-in fade-in duration-500">
            <div className="max-w-5xl w-full space-y-12">

                <div className="text-center space-y-4">
                    <h1 className="text-5xl font-extrabold tracking-tight">Atam Studio</h1>
                    <p className="text-xl text-muted-foreground">Phase 1: The Slate</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* 1. Arena */}
                    <Card className="p-6 space-y-4 bg-muted/5 border-2 border-transparent hover:border-border transition-colors">
                        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground text-center">Arena</h3>
                        <div className="grid grid-cols-1 gap-4">
                            {arenas.map((item) => (
                                <button
                                    key={item.id}
                                    onClick={() => updateContext({ arena: item.id })}
                                    className={cn(
                                        "flex items-center p-4 rounded-lg transition-all",
                                        context.arena === item.id ? "bg-primary text-primary-foreground shadow-lg scale-105" : "bg-background hover:bg-accent"
                                    )}
                                >
                                    <item.icon className="w-6 h-6 mr-4" />
                                    <span className="font-semibold">{item.label}</span>
                                </button>
                            ))}
                        </div>
                    </Card>

                    {/* 2. Energy */}
                    <Card className="p-6 space-y-4 bg-muted/5 border-2 border-transparent hover:border-border transition-colors">
                        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground text-center">Energy</h3>
                        <div className="grid grid-cols-1 gap-4">
                            {energies.map((item) => (
                                <button
                                    key={item.id}
                                    onClick={() => updateContext({ energy: item.id })}
                                    className={cn(
                                        "relative overflow-hidden flex items-center p-4 rounded-lg transition-all border-2",
                                        context.energy === item.id ? cn(item.border, "ring-1 ring-offset-1 scale-105") : "border-transparent bg-background hover:bg-accent"
                                    )}
                                >
                                    {context.energy === item.id && <div className={cn("absolute inset-0 opacity-10 bg-gradient-to-r", item.color)} />}
                                    <item.icon className={cn("w-6 h-6 mr-4", context.energy === item.id ? "text-primary" : "text-muted-foreground")} />
                                    <span className="font-semibold relative z-10">{item.label}</span>
                                </button>
                            ))}
                        </div>
                    </Card>

                    {/* 3. Source */}
                    <Card className="p-6 space-y-4 bg-muted/5 border-2 border-transparent hover:border-border transition-colors">
                        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground text-center">Source</h3>
                        <div className="grid grid-cols-1 gap-4">
                            {sources.map((item) => (
                                <button
                                    key={item.id}
                                    onClick={() => updateContext({ source: item.id })}
                                    className={cn(
                                        "flex items-center p-4 rounded-lg transition-all",
                                        context.source === item.id ? "bg-primary text-primary-foreground shadow-lg scale-105" : "bg-background hover:bg-accent"
                                    )}
                                >
                                    <item.icon className="w-6 h-6 mr-4" />
                                    <span className="font-semibold">{item.label}</span>
                                </button>
                            ))}
                        </div>
                    </Card>
                </div>

                {/* Format Toggle */}
                <div className="flex justify-center">
                    <div className="inline-flex rounded-full p-1 bg-muted">
                        {['Quick Fix', 'Deep Rewire'].map((fmt) => (
                            <button
                                key={fmt}
                                onClick={() => setFormat(fmt as any)}
                                className={cn(
                                    "px-6 py-2 rounded-full text-sm font-medium transition-all",
                                    format === fmt ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                                )}
                            >
                                {fmt}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex justify-end pt-8">
                    <Button
                        size="lg"
                        className="px-12 py-6 text-lg rounded-full"
                        disabled={!canProceed}
                        onClick={handleNext}
                    >
                        Review Diagnostics <ArrowRight className="ml-2" />
                    </Button>
                </div>
            </div>
        </div>
    );
}
