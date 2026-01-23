import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

/**
 * Mission Page State Store
 * 
 * Consolidates 20+ useState hooks into a single Zustand store.
 * Supports optimistic updates for better UX.
 */

// Types
export interface ContextFields {
    arena: string;
    energy: string;
    targetState: string;
    hook: string;
    constraintTime: string;
    constraintBudget: string;
    constraintTaboos: string;
    currentIdentity: string;
    rootFear: string;
    directorId: string;
}

export interface BlueprintBlock {
    id?: string;
    name: string;
    outcome: string;
    duration?: string;
    agentId?: string;
    customDirective?: string;
    // Optimistic update fields
    _optimistic?: boolean;
    _pendingDelete?: boolean;
}

export interface Blueprint {
    manifesto: string;
    reasoning?: string;
    blocks: BlueprintBlock[];
}

export interface PreviewData {
    agentName: string;
    systemPrompt: string;
    fullPrompt: string;
    contextFiles?: { name: string; type: string; source: string }[];
    vectorSources?: any[];
    toolTrace?: string;
    promptSections?: any[];
    config?: any;
    isProbed?: boolean;
}

export type MissionStep = "CONTEXT" | "STRATEGY" | "AUDIT";
export type StrategyMode = "ASSEMBLY" | "DIRECTOR";

interface MissionState {
    // Navigation
    step: MissionStep;
    sessionId: string | null;

    // Loading States
    isGenerating: boolean;
    isCreating: boolean;
    isSaving: boolean;
    isExecuting: boolean;
    previewLoading: string | null;

    // Context Form
    context: ContextFields;

    // Strategy
    strategyMode: StrategyMode;
    blueprint: Blueprint | null;
    rawStrategy: string;

    // Preview/Audit
    previewData: PreviewData | null;
    isPreviewOpen: boolean;
    auditTab: "context" | "prompt";

    // Optimistic Updates Queue
    pendingUpdates: Map<string, any>;
}

interface MissionActions {
    // Navigation
    setStep: (step: MissionStep) => void;
    setSessionId: (id: string | null) => void;

    // Loading
    setIsGenerating: (value: boolean) => void;
    setIsCreating: (value: boolean) => void;
    setIsSaving: (value: boolean) => void;
    setIsExecuting: (value: boolean) => void;
    setPreviewLoading: (value: string | null) => void;

    // Context
    updateContext: (updates: Partial<ContextFields>) => void;
    setContext: (context: ContextFields) => void;
    resetContext: () => void;

    // Strategy
    setStrategyMode: (mode: StrategyMode) => void;
    setBlueprint: (blueprint: Blueprint | null) => void;
    setRawStrategy: (strategy: string) => void;
    updateManifesto: (manifesto: string) => void;

    // Blueprint Block Operations (with optimistic updates)
    addBlock: (block: BlueprintBlock) => void;
    updateBlock: (index: number, updates: Partial<BlueprintBlock>) => void;
    removeBlock: (index: number) => void;
    reorderBlocks: (fromIndex: number, toIndex: number) => void;

    // Preview/Audit
    setPreviewData: (data: PreviewData | null) => void;
    setIsPreviewOpen: (value: boolean) => void;
    setAuditTab: (tab: "context" | "prompt") => void;

    // Optimistic Updates
    markOptimisticUpdate: (key: string, value: any) => void;
    confirmOptimisticUpdate: (key: string) => void;
    rollbackOptimisticUpdate: (key: string) => void;

    // Session Load
    loadFromSession: (session: any) => void;
    reset: () => void;
}

const initialContext: ContextFields = {
    arena: "",
    energy: "",
    targetState: "",
    hook: "",
    constraintTime: "",
    constraintBudget: "",
    constraintTaboos: "",
    currentIdentity: "",
    rootFear: "",
    directorId: "",
};

const initialState: MissionState = {
    step: "CONTEXT",
    sessionId: null,
    isGenerating: false,
    isCreating: false,
    isSaving: false,
    isExecuting: false,
    previewLoading: null,
    context: initialContext,
    strategyMode: "ASSEMBLY",
    blueprint: null,
    rawStrategy: "",
    previewData: null,
    isPreviewOpen: false,
    auditTab: "context",
    pendingUpdates: new Map(),
};

export const useMissionStore = create<MissionState & MissionActions>()(
    immer((set, get) => ({
        ...initialState,

        // Navigation
        setStep: (step) => set({ step }),
        setSessionId: (id) => set({ sessionId: id }),

        // Loading
        setIsGenerating: (value) => set({ isGenerating: value }),
        setIsCreating: (value) => set({ isCreating: value }),
        setIsSaving: (value) => set({ isSaving: value }),
        setIsExecuting: (value) => set({ isExecuting: value }),
        setPreviewLoading: (value) => set({ previewLoading: value }),

        // Context
        updateContext: (updates) => set((state) => {
            Object.assign(state.context, updates);
        }),
        setContext: (context) => set({ context }),
        resetContext: () => set({ context: initialContext }),

        // Strategy
        setStrategyMode: (mode) => set({ strategyMode: mode }),
        setBlueprint: (blueprint) => set({ blueprint }),
        setRawStrategy: (strategy) => set({ rawStrategy: strategy }),
        updateManifesto: (manifesto) => set((state) => {
            if (state.blueprint) {
                state.blueprint.manifesto = manifesto;
            }
            state.rawStrategy = manifesto;
        }),

        // Blueprint Block Operations (Optimistic)
        addBlock: (block) => set((state) => {
            if (!state.blueprint) {
                state.blueprint = { manifesto: state.rawStrategy, blocks: [] };
            }
            state.blueprint.blocks.push({ ...block, _optimistic: true });
        }),

        updateBlock: (index, updates) => set((state) => {
            if (state.blueprint && state.blueprint.blocks[index]) {
                Object.assign(state.blueprint.blocks[index], updates);
            }
        }),

        removeBlock: (index) => set((state) => {
            if (state.blueprint) {
                // Mark for deletion (optimistic) instead of immediate removal
                if (state.blueprint.blocks[index]) {
                    state.blueprint.blocks[index]._pendingDelete = true;
                }
                // Actually remove after a tick (allows for undo)
                setTimeout(() => {
                    set((s) => {
                        if (s.blueprint) {
                            s.blueprint.blocks = s.blueprint.blocks.filter(
                                (_, i) => i !== index || !s.blueprint!.blocks[i]._pendingDelete
                            );
                        }
                    });
                }, 0);
            }
        }),

        reorderBlocks: (fromIndex, toIndex) => set((state) => {
            if (state.blueprint) {
                const blocks = state.blueprint.blocks;
                const [removed] = blocks.splice(fromIndex, 1);
                blocks.splice(toIndex, 0, removed);
            }
        }),

        // Preview/Audit
        setPreviewData: (data) => set({ previewData: data }),
        setIsPreviewOpen: (value) => set({ isPreviewOpen: value }),
        setAuditTab: (tab) => set({ auditTab: tab }),

        // Optimistic Updates
        markOptimisticUpdate: (key, value) => set((state) => {
            state.pendingUpdates.set(key, value);
        }),

        confirmOptimisticUpdate: (key) => set((state) => {
            state.pendingUpdates.delete(key);
        }),

        rollbackOptimisticUpdate: (key) => set((state) => {
            const originalValue = state.pendingUpdates.get(key);
            if (originalValue !== undefined) {
                // Rollback logic would restore state here
                state.pendingUpdates.delete(key);
            }
        }),

        // Load session data
        loadFromSession: (session) => set((state) => {
            if (!session) return;

            const gc = session.globalContext;
            if (gc) {
                state.context = {
                    arena: gc.arena || "",
                    energy: gc.energy || "",
                    targetState: gc.targetState || "",
                    hook: gc.hook || "",
                    constraintTime: gc.constraints?.time || "",
                    constraintBudget: gc.constraints?.budget || "",
                    constraintTaboos: gc.constraints?.taboos || "",
                    currentIdentity: gc.profile?.currentIdentity || "",
                    rootFear: gc.physics?.sensation || "",
                    directorId: session.orchestratorAgentId || "",
                };
            }

            // Load strategy/blueprint
            if (session.masterGoal) {
                try {
                    const parsed = JSON.parse(session.masterGoal);
                    if (parsed.manifesto && parsed.blocks) {
                        state.blueprint = parsed;
                        state.rawStrategy = parsed.manifesto;
                    } else {
                        state.rawStrategy = session.masterGoal;
                    }
                } catch {
                    state.rawStrategy = session.masterGoal;
                }
            }

            // Determine step based on session status
            if (session.status === "COMPLETED" || session.status === "ASSEMBLING") {
                state.step = "AUDIT";
            } else if (session.masterGoal) {
                state.step = "STRATEGY";
            } else {
                state.step = "CONTEXT";
            }
        }),

        reset: () => set(initialState),
    }))
);

// Selector hooks for performance
export const useMissionStep = () => useMissionStore((s) => s.step);
export const useMissionContext = () => useMissionStore((s) => s.context);
export const useMissionBlueprint = () => useMissionStore((s) => s.blueprint);
export const useMissionLoading = () => useMissionStore((s) => ({
    isGenerating: s.isGenerating,
    isCreating: s.isCreating,
    isSaving: s.isSaving,
    isExecuting: s.isExecuting,
}));
