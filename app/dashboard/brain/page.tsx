"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Upload, FileText, Check, Plus, Trash2, X, Settings2, Database, Save, BrainCircuit, Search, Eye, Sparkles } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";

export default function BrainPage() {
    // Queries
    const files = useQuery(api.ai.listFiles) || [];
    const agents = useQuery(api.ai.listAgents) || [];
    const vectorStats = useQuery(api.vectors.getVectorStats);
    const globalConfig = useQuery(api.config.getSystemConfig, { key: "global_prompt" });

    // Actions/Mutations
    const generateUploadUrl = useMutation(api.files.generateUploadUrl);
    const processUploadedFile = useAction(api.ai_actions.processUploadedFile);
    const startIngestion = useMutation(api.files.startIngestion);
    const saveFileRef = useMutation(api.files.saveFileRecord);
    const createAgentRef = useMutation(api.ai.createAgent);
    const updateAgentRef = useMutation(api.ai.updateAgent);
    const deleteAgentRef = useMutation(api.ai.deleteAgent);
    const deleteFileRef = useMutation(api.files.deleteFile);
    const setSystemConfig = useMutation(api.config.setSystemConfig);
    const searchVectorsAction = useAction(api.ai_actions.searchVectors);

    // State
    const [isUploading, setIsUploading] = useState(false);
    const [isIngesting, setIsIngesting] = useState(false);
    const [ingestingFileId, setIngestingFileId] = useState<string | null>(null);

    // Vectorize Dialog State
    const [vectorizeDialogOpen, setVectorizeDialogOpen] = useState(false);
    const [selectedFileForIngest, setSelectedFileForIngest] = useState<string | null>(null);
    const [modelList, setModelList] = useState<{ generation: string[], embedding: string[] }>({ generation: [], embedding: [] });
    const [selectedExtractionModel, setSelectedExtractionModel] = useState("gemini-1.5-flash-8b");
    const [selectedEmbeddingModel, setSelectedEmbeddingModel] = useState("text-embedding-004");
    const listAvailableModels = useAction(api.ai_actions.listAvailableModels);

    // New Agent State
    const [newAgentName, setNewAgentName] = useState("");
    const [newAgentRole, setNewAgentRole] = useState("");
    const [newAgentPrompt, setNewAgentPrompt] = useState("");
    const [newAgentModel, setNewAgentModel] = useState("gemini-1.5-flash-8b");
    const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);

    // Edit Agent State
    const [editingAgentId, setEditingAgentId] = useState<string | null>(null);

    // Global Prompt State
    const [globalPrompt, setGlobalPrompt] = useState("");
    const [isSavingGlobal, setIsSavingGlobal] = useState(false);

    // Inspector State
    const [inspectingFile, setInspectingFile] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    // Vector Chunks for Inspector
    const fileChunks = useQuery(api.vectors.getChunksByFile, inspectingFile ? { fileId: inspectingFile._id } : "skip");

    // Fetch Models on Mount
    useEffect(() => {
        listAvailableModels().then(res => {
            if (res) {
                // @ts-ignore
                setModelList(res as any);
            }
        });
    }, [listAvailableModels]);

    // Sync Global Prompt
    useEffect(() => {
        if (globalConfig) setGlobalPrompt(globalConfig.value);
    }, [globalConfig]);

    // ONE: Handle File Upload
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.length) return;
        setIsUploading(true);
        const filesToUpload = Array.from(e.target.files);

        try {
            // Process sequentially to avoid browser overload, or Promise.all if we prefer parallel
            for (const file of filesToUpload) {
                const postUrl = await generateUploadUrl();
                const result = await fetch(postUrl, {
                    method: "POST",
                    headers: { "Content-Type": file.type },
                    body: file,
                });
                const { storageId } = await result.json();

                // Process with Gemini
                const uploadResult = await processUploadedFile({
                    storageId: storageId as Id<"_storage">,
                    fileName: file.name,
                    mimeType: file.type,
                });

                // Save DB Record
                await saveFileRef({
                    name: file.name,
                    storageId: storageId,
                    mime_type: file.type,
                    size: file.size,
                    gemini_uri: uploadResult.gemini_uri,
                });
            }

            toast.success(`${filesToUpload.length} File(s) Uploaded. Ready to Ingest.`);
        } catch (error) {
            console.error(error);
            toast.error("Upload failed");
        } finally {
            setIsUploading(false);
            // Reset input
            e.target.value = "";
        }
    };

    // TWO: Ingest File Trigger
    const openVectorizeDialog = (fileId: string) => {
        setSelectedFileForIngest(fileId);
        setVectorizeDialogOpen(true);
    };

    const handleStartIngestion = async () => {
        if (!selectedFileForIngest) return;
        setIsIngesting(true);
        try {
            await startIngestion({
                fileId: selectedFileForIngest as Id<"files">,
                embeddingModel: selectedEmbeddingModel,
                extractionModel: selectedExtractionModel
            });
            toast.success("Background Ingestion Started 🚀");
            setVectorizeDialogOpen(false);
        } catch (e: any) {
            toast.error("Ingestion failed: " + e.message);
        } finally {
            setIsIngesting(false);
        }
    };

    // THREE: Create Agent
    const handleCreateAgent = async () => {
        if (!newAgentName || !newAgentPrompt) return toast.error("Name and Prompt required");
        try {
            await createAgentRef({
                name: newAgentName,
                role: newAgentRole || "specialist",
                model: newAgentModel,
                system_prompt: newAgentPrompt,
                file_ids: selectedFileIds as Id<"files">[]
            });
            toast.success("Agent Created");
            resetAgentForm();
        } catch (e) {
            toast.error("Failed to create agent");
        }
    };

    // THREE-B: Update Agent
    const handleUpdateAgent = async () => {
        if (!editingAgentId || !newAgentName || !newAgentPrompt) return;
        try {
            await updateAgentRef({
                id: editingAgentId as Id<"agents">,
                name: newAgentName,
                role: newAgentRole || "specialist",
                model: newAgentModel,
                system_prompt: newAgentPrompt,
                file_ids: selectedFileIds as Id<"files">[]
            });
            toast.success("Agent Updated");
            resetAgentForm();
        } catch (e) {
            toast.error("Failed to update agent");
        }
    };

    const handleEditClick = (agent: any) => {
        setEditingAgentId(agent._id);
        setNewAgentName(agent.name);
        setNewAgentRole(agent.role);
        setNewAgentPrompt(agent.system_prompt);
        setNewAgentModel(agent.model || "gemini-1.5-flash-8b");
        setSelectedFileIds(agent.file_ids || []);
    };

    const resetAgentForm = () => {
        setEditingAgentId(null);
        setNewAgentName("");
        setNewAgentRole("");
        setNewAgentPrompt("");
        setNewAgentModel("gemini-1.5-flash-8b");
        setSelectedFileIds([]);
    };

    // FOUR: Save Global Prompt
    const handleSaveGlobalPrompt = async () => {
        setIsSavingGlobal(true);
        try {
            await setSystemConfig({ key: "global_prompt", value: globalPrompt });
            toast.success("Master Directive Saved");
        } catch (e) {
            toast.error("Failed to save directive");
        } finally {
            setIsSavingGlobal(false);
        }
    };

    // FIVE: Vector Search (Test)
    const handleVectorSearch = async () => {
        if (!searchQuery) return;
        setIsSearching(true);
        try {
            const results = await searchVectorsAction({ query: searchQuery, limit: 5 });
            setSearchResults(results);
        } catch (e: any) {
            toast.error("Search failed: " + e.message);
        } finally {
            setIsSearching(false);
        }
    };

    const toggleFileSelection = (fileId: string) => {
        setSelectedFileIds(prev =>
            prev.includes(fileId) ? prev.filter(id => id !== fileId) : [...prev, fileId]
        );
    };

    return (
        <div className="h-full flex flex-col space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text">The Brain</h1>
                    <p className="text-muted-foreground/80 mt-1">Manage Knowledge, Agents, and Core Directives</p>
                </div>
            </div>

            <Tabs defaultValue="knowledge" className="flex-1 flex flex-col">
                <TabsList className="w-fit bg-secondary/50">
                    <TabsTrigger value="knowledge">Knowledge Base</TabsTrigger>
                    <TabsTrigger value="agents">Agent Roster</TabsTrigger>
                    <TabsTrigger value="directives">Master Directive</TabsTrigger>
                </TabsList>

                {/* TAB 1: KNOWLEDGE */}
                <TabsContent value="knowledge" className="flex-1 mt-6">
                    <div className="flex flex-col gap-6 h-full">
                        {/* Status Bar */}
                        <div className="flex gap-4">
                            <Card variant="glow" className="flex-1">
                                <CardContent className="p-5 flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/30 to-violet-500/20 flex items-center justify-center shadow-lg shadow-primary/20">
                                            <Database className="w-6 h-6 text-primary" />
                                        </div>
                                        <div>
                                            <div className="text-sm font-bold uppercase text-primary tracking-wider">Vector Database</div>
                                            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                Active • Ready for RAG
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-3xl font-mono text-primary font-bold">
                                        {vectorStats?.totalChunks || 0} <span className="text-sm text-muted-foreground font-sans font-normal">vectors</span>
                                    </div>
                                </CardContent>
                            </Card>

                            <label className="cursor-pointer">
                                <Card className="bg-card border-dashed border-muted-foreground/30 hover:border-primary/50 hover:bg-secondary/50 transition-colors h-full flex items-center px-8">
                                    <div className="flex items-center gap-3">
                                        {isUploading ? <Loader2 className="w-5 h-5 animate-spin text-primary" /> : <Upload className="w-5 h-5 text-muted-foreground" />}
                                        <span className="text-sm font-medium">Upload PDF Source</span>
                                    </div>
                                    <Input type="file" className="hidden" accept=".pdf,.txt,.md" multiple onChange={handleFileUpload} disabled={isUploading} />
                                </Card>
                            </label>
                        </div>

                        {/* Files List */}
                        <div className="space-y-1">
                            {files.map((file: any) => (
                                <div
                                    key={file._id}
                                    className="group flex items-center gap-4 px-4 py-3 rounded-lg hover:bg-secondary/40 transition-all duration-150"
                                >
                                    {/* Icon */}
                                    <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                                        <FileText className="w-4 h-4" />
                                    </div>

                                    {/* Name */}
                                    <div className="flex-1 min-w-0">
                                        <span className="font-medium text-sm text-foreground truncate block">
                                            {file.name}
                                        </span>
                                        <span className="text-[11px] text-muted-foreground">
                                            {(file.size / 1024).toFixed(0)} KB
                                        </span>
                                    </div>

                                    {/* Status */}
                                    <div className="shrink-0">
                                        {file.ingestionStatus === "completed" ? (
                                            <Badge className="text-[10px] px-2.5 bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                                                {file.chunkCount || 0} vectors
                                            </Badge>
                                        ) : (
                                            <Badge variant="secondary" className="text-[10px] px-2.5">
                                                Not vectorized
                                            </Badge>
                                        )}
                                    </div>

                                    {/* Actions */}
                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                        {file.ingestionStatus === "completed" ? (
                                            <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-foreground" onClick={() => setInspectingFile(file)}>
                                                <Eye className="w-3.5 h-3.5" />
                                            </Button>
                                        ) : (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-7 text-[11px] gap-1.5"
                                                onClick={() => openVectorizeDialog(file._id)}
                                                disabled={isIngesting && selectedFileForIngest === file._id}
                                            >
                                                {isIngesting && selectedFileForIngest === file._id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Database className="w-3 h-3" />}
                                                Vectorize
                                            </Button>
                                        )}
                                        <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => deleteFileRef({ id: file._id })}>
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                            {files.length === 0 && (
                                <div className="text-center py-12 text-muted-foreground text-sm">
                                    No files uploaded yet. Drop a PDF above to get started.
                                </div>
                            )}
                        </div>
                    </div>
                </TabsContent>

                {/* TAB 2: AGENTS */}
                <TabsContent value="agents" className="flex-1 mt-6">
                    <div className="flex flex-col-reverse lg:flex-row gap-8">
                        {/* Left: Roster Grid */}
                        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-5 auto-rows-min">
                            {agents.map((agent: any) => (
                                <Card key={agent._id} variant="glass" hover="glow" className="relative flex flex-col group">
                                    <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                        <Button size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground hover:text-primary" onClick={() => handleEditClick(agent)}>
                                            <Settings2 className="w-3.5 h-3.5" />
                                        </Button>
                                        <Button size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => deleteAgentRef({ id: agent._id })}>
                                            <X className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>
                                    <CardHeader className="pb-2">
                                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-3">
                                            {agent.file_ids?.length > 0 ? <Database className="w-5 h-5" /> : <Settings2 className="w-5 h-5" />}
                                        </div>
                                        <CardTitle className="text-base">{agent.name}</CardTitle>
                                        <CardDescription>{agent.role}</CardDescription>
                                    </CardHeader>
                                    <CardContent className="flex-1 text-xs text-muted-foreground italic leading-relaxed line-clamp-3">
                                        "{agent.system_prompt}"
                                    </CardContent>
                                    <CardFooter className="pt-0 pb-4 px-6 gap-2">
                                        {agent.file_ids && agent.file_ids.length > 0 && (
                                            <Badge variant="secondary" className="text-[10px] gap-1">
                                                <Database className="w-3 h-3" /> {agent.file_ids.length} Sources
                                            </Badge>
                                        )}
                                        <Badge variant="outline" className="text-[10px]">{agent.model || "Flash 8b"}</Badge>
                                    </CardFooter>
                                </Card>
                            ))}
                            {/* Empty state if no agents */}
                            {agents.length === 0 && (
                                <div className="col-span-full py-12 text-center text-muted-foreground italic bg-secondary/20 rounded-xl border border-dashed">
                                    No agents yet. Recruit one on the right.
                                </div>
                            )}
                        </div>

                        {/* Right: Creator Panel */}
                        <Card variant="elevated" className="w-full lg:w-[420px] h-fit border-primary/20 sticky top-6">
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <CardTitle className="flex items-center gap-2">
                                        {editingAgentId ? <Settings2 className="w-5 h-5 text-primary" /> : <Plus className="w-5 h-5 text-primary" />}
                                        {editingAgentId ? "Edit Agent" : "Recruit Agent"}
                                    </CardTitle>
                                    {editingAgentId && (
                                        <Button variant="ghost" size="sm" onClick={resetAgentForm} className="h-6 text-xs text-muted-foreground">Cancel</Button>
                                    )}
                                </div>
                                <CardDescription>
                                    {editingAgentId ? "Update persona or attached knowledge." : "Configure a new specialist persona."}
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Agent Identity</Label>
                                    <Input
                                        placeholder="Name (e.g. The Analyst)"
                                        value={newAgentName}
                                        onChange={e => setNewAgentName(e.target.value)}
                                    />
                                    <Input
                                        placeholder="Role (e.g. Logical Auditor)"
                                        value={newAgentRole}
                                        onChange={e => setNewAgentRole(e.target.value)}
                                    />
                                    {/* Model Selector */}
                                    <Select value={newAgentModel} onValueChange={setNewAgentModel}>
                                        <SelectTrigger className="w-full text-xs h-8">
                                            <SelectValue placeholder="Select Intelligence Model" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {modelList.generation.map(m => (
                                                <SelectItem key={m} value={m}>{m}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>System Prompt (Persona)</Label>
                                    <Textarea
                                        className="h-32 text-xs font-mono"
                                        placeholder="You are an expert in..."
                                        value={newAgentPrompt}
                                        onChange={e => setNewAgentPrompt(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Attached Knowledge (RAG)</Label>
                                    <ScrollArea className="h-48 border rounded-md bg-secondary/20 p-2">
                                        <div className="grid grid-cols-2 gap-2">
                                            {files.map((file: any) => {
                                                const isSelected = selectedFileIds.includes(file._id);
                                                const isReady = file.ingestionStatus === "completed";

                                                return (
                                                    <div
                                                        key={file._id}
                                                        onClick={() => toggleFileSelection(file._id)}
                                                        className={`
                                                            cursor-pointer relative p-3 rounded-lg border transition-all flex flex-col gap-1.5
                                                            ${isSelected
                                                                ? "bg-primary/10 border-primary shadow-[0_0_10px_rgba(139,92,246,0.2)]"
                                                                : "bg-background border-border hover:border-primary/30"
                                                            }
                                                        `}
                                                    >
                                                        <div className="flex items-start justify-between gap-2">
                                                            <FileText className={`w-4 h-4 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                                                            <div
                                                                className={`w-2 h-2 rounded-full shrink-0 ${isReady ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]" : "bg-neutral-600"}`}
                                                                title={isReady ? "Vectorized & Ready" : "Not Ingested"}
                                                            />
                                                        </div>
                                                        <div className="text-[10px] font-medium leading-tight line-clamp-2" title={file.name}>
                                                            {file.name}
                                                        </div>
                                                        {isSelected && (
                                                            <div className="absolute inset-0 border-2 border-primary rounded-lg pointer-events-none" />
                                                        )}
                                                    </div>
                                                );
                                            })}
                                            {files.length === 0 && <span className="col-span-2 text-xs text-muted-foreground text-center py-4">No files uploaded yet.</span>}
                                        </div>
                                    </ScrollArea>
                                </div>
                                {editingAgentId ? (
                                    <Button className="w-full" onClick={handleUpdateAgent}>Update Agent</Button>
                                ) : (
                                    <Button className="w-full" onClick={handleCreateAgent}>Create Agent</Button>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* TAB 3: DIRECTIVES */}
                <TabsContent value="directives" className="flex-1 mt-6">
                    <Card className="bg-card border-primary/20 max-w-4xl mx-auto">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <BrainCircuit className="w-5 h-5 text-primary" />
                                Master Directive
                            </CardTitle>
                            <CardDescription>
                                This prompt is injected into EVERY agent as the base truth.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Textarea
                                className="min-h-[400px] font-mono text-sm leading-relaxed"
                                placeholder="// Example: We are Architects, not Therapists..."
                                value={globalPrompt}
                                onChange={(e) => setGlobalPrompt(e.target.value)}
                            />
                            <div className="flex justify-end">
                                <Button
                                    onClick={handleSaveGlobalPrompt}
                                    disabled={isSavingGlobal}
                                    variant="secondary"
                                >
                                    {isSavingGlobal ? <Loader2 className="animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                                    Save Master Directive
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* VECTORIZE DIALOG */}
            <Dialog open={vectorizeDialogOpen} onOpenChange={setVectorizeDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Ingestion Config</DialogTitle>
                        <DialogDescription>Select models for parsing and embedding logic.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>Extraction Model (Parsing)</Label>
                            <Select value={selectedExtractionModel} onValueChange={setSelectedExtractionModel}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select Parsing Model" />
                                </SelectTrigger>
                                <SelectContent>
                                    {modelList.generation.map(m => (
                                        <SelectItem key={m} value={m}>{m}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">Used to read and understand the PDF.</p>
                        </div>
                        <div className="space-y-2">
                            <Label>Embedding Model (Vectors)</Label>
                            <Select value={selectedEmbeddingModel} onValueChange={setSelectedEmbeddingModel}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select Embedding Model" />
                                </SelectTrigger>
                                <SelectContent>
                                    {modelList.embedding.map(m => (
                                        <SelectItem key={m} value={m}>{m}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">Used to store knowledge in the Vector DB.</p>
                        </div>
                        <div className="flex justify-end gap-2 pt-4">
                            <Button variant="ghost" onClick={() => setVectorizeDialogOpen(false)}>Cancel</Button>
                            <Button onClick={handleStartIngestion} disabled={isIngesting}>
                                {isIngesting ? <Loader2 className="mr-2 animate-spin" /> : <Sparkles className="mr-2 w-4 h-4" />}
                                Start Ingestion
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* INSPECT DIALOG */}
            <Dialog open={!!inspectingFile} onOpenChange={(o) => !o && setInspectingFile(null)}>
                <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Database className="w-5 h-5 text-primary" />
                            Vector Inspector
                        </DialogTitle>
                        <DialogDescription>
                            Analyzing <span className="font-bold text-foreground">{inspectingFile?.name}</span>
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex-1 overflow-hidden flex flex-col gap-6 py-4">
                        {/* Vector Stats */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-4 rounded-lg bg-secondary/50 border">
                                <div className="text-xs text-muted-foreground uppercase font-bold">Total Vectors</div>
                                <div className="text-2xl font-mono text-primary">{inspectingFile?.chunkCount || 0}</div>
                            </div>
                            <div className="p-4 rounded-lg bg-secondary/50 border">
                                <div className="text-xs text-muted-foreground uppercase font-bold">Ingestion Date</div>
                                <div className="text-sm font-mono mt-1">
                                    {inspectingFile && new Date(inspectingFile._creationTime).toLocaleDateString()}
                                </div>
                            </div>
                        </div>

                        {/* Search Playground */}
                        <div className="space-y-2">
                            <Label className="uppercase text-xs font-bold text-muted-foreground">Test Semantic Search</Label>
                            <div className="flex gap-2">
                                <Input
                                    placeholder="Query this document... (e.g. 'What is the main strategy?')"
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    onKeyDown={e => e.key === "Enter" && handleVectorSearch()}
                                />
                                <Button onClick={handleVectorSearch} disabled={isSearching}>
                                    {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                                </Button>
                            </div>
                            {/* Search Results */}
                            {searchResults.length > 0 && (
                                <ScrollArea className="h-40 border rounded-md p-2 bg-primary/5">
                                    <div className="space-y-3">
                                        {searchResults.map((r, i) => (
                                            <div key={i} className="text-xs space-y-1 pb-2 border-b border-primary/10 last:border-0">
                                                <div className="flex justify-between font-bold text-primary">
                                                    <span>Chunk Match #{i + 1}</span>
                                                    <span>Score: {r.score?.toFixed(4)}</span>
                                                </div>
                                                <p className="opacity-80 line-clamp-2 italic">"{r.text}"</p>
                                            </div>
                                        ))}
                                    </div>
                                </ScrollArea>
                            )}
                        </div>

                        {/* Raw Chunks */}
                        <div className="flex-1 overflow-hidden flex flex-col">
                            <Label className="uppercase text-xs font-bold text-muted-foreground mb-2">Raw Chunk Sample (Top 50)</Label>
                            <ScrollArea className="flex-1 border rounded-lg bg-background">
                                <div className="p-4 space-y-2">
                                    {fileChunks?.map((chunk: any, i: number) => (
                                        <div key={chunk._id} className="flex gap-3 text-xs p-2 hover:bg-secondary/50 rounded">
                                            <span className="font-mono text-muted-foreground w-8 shrink-0">#{i + 1}</span>
                                            <p className="flex-1 opacity-90">{chunk.text}</p>
                                        </div>
                                    ))}
                                    {!fileChunks && <div className="p-4 text-center text-muted-foreground">Loading chunks...</div>}
                                </div>
                            </ScrollArea>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
