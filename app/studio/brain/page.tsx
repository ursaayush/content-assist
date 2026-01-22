"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Upload, BrainCircuit, FileText, Check, Plus, Edit, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Doc, Id } from "../../../convex/_generated/dataModel";

export default function BrainConfigPage() {
    const router = useRouter();

    // Local State
    const [agentName, setAgentName] = useState("");
    const [agentRole, setAgentRole] = useState("diagnostics"); // 'diagnostics' | 'editor'
    const [agentModel, setAgentModel] = useState("");
    const [availableModels, setAvailableModels] = useState<string[]>([]);
    const [systemPrompt, setSystemPrompt] = useState("");
    const [selectedFiles, setSelectedFiles] = useState<string[]>([]);

    // Edit State
    const [editingAgentId, setEditingAgentId] = useState<string | null>(null);

    // File Upload State
    const [isUploading, setIsUploading] = useState(false);

    // Queries
    const files = useQuery(api.ai.listFiles);
    const agents = useQuery(api.ai.listAgents);
    const listModels = useAction(api.ai_actions.listAvailableModels);

    // Fetch Models on Mount
    useEffect(() => {
        listModels().then(setAvailableModels).catch(console.error);
    }, []);

    // Mutations/Actions
    const generateUploadUrl = useMutation(api.files.generateUploadUrl);
    const processUploadedFile = useAction(api.ai_actions.processUploadedFile);
    const saveFileRef = useMutation(api.files.saveFileRecord);

    const createAgentRef = useMutation(api.ai.createAgent);
    const updateAgentRef = useMutation(api.ai.updateAgent);
    const deleteAgentRef = useMutation(api.ai.deleteAgent);
    const deleteFileRef = useMutation(api.files.deleteFile);

    // ONE: Handle File Upload (Convex Native)
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.[0]) return;
        setIsUploading(true);
        const file = e.target.files[0];

        try {
            // 1. Get Upload URL
            const postUrl = await generateUploadUrl();

            // 2. Upload to Convex Storage
            const result = await fetch(postUrl, {
                method: "POST",
                headers: { "Content-Type": file.type },
                body: file,
            });
            const { storageId } = await result.json();

            // 3. Process via Server Action (Upload to Gemini)
            toast.info("Processing with AI...");
            const geminiMeta = await processUploadedFile({
                storageId,
                fileName: file.name,
                mimeType: file.type
            });

            // 4. Save Record
            await saveFileRef({
                name: file.name,
                storageId: storageId,
                gemini_uri: geminiMeta.gemini_uri,
                mime_type: file.type,
                size: geminiMeta.size
            });

            toast.success("File uploaded and indexed!");
        } catch (err: any) {
            toast.error("Upload failed: " + err.message);
            console.error(err);
        } finally {
            setIsUploading(false);
        }
    };

    // TWO: Create or Update Agent
    // TWO: Create or Update Agent
    const handleSaveAgent = async () => {
        if (!agentName || !systemPrompt) {
            toast.error("Please provide both an Agent Name and a System Prompt (Persona).");
            return;
        }

        try {
            if (editingAgentId) {
                await updateAgentRef({
                    id: editingAgentId as Id<"agents">,
                    name: agentName,
                    role: agentRole,
                    model: agentModel,
                    system_prompt: systemPrompt,
                    file_ids: selectedFiles as Id<"files">[]
                });
                toast.success("Agent Updated!");
            } else {
                await createAgentRef({
                    name: agentName,
                    role: agentRole,
                    model: agentModel,
                    system_prompt: systemPrompt,
                    file_ids: selectedFiles as Id<"files">[]
                });
                toast.success("Agent Created!");
            }
            resetForm();
        } catch (err: any) {
            console.error(err);
            toast.error("Failed to save agent: " + (err.message || "Unknown error"));
        }
    };

    const handleDeleteAgent = async (id: string) => {
        if (confirm("Are you sure you want to delete this agent?")) {
            await deleteAgentRef({ id: id as Id<"agents"> });
            toast.success("Agent Deleted");
            if (editingAgentId === id) resetForm();
        }
    };

    const handleEditAgent = (agent: Doc<"agents">) => {
        setEditingAgentId(agent._id);
        setAgentName(agent.name);
        setAgentRole(agent.role);
        setAgentModel(agent.model || "");
        setSystemPrompt(agent.system_prompt);
        setSelectedFiles(agent.file_ids);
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
        setSelectedFiles(prev =>
            prev.includes(fileId)
                ? prev.filter(id => id !== fileId)
                : [...prev, fileId]
        );
    };

    const handleDeleteFile = async (id: string) => {
        if (confirm("Are you sure you want to delete this file?")) {
            try {
                await deleteFileRef({ id: id as Id<"files"> });
                toast.success("File deleted");
            } catch (err: any) {
                toast.error("Failed to delete file: " + err.message);
            }
        }
    };

    return (
        <div className="min-h-screen bg-background text-foreground p-8 font-sans">
            <div className="max-w-4xl mx-auto space-y-8">

                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <BrainCircuit className="w-8 h-8 text-teal-400" />
                        <h1 className="text-3xl font-bold tracking-tight">The Brain <span className="text-muted-foreground text-lg font-medium ml-2">Knowledge Base & Agents</span></h1>
                    </div>
                </div>

                {/* 1. KNOWLEDGE BASE */}
                <Card className="bg-card border-border">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Upload className="w-5 h-5 text-blue-400" /> Knowledge Base Layers
                        </CardTitle>
                        <CardDescription>Upload PDFs (Methodology, Past Scripts) to give the AI context.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Upload Area */}
                            <div className="border-2 border-dashed border-border rounded-xl p-8 flex flex-col items-center justify-center text-center hover:border-primary/50 transition-colors relative">
                                <input
                                    type="file"
                                    accept="application/pdf"
                                    onChange={handleFileUpload}
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                />
                                {isUploading ? (
                                    <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
                                ) : (
                                    <Upload className="w-8 h-8 text-neutral-500 mb-2" />
                                )}
                                <p className="text-sm font-medium text-neutral-300">
                                    {isUploading ? "Uploading & Indexing..." : "Drop PDF Context Here"}
                                </p>
                                <p className="text-xs text-muted-foreground mt-1">Directly to Convex Storage</p>
                            </div>

                            {/* File List */}
                            <div className="space-y-2 max-h-[200px] overflow-y-auto pr-2">
                                {files?.map(file => (
                                    <div key={file._id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg border border-border">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-blue-500/10 rounded-md">
                                                <FileText className="w-4 h-4 text-blue-400" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-foreground truncate max-w-[150px]">{file.name}</p>
                                                <p className="text-[10px] text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                                            </div>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                            onClick={() => handleDeleteFile(file._id)}
                                        >
                                            <Trash2 className="w-3 h-3" />
                                        </Button>
                                    </div>
                                ))}
                                {(!files || files.length === 0) && (
                                    <p className="text-sm text-muted-foreground italic p-4">No files uploaded yet.</p>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* 2. AGENT BUILDER */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* Form */}
                    <Card className={cn("md:col-span-2 bg-card border-border transition-colors", editingAgentId ? "border-amber-500/50 bg-amber-500/10" : "")}>
                        <CardHeader>
                            <CardTitle className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Plus className="w-5 h-5 text-teal-400" />
                                    {editingAgentId ? "Edit Agent" : "Create New Agent"}
                                </div>
                                {editingAgentId && (
                                    <Button variant="ghost" size="sm" onClick={resetForm} className="h-6 text-xs text-muted-foreground hover:text-white">
                                        <X className="w-3 h-3 mr-1" /> Cancel
                                    </Button>
                                )}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Agent Name</Label>
                                    <Input
                                        placeholder="e.g. The Diagnostician"
                                        value={agentName}
                                        onChange={e => setAgentName(e.target.value)}
                                        className="bg-muted/50 border-input"
                                    />
                                </div>
                                <select
                                    value={agentRole}
                                    onChange={e => setAgentRole(e.target.value)}
                                    className="w-full h-10 px-3 rounded-md border border-input bg-muted/50 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                                >
                                    <option value="diagnostics">Diagnostics (Phase 2)</option>
                                    <option value="editor">Editor (Phase 3)</option>
                                </select>
                            </div>


                            <div className="space-y-2">
                                <Label>Model (Gemini)</Label>
                                <select
                                    value={agentModel}
                                    onChange={e => setAgentModel(e.target.value)}
                                    className="w-full h-10 px-3 rounded-md border border-input bg-muted/50 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                                >
                                    <option value="">Default (gemini-1.5-flash-8b)</option>
                                    {availableModels.map(m => (
                                        <option key={m} value={m}>{m}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <Label>System Prompt / Persona</Label>
                                <Textarea
                                    placeholder="You are an expert script doctor..."
                                    className="h-32 bg-muted/50 border-input font-mono text-xs"
                                    value={systemPrompt}
                                    onChange={e => setSystemPrompt(e.target.value)}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>Link Knowledge Base (Context)</Label>
                                <div className="grid grid-cols-2 gap-2">
                                    {files?.map(file => (
                                        <div
                                            key={file._id}
                                            onClick={() => toggleFileSelection(file._id)}
                                            className={cn(
                                                "cursor-pointer p-2 rounded-md border text-xs flex items-center justify-between transition-all",
                                                selectedFiles.includes(file._id)
                                                    ? "bg-primary/20 border-primary text-primary"
                                                    : "bg-muted/50 border-border text-muted-foreground hover:border-primary/50"
                                            )}
                                        >
                                            <span className="truncate">{file.name}</span>
                                            {selectedFiles.includes(file._id) && <Check className="w-3 h-3" />}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <Button onClick={handleSaveAgent} className={cn("w-full transition-colors", editingAgentId ? "bg-amber-600 hover:bg-amber-700" : "bg-white text-black hover:bg-neutral-200")}>
                                {editingAgentId ? "Update Agent" : "Create Agent"}
                            </Button>
                        </CardContent>
                    </Card>

                    {/* Agent List */}
                    <div className="space-y-4">
                        <Label className="text-xs uppercase tracking-widest text-muted-foreground">Active Agents</Label>
                        {agents?.map(agent => (
                            <div key={agent._id} className="p-4 rounded-xl border border-border bg-card hover:border-primary/50 transition-all group relative">
                                <div className="flex items-start justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-primary shadow-[0_0_8px_rgba(var(--primary),0.5)]" />
                                        <h3 className="font-semibold text-sm">{agent.name}</h3>
                                    </div>
                                    <span className="text-[10px] uppercase font-mono bg-muted px-1.5 py-0.5 rounded text-muted-foreground">{agent.role}</span>
                                </div>
                                <p className="text-xs text-muted-foreground line-clamp-3 mb-3">
                                    {agent.system_prompt}
                                </p>
                                <div className="flex items-center justify-between pt-3 border-t border-border">
                                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                        <FileText className="w-3 h-3" />
                                        {agent.file_ids?.length || 0} Files Linked
                                    </div>
                                    <div className="flex items-center gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground" onClick={() => handleEditAgent(agent)}>
                                            <Edit className="w-3 h-3" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteAgent(agent._id)}>
                                            <Trash2 className="w-3 h-3" />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>
        </div>
    );
}
