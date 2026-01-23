"use client";

import { useStudioStore } from "../studio/useStudioStore";
import { ContextViewer } from "../studio/ContextViewer";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useMemo, useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Blocks, Variable, LockOpen, Lock, Sparkles, Save, Loader2, Eye, Bot, AlertCircle, BookOpen, Plus } from "lucide-react";
import { RequestPreviewDialog } from "../studio/RequestPreviewDialog";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Id } from "@/convex/_generated/dataModel";

export default function ConstructorPanel({ sessionId: propSessionId }: { sessionId?: string }) {
    const {
        getActiveBlockName,
        blockData,
        updateBlockData,
        context,
        updateContext
    } = useStudioStore();

    const blockName = getActiveBlockName();
    const currentBlockState = blockData[blockName] || { templateId: null, templateText: null };
    const [overrideLogic, setOverrideLogic] = useState(false);
    const [isDrafting, setIsDrafting] = useState(false);

    // APIs
    const templates = useQuery(api.templates.listTemplates); // Fixed API name
    const variables = useQuery(api.variables.list);
    const agents = useQuery(api.ai.listAgents) || [];
    const runAgent = useAction(api.ai_actions.runAgent);
    const previewAgent = useAction(api.ai_actions.previewAgentRun);
    const [previewData, setPreviewData] = useState<any>(null);
    const saveTemplate = useMutation(api.templates.saveTemplate);

    const [selectedAgentId, setSelectedAgentId] = useState<string>("");

    // Auto-select 'editor' agent
    useEffect(() => {
        if (agents.length > 0 && !selectedAgentId) {
            const defaultAgent = agents.find((a: any) => a.role === "editor");
            if (defaultAgent) setSelectedAgentId(defaultAgent._id);
        }
    }, [agents, selectedAgentId]);


    const scriptAgent = agents.find((a: any) => a._id === selectedAgentId);

    // 1. Fetch Templates & Mapping
    const blockTypeMap: Record<string, string> = {
        'Connection': 'Intro',
        'Interrupt': 'Breath',
        'Insight': 'Insight',
        'Sanctuary': 'Intro',
        'Detachment': 'Breath',
        'Recall': 'Insight',
        'Installation': 'Breath',
        'Bridge': 'Intro'
    };

    const filteredTemplates = useMemo(() => {
        if (!templates) return [];
        const targetType = blockTypeMap[blockName] || 'Intro';
        return templates.filter((t: any) => t.block_type === targetType);
    }, [templates, blockName]);

    useEffect(() => {
        // Auto-select first template if none selected
        if (filteredTemplates.length > 0 && !currentBlockState.templateId) {
            updateBlockData(blockName, {
                templateId: filteredTemplates[0]._id,
                templateText: filteredTemplates[0].template_text
            });
        }
    }, [filteredTemplates, currentBlockState.templateId, blockName, updateBlockData]);


    // 2. Draft with Agent Logic
    const handleAgentDraft = async () => {
        if (!selectedAgentId) {
            toast.error("Please select an Agent from the dropdown.");
            return;
        }
        setIsDrafting(true);
        try {
            // Provide current template structure + context
            const prompt = `
          CONTEXT AWARENESS TASK:
          You are acting as the "Editor" for the Studio Console.
          You are currently focusing on the "${blockName}" block.
          
          TEMPLATE STRUCTURE:
          "${currentBlockState.templateText}"
          
          INSTRUCTION:
          Analyze the user's context (Tactic: ${context.tactic}, Metaphor: ${context.metaphorPack}) and the available variables in the template.
          Suggest impactful, psychologically resonant values for these variables.
          
          OUTPUT:
          Return ONLY a valid JSON object where keys are the variable names (e.g. "MetaphorObject") and values are your suggested text strings.
          `;

            const result = await runAgent({
                agentId: selectedAgentId as any,
                userContext: context,
                taskPrompt: prompt,
                phase: "Phase 3: Editor (Script Construction)"
            });

            // Parse JSON (Naive check)
            const jsonMatch = result.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const suggestions = JSON.parse(jsonMatch[0]);
                // Merge into context
                const updates: any = {};
                Object.keys(suggestions).forEach(k => {
                    const key = k.charAt(0).toLowerCase() + k.slice(1);
                    updates[key] = suggestions[k];
                });
                updateContext(updates);
                toast.success("Agent drafted content!");
            } else {
                toast.warning("Agent returned raw text, check console.");
                console.log(result);
            }

        } catch (err: any) {
            toast.error("Drafting failed: " + err.message);
        } finally {
            setIsDrafting(false);
        }
    };

    const handlePreview = async () => {
        if (!selectedAgentId) return toast.error("Select an agent first");
        try {
            const prompt = `
          CONTEXT AWARENESS TASK:
          You are acting as the "Editor" for the Studio Console.
          You are currently focusing on the "${blockName}" block.
          
          TEMPLATE STRUCTURE:
          "${currentBlockState.templateText}"
          
          INSTRUCTION:
          Analyze the user's context (Tactic: ${context.tactic}, Metaphor: ${context.metaphorPack}) and the available variables in the template.
          Suggest impactful, psychologically resonant values for these variables.
          
          OUTPUT:
          Return ONLY a valid JSON object where keys are the variable names (e.g. "MetaphorObject") and values are your suggested text strings.
          `;

            const data = await previewAgent({
                agentId: selectedAgentId as any,
                userContext: context,
                taskPrompt: prompt,
                phase: "Phase 3: Editor"
            });
            setPreviewData(data);
        } catch (e: any) {
            toast.error("Preview failed: " + e.message);
        }
    };


    // 3. Save as Template Logic
    const handleSaveTemplate = async () => {
        if (!currentBlockState.templateText) return;
        try {
            await saveTemplate({
                block_type: blockTypeMap[blockName] || 'Intro',
                variation_style: `Custom (${new Date().toLocaleTimeString()})`,
                template_text: currentBlockState.templateText,
                tags: ["User Saved"]
            });
            toast.success("Template Saved!");
        } catch (err: any) {
            toast.error("Save failed: " + err.message);
        }
    };


    // 4. Variables Logic
    const requestedVariables = useMemo(() => {
        if (!currentBlockState.templateText) return [];
        const matches = currentBlockState.templateText.match(/{{([^}]+)}}/g);
        if (!matches) return [];
        return Array.from(new Set(matches.map((m: string) => m.replace(/{{|}}/g, '').trim())));
    }, [currentBlockState.templateText]);

    const getOptionsForVariable = (varName: string) => {
        if (!variables) return [];
        let category = varName;
        if (varName === 'MetaphorObject') category = 'Metaphor';
        if (varName === 'PhysicalSensation') category = 'Sensation';

        let filtered = variables.filter((v: any) => v.category === category || v.category === varName);

        if (!overrideLogic && context.metaphorPack) {
            const packSpecificCategories = ['Metaphor', 'Sensation', 'ElementAction', 'BreathType', 'ReleaseAction', 'NewIdentity'];
            if (packSpecificCategories.includes(category)) {
                filtered = filtered.filter((v: any) => v.pack_id === context.metaphorPack);
            }
        }
        return filtered;
    };

    // State
    const [isLibraryOpen, setIsLibraryOpen] = useState(true); // Default open for Drag/Drop
    const [libraryTab, setLibraryTab] = useState<'blocks' | 'agents'>('agents'); // Default to agents for "Draggable" feel
    const [generatingBlockId, setGeneratingBlockId] = useState<string | null>(null);

    // DnD State
    const [draggedAgentId, setDraggedAgentId] = useState<string | null>(null);

    // Session Management
    const sessions = useQuery(api.sessions.listSessions, { userId: "demo_user" });
    const latestSessionId = sessions?.[0]?._id;
    const sessionId = (propSessionId as Id<"sessions">) || latestSessionId;

    // Fetch Full Session Data to Sync Store
    const sessionData = useQuery(api.blocks.getSession, sessionId ? { sessionId } : "skip");

    useEffect(() => {
        if (sessionData && sessionData.globalContext) {
            updateContext({
                arena: sessionData.globalContext.arena,
                energy: sessionData.globalContext.energy,
                source: sessionData.globalContext.profile?.reaction === "Fight" ? "People" : "Future",
                tactic: sessionData.globalContext.profile?.reaction,
                metaphorPack: sessionData.globalContext.physics?.theme
            });
        }
    }, [sessionData, updateContext]);

    // Timeline Data
    const scriptBlocks = useQuery(api.blocks.listBlocks, sessionId ? { sessionId } : "skip");

    // Actions
    const generateContent = useAction(api.ai_actions.generateBlockContent);
    const updateBlock = useMutation(api.blocks.updateBlock);
    const createBlock = useMutation(api.blocks.createBlock);
    const createSession = useMutation(api.sessions.createSession);
    const updateGlobalAgent = useMutation(api.sessions.updateGlobalAgent);

    // Sync Store with Timeline Selection
    const setStoreActiveBlockIndex = useStudioStore((state) => state.setActiveBlockIndex);
    const handleBlockSelect = (index: number) => {
        setStoreActiveBlockIndex(index);
    };


    const handleGenerate = async (blockId: string) => {
        if (!sessionId) return;
        setGeneratingBlockId(blockId);
        try {
            await generateContent({ sessionId, blockId: blockId as Id<"scriptBlocks"> });
            toast.success("Generated Content");
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setGeneratingBlockId(null);
        }
    };

    // Helper to add from library
    const handleAddBlock = async (templateId: string) => {
        if (!sessionId || !scriptBlocks) return;
        await createBlock({
            sessionId,
            templateId: templateId as Id<"blockTemplates">,
            orderIndex: scriptBlocks.length,
            customDirective: "",
            isLocked: false
        });
        toast.success("Block Added");
    }

    // DnD Handlers
    const handleDragStart = (e: React.DragEvent, agentId: string) => {
        setDraggedAgentId(agentId);
        e.dataTransfer.setData("agentId", agentId);
        e.dataTransfer.effectAllowed = "copy";
        // Ghost image customization could go here
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault(); // Necessary to allow dropping
        e.dataTransfer.dropEffect = "copy";
    };

    const handleDrop = async (e: React.DragEvent, blockId: string) => {
        e.preventDefault();
        const agentId = e.dataTransfer.getData("agentId");
        if (agentId) {
            await updateBlock({ blockId: blockId as Id<"scriptBlocks">, agentId: agentId as Id<"agents"> });
            toast.success("Agent Assigned via Drop!");
        }
        setDraggedAgentId(null);
    };

    return (
        <div className="h-full flex bg-background">
            {/* Library Sidebar (Collapsible) */}
            <div className={`border-r transition-all duration-300 ${isLibraryOpen ? 'w-64' : 'w-0'} overflow-hidden bg-muted/5 flex flex-col`}>
                <div className="h-12 border-b flex items-center px-4 gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        className={cn("flex-1 text-xs", libraryTab === 'agents' && "bg-background shadow-sm")}
                        onClick={() => setLibraryTab('agents')}
                    >
                        Agents
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className={cn("flex-1 text-xs", libraryTab === 'blocks' && "bg-background shadow-sm")}
                        onClick={() => setLibraryTab('blocks')}
                    >
                        Blocks
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-3">
                    {libraryTab === 'agents' ? (
                        <div className="space-y-3">
                            <p className="text-[10px] text-muted-foreground uppercase font-bold px-1">Draggable Agents</p>
                            {agents.map((agent: any) => (
                                <div
                                    key={agent._id}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, agent._id)}
                                    className="p-3 bg-card border rounded-lg shadow-sm cursor-grab hover:border-primary/50 group active:cursor-grabbing"
                                >
                                    <div className="flex items-center gap-2 mb-1">
                                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                            <Bot className="w-3 h-3" />
                                        </div>
                                        <span className="text-sm font-semibold">{agent.name}</span>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground line-clamp-2">{agent.role}</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <BlockLibraryC handleAdd={handleAddBlock} />
                    )}
                </div>
            </div>

            {/* Main Timeline */}
            <div className="flex-1 flex flex-col h-full bg-background">
                {/* Header */}
                <div className="h-12 border-b flex items-center justify-between px-4 bg-background">
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" size="icon" className="h-8 w-8 -ml-2 mr-2" onClick={() => setIsLibraryOpen(!isLibraryOpen)}>
                            {isLibraryOpen ? <BookOpen className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
                        </Button>
                        <span className="text-xs font-bold uppercase tracking-widest ">Assembly Line</span>
                    </div>
                    <div className="flex items-center gap-2">
                        {/* Global Agent Selector */}
                        <div className="flex items-center gap-2 mr-4 border-r pr-4">
                            <Label className="text-[10px] uppercase font-bold text-muted-foreground whitespace-nowrap">Director:</Label>
                            <Select
                                value={sessionData?.globalAgentId || "none"}
                                onValueChange={async (val) => {
                                    if (!sessionId) return;
                                    const agentId = val === "none" ? undefined : val as Id<"agents">;
                                    await updateGlobalAgent({ sessionId, agentId: agentId as any });
                                    toast.success("Global Director Updated");
                                }}
                            >
                                <SelectTrigger className="h-7 w-[160px] text-xs bg-muted/50 border-input hover:border-primary/50 transition-colors">
                                    <SelectValue placeholder="Select Global Director..." />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">No Global Director</SelectItem>
                                    {agents.map((a: any) => (
                                        <SelectItem key={a._id} value={a._id}>{a.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </div>

                {/* Blocks List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {!sessionId && <div className="text-sm text-muted-foreground p-4">Loading Session...</div>}

                    {scriptBlocks?.map((block: any, index: number) => (
                        <div
                            key={block._id}
                            onClick={() => handleBlockSelect(index)}
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDrop(e, block._id)}
                            className={cn(
                                "group relative flex gap-4 p-4 rounded-xl border bg-card transition-all",
                                draggedAgentId ? "border-dashed border-primary/40 bg-primary/5" : "hover:border-primary/50",
                                // Highlight logic could be refined
                            )}
                        >
                            {/* Connector Line */}
                            {index !== (scriptBlocks.length - 1) && (
                                <div className="absolute left-8 top-16 bottom-[-16px] w-[2px] bg-border group-hover:bg-primary/20" />
                            )}

                            {/* Icon / Number */}
                            <div className="flex flex-col items-center gap-2">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border ${block.generatedText ? 'bg-green-500/10 border-green-500 text-green-500' : 'bg-muted border-border text-muted-foreground'}`}>
                                    {index + 1}
                                </div>
                            </div>

                            {/* Content */}
                            <div className="flex-1 space-y-2">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <h4 className="text-sm font-semibold">{block.templateName}</h4>
                                        {block.assignedAgentId && (
                                            <div className="flex items-center gap-1 text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20">
                                                <Bot className="w-3 h-3" />
                                                {agents.find((a: any) => a._id === block.assignedAgentId)?.name || "Agent"}
                                            </div>
                                        )}
                                        {(!block.assignedAgentId && !sessionData?.globalAgentId) && (
                                            <div className="text-[10px] text-destructive flex items-center gap-1">
                                                <AlertCircle className="w-3 h-3" /> No Agent
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <Button
                                            size="sm"
                                            variant={block.generatedText ? "secondary" : "default"}
                                            className="h-7 text-xs"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleGenerate(block._id);
                                            }}
                                            disabled={generatingBlockId === block._id}
                                        >
                                            {generatingBlockId === block._id ? (
                                                <Loader2 className="w-3 h-3 animate-spin mr-1" />
                                            ) : (
                                                <Sparkles className="w-3 h-3 mr-1" />
                                            )}
                                            {block.generatedText ? "Regenerate" : "Generate"}
                                        </Button>
                                    </div>
                                </div>

                                {/* Directive Display */}
                                <div className="text-xs text-muted-foreground bg-muted/20 p-2 rounded border border-dashed">
                                    <span className="font-mono text-[10px] text-primary block mb-1">DIRECTIVE:</span>
                                    {block.customDirective || block.defaultDirective}
                                </div>

                                {/* Generated Output Preview */}
                                {block.generatedText && (
                                    <div className="text-sm font-serif p-3 bg-muted/10 rounded-md border-l-2 border-primary">
                                        {block.generatedText}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}

                    {scriptBlocks?.length === 0 && (
                        <div className="text-center p-8 border-2 border-dashed rounded-xl">
                            <p className="text-muted-foreground text-sm">No blocks in timeline.</p>
                            <Button variant="link" onClick={() => setLibraryTab('blocks')}>Open Library to add blocks</Button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// Internal Block Library Component
function BlockLibraryC({ handleAdd }: { handleAdd: (id: string) => void }) {
    const templates = useQuery(api.blocks.listTemplates);
    if (!templates) return <div className="p-4 text-xs text-muted-foreground">Loading templates...</div>;
    return (
        <div className="space-y-2">
            <p className="text-[10px] text-muted-foreground uppercase font-bold px-1">Available Templates</p>
            {templates.map((t: any) => (
                <div key={t._id} className="p-2 border rounded bg-card hover:border-primary cursor-pointer group" onClick={() => handleAdd(t._id)}>
                    <div className="flex justify-between items-center mb-1">
                        <div className="font-semibold text-xs">{t.name}</div>
                        <Plus className="w-3 h-3 text-muted-foreground group-hover:text-primary" />
                    </div>
                    <div className="text-[10px] text-muted-foreground line-clamp-2">{t.defaultDirective}</div>
                </div>
            ))}
        </div>
    )
}
