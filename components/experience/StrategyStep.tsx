"use client";

import { useState, useEffect } from "react";
import { useMutation, useAction, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Map, Sparkles, ArrowRight, LayoutGrid, Plus, Trash2, User, Loader2 } from "lucide-react";
import { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";

interface StrategyStepProps {
    sessionId: Id<"sessions">;
    onComplete: (blueprint: any) => void;
    onBack: () => void;
}

export default function StrategyStep({ sessionId, onComplete, onBack }: StrategyStepProps) {
    // Queries
    const session = useQuery(api.sessions.getSession, { id: sessionId });
    const agents = useQuery(api.ai.listAgents) || [];

    // Actions
    const generateStrategy = useAction(api.ai_actions.generateStrategy);
    const updateSessionStrategy = useMutation(api.sessions.updateSessionStrategy);

    // State
    const [generatedBlueprint, setGeneratedBlueprint] = useState<any>(null);
    const [rawStrategy, setRawStrategy] = useState("");
    const [isGenerating, setIsGenerating] = useState(false);

    // Note: blueprint state is local to this step and passed to parent on completion

    // Get the director agent ID from session
    const directorId = session?.orchestratorAgentId;

    // Generate Strategy
    const handleGenerateStrategy = async () => {
        if (!directorId) {
            toast.error("No director agent assigned. Please go back and select one.");
            return;
        }
        if (!session?.globalContext) {
            toast.error("No context available. Please go back and fill in the context.");
            return;
        }

        setIsGenerating(true);
        try {
            const result = await generateStrategy({
                agentId: directorId,
                userContext: session.globalContext,
                mode: "ASSEMBLY"
            });
            if (result) {
                // Parse the result - it returns a manifest string with JSON
                let blueprint = { blocks: [], manifesto: "" };
                if (typeof result === "string") {
                    // Try to extract JSON from the result
                    const jsonMatch = result.match(/```json\s*([\s\S]*?)\s*```/) || result.match(/\{[\s\S]*"blocks"[\s\S]*\}/);
                    if (jsonMatch) {
                        try {
                            blueprint = JSON.parse(jsonMatch[1] || jsonMatch[0]);
                        } catch {
                            blueprint.manifesto = result;
                        }
                    } else {
                        blueprint.manifesto = result;
                    }
                } else if (typeof result === "object" && result !== null && "blueprint" in result) {
                    blueprint = (result as { blueprint: any }).blueprint;
                }
                setGeneratedBlueprint(blueprint);
                setRawStrategy(blueprint.manifesto || (typeof result === "string" ? result : ""));
                toast.success("Strategy Generated");
            }
        } catch (e: any) {
            toast.error("Strategy generation failed: " + e.message);
        } finally {
            setIsGenerating(false);
        }
    };

    // Update block
    const handleUpdateBlock = (idx: number, field: string, value: string) => {
        if (!generatedBlueprint?.blocks) return;
        const updated = { ...generatedBlueprint };
        updated.blocks[idx] = { ...updated.blocks[idx], [field]: value };
        setGeneratedBlueprint(updated);
    };

    // Add block
    const handleAddBlock = () => {
        const newBlock = { name: "New Step", outcome: "Define outcome", customDirective: "", agentId: directorId };
        setGeneratedBlueprint((prev: any) => ({
            ...prev,
            blocks: [...(prev?.blocks || []), newBlock]
        }));
    };

    // Delete block
    const handleDeleteBlock = (idx: number) => {
        setGeneratedBlueprint((prev: any) => ({
            ...prev,
            blocks: prev.blocks.filter((_: any, i: number) => i !== idx)
        }));
    };

    // Save and continue
    const handleContinue = async () => {
        if (!generatedBlueprint?.blocks || generatedBlueprint.blocks.length === 0) {
            toast.error("Please generate or add at least one block");
            return;
        }
        // Save to session
        await updateSessionStrategy({ sessionId, strategy: rawStrategy });
        // Pass blueprint to parent so it can be used in Audit step
        onComplete(generatedBlueprint);
    };

    return (
        <div className="h-full flex flex-col">
            <div className="flex-1 overflow-hidden">
                <div className="h-full grid grid-cols-3 gap-6 p-6">
                    {/* LEFT: Manifesto */}
                    <div className="space-y-4 flex flex-col">
                        <div className="flex items-center gap-2">
                            <Map className="w-4 h-4 text-primary" />
                            <h3 className="font-bold uppercase tracking-wider text-muted-foreground text-sm">The Manifesto</h3>
                        </div>
                        <Textarea
                            value={rawStrategy}
                            onChange={(e) => setRawStrategy(e.target.value)}
                            className="flex-1 font-mono text-sm bg-muted/30 leading-relaxed resize-none"
                            placeholder={isGenerating ? "Generating strategy..." : "Generate a strategy or write your own manifesto..."}
                        />
                        <div className="flex gap-2">
                            <Button onClick={handleGenerateStrategy} disabled={isGenerating} variant="outline" className="flex-1">
                                {isGenerating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                                {isGenerating ? "Generating..." : "Generate Strategy"}
                            </Button>
                        </div>
                    </div>

                    {/* RIGHT: Blocks */}
                    <div className="col-span-2 space-y-4 flex flex-col">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <LayoutGrid className="w-4 h-4 text-primary" />
                                <h3 className="font-bold uppercase tracking-wider text-muted-foreground text-sm">Architecture Blocks</h3>
                            </div>
                            <Button size="sm" variant="ghost" onClick={handleAddBlock}>
                                <Plus className="w-4 h-4 mr-2" /> Add Step
                            </Button>
                        </div>
                        <ScrollArea className="flex-1">
                            <div className="space-y-3 pr-4">
                                {generatedBlueprint?.blocks?.map((block: any, idx: number) => (
                                    <div key={idx} className="p-4 rounded-xl border border-border bg-card hover:border-primary/50 transition-all group relative">
                                        <button
                                            onClick={() => handleDeleteBlock(idx)}
                                            className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/10"
                                        >
                                            <Trash2 className="w-3 h-3 text-muted-foreground hover:text-destructive" />
                                        </button>
                                        <div className="flex gap-4">
                                            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0 border border-primary/20">
                                                {idx + 1}
                                            </div>
                                            <div className="flex-1 space-y-2">
                                                <Input
                                                    value={block.name}
                                                    onChange={(e) => handleUpdateBlock(idx, "name", e.target.value)}
                                                    className="font-bold border-none p-0 h-auto focus-visible:ring-0 bg-transparent text-lg"
                                                    placeholder="Step Name"
                                                />
                                                <Input
                                                    value={block.outcome}
                                                    onChange={(e) => handleUpdateBlock(idx, "outcome", e.target.value)}
                                                    className="text-sm text-muted-foreground border-none p-0 h-auto focus-visible:ring-0 bg-transparent"
                                                    placeholder="Expected Outcome"
                                                />
                                                <div className="flex gap-2 pt-2">
                                                    <div className="bg-secondary/50 rounded px-2 py-1 text-[10px] font-mono text-muted-foreground flex items-center">
                                                        <User className="w-3 h-3 mr-1" />
                                                        Director
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {(!generatedBlueprint?.blocks || generatedBlueprint.blocks.length === 0) && (
                                    <div className="border border-dashed border-border rounded-xl p-8 text-center text-muted-foreground text-sm">
                                        {isGenerating ? (
                                            <div className="flex items-center justify-center gap-2">
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                Generating architecture...
                                            </div>
                                        ) : (
                                            <>No steps defined. Generate a strategy or add steps manually.</>
                                        )}
                                    </div>
                                )}
                            </div>
                        </ScrollArea>
                    </div>
                </div>
            </div>

            {/* Footer Actions */}
            <div className="shrink-0 border-t border-border bg-background/80 backdrop-blur-sm px-6 py-4">
                <div className="flex justify-between">
                    <Button variant="outline" onClick={onBack}>
                        Back to Context
                    </Button>
                    <Button onClick={handleContinue} size="lg" disabled={!generatedBlueprint?.blocks?.length}>
                        Continue to Audit
                        <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                </div>
            </div>
        </div>
    );
}
