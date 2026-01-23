"use client";

/**
 * MissionPage (Refactored)
 * 
 * This version uses the consolidated Zustand store (useMissionStore)
 * instead of 20+ individual useState hooks.
 * 
 * Benefits:
 * - Single source of truth for all state
 * - Optimistic updates for instant UI feedback
 * - Easier to reason about state transitions
 * - Simpler component code
 */

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Sparkles, ArrowRight, Map, Zap, User, Target, Plus, Trash2, Eye } from "lucide-react";

// Store and Operations
import { useMissionStore } from "./useMissionStore";
import {
    useContextOperations,
    useBlueprintOperations,
    useStrategyGeneration,
    useBatchExecution
} from "./useMissionOperations";

export default function MissionPageRefactored() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const sessionIdParam = searchParams?.get("sessionId");

    // Zustand Store (replaces 20+ useState calls)
    const {
        step, setStep,
        sessionId, setSessionId,
        isGenerating, isCreating, isSaving, isExecuting,
        context, updateContext,
        strategyMode, setStrategyMode,
        blueprint, rawStrategy,
        loadFromSession,
    } = useMissionStore();

    // Custom hooks with optimistic updates
    const { saveContext, updateField } = useContextOperations();
    const {
        updateBlock, addBlock, deleteBlock,
        updateManifesto, saveBlueprint
    } = useBlueprintOperations();
    const { generate: generateStrategy } = useStrategyGeneration();
    const { execute: executeBatch } = useBatchExecution();

    // Convex Queries
    const session = useQuery(
        api.sessions.getSession,
        sessionIdParam ? { id: sessionIdParam as any } : "skip"
    );
    const agents = useQuery(api.ai.listAgents) || [];

    // Sync sessionId from URL to store
    useEffect(() => {
        if (sessionIdParam && sessionIdParam !== sessionId) {
            setSessionId(sessionIdParam);
        }
    }, [sessionIdParam, sessionId, setSessionId]);

    // Load session data into store
    useEffect(() => {
        if (session) {
            loadFromSession(session);
        }
    }, [session, loadFromSession]);

    // Auto-select first agent as director
    useEffect(() => {
        if (!context.directorId && agents.length > 0) {
            const director = agents.find((a: any) =>
                a.name.includes("Orch") || a.role?.toLowerCase().includes("director")
            ) || agents[0];
            if (director) {
                updateContext({ directorId: director._id });
            }
        }
    }, [agents, context.directorId, updateContext]);

    // Render nothing if no session
    if (!sessionIdParam) {
        return (
            <div className="flex items-center justify-center h-full">
                <p className="text-muted-foreground">No session selected.</p>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col">
            {/* Step Indicator */}
            <div className="flex items-center gap-4 mb-6">
                {["CONTEXT", "STRATEGY", "AUDIT"].map((s, i) => (
                    <div
                        key={s}
                        className={`flex items-center gap-2 ${step === s ? "text-primary" : "text-muted-foreground"}`}
                    >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step === s ? "bg-primary text-primary-foreground" : "bg-muted"
                            }`}>
                            {i + 1}
                        </div>
                        <span className="font-medium">{s}</span>
                        {i < 2 && <ArrowRight className="w-4 h-4 text-muted-foreground mx-2" />}
                    </div>
                ))}
                {isSaving && (
                    <div className="ml-auto flex items-center gap-2 text-muted-foreground text-sm">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving...
                    </div>
                )}
            </div>

            {/* STEP 1: CONTEXT */}
            {step === "CONTEXT" && (
                <div className="flex-1 overflow-auto">
                    <div className="max-w-4xl mx-auto space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Map className="w-5 h-5 text-primary" />
                                    Mission Coordinates
                                </CardTitle>
                                <CardDescription>
                                    Define the starting point and destination for this experience.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                {/* Current Reality */}
                                <div className="space-y-4">
                                    <h3 className="font-semibold flex items-center gap-2">
                                        <User className="w-4 h-4" /> Current Reality
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label>Arena (Context)</Label>
                                            <Input
                                                placeholder="e.g., Sales call, Morning routine..."
                                                value={context.arena}
                                                onChange={(e) => updateField("arena", e.target.value)}
                                                onBlur={saveContext}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Energy State</Label>
                                            <Input
                                                placeholder="e.g., Anxious, Frustrated..."
                                                value={context.energy}
                                                onChange={(e) => updateField("energy", e.target.value)}
                                                onBlur={saveContext}
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Current Identity</Label>
                                        <Input
                                            placeholder="Who are they right now?"
                                            value={context.currentIdentity}
                                            onChange={(e) => updateField("currentIdentity", e.target.value)}
                                            onBlur={saveContext}
                                        />
                                    </div>
                                </div>

                                {/* Target Reality */}
                                <div className="space-y-4">
                                    <h3 className="font-semibold flex items-center gap-2">
                                        <Target className="w-4 h-4" /> Target Reality
                                    </h3>
                                    <div className="space-y-2">
                                        <Label>Desired State</Label>
                                        <Input
                                            placeholder="Who do they want to become?"
                                            value={context.targetState}
                                            onChange={(e) => updateField("targetState", e.target.value)}
                                            onBlur={saveContext}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Root Sensation/Fear</Label>
                                        <Input
                                            placeholder="The underlying feeling to address..."
                                            value={context.rootFear}
                                            onChange={(e) => updateField("rootFear", e.target.value)}
                                            onBlur={saveContext}
                                        />
                                    </div>
                                </div>

                                {/* The Hook */}
                                <div className="space-y-2">
                                    <Label>The Hook (Why This Matters)</Label>
                                    <Textarea
                                        placeholder="What makes this transformation urgent or compelling?"
                                        value={context.hook}
                                        onChange={(e) => updateField("hook", e.target.value)}
                                        onBlur={saveContext}
                                        className="min-h-[100px]"
                                    />
                                </div>

                                {/* Director Selection */}
                                <div className="space-y-2">
                                    <Label>Mission Director (AI Agent)</Label>
                                    <Select
                                        value={context.directorId}
                                        onValueChange={(v) => {
                                            updateField("directorId", v);
                                            saveContext();
                                        }}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Director..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {agents.map((agent: any) => (
                                                <SelectItem key={agent._id} value={agent._id}>
                                                    {agent.name} - {agent.role}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Mode Selection */}
                                <div className="space-y-2">
                                    <Label>Architecture Mode</Label>
                                    <div className="flex gap-4">
                                        <Button
                                            variant={strategyMode === "ASSEMBLY" ? "default" : "outline"}
                                            onClick={() => setStrategyMode("ASSEMBLY")}
                                        >
                                            <Zap className="w-4 h-4 mr-2" />
                                            Assembly (Multi-Block)
                                        </Button>
                                        <Button
                                            variant={strategyMode === "DIRECTOR" ? "default" : "outline"}
                                            onClick={() => setStrategyMode("DIRECTOR")}
                                        >
                                            <User className="w-4 h-4 mr-2" />
                                            Director (Single-Shot)
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Actions */}
                        <div className="flex justify-end gap-4">
                            <Button
                                onClick={generateStrategy}
                                disabled={isGenerating}
                            >
                                {isGenerating ? (
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                ) : (
                                    <Sparkles className="w-4 h-4 mr-2" />
                                )}
                                Draft Flight Plan
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* STEP 2: STRATEGY */}
            {step === "STRATEGY" && (
                <div className="flex-1 overflow-auto">
                    <div className="max-w-6xl mx-auto grid grid-cols-2 gap-6">
                        {/* Manifesto */}
                        <Card>
                            <CardHeader>
                                <CardTitle>The Manifesto</CardTitle>
                                <CardDescription>
                                    Your strategic vision for this experience.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Textarea
                                    value={rawStrategy}
                                    onChange={(e) => updateManifesto(e.target.value)}
                                    onBlur={saveBlueprint}
                                    className="min-h-[300px] font-mono text-sm"
                                />
                            </CardContent>
                        </Card>

                        {/* Blueprint Blocks */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center justify-between">
                                    <span>Architecture Blocks</span>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => addBlock(context.directorId)}
                                    >
                                        <Plus className="w-4 h-4 mr-1" />
                                        Add Block
                                    </Button>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {blueprint?.blocks?.map((block, index) => (
                                    <div
                                        key={index}
                                        className={`p-4 border rounded-lg space-y-3 ${block._pendingDelete ? "opacity-50" : ""
                                            }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-mono text-muted-foreground">
                                                BLOCK {index + 1}
                                            </span>
                                            <div className="flex gap-1">
                                                <Button
                                                    size="icon"
                                                    variant="ghost"
                                                    className="h-6 w-6"
                                                    onClick={() => deleteBlock(index)}
                                                >
                                                    <Trash2 className="w-3 h-3 text-muted-foreground hover:text-destructive" />
                                                </Button>
                                            </div>
                                        </div>
                                        <Input
                                            value={block.name}
                                            onChange={(e) => updateBlock(index, "name", e.target.value)}
                                            placeholder="Block name..."
                                            className="font-semibold"
                                        />
                                        <Input
                                            value={block.outcome}
                                            onChange={(e) => updateBlock(index, "outcome", e.target.value)}
                                            placeholder="Expected outcome..."
                                            className="text-sm"
                                        />
                                    </div>
                                ))}
                                {(!blueprint?.blocks || blueprint.blocks.length === 0) && (
                                    <div className="text-center py-8 text-muted-foreground">
                                        No blocks yet. Add one to get started.
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Actions */}
                    <div className="flex justify-between mt-6 max-w-6xl mx-auto">
                        <Button variant="ghost" onClick={() => setStep("CONTEXT")}>
                            ← Back to Context
                        </Button>
                        <Button onClick={() => setStep("AUDIT")}>
                            Approve & Audit
                            <ArrowRight className="w-4 h-4 ml-2" />
                        </Button>
                    </div>
                </div>
            )}

            {/* STEP 3: AUDIT */}
            {step === "AUDIT" && (
                <div className="flex-1 overflow-auto">
                    <div className="max-w-4xl mx-auto space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle>Mission Ready for Launch</CardTitle>
                                <CardDescription>
                                    Review your configuration and execute the generation.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="p-4 bg-muted/50 rounded-lg">
                                    <h3 className="font-semibold mb-2">Summary</h3>
                                    <ul className="text-sm space-y-1 text-muted-foreground">
                                        <li>• Arena: {context.arena || "Not set"}</li>
                                        <li>• Energy: {context.energy || "Not set"}</li>
                                        <li>• Current Identity: {context.currentIdentity || "Not set"}</li>
                                        <li>• Target: {context.targetState || "Not set"}</li>
                                        <li>• Blocks: {blueprint?.blocks?.length || 0}</li>
                                        <li>• Mode: {strategyMode}</li>
                                    </ul>
                                </div>

                                <div className="p-4 bg-primary/5 border border-primary/20 rounded-lg">
                                    <h3 className="font-semibold mb-2 text-primary">Manifesto</h3>
                                    <p className="text-sm whitespace-pre-wrap">
                                        {rawStrategy || "No strategy defined."}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Actions */}
                        <div className="flex justify-between">
                            <Button variant="ghost" onClick={() => setStep("STRATEGY")}>
                                ← Back to Strategy
                            </Button>
                            <Button
                                onClick={executeBatch}
                                disabled={isExecuting}
                                className="bg-primary"
                            >
                                {isExecuting ? (
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                ) : (
                                    <Sparkles className="w-4 h-4 mr-2" />
                                )}
                                AUTHORIZE & LAUNCH
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
