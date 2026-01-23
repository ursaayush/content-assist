"use client";

import { useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useMissionStore } from "./useMissionStore";
import { toast } from "sonner";
import { Id } from "@/convex/_generated/dataModel";

/**
 * Custom hooks for Mission page operations with optimistic updates.
 * These wrap Convex mutations and provide instant UI feedback.
 */

/**
 * Hook for context operations with auto-save
 */
export function useContextOperations() {
    const updateSessionContext = useMutation(api.sessions.updateSessionContext);
    const store = useMissionStore();

    const saveContext = async () => {
        if (!store.sessionId) return;

        const { context } = store;

        try {
            store.setIsSaving(true);

            await updateSessionContext({
                sessionId: store.sessionId as Id<"sessions">,
                context: {
                    arena: context.arena,
                    energy: context.energy,
                    targetState: context.targetState,
                    hook: context.hook,
                    constraints: {
                        time: context.constraintTime,
                        budget: context.constraintBudget,
                        taboos: context.constraintTaboos,
                    },
                    profile: {
                        currentIdentity: context.currentIdentity,
                        winningForce: "Presence",
                    },
                    physics: {
                        sensation: context.rootFear,
                    },
                },
                directorId: context.directorId as Id<"agents"> | undefined,
            });
        } catch (e: any) {
            toast.error("Failed to save context: " + e.message);
        } finally {
            store.setIsSaving(false);
        }
    };

    return {
        saveContext,
        updateField: (field: string, value: string) => {
            store.updateContext({ [field]: value } as any);
        },
    };
}

/**
 * Hook for blueprint operations with optimistic updates
 */
export function useBlueprintOperations() {
    const updateSessionStrategy = useMutation(api.sessions.updateSessionStrategy);
    const store = useMissionStore();

    const saveBlueprint = async () => {
        if (!store.sessionId || !store.blueprint) return;

        try {
            store.setIsSaving(true);
            const strategyJson = JSON.stringify(store.blueprint);

            await updateSessionStrategy({
                sessionId: store.sessionId as Id<"sessions">,
                strategy: strategyJson,
            });

            toast.success("Blueprint saved");
        } catch (e: any) {
            toast.error("Failed to save blueprint: " + e.message);
        } finally {
            store.setIsSaving(false);
        }
    };

    // Optimistic block updates
    const updateBlock = (index: number, field: string, value: any) => {
        // Optimistic: Update immediately in local state
        store.updateBlock(index, { [field]: value });

        // Optional: Debounce save to backend
        // debouncedSave();
    };

    const addBlock = (defaultAgentId?: string) => {
        // Optimistic: Add to local state immediately
        store.addBlock({
            name: "New Step",
            outcome: "Define goal...",
            duration: "2 mins",
            customDirective: "",
            agentId: defaultAgentId,
        });

        toast.success("Block added");
    };

    const deleteBlock = (index: number) => {
        const blockName = store.blueprint?.blocks[index]?.name || "Block";

        // Optimistic: Mark for deletion
        store.removeBlock(index);

        toast.success(`${blockName} removed`);
    };

    const reorderBlocks = (fromIndex: number, toIndex: number) => {
        // Optimistic: Reorder immediately
        store.reorderBlocks(fromIndex, toIndex);
    };

    return {
        saveBlueprint,
        updateBlock,
        addBlock,
        deleteBlock,
        reorderBlocks,
        updateManifesto: (manifesto: string) => {
            store.updateManifesto(manifesto);
        },
    };
}

/**
 * Hook for strategy generation
 */
export function useStrategyGeneration() {
    const generateStrategy = useAction(api.ai_actions.generateStrategy);
    const updateSessionStrategy = useMutation(api.sessions.updateSessionStrategy);
    const store = useMissionStore();
    const { saveContext } = useContextOperations();

    const generate = async () => {
        const { context, strategyMode, sessionId } = store;

        if (!context.arena || !context.energy || !context.currentIdentity) {
            toast.error("Please fill in the core coordinate fields.");
            return;
        }

        if (!context.directorId) {
            toast.error("Please select a Director agent.");
            return;
        }

        store.setIsGenerating(true);

        try {
            // Save context first
            await saveContext();

            // Build context object for AI
            const aiContext = {
                arena: context.arena,
                energy: context.energy,
                targetState: context.targetState,
                hook: context.hook,
                constraints: {
                    time: context.constraintTime,
                    budget: context.constraintBudget,
                    taboos: context.constraintTaboos,
                },
                profile: {
                    currentIdentity: context.currentIdentity,
                    winningForce: "Presence",
                },
                physics: {
                    sensation: context.rootFear,
                },
            };

            // Call AI
            const strategyJSON = await generateStrategy({
                agentId: context.directorId as Id<"agents">,
                userContext: aiContext,
                mode: strategyMode,
            });

            // Parse response
            const cleanJson = strategyJSON
                .replace(/```json/g, "")
                .replace(/```/g, "")
                .trim();

            try {
                const parsed = JSON.parse(cleanJson);
                store.setBlueprint(parsed);
                store.setRawStrategy(parsed.manifesto || "Manifesto Generated");

                // Save to DB
                if (sessionId) {
                    await updateSessionStrategy({
                        sessionId: sessionId as Id<"sessions">,
                        strategy: cleanJson,
                    });
                }

                store.setStep("STRATEGY");
                toast.success("Strategy generated successfully!");
            } catch (jsonError) {
                console.error("JSON Parse Failed", jsonError);
                toast.error("AI output invalid JSON. Falling back to raw text.");
                store.setRawStrategy(strategyJSON);
                store.setBlueprint({ manifesto: strategyJSON, blocks: [] });
            }
        } catch (e: any) {
            toast.error("Failed to generate strategy: " + e.message);
        } finally {
            store.setIsGenerating(false);
        }
    };

    return { generate };
}

/**
 * Hook for batch execution
 */
export function useBatchExecution() {
    const generateBatchVariations = useAction(api.ai_actions.generateBatchVariations);
    const finalizeBlueprint = useMutation(api.sessions.finalizeBlueprint);
    const store = useMissionStore();

    const execute = async () => {
        const { sessionId, blueprint, context } = store;

        if (!sessionId || !blueprint) {
            toast.error("Missing session or blueprint");
            return;
        }

        if (!context.directorId) {
            toast.error("Please select a Director agent.");
            return;
        }

        store.setIsExecuting(true);

        try {
            // Finalize blueprint in DB
            await finalizeBlueprint({
                sessionId: sessionId as Id<"sessions">,
                masterGoal: blueprint.manifesto,
                orchestratorAgentId: context.directorId as Id<"agents">,
                blocks: blueprint.blocks.map((b) => ({
                    name: b.name,
                    outcome: b.outcome,
                    duration: b.duration,
                })),
            });

            // Execute batch generation
            await generateBatchVariations({
                sessionId: sessionId as Id<"sessions">,
                blueprint: blueprint,
                variationCount: 3,
            });

            toast.success("Generation complete!");
        } catch (e: any) {
            toast.error("Execution failed: " + e.message);
        } finally {
            store.setIsExecuting(false);
        }
    };

    return { execute };
}
