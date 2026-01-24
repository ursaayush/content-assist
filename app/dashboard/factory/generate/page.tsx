"use client";

import { useState } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
    Wand2,
    ChevronRight,
    Check,
    Loader2,
    FileJson,
    Copy,
    Eye,
    Download,
    Search,
    AlertCircle,
    Database,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Id } from "@/convex/_generated/dataModel";

const ARENAS = ["Work", "Home", "Social", "Self"];
const ENERGIES = ["Heavy", "Steady", "Flowing"];
const SOURCES = ["People", "Money", "Time", "Self"];

const PROVIDERS = [
    { value: "openai", label: "OpenAI", models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"] },
    { value: "anthropic", label: "Claude", models: ["claude-3-5-sonnet-20241022", "claude-3-haiku-20240307"] },
    { value: "gemini", label: "Gemini", models: ["gemini-1.5-pro", "gemini-1.5-flash"] },
];

export default function FactoryGeneratePage() {
    // Data
    const schemas = useQuery(api.factory.schemas.listSchemas, { activeOnly: true });
    const templates = useQuery(api.factory.templates.listTemplates, { activeOnly: true });
    const agents = useQuery(api.ai.listAgents);  // Brain agents

    // Actions
    const generateScript = useAction(api.factory.generation.generateScript);
    const generateSidecar = useAction(api.factory.generation.generateSidecar);
    const previewGeneration = useAction(api.factory.generation.previewGeneration);
    const getStrategy = useQuery(api.factory.matrix.getStrategy,
        // Only query when all coordinates selected
        { arena: "", energy: "", source: "" }
    );

    // Step state
    const [step, setStep] = useState(1);

    // Form state
    const [title, setTitle] = useState("");
    const [arena, setArena] = useState("");
    const [energy, setEnergy] = useState("");
    const [source, setSource] = useState("");
    const [selectedSchemaIds, setSelectedSchemaIds] = useState<string[]>([]); // Multi-schema support
    const [selectedTemplates, setSelectedTemplates] = useState<string[]>([]);
    const [provider, setProvider] = useState("openai");
    const [model, setModel] = useState("gpt-4o");
    const [selectedAgentId, setSelectedAgentId] = useState<string>("");  // Brain agent

    // RAG Retrieval Configuration
    const [filterMode, setFilterMode] = useState<string>("require_any");
    const [customFilters, setCustomFilters] = useState<Record<string, string>>({});

    // Live strategy preview
    const strategyPreview = useQuery(
        api.factory.matrix.getStrategy,
        arena && energy && source
            ? { arena, energy, source }
            : "skip"
    );

    // Generation state
    const [generating, setGenerating] = useState(false);
    const [generatedScript, setGeneratedScript] = useState<any>(null);
    const [sidecar, setSidecar] = useState<any>(null);

    // Preview/Audit state
    const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
    const [previewData, setPreviewData] = useState<any>(null);
    const [loadingPreview, setLoadingPreview] = useState(false);

    const handlePreview = async () => {
        if (!title || !arena || !energy || !source || selectedSchemaIds.length === 0 || selectedTemplates.length === 0) {
            return;
        }

        setLoadingPreview(true);
        try {
            const result = await previewGeneration({
                title,
                arena,
                energy,
                source,
                schemaId: selectedSchemaIds[0], // Primary schema for legacy compat
                blockTemplateIds: selectedTemplates,
                agentId: selectedAgentId ? selectedAgentId as Id<"agents"> : undefined,
                provider: selectedAgentId ? undefined : provider,
                model: selectedAgentId ? undefined : model,
            });
            setPreviewData(result);
            setPreviewDialogOpen(true);
        } catch (error) {
            console.error("Preview failed:", error);
        } finally {
            setLoadingPreview(false);
        }
    };

    const handleGenerate = async () => {
        if (!title || !arena || !energy || !source || selectedSchemaIds.length === 0 || selectedTemplates.length === 0) {
            return;
        }

        setGenerating(true);
        try {
            const result = await generateScript({
                title,
                arena,
                energy,
                source,
                schemaId: selectedSchemaIds[0], // Primary schema for legacy compat
                blockTemplateIds: selectedTemplates,
                // If agent selected, pass agentId; otherwise pass manual provider/model
                agentId: selectedAgentId ? selectedAgentId as Id<"agents"> : undefined,
                provider: selectedAgentId ? undefined : provider,
                model: selectedAgentId ? undefined : model,
            });
            setGeneratedScript(result);
            setStep(5); // Go to result step (was 4, now 5)
        } catch (error) {
            console.error("Generation failed:", error);
        } finally {
            setGenerating(false);
        }
    };

    const handleGenerateSidecar = async () => {
        if (!generatedScript?.scriptId) return;

        try {
            const result = await generateSidecar({
                scriptId: generatedScript.scriptId,
            });
            setSidecar(result);
        } catch (error) {
            console.error("Sidecar generation failed:", error);
        }
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
    };

    const downloadSidecar = () => {
        if (!sidecar) return;
        const blob = new Blob([JSON.stringify(sidecar, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${title.replace(/\s+/g, "_")}_sidecar.json`;
        a.click();
    };

    const toggleTemplate = (templateId: string) => {
        setSelectedTemplates(prev =>
            prev.includes(templateId)
                ? prev.filter(id => id !== templateId)
                : [...prev, templateId]
        );
    };

    const currentProviderModels = PROVIDERS.find(p => p.value === provider)?.models || [];

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-white">Generate Script</h1>
                <p className="text-white/60 mt-1">
                    Create a taxonomy-driven transformational script
                </p>
            </div>

            {/* Progress Steps */}
            <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((s) => (
                    <div key={s} className="flex items-center">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${step >= s
                            ? "bg-purple-600 text-white"
                            : "bg-white/10 text-white/40"
                            }`}>
                            {step > s ? <Check className="h-4 w-4" /> : s}
                        </div>
                        {s < 4 && <ChevronRight className="h-4 w-4 text-white/30 mx-2" />}
                    </div>
                ))}
                <span className="ml-4 text-sm text-white/50">
                    {step === 1 && "Select Coordinates"}
                    {step === 2 && "Configure Blocks"}
                    {step === 3 && "Review & Generate"}
                    {step === 4 && "Script Ready"}
                </span>
            </div>

            {/* Step 1: Coordinates */}
            {step === 1 && (
                <Card className="bg-white/5 border-white/10">
                    <CardHeader>
                        <CardTitle className="text-white">Step 1: Select Coordinates</CardTitle>
                        <CardDescription>Choose the Arena, Energy, and Source to lookup strategy</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div>
                            <Label>Script Title</Label>
                            <Input
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g., Work Burnout Recovery"
                                className="bg-white/5 border-white/10 mt-2"
                            />
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <Label>Arena</Label>
                                <div className="grid grid-cols-2 gap-2 mt-2">
                                    {ARENAS.map(a => (
                                        <Button
                                            key={a}
                                            variant={arena === a ? "default" : "outline"}
                                            className={arena === a ? "bg-purple-600" : ""}
                                            onClick={() => setArena(a)}
                                        >
                                            {a}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <Label>Energy</Label>
                                <div className="grid grid-cols-1 gap-2 mt-2">
                                    {ENERGIES.map(e => (
                                        <Button
                                            key={e}
                                            variant={energy === e ? "default" : "outline"}
                                            className={energy === e ? "bg-purple-600" : ""}
                                            onClick={() => setEnergy(e)}
                                        >
                                            {e}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <Label>Source</Label>
                                <div className="grid grid-cols-2 gap-2 mt-2">
                                    {SOURCES.map(s => (
                                        <Button
                                            key={s}
                                            variant={source === s ? "default" : "outline"}
                                            className={source === s ? "bg-purple-600" : ""}
                                            onClick={() => setSource(s)}
                                        >
                                            {s}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Strategy Preview */}
                        {strategyPreview && (
                            <Card className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 border-purple-500/20">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm text-purple-300">Strategy Preview ($0 lookup)</CardTitle>
                                </CardHeader>
                                <CardContent className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="text-white/50">Reaction:</span>
                                        <span className="ml-2 text-white font-medium">{strategyPreview.reaction}</span>
                                    </div>
                                    <div>
                                        <span className="text-white/50">Vector:</span>
                                        <span className="ml-2 text-white font-medium">{strategyPreview.vector}</span>
                                    </div>
                                    <div className="col-span-2">
                                        <span className="text-white/50">Trap:</span>
                                        <span className="ml-2 text-white">&quot;{strategyPreview.trap}&quot;</span>
                                    </div>
                                    <div className="col-span-2">
                                        <span className="text-white/50">Magic Q:</span>
                                        <span className="ml-2 text-white">&quot;{strategyPreview.magicQuestion}&quot;</span>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {!strategyPreview && arena && energy && source && (
                            <Card className="bg-amber-500/10 border-amber-500/20">
                                <CardContent className="p-4 text-amber-300 text-sm">
                                    No strategy found for this combination. Add it in the Matrix page first.
                                </CardContent>
                            </Card>
                        )}

                        <Button
                            onClick={() => setStep(2)}
                            disabled={!title || !arena || !energy || !source || !strategyPreview}
                            className="bg-purple-600 hover:bg-purple-700"
                        >
                            Next: Configure Blocks <ChevronRight className="ml-2 h-4 w-4" />
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* Step 2: Blocks & Schema */}
            {step === 2 && (
                <Card className="bg-white/5 border-white/10">
                    <CardHeader>
                        <CardTitle className="text-white">Step 2: Configure Blocks</CardTitle>
                        <CardDescription>Select taxonomy schema and block templates</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div>
                            <Label>Taxonomy Schemas for RAG Filtering (select one or more)</Label>
                            <div className="space-y-2 mt-2">
                                {schemas?.map(s => (
                                    <div
                                        key={s._id}
                                        className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all ${selectedSchemaIds.includes(s._id)
                                            ? "bg-purple-600/20 border border-purple-500/50"
                                            : "bg-white/5 border border-white/10 hover:border-white/30"
                                            }`}
                                        onClick={() => {
                                            setSelectedSchemaIds(prev =>
                                                prev.includes(s._id)
                                                    ? prev.filter(id => id !== s._id)
                                                    : [...prev, s._id]
                                            );
                                        }}
                                    >
                                        <Checkbox
                                            checked={selectedSchemaIds.includes(s._id)}
                                            onCheckedChange={(checked) => {
                                                setSelectedSchemaIds(prev =>
                                                    checked
                                                        ? [...prev, s._id]
                                                        : prev.filter(id => id !== s._id)
                                                );
                                            }}
                                        />
                                        <div className="flex-1">
                                            <span className="text-white font-medium">{s.name}</span>
                                            <span className="text-white/50 ml-2 text-sm">v{s.version}</span>
                                        </div>
                                        <span className="text-xs text-white/40">{s.dimensions.length} dimensions</span>
                                    </div>
                                ))}
                            </div>
                            {selectedSchemaIds.length > 1 && (
                                <p className="text-xs text-amber-400 mt-2">
                                    Multi-schema: Tags will be merged from all selected schemas for filtering
                                </p>
                            )}
                        </div>

                        <div>
                            <Label>Block Templates</Label>
                            <div className="space-y-2 mt-2">
                                {templates?.map(t => (
                                    <div
                                        key={t._id}
                                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${selectedTemplates.includes(t._id)
                                            ? "bg-purple-500/20 border-purple-500/40"
                                            : "bg-white/5 border-white/10 hover:bg-white/10"
                                            }`}
                                        onClick={() => toggleTemplate(t._id)}
                                    >
                                        <div className="flex items-center gap-3">
                                            <Checkbox
                                                checked={selectedTemplates.includes(t._id)}
                                                className="data-[state=checked]:bg-purple-600"
                                            />
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium text-white">{t.name}</span>
                                                    <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-white/50">
                                                        {t.defaultWordBudget} words
                                                    </span>
                                                    {t.isRequired && (
                                                        <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                                                            Required
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-white/50 mt-1 line-clamp-1">{t.defaultPrompt}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex gap-4">
                            <Button variant="outline" onClick={() => setStep(1)}>
                                Back
                            </Button>
                            <Button
                                onClick={() => setStep(3)}
                                disabled={selectedSchemaIds.length === 0 || selectedTemplates.length === 0}
                                className="bg-purple-600 hover:bg-purple-700"
                            >
                                Next: Review <ChevronRight className="ml-2 h-4 w-4" />
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Step 3: Review & Generate */}
            {step === 3 && (
                <Card className="bg-white/5 border-white/10">
                    <CardHeader>
                        <CardTitle className="text-white">Step 3: Review & Generate</CardTitle>
                        <CardDescription>Confirm settings and generate your script</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {/* Summary */}
                        <div className="grid grid-cols-2 gap-4">
                            <Card className="bg-white/5 border-white/10">
                                <CardContent className="p-4">
                                    <div className="text-sm text-white/50">Coordinates</div>
                                    <div className="text-white font-medium mt-1">
                                        {arena} × {energy} × {source}
                                    </div>
                                </CardContent>
                            </Card>
                            <Card className="bg-white/5 border-white/10">
                                <CardContent className="p-4">
                                    <div className="text-sm text-white/50">Total Word Budget</div>
                                    <div className="text-white font-medium mt-1">
                                        ~{templates?.filter(t => selectedTemplates.includes(t._id))
                                            .reduce((sum, t) => sum + t.defaultWordBudget, 0)} words
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Agent Selection (Brain integration) */}
                        <div className="p-4 rounded-lg bg-gradient-to-br from-blue-500/10 to-purple-500/10 border border-blue-500/20">
                            <Label className="text-blue-300">🧠 Brain Agent (Optional)</Label>
                            <p className="text-xs text-white/50 mt-1 mb-3">
                                Select a Brain agent to use its personality and AI settings
                            </p>
                            <Select value={selectedAgentId || "none"} onValueChange={(v) => setSelectedAgentId(v === "none" ? "" : v)}>
                                <SelectTrigger className="bg-white/5 border-white/10">
                                    <SelectValue placeholder="None - Use manual settings" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">None - Use manual settings</SelectItem>
                                    {agents?.map(a => (
                                        <SelectItem key={a._id} value={a._id}>
                                            {a.name} ({a.provider || 'gemini'} / {a.providerModel || a.model})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Model Selection (only if no agent) */}
                        {!selectedAgentId && (
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label>AI Provider</Label>
                                    <Select value={provider} onValueChange={(v) => {
                                        setProvider(v);
                                        setModel(PROVIDERS.find(p => p.value === v)?.models[0] || "");
                                    }}>
                                        <SelectTrigger className="bg-white/5 border-white/10 mt-2">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {PROVIDERS.map(p => (
                                                <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Model</Label>
                                    <Select value={model} onValueChange={setModel}>
                                        <SelectTrigger className="bg-white/5 border-white/10 mt-2">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {currentProviderModels.map(m => (
                                                <SelectItem key={m} value={m}>{m}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        )}

                        {/* RAG Retrieval Configuration */}
                        <div className="p-4 bg-gradient-to-r from-amber-500/10 to-orange-500/5 border border-amber-500/20 rounded-lg space-y-4">
                            <div>
                                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                                    <Database className="h-4 w-4 text-amber-400" />
                                    RAG Retrieval Configuration
                                </h3>
                                <p className="text-xs text-white/50 mt-1">
                                    Control how knowledge chunks are filtered from your database
                                </p>
                            </div>

                            <div>
                                <Label>Filter Mode</Label>
                                <Select value={filterMode} onValueChange={setFilterMode}>
                                    <SelectTrigger className="bg-white/5 border-white/10 mt-2">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="require_any">
                                            Require Any Match (Recommended)
                                        </SelectItem>
                                        <SelectItem value="require_all">
                                            Require All Matches (Strict)
                                        </SelectItem>
                                        <SelectItem value="boost_only">
                                            Boost Only (Permissive)
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                <p className="text-xs text-white/40 mt-2">
                                    {filterMode === "require_any" && "Chunks must have at least ONE matching tag. Prevents bloat from untagged chunks."}
                                    {filterMode === "require_all" && "Chunks must match ALL filter dimensions. Very strict, may return few results."}
                                    {filterMode === "boost_only" && "Include all tagged chunks, boost matches higher. Most permissive."}
                                </p>
                            </div>

                            <div className="text-xs text-white/50 bg-black/20 p-2 rounded">
                                <strong>Filters applied:</strong> reaction={strategyPreview?.reaction || "—"}, energy={energy || "—"}
                            </div>
                        </div>

                        <div className="flex gap-4">
                            <Button variant="outline" onClick={() => setStep(2)}>
                                Back
                            </Button>
                            <Button
                                onClick={async () => {
                                    setLoadingPreview(true);
                                    try {
                                        const result = await previewGeneration({
                                            title,
                                            arena,
                                            energy,
                                            source,
                                            schemaId: selectedSchemaIds[0], // Primary schema for legacy compat
                                            blockTemplateIds: selectedTemplates,
                                            agentId: selectedAgentId ? selectedAgentId as Id<"agents"> : undefined,
                                            provider: selectedAgentId ? undefined : provider,
                                            model: selectedAgentId ? undefined : model,
                                            filterMode,
                                        });
                                        setPreviewData(result);
                                        setStep(4);
                                    } catch (error) {
                                        console.error("Preview failed:", error);
                                    } finally {
                                        setLoadingPreview(false);
                                    }
                                }}
                                disabled={loadingPreview}
                                className="bg-purple-600 hover:bg-purple-700"
                            >
                                {loadingPreview ? (
                                    <>
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        Loading Preview...
                                    </>
                                ) : (
                                    <>
                                        <Search className="h-4 w-4 mr-2" />
                                        Review & Generate
                                    </>
                                )}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Step 4: Audit Preview */}
            {step === 4 && previewData && (
                <Card className="bg-white/5 border-white/10">
                    <CardHeader>
                        <CardTitle className="text-white flex items-center gap-2">
                            <Search className="h-5 w-5 text-amber-400" />
                            Audit: Review Before Generation
                        </CardTitle>
                        <CardDescription>
                            Review the exact prompt, strategy, and context that will be sent to the AI
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="p-4 bg-white/5 rounded-lg">
                            <h3 className="text-sm font-semibold text-white mb-2">AI Configuration</h3>
                            <div className="grid grid-cols-3 gap-4 text-sm">
                                <div>
                                    <span className="text-white/50">Provider:</span>
                                    <span className="ml-2 text-white">{previewData.agentConfig.provider}</span>
                                </div>
                                <div>
                                    <span className="text-white/50">Model:</span>
                                    <span className="ml-2 text-white">{previewData.agentConfig.model}</span>
                                </div>
                                <div>
                                    <span className="text-white/50">Est. Cost:</span>
                                    <span className="ml-2 text-green-400">{previewData.estimatedCost.formattedCost}</span>
                                </div>
                            </div>
                            {previewData.agentConfig.name && (
                                <p className="mt-2 text-xs text-purple-400">Using Brain Agent: {previewData.agentConfig.name}</p>
                            )}
                        </div>

                        {previewData.strategy && (
                            <div className="p-4 bg-white/5 rounded-lg">
                                <h3 className="text-sm font-semibold text-white mb-2">Strategy (from Diagnostic Matrix)</h3>
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                    <div><span className="text-white/50">Trap:</span> <span className="text-white">"{previewData.strategy.trap}"</span></div>
                                    <div><span className="text-white/50">Reaction:</span> <span className="text-white">{previewData.strategy.reaction}</span></div>
                                    <div><span className="text-white/50">Vector:</span> <span className="text-white">{previewData.strategy.vector}</span></div>
                                    <div><span className="text-white/50">Target Identity:</span> <span className="text-white">{previewData.strategy.targetIdentity}</span></div>
                                    <div className="col-span-2"><span className="text-white/50">Magic Question:</span> <span className="text-white">"{previewData.strategy.magicQuestion}"</span></div>
                                </div>
                            </div>
                        )}

                        <div className="p-4 bg-white/5 rounded-lg">
                            <h3 className="text-sm font-semibold text-white mb-2">Block Templates ({previewData.templates.length})</h3>
                            <div className="space-y-2">
                                {previewData.templates.map((t: any) => (
                                    <div key={t.id} className="flex justify-between text-sm">
                                        <span className="text-white">{t.name}</span>
                                        <span className="text-white/50">{t.wordBudget} words</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="p-4 bg-white/5 rounded-lg">
                            <h3 className="text-sm font-semibold text-white mb-2">RAG Context ({previewData.ragContext.length} chunks)</h3>
                            {previewData.ragContext.length > 0 ? (
                                <div className="max-h-40 overflow-y-auto space-y-2">
                                    {previewData.ragContext.map((c: any, i: number) => (
                                        <div key={i} className="text-xs p-2 bg-black/30 rounded">
                                            <p className="text-white/70 line-clamp-2">{c.text}</p>
                                            <span className="text-purple-400">Score: {c.score.toFixed(3)}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-white/50">No RAG context will be injected.</p>
                            )}
                        </div>

                        <div className="p-4 bg-black/40 rounded-lg">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="text-sm font-semibold text-white">Exact Prompt to AI</h3>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => navigator.clipboard.writeText(previewData.fullPrompt)}
                                >
                                    <Copy className="h-4 w-4 mr-1" />
                                    Copy
                                </Button>
                            </div>
                            <div className="bg-black/60 rounded p-3 max-h-64 overflow-y-auto">
                                <pre className="text-xs text-white/80 font-mono whitespace-pre-wrap break-words">{previewData.fullPrompt}</pre>
                            </div>
                        </div>

                        <div className="flex justify-between text-sm text-white/50">
                            <span>Est. Input Tokens: {previewData.estimatedCost.inputTokens.toLocaleString()}</span>
                            <span>Est. Output Tokens: {previewData.estimatedCost.outputTokens.toLocaleString()}</span>
                        </div>

                        <div className="flex gap-4">
                            <Button variant="outline" onClick={() => setStep(3)}>
                                Back
                            </Button>
                            <Button
                                onClick={handleGenerate}
                                disabled={generating}
                                className="bg-purple-600 hover:bg-purple-700"
                            >
                                {generating ? (
                                    <>
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <Wand2 className="h-4 w-4 mr-2" />
                                        Confirm & Generate
                                    </>
                                )}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Step 5: Result */}
            {step === 5 && generatedScript && (
                <div className="space-y-6">
                    <Card className="bg-gradient-to-br from-green-500/10 to-emerald-500/5 border-green-500/20">
                        <CardHeader>
                            <CardTitle className="text-white flex items-center gap-2">
                                <Check className="h-5 w-5 text-green-400" />
                                Script Generated!
                            </CardTitle>
                            <CardDescription>{title}</CardDescription>
                        </CardHeader>
                    </Card>

                    {/* Script Content */}
                    <Card className="bg-white/5 border-white/10">
                        <CardHeader className="flex-row items-center justify-between">
                            <CardTitle className="text-white">Script</CardTitle>
                            <div className="flex gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => copyToClipboard(generatedScript.content)}
                                >
                                    <Copy className="h-4 w-4 mr-2" />
                                    Copy
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="prose prose-invert max-w-none">
                                <pre className="whitespace-pre-wrap text-sm text-white/80 bg-black/30 p-4 rounded-lg">
                                    {generatedScript.content}
                                </pre>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Blocks */}
                    <Card className="bg-white/5 border-white/10">
                        <CardHeader>
                            <CardTitle className="text-white">Blocks</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-2">
                                {generatedScript.blocks?.map((block: any, i: number) => (
                                    <div key={i} className="p-3 rounded-lg bg-white/5 flex items-center justify-between">
                                        <span className="font-medium text-white">{block.name}</span>
                                        <span className="text-sm text-white/50">{block.wordCount} words</span>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Sidecar */}
                    <Card className="bg-white/5 border-white/10">
                        <CardHeader className="flex-row items-center justify-between">
                            <CardTitle className="text-white flex items-center gap-2">
                                <FileJson className="h-5 w-5 text-blue-400" />
                                Sidecar JSON
                            </CardTitle>
                            {!sidecar ? (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleGenerateSidecar}
                                >
                                    Generate Sidecar
                                </Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={downloadSidecar}
                                >
                                    <Download className="h-4 w-4 mr-2" />
                                    Download
                                </Button>
                            )}
                        </CardHeader>
                        {sidecar && (
                            <CardContent>
                                <pre className="text-xs text-white/60 bg-black/30 p-4 rounded-lg overflow-auto max-h-64">
                                    {JSON.stringify(sidecar, null, 2)}
                                </pre>
                            </CardContent>
                        )}
                    </Card>

                    {/* Actions */}
                    <div className="flex gap-4">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setStep(1);
                                setTitle("");
                                setArena("");
                                setEnergy("");
                                setSource("");
                                setGeneratedScript(null);
                                setSidecar(null);
                            }}
                        >
                            Generate Another
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
