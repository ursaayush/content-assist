"use client";

import { useState, useRef, useMemo } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
    Upload,
    FileText,
    Tag,
    Trash2,
    Eye,
    Filter,
    ChevronDown,
    ChevronUp,
    CheckCircle,
    XCircle,
    Loader2,
    AlertCircle,
    Settings,
    DollarSign,
    Zap,
    Info,
    Search,
    Play,
    Database,
    Layers,
    Hash,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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

export default function FactoryKnowledgePage() {
    // Data
    const files = useQuery(api.factory.files.listFiles, {});
    const fileStats = useQuery(api.factory.files.getStats);
    const schemas = useQuery(api.factory.schemas.listSchemas, { activeOnly: true });
    const agents = useQuery(api.ai.listAgents);
    const chunks = useQuery(api.factory.chunks.listChunks, { limit: 100 });
    const chunkStats = useQuery(api.factory.chunks.getChunkStats, {});

    // Settings
    const settings = useQuery(api.factory.config.getAllSettings, {});
    const embeddingModels = useQuery(api.factory.config.getEmbeddingModels, {});
    const classificationModels = useQuery(api.factory.config.getClassificationModels, {});
    const updateSetting = useMutation(api.factory.config.updateSetting);

    // Mutations & Actions
    const generateUploadUrl = useMutation(api.factory.storage.generateUploadUrl);
    const createFile = useMutation(api.factory.files.createFile);
    const updateFileStatus = useMutation(api.factory.files.updateFileStatus);
    const deleteFile = useMutation(api.factory.files.deleteFile);
    const tagChunks = useAction(api.factory.ingestion.tagChunksWithSchema);
    const ingestFile = useAction(api.factory.ingestion.ingestFile);

    // UI State
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [selectedFile, setSelectedFile] = useState<Id<"factory_files"> | null>(null);
    const [tagDialogOpen, setTagDialogOpen] = useState(false);
    const [selectedSchema, setSelectedSchema] = useState<string>("");
    const [tagging, setTagging] = useState(false);
    const [expandedChunk, setExpandedChunk] = useState<string | null>(null);
    const [filterSchema, setFilterSchema] = useState<string>("all");
    const [selectedTagAgent, setSelectedTagAgent] = useState<string>("");
    const [configPanelOpen, setConfigPanelOpen] = useState(false);
    const [lastTagResult, setLastTagResult] = useState<any>(null);

    // New UI State for redesign
    const [fileSearch, setFileSearch] = useState("");
    const [chunkSearch, setChunkSearch] = useState("");
    const [filterByFile, setFilterByFile] = useState<string>("all");
    const [expandedFile, setExpandedFile] = useState<string | null>(null);
    const [processingFileId, setProcessingFileId] = useState<string | null>(null);

    // Per-file processing settings
    const [fileChunkSettings, setFileChunkSettings] = useState<Record<string, { size: number; overlap: number }>>({});
    const [selectedProcessAgent, setSelectedProcessAgent] = useState<string>(""); // Global agent for processing
    const [forceRetag, setForceRetag] = useState(false); // Force re-tag already tagged chunks

    // Preview queries
    const taggingPreview = useQuery(
        api.factory.ingestion.previewTagging,
        selectedFile && selectedSchema
            ? { fileId: selectedFile, schemaId: selectedSchema as Id<"taxonomy_schemas"> }
            : "skip"
    );

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [uploadQueue, setUploadQueue] = useState<{ name: string, status: string }[]>([]);

    // Filtered files
    const filteredFiles = useMemo(() => {
        if (!files) return [];
        if (!fileSearch.trim()) return files;
        return files.filter(f =>
            f.name.toLowerCase().includes(fileSearch.toLowerCase())
        );
    }, [files, fileSearch]);

    // Filtered chunks
    const filteredChunks = useMemo(() => {
        if (!chunks) return [];
        let result = chunks;

        // Filter by schema
        if (filterSchema !== "all") {
            result = result.filter(c => c.taggedSchemas?.includes(filterSchema));
        }

        // Filter by file
        if (filterByFile !== "all") {
            result = result.filter(c => c.fileId === filterByFile);
        }

        // Search in text
        if (chunkSearch.trim()) {
            result = result.filter(c =>
                c.text.toLowerCase().includes(chunkSearch.toLowerCase())
            );
        }

        return result;
    }, [chunks, filterSchema, filterByFile, chunkSearch]);

    // Get chunk count per file
    const getFileChunkCount = (fileId: string) => {
        return chunks?.filter(c => c.fileId === fileId).length || 0;
    };

    // Handle file upload (multiple files)
    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = event.target.files;
        if (!selectedFiles || selectedFiles.length === 0) return;

        const filesArray = Array.from(selectedFiles);
        setUploading(true);
        setUploadQueue(filesArray.map(f => ({ name: f.name, status: "pending" })));

        for (let i = 0; i < filesArray.length; i++) {
            const file = filesArray[i];
            setUploadQueue(prev => prev.map((f, idx) =>
                idx === i ? { ...f, status: "uploading" } : f
            ));

            try {
                const uploadUrl = await generateUploadUrl();
                const response = await fetch(uploadUrl, {
                    method: "POST",
                    headers: { "Content-Type": file.type },
                    body: file,
                });
                const { storageId } = await response.json();

                await createFile({
                    name: file.name,
                    storage_id: storageId,
                    mime_type: file.type,
                    size_bytes: file.size,
                });

                setUploadQueue(prev => prev.map((f, idx) =>
                    idx === i ? { ...f, status: "done" } : f
                ));
            } catch (error) {
                console.error("Upload failed:", error);
                setUploadQueue(prev => prev.map((f, idx) =>
                    idx === i ? { ...f, status: "error" } : f
                ));
            }
        }

        setUploading(false);
        setUploadProgress(100);
        if (fileInputRef.current) fileInputRef.current.value = "";

        // Clear queue after delay
        setTimeout(() => setUploadQueue([]), 3000);
    };

    // Handle processing a file
    const handleProcessFile = async (fileId: Id<"factory_files">) => {
        const file = files?.find(f => f._id === fileId);
        if (!file || !file.storage_id) return;

        setProcessingFileId(fileId);

        try {
            // Get per-file settings or defaults
            const fileSettings = fileChunkSettings[fileId];
            const chunkSize = fileSettings?.size || settings?.chunkSize || 500;
            const chunkOverlap = fileSettings?.overlap || settings?.chunkOverlap || 50;

            await ingestFile({
                fileId,
                storageId: file.storage_id as Id<"_storage">,
                chunkSize,
                chunkOverlap,
                agentId: selectedProcessAgent ? selectedProcessAgent as any : undefined,
            });
        } catch (error: any) {
            console.error("Processing failed:", error);
            // Update file status to show error
            await updateFileStatus({ fileId, status: "failed" });
        } finally {
            setProcessingFileId(null);
        }
    };

    // Handle tagging
    const handleTagFile = async () => {
        if (!selectedFile || !selectedSchema) return;

        setTagging(true);
        try {
            const result = await tagChunks({
                fileId: selectedFile,
                schemaId: selectedSchema as Id<"taxonomy_schemas">,
                agentId: selectedTagAgent ? selectedTagAgent as any : undefined,
                forceRetag: forceRetag,
            });
            setLastTagResult(result);
        } catch (error) {
            console.error("Tagging failed:", error);
        } finally {
            setTagging(false);
            setTagDialogOpen(false);
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case "ready": return <CheckCircle className="h-4 w-4 text-green-400" />;
            case "processing": return <Loader2 className="h-4 w-4 text-blue-400 animate-spin" />;
            case "failed": return <XCircle className="h-4 w-4 text-red-400" />;
            default: return <AlertCircle className="h-4 w-4 text-yellow-400" />;
        }
    };

    const getStatusBadge = (status: string, chunkCount: number) => {
        if (status === "processing") {
            return <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300">Processing...</span>;
        }
        if (status === "failed") {
            return <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/20 text-red-300">Failed</span>;
        }
        if (chunkCount > 0) {
            return <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/20 text-green-300">{chunkCount} chunks</span>;
        }
        return <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">Not processed</span>;
    };

    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Knowledge Base</h1>
                    <p className="text-white/60 mt-1">
                        Upload, process, and tag documents for RAG
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setConfigPanelOpen(!configPanelOpen)}
                        className="border-white/10"
                    >
                        <Settings className="h-4 w-4 mr-2" />
                        Configure
                    </Button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf"
                        multiple
                        onChange={handleFileUpload}
                        className="hidden"
                    />
                    <Button
                        onClick={() => fileInputRef.current?.click()}
                        className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                        disabled={uploading}
                    >
                        {uploading ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Uploading...
                            </>
                        ) : (
                            <>
                                <Upload className="h-4 w-4 mr-2" />
                                Upload PDFs
                            </>
                        )}
                    </Button>
                </div>
            </div>

            {/* Stats Bar */}
            <div className="flex items-center gap-6 px-4 py-3 bg-gradient-to-r from-white/5 to-transparent rounded-lg border border-white/10">
                <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-purple-400" />
                    <span className="text-white font-medium">{fileStats?.totalFiles ?? 0}</span>
                    <span className="text-white/50 text-sm">files</span>
                </div>
                <div className="w-px h-4 bg-white/10" />
                <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-blue-400" />
                    <span className="text-white font-medium">{chunkStats?.totalChunks ?? 0}</span>
                    <span className="text-white/50 text-sm">chunks</span>
                </div>
                <div className="w-px h-4 bg-white/10" />
                <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-green-400" />
                    <span className="text-green-400 font-medium">{chunkStats?.taggedChunks ?? 0}</span>
                    <span className="text-white/50 text-sm">tagged</span>
                </div>
                <div className="w-px h-4 bg-white/10" />
                <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-amber-400" />
                    <span className="text-amber-400 font-medium">{chunkStats?.untaggedChunks ?? 0}</span>
                    <span className="text-white/50 text-sm">untagged</span>
                </div>
            </div>

            {/* Configuration Panel */}
            {configPanelOpen && (
                <Card className="bg-gradient-to-br from-purple-500/10 to-blue-500/5 border-purple-500/20">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-white flex items-center gap-2">
                            <Settings className="h-5 w-5 text-purple-400" />
                            Processing Configuration
                        </CardTitle>
                        <CardDescription>
                            Default settings for embedding and chunking
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid md:grid-cols-4 gap-6">
                        {/* Embedding Model */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2 text-sm">
                                <Database className="h-4 w-4 text-blue-400" />
                                Embedding Model
                            </Label>
                            <Select
                                value={settings?.embeddingModel || "text-embedding-3-small"}
                                onValueChange={(v) => updateSetting({ key: "embeddingModel", value: v })}
                            >
                                <SelectTrigger className="bg-white/5 border-white/10">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {embeddingModels?.map(m => (
                                        <SelectItem key={m.id} value={m.id}>
                                            {m.name} ({m.dimensions}d)
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Chunk Size */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2 text-sm">
                                <Hash className="h-4 w-4 text-green-400" />
                                Chunk Size (chars)
                            </Label>
                            <Select
                                value={String(settings?.chunkSize || 500)}
                                onValueChange={(v) => updateSetting({ key: "chunkSize", value: parseInt(v) })}
                            >
                                <SelectTrigger className="bg-white/5 border-white/10">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="250">250 (short)</SelectItem>
                                    <SelectItem value="500">500 (default)</SelectItem>
                                    <SelectItem value="750">750 (medium)</SelectItem>
                                    <SelectItem value="1000">1000 (long)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Chunk Overlap */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2 text-sm">
                                <Layers className="h-4 w-4 text-amber-400" />
                                Chunk Overlap (chars)
                            </Label>
                            <Select
                                value={String(settings?.chunkOverlap || 50)}
                                onValueChange={(v) => updateSetting({ key: "chunkOverlap", value: parseInt(v) })}
                            >
                                <SelectTrigger className="bg-white/5 border-white/10">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="0">0 (none)</SelectItem>
                                    <SelectItem value="25">25</SelectItem>
                                    <SelectItem value="50">50 (default)</SelectItem>
                                    <SelectItem value="100">100</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* AI Agent for Processing */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2 text-sm">
                                <Zap className="h-4 w-4 text-purple-400" />
                                AI Agent
                            </Label>
                            <select
                                value={selectedProcessAgent}
                                onChange={(e) => setSelectedProcessAgent(e.target.value)}
                                className="w-full bg-zinc-800/50 border border-white/10 rounded-lg px-3 py-2 text-white"
                            >
                                <option value="">Default (Gemini + OpenAI)</option>
                                {agents?.map((agent) => (
                                    <option key={agent._id} value={agent._id}>
                                        {agent.name} ({agent.provider})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Upload Queue */}
            {uploadQueue.length > 0 && (
                <Card className="bg-white/5 border-white/10">
                    <CardContent className="p-4 space-y-2">
                        <div className="text-sm text-white/60 mb-2">Upload Queue</div>
                        {uploadQueue.map((file, i) => (
                            <div key={i} className="flex items-center gap-3 text-sm">
                                <span className={`w-2 h-2 rounded-full ${file.status === 'done' ? 'bg-green-400' :
                                    file.status === 'error' ? 'bg-red-400' :
                                        file.status === 'uploading' ? 'bg-blue-400 animate-pulse' :
                                            'bg-white/30'
                                    }`} />
                                <span className="text-white truncate flex-1">{file.name}</span>
                                <span className="text-white/50 capitalize text-xs">{file.status}</span>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}

            {/* Last Tag Result */}
            {lastTagResult && (
                <Card className="bg-green-500/10 border-green-500/20">
                    <CardContent className="p-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <CheckCircle className="h-5 w-5 text-green-400" />
                            <div>
                                <span className="text-white">Tagged {lastTagResult.tagged} of {lastTagResult.total} chunks</span>
                                <span className="text-white/50 ml-2">
                                    • {lastTagResult.tokensUsed?.input?.toLocaleString()} input + {lastTagResult.tokensUsed?.output?.toLocaleString()} output tokens
                                </span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <DollarSign className="h-4 w-4 text-green-400" />
                            <span className="text-green-300 font-mono">{lastTagResult.estimatedCost}</span>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => setLastTagResult(null)}>
                            <XCircle className="h-4 w-4" />
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* Files Section */}
            <section className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <FileText className="h-5 w-5 text-purple-400" />
                        Documents
                    </h2>
                    <div className="relative w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                        <Input
                            placeholder="Search files..."
                            value={fileSearch}
                            onChange={(e) => setFileSearch(e.target.value)}
                            className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-white/40"
                        />
                    </div>
                </div>

                {filteredFiles?.length === 0 && !fileSearch && (
                    <Card className="bg-white/5 border-white/10 border-dashed">
                        <CardContent className="p-8 text-center">
                            <FileText className="h-12 w-12 text-white/20 mx-auto mb-4" />
                            <p className="text-white/50">No files uploaded yet.</p>
                            <p className="text-white/30 text-sm mt-1">Upload a PDF to get started</p>
                        </CardContent>
                    </Card>
                )}

                {filteredFiles?.length === 0 && fileSearch && (
                    <Card className="bg-white/5 border-white/10">
                        <CardContent className="p-6 text-center">
                            <Search className="h-8 w-8 text-white/20 mx-auto mb-2" />
                            <p className="text-white/50">No files match "{fileSearch}"</p>
                        </CardContent>
                    </Card>
                )}

                <div className="space-y-2">
                    {filteredFiles?.map((file) => {
                        const chunkCount = getFileChunkCount(file._id);
                        const isExpanded = expandedFile === file._id;
                        const isProcessing = processingFileId === file._id || file.status === "processing";
                        const fileSettings = fileChunkSettings[file._id] || {
                            size: settings?.chunkSize || 500,
                            overlap: settings?.chunkOverlap || 50
                        };

                        return (
                            <Card
                                key={file._id}
                                className={`bg-white/5 border-white/10 transition-all duration-200 ${isExpanded ? 'ring-1 ring-purple-500/30' : ''
                                    }`}
                            >
                                <CardContent className="p-0">
                                    {/* Main Row */}
                                    <div className="p-4 flex items-center gap-4">
                                        <div
                                            className="flex-1 flex items-center gap-3 cursor-pointer"
                                            onClick={() => setExpandedFile(isExpanded ? null : file._id)}
                                        >
                                            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center">
                                                <FileText className="h-5 w-5 text-purple-400" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium text-white truncate">{file.name}</span>
                                                    {getStatusBadge(file.status, chunkCount)}
                                                </div>
                                                <p className="text-xs text-white/50">
                                                    {file.size_bytes && `${Math.round(file.size_bytes / 1024)}KB`}
                                                    {file.createdAt && ` • ${new Date(file.createdAt).toLocaleDateString()}`}
                                                </p>
                                            </div>
                                            {isExpanded ? (
                                                <ChevronUp className="h-4 w-4 text-white/40" />
                                            ) : (
                                                <ChevronDown className="h-4 w-4 text-white/40" />
                                            )}
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="flex items-center gap-1">
                                            {chunkCount === 0 && file.status !== "processing" && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleProcessFile(file._id)}
                                                    disabled={isProcessing}
                                                    className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                                                >
                                                    {isProcessing ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <>
                                                            <Play className="h-4 w-4 mr-1" />
                                                            Process
                                                        </>
                                                    )}
                                                </Button>
                                            )}
                                            {chunkCount > 0 && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => {
                                                        setSelectedFile(file._id);
                                                        setTagDialogOpen(true);
                                                    }}
                                                    className="text-purple-400 hover:text-purple-300 hover:bg-purple-500/10"
                                                >
                                                    <Tag className="h-4 w-4 mr-1" />
                                                    Tag
                                                </Button>
                                            )}
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => deleteFile({ fileId: file._id })}
                                                className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>

                                    {/* Expanded Section */}
                                    {isExpanded && (
                                        <div className="px-4 pb-4 pt-0 border-t border-white/5">
                                            <div className="grid grid-cols-2 gap-4 mt-3">
                                                {/* Chunk Size Override */}
                                                <div className="space-y-1">
                                                    <Label className="text-xs text-white/50">Chunk Size</Label>
                                                    <Select
                                                        value={String(fileSettings.size)}
                                                        onValueChange={(v) => setFileChunkSettings({
                                                            ...fileChunkSettings,
                                                            [file._id]: { ...fileSettings, size: parseInt(v) }
                                                        })}
                                                        disabled={chunkCount > 0}
                                                    >
                                                        <SelectTrigger className="bg-white/5 border-white/10 h-8 text-sm">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="250">250</SelectItem>
                                                            <SelectItem value="500">500</SelectItem>
                                                            <SelectItem value="750">750</SelectItem>
                                                            <SelectItem value="1000">1000</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>

                                                {/* Overlap Override */}
                                                <div className="space-y-1">
                                                    <Label className="text-xs text-white/50">Overlap</Label>
                                                    <Select
                                                        value={String(fileSettings.overlap)}
                                                        onValueChange={(v) => setFileChunkSettings({
                                                            ...fileChunkSettings,
                                                            [file._id]: { ...fileSettings, overlap: parseInt(v) }
                                                        })}
                                                        disabled={chunkCount > 0}
                                                    >
                                                        <SelectTrigger className="bg-white/5 border-white/10 h-8 text-sm">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="0">0</SelectItem>
                                                            <SelectItem value="25">25</SelectItem>
                                                            <SelectItem value="50">50</SelectItem>
                                                            <SelectItem value="100">100</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </div>

                                            {chunkCount > 0 && (
                                                <p className="text-xs text-white/30 mt-2">
                                                    Settings locked — file already processed
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            </section>

            {/* Chunk Explorer */}
            <section className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <Layers className="h-5 w-5 text-blue-400" />
                        Chunk Explorer
                    </h2>
                    <div className="flex items-center gap-2 flex-wrap">
                        {/* Search chunks */}
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                            <Input
                                placeholder="Search chunks..."
                                value={chunkSearch}
                                onChange={(e) => setChunkSearch(e.target.value)}
                                className="pl-9 w-48 bg-white/5 border-white/10 text-white placeholder:text-white/40 h-9"
                            />
                        </div>

                        {/* Filter by file */}
                        <Select value={filterByFile} onValueChange={setFilterByFile}>
                            <SelectTrigger className="w-40 bg-white/5 border-white/10 h-9">
                                <SelectValue placeholder="All files" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All files</SelectItem>
                                {files?.map(f => (
                                    <SelectItem key={f._id} value={f._id}>
                                        {f.name.slice(0, 20)}...
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {/* Filter by schema */}
                        <Select value={filterSchema} onValueChange={setFilterSchema}>
                            <SelectTrigger className="w-40 bg-white/5 border-white/10 h-9">
                                <SelectValue placeholder="All schemas" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All schemas</SelectItem>
                                {schemas?.map(s => (
                                    <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    {filteredChunks?.length === 0 && (
                        <Card className="bg-white/5 border-white/10">
                            <CardContent className="p-6 text-center text-white/50">
                                {chunks?.length === 0 ? (
                                    <>
                                        <Layers className="h-8 w-8 mx-auto mb-2 text-white/20" />
                                        <p>No chunks yet</p>
                                        <p className="text-sm text-white/30 mt-1">Process a file to create chunks</p>
                                    </>
                                ) : (
                                    <>
                                        <Search className="h-8 w-8 mx-auto mb-2 text-white/20" />
                                        <p>No chunks match your filters</p>
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {filteredChunks?.map((chunk) => (
                        <Card
                            key={chunk._id}
                            className="bg-white/5 border-white/10 cursor-pointer hover:bg-white/10 transition-colors"
                            onClick={() => setExpandedChunk(expandedChunk === chunk._id ? null : chunk._id)}
                        >
                            <CardContent className="p-4">
                                <div className="flex items-start gap-3">
                                    <div className="flex-1">
                                        <p className={`text-sm text-white ${expandedChunk === chunk._id ? '' : 'line-clamp-2'}`}>
                                            {chunk.text}
                                        </p>
                                        {chunk.taggedSchemas && chunk.taggedSchemas.length > 0 && (
                                            <div className="flex gap-1 mt-2 flex-wrap">
                                                {chunk.taggedSchemas.map(schemaId => {
                                                    const tags = chunk.taxonomies?.[schemaId];
                                                    return Object.entries(tags || {}).map(([key, value]) => (
                                                        <span
                                                            key={`${schemaId}-${key}`}
                                                            className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-300"
                                                        >
                                                            {key}: {String(value)}
                                                        </span>
                                                    ));
                                                })}
                                            </div>
                                        )}
                                    </div>
                                    {expandedChunk === chunk._id ? (
                                        <ChevronUp className="h-4 w-4 text-white/50 flex-shrink-0" />
                                    ) : (
                                        <ChevronDown className="h-4 w-4 text-white/50 flex-shrink-0" />
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </section>

            {/* Tag Dialog */}
            <Dialog open={tagDialogOpen} onOpenChange={setTagDialogOpen}>
                <DialogContent className="bg-zinc-900 border-white/10 max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="text-white">Tag File with Schema</DialogTitle>
                        <DialogDescription>
                            Use AI to automatically classify chunks with a taxonomy schema
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div>
                            <label className="text-sm text-white/60">Select Taxonomy Schema</label>
                            <Select value={selectedSchema} onValueChange={setSelectedSchema}>
                                <SelectTrigger className="bg-white/5 border-white/10 mt-2">
                                    <SelectValue placeholder="Choose a schema" />
                                </SelectTrigger>
                                <SelectContent>
                                    {schemas?.map(s => (
                                        <SelectItem key={s._id} value={s._id}>{s.name} v{s.version}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Agent Selector */}
                        <div>
                            <label className="text-sm text-white/60">AI Agent (optional)</label>
                            <select
                                value={selectedTagAgent}
                                onChange={(e) => setSelectedTagAgent(e.target.value)}
                                className="w-full bg-zinc-800/50 border border-white/10 rounded-lg px-3 py-2 text-white mt-2"
                            >
                                <option value="">Use Classification Model Setting</option>
                                {agents?.map((agent) => (
                                    <option key={agent._id} value={agent._id}>
                                        {agent.name} ({agent.provider}/{agent.providerModel || agent.model})
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Cost Preview */}
                        {taggingPreview && (
                            <Card className="bg-gradient-to-br from-amber-500/10 to-orange-500/5 border-amber-500/20">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm text-amber-300 flex items-center gap-2">
                                        <DollarSign className="h-4 w-4" />
                                        Cost Preview
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3 text-sm">
                                    <div className="grid grid-cols-2 gap-2 text-white/70">
                                        <div>Chunks to tag:</div>
                                        <div className="text-white font-medium">{taggingPreview.file.toBeTagged}</div>
                                        <div>Already tagged:</div>
                                        <div className="text-green-400">{taggingPreview.file.alreadyTagged}</div>
                                    </div>
                                    <div className="border-t border-white/10 pt-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-white/60">Estimated cost:</span>
                                            <span className="text-amber-300 font-mono text-lg">{taggingPreview.cost.formattedCost}</span>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {!selectedSchema && (
                            <Card className="bg-white/5 border-white/10">
                                <CardContent className="p-3 text-sm text-white/40 flex items-center gap-2">
                                    <Info className="h-4 w-4" />
                                    Select a schema to see cost preview
                                </CardContent>
                            </Card>
                        )}

                        {/* Force Re-tag option */}
                        <div className="flex items-center gap-3 pt-2">
                            <Checkbox
                                id="forceRetag"
                                checked={forceRetag}
                                onCheckedChange={(checked) => setForceRetag(checked === true)}
                            />
                            <label htmlFor="forceRetag" className="text-sm text-white/70 cursor-pointer">
                                Force re-tag (re-classify already tagged chunks with improved prompt)
                            </label>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setTagDialogOpen(false)}>Cancel</Button>
                        <Button
                            onClick={handleTagFile}
                            disabled={!selectedSchema || tagging || (taggingPreview?.file.toBeTagged === 0)}
                            className="bg-purple-600 hover:bg-purple-700"
                        >
                            {tagging ? (
                                <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    Tagging...
                                </>
                            ) : (
                                <>
                                    <Tag className="h-4 w-4 mr-2" />
                                    Start Tagging {taggingPreview?.cost.formattedCost && `(${taggingPreview.cost.formattedCost})`}
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
