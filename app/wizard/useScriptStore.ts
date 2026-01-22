import { create } from 'zustand';

export type BlockType = 'Connection' | 'Interrupt' | 'Diagnosis' | 'Installation';
export const BLOCKS: BlockType[] = ['Connection', 'Interrupt', 'Diagnosis', 'Installation'];

export interface ScriptContext {
    // Core Inputs
    arena: string;
    energy: string;
    source: string;

    // Logic/Biology (Derived or Set)
    tactic?: string;
    tone?: string;
    winningMechanism?: string;

    // Dynamic Variables (All potential 40+ variables)
    surfaceThought?: string;
    visionaryWant?: string;
    rootFear?: string;
    metaphorObject?: string;
    physicalSensation?: string;
    breathType?: string;
    releaseAction?: string;
    exhaleSound?: string;
    theEnemy?: string;
    theLie?: string;
    newIdentity?: string;
    powerVerb?: string;
    identityMantra?: string;
    microAction?: string;

    [key: string]: any; // Allow flexibility
}

export interface BlockState {
    templateId: string | null;
    templateText: string | null;
}

interface ScriptStore {
    activeBlockIndex: number; // 0-3
    context: ScriptContext;

    // Per-block state (to store selected template)
    blocks: Record<BlockType, BlockState>;

    setActiveBlockIndex: (index: number) => void;
    updateContext: (updates: Partial<ScriptContext>) => void;
    updateBlockState: (block: BlockType, updates: Partial<BlockState>) => void;

    // Helpers
    getActiveBlockName: () => BlockType;
    reset: () => void;
}

export const useScriptStore = create<ScriptStore>((set, get) => ({
    activeBlockIndex: 0,
    context: {
        // Default Context for "Immediate Functionality"
        arena: 'Work',
        energy: 'Heavy',
        source: 'People',
        surfaceThought: "They don't respect me.",
        rootFear: "I am powerless.",
        visionaryWant: "To lead with authority.",
    },
    blocks: {
        'Connection': { templateId: null, templateText: null },
        'Interrupt': { templateId: null, templateText: null },
        'Diagnosis': { templateId: null, templateText: null },
        'Installation': { templateId: null, templateText: null },
    },

    setActiveBlockIndex: (index) => set({ activeBlockIndex: Math.max(0, Math.min(3, index)) }),

    updateContext: (updates) => set((state) => ({
        context: { ...state.context, ...updates }
    })),

    updateBlockState: (block, updates) => set((state) => ({
        blocks: {
            ...state.blocks,
            [block]: { ...state.blocks[block], ...updates }
        }
    })),

    getActiveBlockName: () => BLOCKS[get().activeBlockIndex],

    reset: () => set({
        activeBlockIndex: 0,
        context: {
            arena: 'Work',
            energy: 'Heavy',
            source: 'People',
        },
        blocks: {
            'Connection': { templateId: null, templateText: null },
            'Interrupt': { templateId: null, templateText: null },
            'Diagnosis': { templateId: null, templateText: null },
            'Installation': { templateId: null, templateText: null },
        },
    }),
}));
