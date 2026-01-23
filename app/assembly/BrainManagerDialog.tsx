"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Upload, FileText, Check, Plus, Trash2, X, Settings2, Database } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Id } from "@/convex/_generated/dataModel";

export default function BrainManagerDialog({ trigger }: { trigger?: React.ReactNode }) {
    // Queries
    const files = useQuery(api.ai.listFiles) || [];
    const agents = useQuery(api.ai.listAgents) || [];
    const vectorStats = useQuery(api.vectors.getVectorStats);

    // Actions/Mutations
    const generateUploadUrl = useMutation(api.files.generateUploadUrl);
    const processUploadedFile = useAction(api.ai_actions.processUploadedFile);
    const startIngestion = useMutation(api.files.startIngestion);
    const saveFileRef = useMutation(api.files.saveFileRecord);
    const createAgentRef = useMutation(api.ai.createAgent);
    const deleteAgentRef = useMutation(api.ai.deleteAgent);
    const deleteFileRef = useMutation(api.files.deleteFile);

    // State
    const [isUploading, setIsUploading] = useState(false);
    const [isIngesting, setIsIngesting] = useState(false);
    const [ingestingFileId, setIngestingFileId] = useState<string | null>(null);

    // New Agent State
    const [newAgentName, setNewAgentName] = useState("");
    const [newAgentRole, setNewAgentRole] = useState("");
    const [newAgentPrompt, setNewAgentPrompt] = useState("");

    // ONE: Handle File Upload
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.length) return;
        setIsUploading(true);
        const filesToUpload = Array.from(e.target.files);

        try {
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

            toast.success("Files Uploaded. Ready to Ingest.");
        } catch (error) {
            console.error(error);
            toast.error("Upload failed");
        } finally {
            setIsUploading(false);
            e.target.value = "";
        }
    };

    // TWO: Ingest File (Vectorize)
    const handleIngest = async (fileId: string) => {
        setIngestingFileId(fileId);
        setIsIngesting(true);
        try {
            await startIngestion({ fileId: fileId as Id<"files"> });
            toast.success("Background Ingestion Started");
        } catch (e: any) {
            toast.error("Ingestion failed: " + e.message);
        } finally {
            setIsIngesting(false);
            setIngestingFileId(null);
        }
    };

    // THREE: Create Agent
    const handleCreateAgent = async () => {
        if (!newAgentName || !newAgentPrompt) return toast.error("Name and Prompt required");
        try {
            await createAgentRef({
                name: newAgentName,
                role: newAgentRole || "specialist",
                model: "gemini-1.5-flash-8b",
                system_prompt: newAgentPrompt,
                file_ids: [] // Can allow attaching files later
            });
            toast.success("Agent Created");
            setNewAgentName("");
            setNewAgentPrompt("");
        } catch (e) {
            toast.error("Failed to create agent");
        }
    };

    return (
        <Dialog>
            <DialogTrigger asChild>
                {trigger || <Button variant="outline" size="sm">Manage Brain</Button>}
            </DialogTrigger>
            <DialogContent className="max-w-4xl h-[80vh] flex flex-col p-0 overflow-hidden">
                <DialogHeader className="px-6 py-4 border-b bg-muted/10">
                    <DialogTitle className="flex items-center gap-2">
                        <Database className="w-5 h-5 text-primary" />
                        Brain & Staff Management
                    </DialogTitle>
                </DialogHeader>

                <Tabs defaultValue="knowledge" className="flex-1 flex flex-col overflow-hidden">
                    <div className="px-6 py-2 border-b bg-background">
                        <TabsList>
                            <TabsTrigger value="knowledge">Knowledge Base (Files)</TabsTrigger>
                            <TabsTrigger value="agents">Staffing (Agents)</TabsTrigger>
                        </TabsList>
                    </div>

                    {/* TAB 1: KNOWLEDGE */}
                    <TabsContent value="knowledge" className="flex-1 overflow-hidden flex flex-col p-0 m-0">
                        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 h-full overflow-hidden">
                            {/* Upload Column */}
                            <div className="md:col-span-1 space-y-4">
                                <Card>
                                    <CardContent className="p-6 space-y-4">
                                        <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-xl bg-muted/20 hover:bg-muted/30 transition-colors">
                                            {isUploading ? (
                                                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                                            ) : (
                                                <Upload className="w-8 h-8 text-muted-foreground" />
                                            )}
                                            <Label htmlFor="file-upload" className="mt-4 cursor-pointer text-sm font-medium text-primary hover:underline">
                                                Upload PDF / Text
                                            </Label>
                                            <Input
                                                id="file-upload"
                                                type="file"
                                                accept=".pdf,.txt,.md"
                                                className="hidden"
                                                multiple
                                                onChange={handleFileUpload}
                                                disabled={isUploading}
                                            />
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            Supported: PDF, TXT, MD. Uploads are vectorized for semantic search.
                                        </div>
                                    </CardContent>
                                </Card>
                                <div className="p-4 bg-muted/10 rounded-lg text-xs space-y-2">
                                    <div className="font-bold uppercase tracking-wider text-muted-foreground">Stats</div>
                                    <div className="flex justify-between">
                                        <span>Total Vectors:</span>
                                        <span className="font-mono">{vectorStats?.totalChunks || 0}</span>
                                    </div>
                                </div>
                            </div>

                            {/* File List Column */}
                            <div className="md:col-span-2 border rounded-xl bg-background overflow-hidden flex flex-col">
                                <div className="p-3 border-b bg-muted/5 font-bold text-xs uppercase text-muted-foreground">
                                    Knowledge Repository
                                </div>
                                <ScrollArea className="flex-1">
                                    <div className="divide-y">
                                        {files.map((file: any) => (
                                            <div key={file._id} className="p-4 flex items-center justify-between hover:bg-muted/5">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 rounded bg-blue-500/10 text-blue-500">
                                                        <FileText className="w-4 h-4" />
                                                    </div>
                                                    <div>
                                                        <div className="text-sm font-medium">{file.name}</div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {(file.size / 1024).toFixed(1)} KB • {file.ingestionStatus || "Raw"}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {file.ingestionStatus !== "completed" ? (
                                                        <Button
                                                            size="sm"
                                                            variant="secondary"
                                                            onClick={() => handleIngest(file._id)}
                                                            disabled={isIngesting && ingestingFileId === file._id}
                                                        >
                                                            {isIngesting && ingestingFileId === file._id ? (
                                                                <Loader2 className="w-3 h-3 animate-spin mr-2" />
                                                            ) : (
                                                                <Database className="w-3 h-3 mr-2" />
                                                            )}
                                                            Ingest
                                                        </Button>
                                                    ) : (
                                                        <div className="flex items-center text-xs text-green-500 font-medium px-3 py-1 bg-green-500/10 rounded-full">
                                                            <Check className="w-3 h-3 mr-1" /> Vectorized
                                                        </div>
                                                    )}
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        className="text-muted-foreground hover:text-destructive"
                                                        onClick={() => deleteFileRef({ id: file._id })}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </ScrollArea>
                            </div>
                        </div>
                    </TabsContent>

                    {/* TAB 2: AGENTS */}
                    <TabsContent value="agents" className="flex-1 overflow-hidden flex flex-col p-0 m-0">
                        <div className="grid grid-cols-1 md:grid-cols-3 h-full divide-x">
                            {/* Create Agent */}
                            <div className="p-6 bg-muted/5 space-y-4 overflow-y-auto">
                                <h3 className="font-bold text-sm uppercase text-muted-foreground">Recruit New Agent</h3>
                                <div className="space-y-3">
                                    <div className="space-y-1">
                                        <Label className="text-xs">Agent Name</Label>
                                        <Input
                                            placeholder="e.g. The Sufferer"
                                            value={newAgentName}
                                            onChange={(e) => setNewAgentName(e.target.value)}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs">Role</Label>
                                        <Input
                                            placeholder="e.g. Critical Editor"
                                            value={newAgentRole}
                                            onChange={(e) => setNewAgentRole(e.target.value)}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs">System Prompt (Persona)</Label>
                                        <Textarea
                                            className="h-40 text-xs font-mono"
                                            placeholder="You are an expert in..."
                                            value={newAgentPrompt}
                                            onChange={(e) => setNewAgentPrompt(e.target.value)}
                                        />
                                    </div>
                                    <Button className="w-full" onClick={handleCreateAgent}>
                                        <Plus className="w-4 h-4 mr-2" /> Create Agent
                                    </Button>
                                </div>
                            </div>

                            {/* Agent List */}
                            <div className="col-span-2 overflow-y-auto p-6">
                                <div className="grid grid-cols-1 gap-4">
                                    {agents.map((agent: any) => (
                                        <div key={agent._id} className="p-4 border rounded-xl hover:border-primary/50 transition-colors flex items-start gap-4">
                                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                                                <Settings2 className="w-5 h-5" />
                                            </div>
                                            <div className="flex-1 space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <div className="font-bold">{agent.name}</div>
                                                        <div className="text-xs text-muted-foreground">{agent.model} • {agent.role}</div>
                                                    </div>
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                                        onClick={() => deleteAgentRef({ id: agent._id })}
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                                <div className="text-xs text-muted-foreground bg-muted/20 p-2 rounded line-clamp-2 font-mono">
                                                    {agent.system_prompt}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </TabsContent>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
