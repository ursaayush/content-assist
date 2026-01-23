export type Phase = "VALIDATION" | "REGULATION" | "ACTIVATION";
export type Arena = "Work" | "Home" | "Social" | "Self";
export type Energy = "Heavy" | "Steady" | "Flowing";

export interface DefaultConstraints {
    wordBudget: number;
    tone: string;
}

export interface ProfileContext {
    persona: string;
    reaction: string;
    winningForce: string;
    currentIdentity: string;
    targetIdentity: string;
}

export interface PhysicsContext {
    theme: string;
    sensation: string;
    breathType: string;
}

export interface GlobalContext {
    arena: Arena;
    energy: Energy;
    profile: ProfileContext;
    physics: PhysicsContext;
}

export interface BlockTemplate {
    name: string;
    defaultDirective: string;
    phase: Phase;
    defaultConstraints: DefaultConstraints;
    inputRequirements: string[];
}

export interface ScriptBlock {
    sessionId: string; // Id<"sessions">
    templateId: string; // Id<"blockTemplates">
    orderIndex: number;
    customDirective: string;
    generatedText?: string;
    isLocked: boolean;
}
