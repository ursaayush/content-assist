"use client";

import { useState } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
    FileText,
    Trash2,
    Download,
    Copy,
    Eye,
    Search,
    Filter,
    ChevronDown,
    ChevronUp,
    FileJson,
    Clock,
    Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Id } from "@/convex/_generated/dataModel";

const ARENAS = ["Work", "Home", "Social", "Self"];
const ENERGIES = ["Heavy", "Steady", "Flowing"];

export default function FactoryHistoryPage() {
    // Data
    const scripts = useQuery(api.factory.generation.listScripts, {});

    // Mutations & Actions
    const generateSidecar = useAction(api.factory.generation.generateSidecar);
    const deleteScript = useMutation(api.factory.generation.deleteScript);

    // UI State
    const [searchQuery, setSearchQuery] = useState("");
    const [filterArena, setFilterArena] = useState<string>("all");
    const [filterEnergy, setFilterEnergy] = useState<string>("all");
    const [selectedScript, setSelectedScript] = useState<any>(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [scriptToDelete, setScriptToDelete] = useState<Id<"factory_scripts"> | null>(null);

    // Filter scripts
    const filteredScripts = scripts?.filter(script => {
        if (searchQuery && !script.title.toLowerCase().includes(searchQuery.toLowerCase())) {
            return false;
        }
        if (filterArena !== "all" && script.coordinates.arena !== filterArena) {
            return false;
        }
        if (filterEnergy !== "all" && script.coordinates.energy !== filterEnergy) {
            return false;
        }
        return true;
    });

    const formatDate = (timestamp: number) => {
        return new Date(timestamp).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
    };

    const downloadMarkdown = (script: any) => {
        const md = `# ${script.title}

**Generated:** ${formatDate(script.createdAt)}
**Coordinates:** ${script.coordinates.arena} × ${script.coordinates.energy} × ${script.coordinates.source}

---

${script.content}
`;
        const blob = new Blob([md], { type: "text/markdown" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${script.title.replace(/\s+/g, "_")}.md`;
        a.click();
    };

    const downloadSidecar = async (script: any) => {
        let sidecar = script.sidecar;
        if (!sidecar) {
            sidecar = await generateSidecar({ scriptId: script._id });
        }
        const blob = new Blob([JSON.stringify(sidecar, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${script.title.replace(/\s+/g, "_")}_sidecar.json`;
        a.click();
    };

    const handleDelete = async () => {
        if (scriptToDelete) {
            await deleteScript({ scriptId: scriptToDelete });
            setDeleteDialogOpen(false);
            setScriptToDelete(null);
            if (selectedScript?._id === scriptToDelete) {
                setSelectedScript(null);
            }
        }
    };

    const getReactionColor = (reaction: string) => {
        switch (reaction) {
            case "Fight": return "bg-red-500/20 text-red-300";
            case "Freeze": return "bg-blue-500/20 text-blue-300";
            case "Flee": return "bg-amber-500/20 text-amber-300";
            case "Fawn": return "bg-green-500/20 text-green-300";
            default: return "bg-white/10 text-white/60";
        }
    };

    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-white">Generation History</h1>
                <p className="text-white/60 mt-1">
                    View and manage past script generations
                </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
                <Card className="bg-white/5 border-white/10">
                    <CardContent className="p-4">
                        <div className="text-2xl font-bold text-white">{scripts?.length ?? 0}</div>
                        <p className="text-xs text-white/50">Total Scripts</p>
                    </CardContent>
                </Card>
                <Card className="bg-white/5 border-white/10">
                    <CardContent className="p-4">
                        <div className="text-2xl font-bold text-white">
                            {scripts?.reduce((sum, s) => sum + (s.tokenUsage?.outputTokens || 0), 0).toLocaleString() ?? 0}
                        </div>
                        <p className="text-xs text-white/50">Total Tokens Generated</p>
                    </CardContent>
                </Card>
                <Card className="bg-white/5 border-white/10">
                    <CardContent className="p-4">
                        <div className="text-2xl font-bold text-white">
                            {scripts?.reduce((sum, s) => sum + s.blocks.reduce((bsum: number, b: any) => bsum + b.wordCount, 0), 0).toLocaleString() ?? 0}
                        </div>
                        <p className="text-xs text-white/50">Total Words</p>
                    </CardContent>
                </Card>
            </div>

            {/* Filters */}
            <div className="flex items-center gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-white/50" />
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search scripts..."
                        className="pl-10 bg-white/5 border-white/10"
                    />
                </div>
                <Filter className="h-4 w-4 text-white/50" />
                <Select value={filterArena} onValueChange={setFilterArena}>
                    <SelectTrigger className="w-32 bg-white/5 border-white/10">
                        <SelectValue placeholder="Arena" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Arenas</SelectItem>
                        {ARENAS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                    </SelectContent>
                </Select>
                <Select value={filterEnergy} onValueChange={setFilterEnergy}>
                    <SelectTrigger className="w-32 bg-white/5 border-white/10">
                        <SelectValue placeholder="Energy" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Energies</SelectItem>
                        {ENERGIES.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>

            {/* Scripts List */}
            <div className="grid gap-3">
                {filteredScripts?.length === 0 && (
                    <Card className="bg-white/5 border-white/10">
                        <CardContent className="p-8 text-center">
                            <FileText className="h-12 w-12 text-white/20 mx-auto mb-4" />
                            <p className="text-white/50">No scripts found</p>
                            <p className="text-white/30 text-sm mt-1">Generate a script to see it here</p>
                        </CardContent>
                    </Card>
                )}

                {filteredScripts?.map((script) => (
                    <Card
                        key={script._id}
                        className={`bg-white/5 border-white/10 cursor-pointer hover:bg-white/10 transition-colors ${selectedScript?._id === script._id ? "ring-2 ring-purple-500" : ""
                            }`}
                        onClick={() => setSelectedScript(script)}
                    >
                        <CardContent className="p-4">
                            <div className="flex items-start gap-4">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium text-white">{script.title}</span>
                                        <span className={`text-xs px-2 py-0.5 rounded ${getReactionColor(script.strategyRow?.reaction)}`}>
                                            {script.strategyRow?.reaction}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-4 mt-2 text-xs text-white/50">
                                        <span className="flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            {formatDate(script.createdAt)}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Layers className="h-3 w-3" />
                                            {script.coordinates.arena} × {script.coordinates.energy} × {script.coordinates.source}
                                        </span>
                                        <span>{script.blocks.length} blocks</span>
                                        <span>{script.blocks.reduce((sum: number, b: any) => sum + b.wordCount, 0)} words</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            copyToClipboard(script.content);
                                        }}
                                    >
                                        <Copy className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            downloadMarkdown(script);
                                        }}
                                    >
                                        <Download className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            downloadSidecar(script);
                                        }}
                                    >
                                        <FileJson className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setScriptToDelete(script._id);
                                            setDeleteDialogOpen(true);
                                        }}
                                    >
                                        <Trash2 className="h-4 w-4 text-red-400" />
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Script Detail Panel */}
            {selectedScript && (
                <Card className="bg-white/5 border-white/10">
                    <CardHeader className="flex-row items-center justify-between">
                        <div>
                            <CardTitle className="text-white">{selectedScript.title}</CardTitle>
                            <CardDescription>
                                {selectedScript.coordinates.arena} × {selectedScript.coordinates.energy} × {selectedScript.coordinates.source}
                            </CardDescription>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedScript(null)}
                        >
                            <ChevronUp className="h-4 w-4" />
                        </Button>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {/* Strategy */}
                        <div className="p-3 rounded-lg bg-white/5">
                            <div className="text-xs text-white/50 mb-2">Strategy</div>
                            <div className="grid grid-cols-3 gap-4 text-sm">
                                <div>
                                    <span className="text-white/50">Vector:</span>
                                    <span className="ml-2 text-white">{selectedScript.strategyRow?.vector}</span>
                                </div>
                                <div>
                                    <span className="text-white/50">Target:</span>
                                    <span className="ml-2 text-white">{selectedScript.strategyRow?.targetIdentity}</span>
                                </div>
                                <div className="col-span-3">
                                    <span className="text-white/50">Magic Q:</span>
                                    <span className="ml-2 text-white">&quot;{selectedScript.strategyRow?.magicQuestion}&quot;</span>
                                </div>
                            </div>
                        </div>

                        {/* Blocks */}
                        <div>
                            <div className="text-xs text-white/50 mb-2">Blocks</div>
                            <div className="flex gap-2 flex-wrap">
                                {selectedScript.blocks.map((block: any, i: number) => (
                                    <span
                                        key={i}
                                        className="text-xs px-2 py-1 rounded bg-purple-500/20 text-purple-300"
                                    >
                                        {block.name} ({block.wordCount}w)
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Content */}
                        <div>
                            <div className="text-xs text-white/50 mb-2">Content</div>
                            <pre className="whitespace-pre-wrap text-sm text-white/80 bg-black/30 p-4 rounded-lg max-h-96 overflow-y-auto">
                                {selectedScript.content}
                            </pre>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Delete Confirmation */}
            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent className="bg-zinc-900 border-white/10">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-white">Delete Script?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. The script will be permanently deleted.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
