"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
    Plus,
    Edit,
    Trash2,
    Copy,
    Save,
    X,
    GripVertical,
    ChevronDown,
    ChevronUp,
    Code,
    Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Id } from "@/convex/_generated/dataModel";
import { JsonEditor } from "@/components/ui/json-editor";

export default function FactorySettingsPage() {
    // Data
    const schemas = useQuery(api.factory.schemas.listSchemas, { activeOnly: true });
    const templates = useQuery(api.factory.templates.listTemplates, {});
    const phases = useQuery(api.factory.config.getPhases, {});

    // Mutations
    const createSchema = useMutation(api.factory.schemas.createSchema);
    const deleteSchema = useMutation(api.factory.schemas.deleteSchema);
    const createTemplate = useMutation(api.factory.templates.createTemplate);
    const updateTemplate = useMutation(api.factory.templates.updateTemplate);
    const deleteTemplate = useMutation(api.factory.templates.deleteTemplate);
    const seedTemplates = useMutation(api.factory.templates.seedDefaultTemplates);
    const updateSetting = useMutation(api.factory.config.updateSetting);

    // UI State
    const [schemaDialogOpen, setSchemaDialogOpen] = useState(false);
    const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState<any>(null);
    const [expandedSchema, setExpandedSchema] = useState<string | null>(null);
    const [showSchemasJson, setShowSchemasJson] = useState(false);
    const [showTemplatesJson, setShowTemplatesJson] = useState(false);
    const [phasesInput, setPhasesInput] = useState<string>("");
    const [editingPhases, setEditingPhases] = useState(false);

    // New schema form
    const [newSchema, setNewSchema] = useState({
        name: "",
        description: "",
        dimensions: [
            { key: "", label: "", options: "", required: true, allowMultiple: false }
        ],
    });

    // New/edit template form
    const [templateForm, setTemplateForm] = useState({
        name: "",
        phase: "OPENING",
        defaultWordBudget: 80,
        defaultPrompt: "",
        orderIndex: 0,
        isRequired: true,
    });

    const handleSeedTemplates = async () => {
        await seedTemplates({});
    };

    const handleCreateSchema = async () => {
        const dimensions = newSchema.dimensions.map(d => ({
            ...d,
            options: d.options.split(",").map(o => o.trim()).filter(Boolean),
        }));

        await createSchema({
            name: newSchema.name,
            description: newSchema.description || undefined,
            dimensions,
        });

        setSchemaDialogOpen(false);
        setNewSchema({
            name: "",
            description: "",
            dimensions: [{ key: "", label: "", options: "", required: true, allowMultiple: false }],
        });
    };

    const handleSaveTemplate = async () => {
        if (editingTemplate) {
            await updateTemplate({
                templateId: editingTemplate._id,
                ...templateForm,
            });
        } else {
            await createTemplate({
                ...templateForm,
                orderIndex: templates?.length || 0,
            });
        }

        setTemplateDialogOpen(false);
        setEditingTemplate(null);
        setTemplateForm({
            name: "",
            phase: "OPENING",
            defaultWordBudget: 80,
            defaultPrompt: "",
            orderIndex: 0,
            isRequired: true,
        });
    };

    const openEditTemplate = (template: any) => {
        setEditingTemplate(template);
        setTemplateForm({
            name: template.name,
            phase: template.phase,
            defaultWordBudget: template.defaultWordBudget,
            defaultPrompt: template.defaultPrompt,
            orderIndex: template.orderIndex,
            isRequired: template.isRequired,
        });
        setTemplateDialogOpen(true);
    };

    return (
        <div className="p-6 space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-white">Factory Settings</h1>
                <p className="text-white/60 mt-1">
                    Configure taxonomy schemas and block templates
                </p>
            </div>

            {/* Taxonomy Schemas Section */}
            <section className="space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-white">Taxonomy Schemas</h2>
                        <p className="text-sm text-white/50">Classification systems for tagging knowledge</p>
                    </div>
                    <Button
                        onClick={() => setSchemaDialogOpen(true)}
                        className="bg-purple-600 hover:bg-purple-700"
                    >
                        <Plus className="h-4 w-4 mr-2" /> New Schema
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowSchemasJson(!showSchemasJson)}
                    >
                        {showSchemasJson ? <Eye className="h-4 w-4 mr-2" /> : <Code className="h-4 w-4 mr-2" />}
                        {showSchemasJson ? "UI View" : "JSON View"}
                    </Button>
                </div>

                <div className="grid gap-4">
                    {showSchemasJson ? (
                        <JsonEditor
                            title="All Schemas (JSON)"
                            value={schemas || []}
                            readOnly={true}
                            minHeight="300px"
                        />
                    ) : schemas?.length === 0 ? (
                        <Card className="bg-white/5 border-white/10 border-dashed">
                            <CardContent className="p-8 text-center">
                                <p className="text-white/50">No taxonomy schemas created yet.</p>
                                <Button
                                    variant="outline"
                                    className="mt-4"
                                    onClick={() => setSchemaDialogOpen(true)}
                                >
                                    Create Your First Schema
                                </Button>
                            </CardContent>
                        </Card>
                    ) : null}

                    {!showSchemasJson && schemas?.map((schema) => (
                        <Card key={schema._id} className="bg-white/5 border-white/10">
                            <CardHeader
                                className="cursor-pointer"
                                onClick={() => setExpandedSchema(
                                    expandedSchema === schema._id ? null : schema._id
                                )}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <CardTitle className="text-white">{schema.name}</CardTitle>
                                        <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-300">
                                            v{schema.version}
                                        </span>
                                        {schema.isActive && (
                                            <span className="text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-300">
                                                Active
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                deleteSchema({ schemaId: schema._id });
                                            }}
                                        >
                                            <Trash2 className="h-4 w-4 text-red-400" />
                                        </Button>
                                        {expandedSchema === schema._id ? (
                                            <ChevronUp className="h-4 w-4 text-white/50" />
                                        ) : (
                                            <ChevronDown className="h-4 w-4 text-white/50" />
                                        )}
                                    </div>
                                </div>
                                <CardDescription className="text-white/50">
                                    {schema.dimensions.length} dimensions • {schema.description || "No description"}
                                </CardDescription>
                            </CardHeader>

                            {expandedSchema === schema._id && (
                                <CardContent className="border-t border-white/10 pt-4">
                                    <div className="space-y-3">
                                        {schema.dimensions.map((dim, i) => (
                                            <div key={i} className="p-3 rounded-lg bg-white/5">
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="font-medium text-white">{dim.label}</span>
                                                    <span className="text-xs text-white/40">key: {dim.key}</span>
                                                </div>
                                                <div className="flex flex-wrap gap-1">
                                                    {dim.options.map((opt, j) => (
                                                        <span
                                                            key={j}
                                                            className="text-xs px-2 py-1 rounded bg-white/10 text-white/70"
                                                        >
                                                            {opt}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            )}
                        </Card>
                    ))}
                </div>
            </section>

            {/* Phases Configuration Section */}
            <section className="space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-white">Block Phases</h2>
                        <p className="text-sm text-white/50">Available phases for block templates</p>
                    </div>
                </div>

                <Card className="bg-white/5 border-white/10">
                    <CardContent className="p-4">
                        <div className="flex flex-wrap gap-2 mb-3">
                            {phases?.map((phase: string, idx: number) => (
                                <div
                                    key={phase}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-purple-500/20 text-purple-300 text-sm"
                                >
                                    <span>{phase}</span>
                                    <button
                                        onClick={() => {
                                            const newPhases = phases.filter((_: string, i: number) => i !== idx);
                                            updateSetting({ key: "phases", value: newPhases });
                                        }}
                                        className="ml-1 hover:text-red-400"
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <Input
                                value={phasesInput}
                                onChange={(e) => setPhasesInput(e.target.value.toUpperCase())}
                                placeholder="NEW_PHASE"
                                className="bg-white/5 border-white/10 flex-1"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && phasesInput.trim()) {
                                        const newPhases = [...(phases || []), phasesInput.trim()];
                                        updateSetting({ key: "phases", value: newPhases });
                                        setPhasesInput("");
                                    }
                                }}
                            />
                            <Button
                                variant="outline"
                                onClick={() => {
                                    if (phasesInput.trim()) {
                                        const newPhases = [...(phases || []), phasesInput.trim()];
                                        updateSetting({ key: "phases", value: newPhases });
                                        setPhasesInput("");
                                    }
                                }}
                            >
                                <Plus className="h-4 w-4 mr-2" />
                                Add Phase
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </section>

            {/* Block Templates Section */}
            <section className="space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-white">Block Templates</h2>
                        <p className="text-sm text-white/50">Script structure building blocks</p>
                    </div>
                    <div className="flex gap-2">
                        {(!templates || templates.length === 0) && (
                            <Button
                                variant="outline"
                                onClick={handleSeedTemplates}
                            >
                                Seed Defaults
                            </Button>
                        )}
                        <Button
                            onClick={() => {
                                setEditingTemplate(null);
                                setTemplateForm({
                                    name: "",
                                    phase: "OPENING",
                                    defaultWordBudget: 80,
                                    defaultPrompt: "",
                                    orderIndex: templates?.length || 0,
                                    isRequired: true,
                                });
                                setTemplateDialogOpen(true);
                            }}
                            className="bg-purple-600 hover:bg-purple-700"
                        >
                            <Plus className="h-4 w-4 mr-2" /> New Template
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowTemplatesJson(!showTemplatesJson)}
                        >
                            {showTemplatesJson ? <Eye className="h-4 w-4 mr-2" /> : <Code className="h-4 w-4 mr-2" />}
                            {showTemplatesJson ? "UI View" : "JSON View"}
                        </Button>
                    </div>
                </div>

                <div className="space-y-2">
                    {showTemplatesJson ? (
                        <JsonEditor
                            title="All Templates (JSON)"
                            value={templates?.filter(t => t.isActive) || []}
                            readOnly={true}
                            minHeight="300px"
                        />
                    ) : templates?.filter(t => t.isActive).map((template, idx) => (
                        <Card key={template._id} className="bg-white/5 border-white/10">
                            <CardContent className="p-4 flex items-center gap-4">
                                <GripVertical className="h-4 w-4 text-white/30" />
                                <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium text-white">{template.name}</span>
                                        <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-white/50">
                                            {template.phase}
                                        </span>
                                        {template.isRequired && (
                                            <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                                                Required
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-white/40 mt-1 line-clamp-1">
                                        {template.defaultWordBudget} words • {template.defaultPrompt}
                                    </p>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => openEditTemplate(template)}
                                >
                                    <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => deleteTemplate({ templateId: template._id })}
                                    className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </section>

            {/* Schema Dialog */}
            <Dialog open={schemaDialogOpen} onOpenChange={setSchemaDialogOpen}>
                <DialogContent className="bg-zinc-900 border-white/10 max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-white">Create Taxonomy Schema</DialogTitle>
                        <DialogDescription>
                            Define dimensions for classifying knowledge chunks
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div>
                            <Label>Schema Name</Label>
                            <Input
                                value={newSchema.name}
                                onChange={(e) => setNewSchema({ ...newSchema, name: e.target.value })}
                                placeholder="e.g., Atam Protocol v1"
                                className="bg-white/5 border-white/10"
                            />
                        </div>

                        <div>
                            <Label>Description</Label>
                            <Input
                                value={newSchema.description}
                                onChange={(e) => setNewSchema({ ...newSchema, description: e.target.value })}
                                placeholder="Optional description"
                                className="bg-white/5 border-white/10"
                            />
                        </div>

                        <div>
                            <Label>Dimensions</Label>
                            <div className="space-y-3 mt-2">
                                {newSchema.dimensions.map((dim, i) => (
                                    <div key={i} className="p-3 rounded-lg bg-white/5 space-y-2">
                                        <div className="grid grid-cols-2 gap-2">
                                            <Input
                                                value={dim.key}
                                                onChange={(e) => {
                                                    const dims = [...newSchema.dimensions];
                                                    dims[i].key = e.target.value;
                                                    setNewSchema({ ...newSchema, dimensions: dims });
                                                }}
                                                placeholder="Key (e.g., reaction)"
                                                className="bg-white/5 border-white/10"
                                            />
                                            <Input
                                                value={dim.label}
                                                onChange={(e) => {
                                                    const dims = [...newSchema.dimensions];
                                                    dims[i].label = e.target.value;
                                                    setNewSchema({ ...newSchema, dimensions: dims });
                                                }}
                                                placeholder="Label (e.g., Response Pattern)"
                                                className="bg-white/5 border-white/10"
                                            />
                                        </div>
                                        <Input
                                            value={dim.options}
                                            onChange={(e) => {
                                                const dims = [...newSchema.dimensions];
                                                dims[i].options = e.target.value;
                                                setNewSchema({ ...newSchema, dimensions: dims });
                                            }}
                                            placeholder="Options (comma-separated, e.g., FIGHT, FREEZE, FLEE)"
                                            className="bg-white/5 border-white/10"
                                        />
                                    </div>
                                ))}
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setNewSchema({
                                        ...newSchema,
                                        dimensions: [...newSchema.dimensions, { key: "", label: "", options: "", required: true, allowMultiple: false }]
                                    })}
                                >
                                    <Plus className="h-4 w-4 mr-2" /> Add Dimension
                                </Button>
                            </div>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setSchemaDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleCreateSchema} className="bg-purple-600 hover:bg-purple-700">
                            Create Schema
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Template Dialog */}
            <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
                <DialogContent className="bg-zinc-900 border-white/10">
                    <DialogHeader>
                        <DialogTitle className="text-white">
                            {editingTemplate ? "Edit Template" : "Create Block Template"}
                        </DialogTitle>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div>
                            <Label>Name</Label>
                            <Input
                                value={templateForm.name}
                                onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                                placeholder="e.g., The Hook"
                                className="bg-white/5 border-white/10"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label>Phase</Label>
                                <Select
                                    value={templateForm.phase}
                                    onValueChange={(v) => setTemplateForm({ ...templateForm, phase: v })}
                                >
                                    <SelectTrigger className="bg-white/5 border-white/10">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {phases?.map((phase: string) => (
                                            <SelectItem key={phase} value={phase}>
                                                {phase}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label>Word Budget</Label>
                                <Input
                                    type="number"
                                    value={templateForm.defaultWordBudget}
                                    onChange={(e) => setTemplateForm({ ...templateForm, defaultWordBudget: parseInt(e.target.value) })}
                                    className="bg-white/5 border-white/10"
                                />
                            </div>
                        </div>

                        <div>
                            <Label>Default Prompt</Label>
                            <Textarea
                                value={templateForm.defaultPrompt}
                                onChange={(e) => setTemplateForm({ ...templateForm, defaultPrompt: e.target.value })}
                                placeholder="Instructions for AI when generating this block..."
                                className="bg-white/5 border-white/10 min-h-[100px]"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <Switch
                                checked={templateForm.isRequired}
                                onCheckedChange={(v) => setTemplateForm({ ...templateForm, isRequired: v })}
                            />
                            <Label>Required in every script</Label>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setTemplateDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSaveTemplate} className="bg-purple-600 hover:bg-purple-700">
                            <Save className="h-4 w-4 mr-2" /> Save Template
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
