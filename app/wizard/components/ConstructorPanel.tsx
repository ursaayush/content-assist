"use client";

import { useScriptStore } from "../useScriptStore";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { evaluateRules } from "../LogicEngine";
import { useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Blocks, Variable } from "lucide-react";

export default function ConstructorPanel() {
    const {
        activeBlockIndex,
        getActiveBlockName,
        blocks,
        updateBlockState,
        context,
        updateContext
    } = useScriptStore();

    const blockName = getActiveBlockName();
    const currentBlockState = blocks[blockName];

    // Fetch logic rules to determine required packs
    const rules = useQuery(api.rules.list);
    const { activeEffects } = useMemo(() => {
        if (!rules) return { activeEffects: {} as Record<string, any> };
        return evaluateRules({
            energy: context.energy,
            category: context.source === "People" ? "People" : context.source === "Task" ? "Task" : context.source === "Future" ? "Future" : "",
        }, rules);
    }, [context.energy, context.source, rules]);


    // 1. Fetch Templates & Variables
    const templates = useQuery(api.templates.list); // Optimization: Filter server-side in real app
    const variables = useQuery(api.variables.list);

    // Filter templates for current block type
    // Mapping Block Name (Connection) -> Template Type (Intro ?? Just a guess, need mapping or unified names)
    // Let's assume schema types map nicely or use a map
    const blockTypeMap: Record<string, string> = {
        'Connection': 'Intro',
        'Interrupt': 'Breath',
        'Diagnosis': 'Insight',
        'Installation': 'Breath' // Re-using breath or creating new type later. Using 'Breath' for filler.
    };

    const filteredTemplates = useMemo(() => {
        if (!templates) return [];
        const targetType = blockTypeMap[blockName] || 'Intro';
        return templates.filter(t => t.block_type === targetType);
    }, [templates, blockName]);

    // Set default template if none selected
    useEffect(() => {
        if (filteredTemplates.length > 0 && !currentBlockState.templateId) {
            updateBlockState(blockName, {
                templateId: filteredTemplates[0]._id,
                templateText: filteredTemplates[0].template_text
            });
        }
    }, [filteredTemplates, currentBlockState.templateId, blockName, updateBlockState]);


    // 2. Dynamic Variable Parsing
    const requestedVariables = useMemo(() => {
        if (!currentBlockState.templateText) return [];
        // Regex to find {{VariableName}}
        const matches = currentBlockState.templateText.match(/{{([^}]+)}}/g);
        if (!matches) return [];
        return matches.map(m => m.replace(/{{|}}/g, '').trim());
    }, [currentBlockState.templateText]);

    // 3. Variable Filtering Helper
    const getOptionsForVariable = (varName: string) => {
        if (!variables) return [];
        // Heuristic: Map varName (e.g. "MetaphorObject") to Category (e.g., "Metaphor")
        // In a real app, this mapping should be explicit in the schema or config
        let category = varName;
        if (varName === 'MetaphorObject') category = 'Metaphor';
        if (varName === 'PhysicalSensation') category = 'Sensation';
        // ... basic fuzzy matching or exact match if naming consistent

        let filtered = variables.filter(v => v.category === category || v.category === varName);

        // CRITICAL: Apply Logic Pack Filter
        if (activeEffects.required_pack) {
            // Only filter if the variable belongs to a pack-specific category (like Metaphors)
            // Some vars might be universal? For now strict filter.
            const packSpecificCategories = ['Metaphor', 'Sensation', 'ElementAction', 'BreathType', 'ReleaseAction', 'NewIdentity'];
            if (packSpecificCategories.includes(category)) {
                filtered = filtered.filter(v => v.pack_id === activeEffects.required_pack);
            }
        }
        return filtered;
    };

    return (
        <div className="h-full border-r p-4 space-y-6 overflow-y-auto bg-background">
            <div className="flex items-center space-x-2 mb-2">
                <Blocks className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-primary">Col 2: The Constructor</h3>
            </div>

            {/* Selector A: The Template */}
            <div className="space-y-3">
                <Label className="text-xs uppercase font-semibold text-muted-foreground">Select Template (Skeleton)</Label>
                <Select
                    value={currentBlockState.templateId || ""}
                    onValueChange={(val) => {
                        const t = filteredTemplates.find(x => x._id === val);
                        updateBlockState(blockName, { templateId: val, templateText: t ? t.template_text : "" });
                    }}
                >
                    <SelectTrigger>
                        <SelectValue placeholder="Choose a structure..." />
                    </SelectTrigger>
                    <SelectContent>
                        {filteredTemplates.map(t => (
                            <SelectItem key={t._id} value={t._id}>
                                {t.block_type} - {t.variation_style}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                {currentBlockState.templateText && (
                    <div className="text-[10px] p-2 bg-muted/50 rounded border font-mono text-muted-foreground truncate">
                        {currentBlockState.templateText}
                    </div>
                )}
            </div>

            {/* Selector B: The Variable Matrix */}
            <div className="space-y-4 pt-4 border-t">
                <div className="flex items-center space-x-2">
                    <Variable className="w-4 h-4 text-muted-foreground" />
                    <h4 className="text-xs font-bold uppercase text-muted-foreground">Variable Matrix (Organs)</h4>
                </div>

                {requestedVariables.length === 0 && <p className="text-sm text-muted-foreground italic">No variables in this template.</p>}

                {requestedVariables.map((varName) => {
                    const options = getOptionsForVariable(varName);

                    // Check if it's a "Context Variable" (already set in slate, e.g., Arena) vs "Selectable Variable"
                    // If options exist, render Select. Else, assumes it's text input or pre-filled context.
                    const isDropdown = options.length > 0;
                    // Simple check if it's already in context (like Arena)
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
                                        {options.map(opt => (
                                            <SelectItem key={opt._id} value={opt.value}>
                                                {opt.value}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        );
                    } else {
                        // For things like "Arena" or "Energy" that are set globally, allow override or just show readonly?
                        // Let's allow text edit for unknown vars like SurfaceThought
                        return (
                            <div key={varName} className="space-y-1.5 opacity-80">
                                <Label className="text-xs font-semibold">{varName} <span className="text-[10px] font-normal text-muted-foreground">(Context)</span></Label>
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
        </div>
    );
}
