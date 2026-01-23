import { create } from 'zustand';

export const SHORT_BLOCKS = ["The Mirror", "The Pivot", "The Action"];
export const LONG_BLOCKS = ["The Mirror", "The Validator", "The Pivot", "The Action", "The Integration"];

interface UserContext {
    arena: string;
    energy: string;
    tactic: string; // Fight, Flight, Freeze
    metaphorPack: string; // Heat, Wind, etc.
    surfaceThought: string;
    rootFear: string;
    visionaryWant: string;
    tone: string; // The "Voice"
    profile?: {
        currentIdentity?: string;
        targetIdentity?: string;
        winningForce?: string;
        persona?: string;
        reaction?: string;
    };
    physics?: {
        theme?: string;
        sensation?: string;
        breathType?: string;
    };
}

interface StudioState {
    context: UserContext;
    blocks: string[];
    activeBlockIndex: number;

    // Actions
    updateContext: (updates: Partial<UserContext>) => void;
    setFormat: (format: "Quick Fix" | "Deep Rewire") => void;
    setActiveBlockIndex: (index: number) => void;
}

export const useStudioStore = create<StudioState>((set) => ({
    context: {
        arena: "",
        energy: "",
        tactic: "Observe",
        metaphorPack: "General",
        surfaceThought: "",
        rootFear: "",
        visionaryWant: "",
        tone: "Neutral"
    },
    blocks: SHORT_BLOCKS,
    activeBlockIndex: 0,

    updateContext: (updates) => set((state) => ({
        context: { ...state.context, ...updates }
    })),

    setFormat: (format) => set({
        blocks: format === "Quick Fix" ? SHORT_BLOCKS : LONG_BLOCKS
    }),

    setActiveBlockIndex: (index) => set({ activeBlockIndex: index }),
}));
