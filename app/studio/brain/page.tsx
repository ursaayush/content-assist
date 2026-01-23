"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Upload, BrainCircuit, FileText, Check, Plus, Edit, Trash2, X, Sparkles, Search, Database, Settings2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Doc, Id } from "../../../convex/_generated/dataModel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";

export default function BrainConfigPage() {
    const router = useRouter();

    // Local State
    const [agentName, setAgentName] = useState("");
    const [agentRole, setAgentRole] = useState("diagnostics");
    const [agentModel, setAgentModel] = useState("");
    const [availableModels, setAvailableModels] = useState<string[]>([]);
    const [systemPrompt, setSystemPrompt] = useState("");
    const [selectedFiles, setSelectedFiles] = useState<string[]>([]);

    // Ingestion Config State
    const [embeddingModel, setEmbeddingModel] = useState("text-embedding-004");
    const [extractionModel, setExtractionModel] = useState("gemini-1.5-flash-001");
    const embeddingModels = ["text-embedding-004", "embedding-001"];
    const extractionModels = ["gemini-1.5-flash-001", "gemini-1.5-pro", "gemini-1.5-flash-8b"];
    const [isIngesting, setIsIngesting] = useState(false);
    const [ingestingFileId, setIngestingFileId] = useState<Id<"files"> | null>(null);

    // Inspector State
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedInspectorFileId, setSelectedInspectorFileId] = useState<Id<"files"> | null>(null);

    // Edit State
    const [editingAgentId, setEditingAgentId] = useState<string | null>(null);

    // File Upload State
    const [isUploading, setIsUploading] = useState(false);

    // Queries
    const files = useQuery(api.ai.listFiles);
    const agents = useQuery(api.ai.listAgents);
    const vectorStats = useQuery(api.vectors.getVectorStats);
    const fileChunks = useQuery(api.vectors.getChunksByFile, { fileId: selectedInspectorFileId || undefined });
    const listModels = useAction(api.ai_actions.listAvailableModels);

    // Fetch Models on Mount
    useEffect(() => {
        listModels().then(models => {
            setAvailableModels(models);
            if (models.length > 0) {
                setExtractionModel(models[0]);
            }
        }).catch(console.error);
    }, []);

    // Mutations/Actions
    const generateUploadUrl = useMutation(api.files.generateUploadUrl);
    const processUploadedFile = useAction(api.ai_actions.processUploadedFile);
    const ingestFile = useAction(api.ingest.ingestFile);
    const searchVectors = useAction(api.ingest.search);
    const saveFileRef = useMutation(api.files.saveFileRecord);

    const createAgentRef = useMutation(api.ai.createAgent);
    const updateAgentRef = useMutation(api.ai.updateAgent);
    const deleteAgentRef = useMutation(api.ai.deleteAgent);
    const deleteFileRef = useMutation(api.files.deleteFile);

    // ONE: Handle File Upload
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.[0]) return;
        setIsUploading(true);
        const file = e.target.files[0];

        try {
            const postUrl = await generateUploadUrl();
            const result = await fetch(postUrl, {
                method: "POST",
                headers: { "Content-Type": file.type },
                body: file,
            });
            const { storageId } = await result.json();

            toast.info("Processing with AI...");
            const geminiMeta = await processUploadedFile({
                storageId,
                fileName: file.name,
                mimeType: file.type
            });

            await saveFileRef({
                name: file.name,
                storageId: storageId,
                gemini_uri: geminiMeta.gemini_uri,
                mime_type: file.type,
                size: geminiMeta.size
            });

            toast.success("File uploaded to library!");
        } catch (err: any) {
            toast.error("Upload failed: " + err.message);
            console.error(err);
        } finally {
            setIsUploading(false);
        }
    };

    // Ingest Handler
    const handleIngestFile = async (fileId: Id<"files">) => {
        try {
            setIsIngesting(true);
            setIngestingFileId(fileId);
            toast.info(`Ingesting with ${embeddingModel}...`);
            const result = await ingestFile({
                fileId,
                embeddingModel,
                extractionModel
            });
            toast.success(`Ingested ${result.chunks} chunks!`);
            setIngestingFileId(null);
        } catch (e: any) {
            toast.error("Ingestion failed: " + e.message);
            setIngestingFileId(null);
        } finally {
            setIsIngesting(false);
        }
    };

    // Vector Search Inspection
    const handleVectorSearch = async () => {
        if (!searchQuery) return;
        try {
            setIsSearching(true);
            const results = await searchVectors({
                query: searchQuery,
                limit: 5,
                embeddingModel
            });
            setSearchResults(results);
        } catch (e: any) {
            toast.error("Search failed: " + e.message);
        } finally {
            setIsSearching(false);
        }
    }

    // Agent Handlers (Simplified for brevity, same logic)
    const handleSaveAgent = async () => {
        if (!agentName || !systemPrompt) {
            toast.error("Please provide both an Agent Name and a System Prompt.");
            return;
        }
        try {
            const payload = {
                name: agentName,
                role: agentRole,
                model: agentModel,
                system_prompt: systemPrompt,
                file_ids: selectedFiles as Id<"files">[]
            };

            if (editingAgentId) {
                await updateAgentRef({ id: editingAgentId as Id<"agents">, ...payload });
                toast.success("Agent Updated!");
            } else {
                await createAgentRef(payload);
                toast.success("Agent Created!");
            }
            resetForm();
        } catch (err: any) {
            toast.error("Failed to save agent: " + err.message);
        }
    };

    const handleDeleteAgent = async (id: string) => {
        if (confirm("Delete agent?")) {
            await deleteAgentRef({ id: id as Id<"agents"> });
            toast.success("Agent Deleted");
        }
    };

    const handleEditAgent = (agent: Doc<"agents">) => {
        setEditingAgentId(agent._id);
        setAgentName(agent.name);
        setAgentRole(agent.role);
        setAgentModel(agent.model || "");
        setSystemPrompt(agent.system_prompt);
        setSelectedFiles(agent.file_ids);
        // Switch to Agent tab logic if needed, but for now just scroll
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const resetForm = () => {
        setEditingAgentId(null);
        setAgentName("");
        setAgentRole("diagnostics");
        setAgentModel("");
        setSystemPrompt("");
        setSelectedFiles([]);
    };

    const toggleFileSelection = (fileId: string) => {
        setSelectedFiles(prev => prev.includes(fileId) ? prev.filter(id => id !== fileId) : [...prev, fileId]);
    };

    const handleDeleteFile = async (id: string) => {
        if (confirm("Delete file?")) await deleteFileRef({ id: id as Id<"files"> });
    };

    // Filter Files
    const pendingFiles = files?.filter(f => f.ingestionStatus !== "completed") || [];
    const ingestedFiles = files?.filter(f => f.ingestionStatus === "completed") || [];

    return (
        <div className="min-h-screen bg-background text-foreground p-8 font-sans">
            <div className="max-w-6xl mx-auto space-y-8">

                {/* Header */}
                <div className="flex items-center gap-3 mb-8">
                    <BrainCircuit className="w-10 h-10 text-teal-400" />
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">The Brain</h1>
                        <p className="text-muted-foreground">Manage knowledge, vector embeddings, and diverse cognitive agents.</p>
                    </div>
                </div>

                <Tabs defaultValue="documents" className="w-full">
                    <TabsList className="grid w-full grid-cols-3 mb-8">
                        <TabsTrigger value="documents">Document Library</TabsTrigger>
                        <TabsTrigger value="vectors">Vector Inspector</TabsTrigger>
                        <TabsTrigger value="agents">Agent Swarm</TabsTrigger>
                    </TabsList>

                    {/* TAB 1: DOCUMENTS */}
                    <TabsContent value="documents" className="space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><Upload className="w-5 h-5 text-blue-400" /> Context Ingestion</CardTitle>
                                <CardDescription>Upload methodolody PDFs. Then Ingest them to create embeddings.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="border-2 border-dashed border-border rounded-xl p-8 flex flex-col items-center justify-center text-center hover:border-primary/50 transition-colors relative mb-8">
                                    <input type="file" accept="application/pdf" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                                    {isUploading ? <Loader2 className="w-8 h-8 text-blue-400 animate-spin" /> : <Upload className="w-8 h-8 text-neutral-500 mb-2" />}
                                    <p className="text-sm font-medium text-neutral-300">{isUploading ? "Uploading..." : "Drop PDF Here"}</p>
                                </div>

                                {/* Unified File List */}
                                <div className="space-y-3">
                                    <div className="grid grid-cols-12 text-xs font-semibold text-muted-foreground px-4 pb-2 border-b">
                                        <div className="col-span-5">FILE NAME</div>
                                        <div className="col-span-4">VECTOR INDEX</div>
                                        <div className="col-span-3 text-right">ACTIONS</div>
                                    </div>

                                    {files?.map(file => (
                                        <div key={file._id} className="grid grid-cols-12 items-center p-3 bg-muted/20 rounded-lg border border-border group hover:bg-muted/40 transition-colors">
                                            {/* Name & Meta */}
                                            <div className="col-span-5 flex items-center gap-3">
                                                <div className="p-2 bg-background rounded border">
                                                    <FileText className="w-4 h-4 text-blue-500" />
                                                </div>
                                                <div className="overflow-hidden">
                                                    <p className="text-sm font-medium truncate" title={file.name}>{file.name}</p>
                                                    <p className="text-[10px] text-muted-foreground">{(file.size / 1024).toFixed(1)} KB • {new Date(file._creationTime).toLocaleDateString()}</p>
                                                </div>
                                            </div>

                                            {/* Vector Status */}
                                            <div className="col-span-4">
                                                {file.ingestionStatus === "completed" ? (
                                                    <div className="flex items-center gap-2 text-green-400">
                                                        <Check className="w-4 h-4" />
                                                        <div>
                                                            <p className="text-xs font-medium">Index Available</p>
                                                            <p className="text-[10px] text-muted-foreground">{file.chunkCount || 0} Vectors</p>
                                                        </div>
                                                    </div>
                                                ) : file.ingestionStatus === "processing" ? (
                                                    <div className="flex items-center gap-2 text-blue-400">
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                        <div>
                                                            <p className="text-xs font-medium">Indexing...</p>
                                                            <p className="text-[10px] text-muted-foreground">{file.ingestionProgress || 0}%</p>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-2 text-muted-foreground/50">
                                                        <div className="w-4 h-4 rounded-full border border-current" />
                                                        <div>
                                                            <p className="text-xs">No Index</p>
                                                            <p className="text-[10px]">Raw File Only</p>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Actions */}
                                            <div className="col-span-3 flex items-center justify-end gap-2">
                                                {(file.ingestionStatus === "pending" || !file.ingestionStatus) && (
                                                    <Dialog>
                                                        <DialogTrigger asChild>
                                                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1 border-amber-500/30 hover:bg-amber-500/10 hover:text-amber-400">
                                                                <Sparkles className="w-3 h-3" /> Create Index
                                                            </Button>
                                                        </DialogTrigger>
                                                        <DialogContent>
                                                            <DialogHeader>
                                                                <DialogTitle>Create Vector Index</DialogTitle>
                                                                <DialogDescription>This will chunk "{file.name}" and embed it for semantic search.</DialogDescription>
                                                            </DialogHeader>
                                                            <div className="space-y-4 py-4">
                                                                <div className="space-y-2">
                                                                    <Label>Extraction Model</Label>
                                                                    <select className="w-full h-9 rounded-md border bg-background px-3 text-sm" value={extractionModel} onChange={e => setExtractionModel(e.target.value)}>
                                                                        {availableModels.length > 0 ? (
                                                                            availableModels.map(m => <option key={m} value={m}>{m}</option>)
                                                                        ) : (
                                                                            <option value="gemini-pro">gemini-pro (Fallback)</option>
                                                                        )}
                                                                    </select>
                                                                </div>
                                                                <div className="space-y-2">
                                                                    <Label>Embedding Model</Label>
                                                                    <select className="w-full h-9 rounded-md border bg-background px-3 text-sm" value={embeddingModel} onChange={e => setEmbeddingModel(e.target.value)}>
                                                                        {embeddingModels.map(m => <option key={m} value={m}>{m}</option>)}
                                                                    </select>
                                                                </div>
                                                            </div>
                                                            <DialogFooter>
                                                                <Button onClick={() => handleIngestFile(file._id)} disabled={isIngesting && ingestingFileId === file._id}>
                                                                    {isIngesting && ingestingFileId === file._id ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Sparkles className="w-4 h-4 mr-2" />}
                                                                    Start Indexing
                                                                </Button>
                                                            </DialogFooter>
                                                        </DialogContent>
                                                    </Dialog>
                                                )}

                                                <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteFile(file._id)}>
                                                    <Trash2 className="w-3 h-3" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))}

                                    {files?.length === 0 && <p className="text-center text-muted-foreground italic py-8">Library is empty.</p>}
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* TAB 2: VECTOR INSPECTOR */}
                    <TabsContent value="vectors" className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {/* Stats & Navigation */}
                            <Card className="md:col-span-1 bg-card border-border h-full max-h-[600px] flex flex-col">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-widest">Database Content</CardTitle>
                                </CardHeader>
                                <CardContent className="flex-1 overflow-hidden flex flex-col gap-4">
                                    <div className="flex items-center gap-4 bg-muted/20 p-3 rounded-lg">
                                        <div className="p-2 bg-teal-500/10 rounded-full">
                                            <Database className="w-5 h-5 text-teal-400" />
                                        </div>
                                        <div>
                                            <div className="text-xl font-bold">{vectorStats?.totalChunks || 0}</div>
                                            <p className="text-[10px] text-muted-foreground">Total Vectors</p>
                                        </div>
                                    </div>
                                    <div className="flex-1 overflow-hidden flex flex-col">
                                        <p className="text-xs font-semibold mb-2">Inspect by File:</p>
                                        <div className="overflow-y-auto space-y-1 pr-2 flex-1">
                                            {vectorStats?.files.filter((f: any) => f.config.chunkCount > 0).map((f: any, i: number) => (
                                                <button
                                                    key={i}
                                                    onClick={() => { setSelectedInspectorFileId(f.config._id); setSearchQuery(""); }}
                                                    className={cn(
                                                        "w-full flex justify-between text-xs p-2 rounded text-left transition-colors",
                                                        selectedInspectorFileId === f.config._id ? "bg-primary/20 text-primary border border-primary/30" : "hover:bg-muted text-muted-foreground"
                                                    )}
                                                >
                                                    <span className="truncate max-w-[120px]" title={f.config.name}>{f.config.name}</span>
                                                    <span className="font-mono bg-background/50 px-1 rounded">{f.config.chunkCount}</span>
                                                </button>
                                            ))}
                                            {(!vectorStats || vectorStats.files.every((f: any) => !f.config.chunkCount)) && <p className="text-xs italic text-muted-foreground">No vectors yet.</p>}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Main Inspector Area */}
                            <Card className="md:col-span-2 h-full max-h-[600px] flex flex-col">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Search className="w-5 h-5 text-purple-400" />
                                        {selectedInspectorFileId && !searchQuery ? "File Inspection" : "Context Search"}
                                    </CardTitle>
                                    <CardDescription>
                                        {selectedInspectorFileId && !searchQuery
                                            ? "Viewing raw chunks from selected file."
                                            : "Search definitions and concepts in your vector database."}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4 flex-1 overflow-hidden flex flex-col">
                                    <div className="flex gap-2">
                                        <Input
                                            placeholder="Search database..."
                                            value={searchQuery}
                                            onChange={e => setSearchQuery(e.target.value)}
                                            onKeyDown={e => e.key === "Enter" && handleVectorSearch()}
                                            className="flex-1"
                                        />
                                        <Button onClick={handleVectorSearch} disabled={isSearching} size="icon">
                                            {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                                        </Button>
                                    </div>

                                    <div className="space-y-3 flex-1 overflow-y-auto pr-2">
                                        {/* State 1: Search Results */}
                                        {searchQuery && searchResults.map((chunk, i) => (
                                            <div key={i} className="p-4 rounded-lg bg-muted/40 border border-border space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-mono text-purple-400">Score: {chunk.score?.toFixed(4)}</span>
                                                    <span className="text-[10px] uppercase bg-muted px-2 py-1 rounded">Page {chunk.pageNumber}</span>
                                                </div>
                                                <p className="text-sm leading-relaxed text-muted-foreground">{chunk.text}</p>
                                            </div>
                                        ))}

                                        {/* State 2: File Chunks Inspection */}
                                        {!searchQuery && selectedInspectorFileId && fileChunks?.map((chunk, i) => (
                                            <div key={i} className="p-4 rounded-lg bg-blue-500/5 border border-blue-500/20 space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-mono text-blue-400">Chunk {i + 1}</span>
                                                    <span className="text-[10px] uppercase bg-blue-500/10 text-blue-400 px-2 py-1 rounded">Page {chunk.pageNumber}</span>
                                                </div>
                                                <p className="text-sm leading-relaxed text-muted-foreground">{chunk.text}</p>
                                            </div>
                                        ))}

                                        {/* Empty States */}
                                        {!searchQuery && selectedInspectorFileId && fileChunks?.length === 0 && (
                                            <p className="text-sm text-center text-muted-foreground py-8">No chunks found for this file.</p>
                                        )}

                                        {searchQuery && searchResults.length === 0 && !isSearching && (
                                            <p className="text-sm text-center text-muted-foreground py-8">No matching vectors found.</p>
                                        )}

                                        {!searchQuery && !selectedInspectorFileId && !isSearching && (
                                            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground opacity-50">
                                                <Search className="w-12 h-12 mb-2" />
                                                <p className="text-sm">Search or select a file to inspect vectors.</p>
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    {/* TAB 3: AGENTS */}
                    <TabsContent value="agents">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            <Card className={cn("md:col-span-2 bg-card border-border transition-colors", editingAgentId ? "border-amber-500/50 bg-amber-500/10" : "")}>
                                <CardHeader>
                                    <CardTitle>Agent Forge</CardTitle>
                                    <CardDescription>Design specialists who access the Knowledge Base.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label>Agent Name</Label>
                                            <Input placeholder="e.g. The Somatic Expert" value={agentName} onChange={e => setAgentName(e.target.value)} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Role</Label>
                                            <select value={agentRole} onChange={e => setAgentRole(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                                                <option value="diagnostics">Diagnostics</option>
                                                <option value="editor">Editor</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>System Prompt (Persona)</Label>
                                        <Textarea placeholder="You are an expert..." className="h-32 font-mono text-xs" value={systemPrompt} onChange={e => setSystemPrompt(e.target.value)} />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Context Files (Direct Stuffing & RAG)</Label>
                                        <p className="text-[10px] text-muted-foreground mb-2">Select files to attach to this agent's context.</p>
                                        <div className="grid grid-cols-2 gap-2 max-h-[150px] overflow-y-auto border p-2 rounded-md">
                                            {files?.map(file => (
                                                <div key={file._id} onClick={() => toggleFileSelection(file._id)} className={cn("cursor-pointer p-2 rounded border text-xs flex items-center justify-between", selectedFiles.includes(file._id) ? "bg-primary/20 border-primary text-primary" : "bg-muted border-transparent opacity-70")}>
                                                    <div className="flex flex-col truncate">
                                                        <span className="truncate font-medium">{file.name}</span>
                                                        <span className="text-[9px] uppercase tracking-wider text-muted-foreground">{file.ingestionStatus === "completed" ? "Vector Ready" : "Context Only"}</span>
                                                    </div>
                                                    {selectedFiles.includes(file._id) && <Check className="w-3 h-3" />}
                                                </div>
                                            ))}
                                            {files?.length === 0 && <p className="text-xs text-muted-foreground p-2">No files available.</p>}
                                        </div>
                                    </div>
                                    <div className="flex justify-end gap-2">
                                        {editingAgentId && <Button variant="ghost" onClick={resetForm}>Cancel</Button>}
                                        <Button onClick={handleSaveAgent}>{editingAgentId ? "Update Agent" : "Create Agent"}</Button>
                                    </div>
                                </CardContent>
                            </Card>

                            <div className="space-y-4">
                                {agents?.map(agent => (
                                    <div key={agent._id} className="p-4 rounded-xl border border-border bg-card hover:border-primary/50 transition-all group">
                                        <div className="flex items-start justify-between mb-2">
                                            <h3 className="font-semibold text-sm">{agent.name}</h3>
                                            <span className="text-[10px] uppercase font-mono bg-muted px-1.5 py-0.5 rounded">{agent.role}</span>
                                        </div>
                                        <p className="text-xs text-muted-foreground line-clamp-2 mb-3">{agent.system_prompt}</p>
                                        <div className="flex items-center justify-between pt-3 border-t">
                                            <div className="text-[10px] text-muted-foreground">{agent.file_ids?.length || 0} Files</div>
                                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleEditAgent(agent)}><Edit className="w-3 h-3" /></Button>
                                                <Button variant="ghost" size="icon" className="h-6 w-6 hover:text-destructive" onClick={() => handleDeleteAgent(agent._id)}><Trash2 className="w-3 h-3" /></Button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}
