"use client";

import { useStudioStore } from "./useStudioStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Lock, BrainCircuit, HeartCrack, Zap, Flame, Wind, Snowflake, Bot, Sparkles } from "lucide-react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export default function BiologyPanel({ sessionId, variant = 'vertical' }: { sessionId?: string, variant?: 'vertical' | 'horizontal' }) {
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
        context.tactic === "Fight" ? "text-red-400 bg-red-500/10 border-red-500/20" :
            context.tactic === "Flight" ? "text-blue-400 bg-blue-500/10 border-blue-500/20" :
                context.tactic === "Freeze" ? "text-teal-400 bg-teal-500/10 border-teal-500/20" :
                    "text-gray-400 bg-gray-500/10 border-gray-500/20";

    const MetaphorIcon =
        context.metaphorPack === "Heat_Pressure" ? Flame :
            context.metaphorPack === "Wind_Spinning" ? Wind :
                context.metaphorPack === "Cold_Weight" ? Snowflake :
                    Zap;

    if (variant === 'horizontal') {
        return (
            <div className="w-full bg-background/50 border-b backdrop-blur-sm p-4 sticky top-0 z-40">
                <div className="max-w-7xl mx-auto flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">

                    {/* Left: Identity & Strategy */}
                    <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                            <Badge variant="outline" className="gap-1">
                                <BrainCircuit className="w-3 h-3" />
                                {context.tactic || "Analyzing..."}
                            </Badge>
                            <div className="h-4 w-[1px] bg-border" />
                            <span className="text-sm font-bold text-foreground">
                                {context.profile?.currentIdentity || "Unknown Identity"}
                            </span>
                        </div>
                        {session?.masterGoal && (
                            <p className="text-xs text-muted-foreground italic font-serif truncate max-w-xl">
                                "{session.masterGoal}"
                            </p>
                        )}
                    </div>

                    {/* Middle: Key Metrics */}
                    <div className="hidden md:flex items-center gap-6 text-xs text-muted-foreground border-l border-r px-6">
                        <div className="flex items-center gap-2">
                            <MetaphorIcon className="w-4 h-4 text-primary" />
                            <span>{context.metaphorPack?.replace("_", " ") || "Universal"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <HeartCrack className="w-4 h-4 text-primary" />
                            <span className="truncate max-w-[150px]">{context.rootFear || "No Fear Detected"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Lock className="w-4 h-4 text-primary" />
                            <span>{context.tone || "Tone Unset"}</span>
                        </div>
                    </div>

                    {/* Right: Orchestrator */}
                    <div className="w-full md:w-auto flex items-center gap-2">
                        <div className="text-[10px] font-bold uppercase text-muted-foreground mr-2">Director:</div>
                        <Select
                            value={session?.globalAgentId || ""}
                            onValueChange={handleAgentChange}
                            disabled={!sessionId}
                        >
                            <SelectTrigger className="h-8 w-[180px] text-xs">
                                <SelectValue placeholder="Assign Director..." />
                            </SelectTrigger>
                            <SelectContent>
                                {agents.map((agent: any) => (
                                    <SelectItem key={agent._id} value={agent._id}>
                                        {agent.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </div>
        )
    }

    // Vertical Fallback (Original)
    return (
        <div className="h-full border-r bg-muted/10 p-4 space-y-6 overflow-y-auto">
            <div className="flex items-center space-x-2 mb-2">
                <BrainCircuit className="w-4 h-4 text-muted-foreground" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Col 1: The Biology</h3>
            </div>
            {/* Same content as before... shortened for brevity in this replace block, 
                assuming I can replace the whole functional component or handle the vertical logic.
                Actually, I should copy the vertical logic here to ensure it persists if needed, 
                or just redirect to vertical layout. 
                
                For this specific step, I will include the vertical return to valid code.
            */}
            <Card className="shadow-sm bg-purple-500/5 border-2 border-purple-500/20">
                <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-bold uppercase text-purple-600 flex items-center gap-2">
                        <Sparkles className="w-3 h-3" /> The Strategy
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {session?.masterGoal ? (
                        <p className="text-sm font-serif italic font-medium text-foreground leading-relaxed">
                            "{session.masterGoal}"
                        </p>
                    ) : (
                        <p className="text-xs text-muted-foreground italic">No Strategy defined in Tab 2.</p>
                    )}
                </CardContent>
            </Card>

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
                </CardContent>
            </Card>
        </div>
    );
}
