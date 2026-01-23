import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type FormatType = 'Quick Fix' | 'Deep Rewire';

// Define Blocks for both formats
export const SHORT_BLOCKS = ['The Mirror', 'The Interrupt', 'The Bridge'];
export const LONG_BLOCKS = ['The Mirror', 'The Interrupt', 'The Pivot', 'The Installation', 'The Bridge'];

export interface ScriptContext {
    // Phase 1: Base Input
    arena: string;
    energy: string;
    source: string;

    // Phase 1: Logic (derived)
    tactic?: string; // Fight, Flight, Freeze
    tone?: string;
    metaphorPack?: string; // "Heat_Pressure", etc.

    // Phase 2: Diagnostics
    surfaceThought?: string;
    rootFear?: string; // "The Lie"
    visionaryWant?: string;
    newIdentity?: string; // "The Visionary"

    // Phase 3: Dynamic Vars (examples)
    metaphorObject?: string;
    physicalSensation?: string;
    breathType?: string;
    releaseAction?: string;
    theEnemy?: string;

    [key: string]: any;
}

export interface BlockState {
    templateId: string | null;
    templateText: string | null;
}

interface StudioStore {
    // Workflow State
    format: FormatType;
    activeBlockIndex: number;
    blocks: string[]; // Dynamically set based on format

    // Data State
    context: ScriptContext;
    blockData: Record<string, BlockState>;

    // Actions
    setFormat: (format: FormatType) => void;
    setActiveBlockIndex: (index: number) => void;
    updateContext: (updates: Partial<ScriptContext>) => void;
    updateBlockData: (blockName: string, updates: Partial<BlockState>) => void;

    getActiveBlockName: () => string;
    reset: () => void;
}

export const useStudioStore = create<StudioStore>()(
    persist(
        (set, get) => ({
            format: 'Deep Rewire', // Default
            activeBlockIndex: 0,
            blocks: LONG_BLOCKS,

            context: {
                arena: '',
                energy: '',
                source: '',
            },

            blockData: {},

            setFormat: (format) => set({
                format,
                blocks: format === 'Quick Fix' ? SHORT_BLOCKS : LONG_BLOCKS,
                activeBlockIndex: 0 // Reset step on format change
            }),

            setActiveBlockIndex: (index) => set({ activeBlockIndex: index }),

            updateContext: (updates) => set((state) => ({
                context: { ...state.context, ...updates }
            })),

            updateBlockData: (blockName, updates) => set((state) => ({
                blockData: {
                    ...state.blockData,
                    [blockName]: { ...(state.blockData[blockName] || {}), ...updates }
                }
            })),

            getActiveBlockName: () => {
                const state = get();
                return state.blocks[state.activeBlockIndex] || state.blocks[0];
            },

            reset: () => set({
                format: 'Deep Rewire',
                activeBlockIndex: 0,
                blocks: LONG_BLOCKS,
                context: { arena: '', energy: '', source: '' },
                blockData: {},
            }),
        }),
        {
            name: 'atam-studio-storage', // key for localStorage
        }
    )
);
