"use client";

import { useScriptStore } from "../useScriptStore";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { evaluateRules } from "../LogicEngine";
import { useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Lock, BrainCircuit, HeartCrack, Zap } from "lucide-react";

export default function BiologyPanel() {
    const { context, updateContext } = useScriptStore();
    const rules = useQuery(api.rules.list);

    // Real-time Logic Resolution
    const { activeEffects } = useMemo(() => {
        if (!rules) return { activeEffects: {} };
        return evaluateRules({
            energy: context.energy,
            category: context.source === "People" ? "People" : context.source === "Task" ? "Task" : context.source === "Future" ? "Future" : "",
        }, rules);
    }, [context.energy, context.source, rules]);

    // Sync Logic effects back to context if changed
    useEffect(() => {
        if (activeEffects.set_tactic && context.tactic !== activeEffects.set_tactic) {
            updateContext({ tactic: activeEffects.set_tactic });
        }
        if (activeEffects.lock_tone && context.tone !== activeEffects.lock_tone) {
            updateContext({ tone: activeEffects.lock_tone });
        }
        // Also derive "Winning Mechanism" for demo purposes
        if (activeEffects.set_tactic === "Fight" && context.winningMechanism !== "Externalized") {
            updateContext({ winningMechanism: "Externalized" });
        } else if ((activeEffects.set_tactic === "Flight" || activeEffects.set_tactic === "Freeze") && context.winningMechanism !== "Internalized") {
            updateContext({ winningMechanism: "Internalized" });
        }
    }, [activeEffects, context.tactic, context.tone, context.winningMechanism, updateContext]);


    const tacticColor =
        context.tactic === "Fight" ? "text-red-500 bg-red-50 border-red-200" :
            context.tactic === "Flight" ? "text-blue-500 bg-blue-50 border-blue-200" :
                context.tactic === "Freeze" ? "text-teal-500 bg-teal-50 border-teal-200" :
                    "text-gray-500 bg-gray-50 border-gray-200";

    return (
        <div className="h-full border-r bg-muted/10 p-4 space-y-6 overflow-y-auto">
            <div className="flex items-center space-x-2 mb-2">
                <BrainCircuit className="w-4 h-4 text-muted-foreground" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Col 1: The Biology</h3>
            </div>

            {/* Section A: The Conflict */}
            <Card className="border-l-4 border-l-primary shadow-sm bg-card/50">
                <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-bold uppercase text-muted-foreground">The Conflict</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div>
                        <label className="text-[10px] uppercase text-muted-foreground font-semibold">Autopilot Tactic</label>
                        <div className={`mt-1 px-3 py-1.5 rounded-md border font-bold text-sm flex items-center gap-2 ${tacticColor}`}>
                            <Zap className="w-3.5 h-3.5" />
                            {context.tactic || "Analyzing..."}
                        </div>
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-muted-foreground font-semibold">Winning Mechanism</label>
                        <div className="mt-1 text-sm font-medium">
                            {context.winningMechanism || "Unknown"}
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Section B: The Gap */}
            <Card className="shadow-sm bg-card/50">
                <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-bold uppercase text-muted-foreground">The Gap</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div>
                        <label className="text-[10px] uppercase text-muted-foreground font-semibold flex items-center gap-1">
                            <HeartCrack className="w-3 h-3" /> Autopilot Says
                        </label>
                        <p className="mt-1 text-sm italic text-muted-foreground border-l-2 pl-2 border-muted-foreground/30">
                            "{context.surfaceThought}"
                        </p>
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-muted-foreground font-semibold">The Lie (Root Fear)</label>
                        <p className="mt-1 text-sm italic text-muted-foreground border-l-2 pl-2 border-muted-foreground/30">
                            "{context.rootFear}"
                        </p>
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-primary font-semibold">Visionary Wants</label>
                        <p className="mt-1 text-sm font-medium text-foreground">
                            "{context.visionaryWant}"
                        </p>
                    </div>
                </CardContent>
            </Card>

            {/* Section C: Tone Lock */}
            <Card className="shadow-sm bg-muted/30 border-dashed">
                <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-2">
                        <Lock className="w-3 h-3" /> Tone Lock
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-lg font-serif font-medium text-primary">
                        {context.tone || "Unset"}
                    </div>
                </CardContent>
            </Card>

            {/* Context Override (Hidden Power User Feature for Demo) */}
            <div className="pt-8 border-t">
                <p className="text-[10px] text-muted-foreground mb-2">Context Debugger</p>
                <div className="grid grid-cols-2 gap-2">
                    {['Work', 'Home', 'Self'].map(c => (
                        <button key={c} onClick={() => updateContext({ arena: c })} className={`text-xs border px-1 py-0.5 rounded ${context.arena === c ? 'bg-primary text-primary-foreground' : ''}`}>{c}</button>
                    ))}
                </div>
            </div>
        </div>
    );
}
