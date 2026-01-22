"use client";

import { useEffect, useMemo } from "react";
import { useScriptStore } from "../useScriptStore";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { evaluateRules } from "../LogicEngine";
import { Briefcase, Home, User, Users, List, Mountain, Zap, Activity, Waves } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export default function TheSlate() {
    const { context, updateContext, updateLogicState, setView } = useScriptStore();
    const rules = useQuery(api.rules.list);

    // Logic Engine Integration
    const { activeEffects, matchedRules } = useMemo(() => {
        if (!rules) return { activeEffects: {}, matchedRules: [] };
        return evaluateRules({
            energy: context.energy,
            category: context.source === "People" ? "People" : context.source === "Task" ? "Task" : context.source === "Future" ? "Future" : "",
            // Mapping "Source" to "Category" for the logic engine as per existing rules
        }, rules);
    }, [context.energy, context.source, rules]);

    useEffect(() => {
        updateLogicState({ activeEffects, matchedRules, toneProfile: activeEffects.lock_tone || "" });
        // Also perform auto-resolution for tactic if available
        if (activeEffects.set_tactic) {
            updateContext({ tactic: activeEffects.set_tactic });
        }
    }, [activeEffects, matchedRules, updateLogicState, updateContext]);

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
        <div className="flex flex-col items-center justify-center min-h-[80vh] space-y-12 animate-in fade-in duration-700">

            <div className="text-center space-y-2">
                <h1 className="text-4xl font-extrabold tracking-tight lg:text-5xl">The Slate</h1>
                <p className="text-muted-foreground text-lg">Set the scene. The machine will handle the rest.</p>
            </div>

            {/* 1. Arena */}
            <div className="w-full max-w-4xl space-y-4">
                <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground text-center">1. The Arena</h3>
                <div className="grid grid-cols-3 gap-6">
                    {arenas.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => updateContext({ arena: item.id })}
                            className={cn(
                                "group relative flex flex-col items-center justify-center p-8 rounded-xl border-2 transition-all duration-300 bg-card hover:bg-accent/50",
                                context.arena === item.id ? "border-primary bg-accent ring-2 ring-primary ring-offset-2" : "border-muted hover:border-primary/50"
                            )}
                        >
                            <item.icon className={cn("w-12 h-12 mb-4 transition-transform group-hover:scale-110", context.arena === item.id ? "text-primary" : "text-muted-foreground")} />
                            <span className="text-lg font-semibold">{item.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* 2. Energy */}
            <div className="w-full max-w-4xl space-y-4">
                <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground text-center">2. The Energy</h3>
                <div className="grid grid-cols-3 gap-6">
                    {energies.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => updateContext({ energy: item.id })}
                            className={cn(
                                "group relative flex flex-col items-center justify-center p-8 rounded-xl border-2 transition-all duration-300 overflow-hidden",
                                context.energy === item.id ? cn(item.border, "ring-2 ring-offset-2") : "border-muted hover:border-white/20"
                            )}
                        >
                            <div className={cn("absolute inset-0 opacity-20 bg-gradient-to-br", item.color)} />
                            <div className={cn("absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-40 bg-gradient-to-br", item.color)} />
                            {/* Selected state background boost */}
                            {context.energy === item.id && <div className={cn("absolute inset-0 opacity-50 bg-gradient-to-br", item.color)} />}

                            <div className="relative z-10 flex flex-col items-center">
                                <item.icon className="w-12 h-12 mb-4 text-white drop-shadow-md" />
                                <span className="text-lg font-semibold text-white drop-shadow-md">{item.label}</span>
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* 3. Source */}
            <div className="w-full max-w-4xl space-y-4">
                <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground text-center">3. The Focus</h3>
                <div className="grid grid-cols-3 gap-6">
                    {sources.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => updateContext({ source: item.id })}
                            className={cn(
                                "group relative flex flex-col items-center justify-center p-8 rounded-xl border-2 transition-all duration-300 bg-card hover:bg-accent/50",
                                context.source === item.id ? "border-primary bg-accent ring-2 ring-primary ring-offset-2" : "border-muted hover:border-primary/50"
                            )}
                        >
                            <item.icon className={cn("w-12 h-12 mb-4 transition-transform group-hover:scale-110", context.source === item.id ? "text-primary" : "text-muted-foreground")} />
                            <span className="text-lg font-semibold">{item.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Format Toggle */}
            <div className="w-full max-w-sm p-1 bg-muted rounded-full flex relative">
                {['Quick Fix', 'Deep Rewire'].map((fmt) => (
                    <button
                        key={fmt}
                        onClick={() => updateContext({ format: fmt as any })}
                        className={cn(
                            "flex-1 py-2 text-sm font-medium rounded-full transition-all z-10",
                            context.format === fmt ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        {fmt}
                    </button>
                ))}
            </div>

            <div className="pt-8 pb-20">
                <Button
                    size="lg"
                    className="px-12 py-8 text-xl rounded-full shadow-xl shadow-primary/20 hover:shadow-primary/40 transition-all font-bold"
                    disabled={!canProceed}
                    onClick={() => setView('STORYBOARD')}
                >
                    Enter The Storyboard
                </Button>
            </div>
        </div>
    );
}
