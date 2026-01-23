"use client";

import { useStudioStore } from "../studio/useStudioStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Lock, BrainCircuit, HeartCrack, Zap, Flame, Wind, Snowflake, Bot } from "lucide-react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function BiologyPanel({ sessionId }: { sessionId?: string }) {
    const { context } = useStudioStore();

    // Data
    const session = useQuery(api.blocks.getSession, sessionId ? { sessionId: sessionId as Id<"sessions"> } : "skip");
    const agents = useQuery(api.ai.listAgents) || [];
    const updateGlobalAgent = useMutation(api.sessions.updateGlobalAgent);

    const handleAgentChange = async (agentId: string) => {
        if (!sessionId) return;
        try {
            await updateGlobalAgent({ sessionId: sessionId as Id<"sessions">, agentId: agentId as Id<"agents"> });
            toast.success("Global Orchestrator Updated");
        } catch (e) {
            toast.error("Failed to update agent");
        }
    }

    const tacticColor =
        context.tactic === "Fight" ? "text-red-500 bg-red-50 border-red-200" :
            context.tactic === "Flight" ? "text-blue-500 bg-blue-50 border-blue-200" :
                context.tactic === "Freeze" ? "text-teal-500 bg-teal-50 border-teal-200" :
                    "text-gray-500 bg-gray-50 border-gray-200";

    const MetaphorIcon =
        context.metaphorPack === "Heat_Pressure" ? Flame :
            context.metaphorPack === "Wind_Spinning" ? Wind :
                context.metaphorPack === "Cold_Weight" ? Snowflake :
                    Zap;

    return (
        <div className="h-full border-r bg-muted/10 p-4 space-y-6 overflow-y-auto">
            <div className="flex items-center space-x-2 mb-2">
                <BrainCircuit className="w-4 h-4 text-muted-foreground" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Col 1: The Biology</h3>
            </div>

            {/* NEW: Global Orchestrator */}
            <Card className="shadow-sm bg-card/50 border-l-4 border-l-purple-500">
                <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-bold uppercase text-purple-600 flex items-center gap-2">
                        <Bot className="w-3 h-3" /> Global Orchestrator
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <Select
                        value={session?.globalAgentId || ""}
                        onValueChange={handleAgentChange}
                        disabled={!sessionId}
                    >
                        <SelectTrigger className="w-full text-xs h-8">
                            <SelectValue placeholder="Select Orchestrator..." />
                        </SelectTrigger>
                        <SelectContent>
                            {agents.map((agent: any) => (
                                <SelectItem key={agent._id} value={agent._id}>
                                    {agent.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </CardContent>
            </Card>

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
                        <label className="text-[10px] uppercase text-muted-foreground font-semibold">Metaphor Pack</label>
                        <div className="mt-1 flex items-center gap-2 text-sm font-medium">
                            <MetaphorIcon className="w-4 h-4 text-muted-foreground" />
                            {context.metaphorPack?.replace("_", " ") || "Universal"}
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
                            "{context.surfaceThought || "..."}"
                        </p>
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-muted-foreground font-semibold">The Lie (Root Fear)</label>
                        <p className="mt-1 text-sm italic text-muted-foreground border-l-2 pl-2 border-muted-foreground/30">
                            "{context.rootFear || "..."}"
                        </p>
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-primary font-semibold">Visionary Wants</label>
                        <p className="mt-1 text-sm font-medium text-foreground">
                            "{context.visionaryWant || "..."}"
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
        </div>
    );
}
