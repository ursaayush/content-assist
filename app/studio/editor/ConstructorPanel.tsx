"use client";

import { useStudioStore } from "../useStudioStore";
import { ContextViewer } from "../ContextViewer";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useMemo, useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Blocks, Variable, LockOpen, Lock, Sparkles, Save, Loader2, Eye } from "lucide-react";
import { RequestPreviewDialog } from "../RequestPreviewDialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Doc, Id } from "@/convex/_generated/dataModel";

export default function ConstructorPanel() {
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

    return (
        <div className="h-full border-r p-4 space-y-6 overflow-y-auto bg-background">
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2">
                    <Blocks className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold uppercase tracking-widest text-primary">Col 2: The Constructor</h3>
                </div>
            </div>
            <div className="flex items-center gap-2">
                <ContextViewer context={context} />
                <select
                    className="text-[10px] h-7 bg-transparent border rounded px-1 max-w-[100px]"
                    value={selectedAgentId}
                    onChange={(e) => setSelectedAgentId(e.target.value)}
                >
                    <option value="">Select Agent...</option>
                    {agents.map((a: any) => (
                        <option key={a._id} value={a._id}>{a.name}</option>
                    ))}
                </select>
                <Button
                    variant="outline" size="sm" className="h-7 text-xs gap-1"
                    onClick={handleAgentDraft}
                    disabled={isDrafting || !selectedAgentId}
                >
                    {isDrafting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-purple-500" />}
                    Draft
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handlePreview}>
                    <Eye className="w-3 h-3 text-muted-foreground" />
                </Button>
            </div>


            {/* Template Selector with Edit Area */}
            <div className="space-y-3">
                <Label className="text-xs uppercase font-semibold text-muted-foreground">Structure</Label>
                <Select
                    value={currentBlockState.templateId || ""}
                    onValueChange={(val) => {
                        const t = filteredTemplates.find((x: any) => x._id === val);
                        updateBlockData(blockName, { templateId: val, templateText: t ? t.template_text : "" });
                    }}
                >
                    <SelectTrigger>
                        <SelectValue placeholder="Choose a structure..." />
                    </SelectTrigger>
                    <SelectContent>
                        {filteredTemplates.map((t: any) => (
                            <SelectItem key={t._id} value={t._id}>
                                {t.block_type} - {t.variation_style}
                                {t.tags?.includes("User Saved") && " (Saved)"}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <div className="relative">
                    <Textarea
                        value={currentBlockState.templateText || ""}
                        onChange={(e) => updateBlockData(blockName, { templateText: e.target.value })}
                        className="text-xs font-mono min-h-[100px] resize-y bg-muted/20"
                        placeholder="Write your template logic here with {{Variables}}..."
                    />
                    <Button
                        variant="ghost" size="icon" className="absolute bottom-2 right-2 h-6 w-6"
                        title="Save as New Template"
                        onClick={handleSaveTemplate}
                    >
                        <Save className="w-3 h-3" />
                    </Button>
                </div>
            </div>

            {/* Variable Matrix */}
            <div className="space-y-4 pt-4 border-t">
                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                        <Variable className="w-4 h-4 text-muted-foreground" />
                        <h4 className="text-xs font-bold uppercase text-muted-foreground">Dynamic Matrix</h4>
                    </div>
                    <div className="flex items-center space-x-2">
                        <span className="text-[10px] text-muted-foreground">{overrideLogic ? "Freedom" : "Strict Logic"}</span>
                        <Checkbox
                            id="override"
                            checked={overrideLogic}
                            onCheckedChange={(c) => setOverrideLogic(!!c)}
                            className="w-4 h-4"
                        />
                    </div>
                </div>

                {requestedVariables.length === 0 && <p className="text-sm text-muted-foreground italic">No variables detected.</p>}

                {requestedVariables.map((varName: string) => {
                    const options = getOptionsForVariable(varName);
                    const isDropdown = options.length > 0;
                    const currentValue = context[varName] || context[varName.charAt(0).toLowerCase() + varName.slice(1)];

                    if (isDropdown) {
                        return (
                            <div key={varName} className="space-y-1.5 animate-in slide-in-from-left-2 duration-300">
                                <Label className="text-xs font-semibold">{varName}</Label>
                                <Select
                                    value={currentValue}
                                    onValueChange={(val) => updateContext({ [varName.charAt(0).toLowerCase() + varName.slice(1)]: val })}
                                >
                                    <SelectTrigger className="w-full">
                                        <SelectValue placeholder={`Select ${varName}...`} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {options.map((opt: any) => (
                                            <SelectItem key={opt._id} value={opt.value}>
                                                {opt.value}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        );
                    } else {
                        return (
                            <div key={varName} className="space-y-1.5 opacity-80">
                                <Label className="text-xs font-semibold">{varName}</Label>
                                <input
                                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                                    value={currentValue || ""}
                                    onChange={(e) => updateContext({ [varName.charAt(0).toLowerCase() + varName.slice(1)]: e.target.value })}
                                />
                            </div>
                        );
                    }
                })}
            </div>

            <RequestPreviewDialog
                isOpen={!!previewData}
                onClose={() => setPreviewData(null)}
                data={previewData}
            />
        </div >
    );
}
