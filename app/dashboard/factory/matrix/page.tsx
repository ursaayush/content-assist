"use client";

import { useState, useRef } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
    Plus,
    Edit,
    Trash2,
    Upload,
    Save,
    Filter,
    Code,
    Eye,
    Download,
    Sparkles,
    Loader2,
    Check,
    AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Id } from "@/convex/_generated/dataModel";
import { JsonEditor } from "@/components/ui/json-editor";

const ARENAS = ["Work", "Home", "Social", "Self"];
const ENERGIES = ["Heavy", "Steady", "Flowing"];
const SOURCES = ["People", "Money", "Time", "Self"];
const REACTIONS = ["Fight", "Freeze", "Flee", "Fawn"];
const VECTORS = ["Upregulate", "Downregulate", "Balance"];

// CSV Parser helper
function parseCSV(text: string): Record<string, string>[] {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    const rows: Record<string, string>[] = [];

    for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
        if (values.length === headers.length) {
            const row: Record<string, string> = {};
            headers.forEach((h, idx) => {
                row[h] = values[idx];
            });
            rows.push(row);
        }
    }
    return rows;
}

export default function FactoryMatrixPage() {
    const matrixRows = useQuery(api.factory.matrix.listMatrixRows, {});
    const matrixStats = useQuery(api.factory.matrix.getMatrixStats);
    const agents = useQuery(api.ai.listAgents);

    const createRow = useMutation(api.factory.matrix.createMatrixRow);
    const updateRow = useMutation(api.factory.matrix.updateMatrixRow);
    const deleteRow = useMutation(api.factory.matrix.deleteMatrixRow);
    const bulkUpsert = useMutation(api.factory.matrix.bulkUpsertMatrix);
    const extractFromText = useAction(api.factory.matrix.extractMatrixFromText);

    // Filters
    const [filterArena, setFilterArena] = useState<string>("all");
    const [filterEnergy, setFilterEnergy] = useState<string>("all");

    // Dialog state
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingRow, setEditingRow] = useState<any>(null);

    // Form state
    const [formData, setFormData] = useState({
        arena: "",
        energy: "",
        source: "",
        trap: "",
        reaction: "",
        vector: "",
        targetIdentity: "",
        magicQuestion: "",
        sonicPalette: "",
        notes: "",
    });

    const [showJson, setShowJson] = useState(false);
    const [importDialogOpen, setImportDialogOpen] = useState(false);
    const [importText, setImportText] = useState("");
    const [importError, setImportError] = useState<string | null>(null);
    const [importPreview, setImportPreview] = useState<any[]>([]);
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState<{ created: number, updated: number } | null>(null);

    const csvInputRef = useRef<HTMLInputElement>(null);
    const aiFileInputRef = useRef<HTMLInputElement>(null);

    // AI Extraction state
    const [aiDialogOpen, setAiDialogOpen] = useState(false);
    const [aiExtracting, setAiExtracting] = useState(false);
    const [aiExtractedRows, setAiExtractedRows] = useState<any[]>([]);
    const [aiError, setAiError] = useState<string | null>(null);
    const [aiSourceText, setAiSourceText] = useState("");
    const [selectedAiAgent, setSelectedAiAgent] = useState<string>("");

    const filteredRows = matrixRows?.filter(row => {
        if (filterArena !== "all" && row.arena !== filterArena) return false;
        if (filterEnergy !== "all" && row.energy !== filterEnergy) return false;
        return true;
    });

    // Handle AI file upload (PDF/CSV/TXT)
    const handleAiFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setAiDialogOpen(true);
        setAiExtracting(false); // Don't auto-extract for PDFs
        setAiError(null);
        setAiExtractedRows([]);

        try {
            let text = "";

            if (file.type === "application/pdf") {
                // PDF files can't be read as text in browser - show paste dialog
                setAiSourceText("");
                setAiError("📄 PDF detected! Please copy the text from your PDF and paste it in the text area below, then click 'Analyze with AI'.");
                return;
            } else {
                // Read as text (CSV, TXT)
                text = await file.text();
            }

            setAiSourceText(text);

            // Call AI extraction with optional agent
            const result = await extractFromText({
                text,
                source: file.name.endsWith('.csv') ? 'csv' : 'text',
                agentId: selectedAiAgent ? selectedAiAgent as any : undefined
            });

            if (result.success) {
                setAiExtractedRows(result.rows);
            } else {
                setAiError(result.error || "Extraction failed");
            }
        } catch (err: any) {
            setAiError(err.message);
        } finally {
            setAiExtracting(false);
            if (aiFileInputRef.current) aiFileInputRef.current.value = "";
        }
    };

    // Confirm and save AI extracted rows
    const handleConfirmAiExtraction = async () => {
        if (aiExtractedRows.length === 0) return;
        setAiExtracting(true);
        try {
            // Strip confidence field before saving (it's only for preview)
            const rowsToSave = aiExtractedRows.map(({ confidence, ...row }) => row);
            const result = await bulkUpsert({ rows: rowsToSave });
            setImportResult(result);
            setAiDialogOpen(false);
            setAiExtractedRows([]);
        } catch (err: any) {
            setAiError(err.message);
        } finally {
            setAiExtracting(false);
        }
    };

    const handleOpenCreate = () => {
        setEditingRow(null);
        setFormData({
            arena: "",
            energy: "",
            source: "",
            trap: "",
            reaction: "",
            vector: "",
            targetIdentity: "",
            magicQuestion: "",
            sonicPalette: "",
            notes: "",
        });
        setDialogOpen(true);
    };

    const handleOpenEdit = (row: any) => {
        setEditingRow(row);
        setFormData({
            arena: row.arena,
            energy: row.energy,
            source: row.source,
            trap: row.trap,
            reaction: row.reaction,
            vector: row.vector,
            targetIdentity: row.targetIdentity,
            magicQuestion: row.magicQuestion,
            sonicPalette: row.sonicPalette || "",
            notes: row.notes || "",
        });
        setDialogOpen(true);
    };

    const handleSave = async () => {
        if (editingRow) {
            await updateRow({
                rowId: editingRow._id,
                trap: formData.trap,
                reaction: formData.reaction,
                vector: formData.vector,
                targetIdentity: formData.targetIdentity,
                magicQuestion: formData.magicQuestion,
                sonicPalette: formData.sonicPalette || undefined,
                notes: formData.notes || undefined,
            });
        } else {
            await createRow({
                arena: formData.arena,
                energy: formData.energy,
                source: formData.source,
                trap: formData.trap,
                reaction: formData.reaction,
                vector: formData.vector,
                targetIdentity: formData.targetIdentity,
                magicQuestion: formData.magicQuestion,
                sonicPalette: formData.sonicPalette || undefined,
                notes: formData.notes || undefined,
            });
        }
        setDialogOpen(false);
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

    // Handle CSV/JSON file selection
    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            setImportText(text);
            handleParseImport(text, file.name.endsWith('.csv'));
        };
        reader.readAsText(file);
    };

    // Parse import data (CSV or JSON)
    const handleParseImport = (text: string, isCSV: boolean = false) => {
        setImportError(null);
        try {
            let rows: any[];
            if (isCSV || text.trim().startsWith('arena')) {
                rows = parseCSV(text);
            } else {
                rows = JSON.parse(text);
            }

            // Validate rows
            const requiredFields = ['arena', 'energy', 'source', 'trap', 'reaction', 'vector', 'targetIdentity', 'magicQuestion'];
            const validRows = rows.filter(row => requiredFields.every(f => row[f]));

            if (validRows.length === 0) {
                setImportError("No valid rows found. Required fields: arena, energy, source, trap, reaction, vector, targetIdentity, magicQuestion");
                setImportPreview([]);
            } else {
                setImportPreview(validRows);
                setImportError(null);
            }
        } catch (e: any) {
            setImportError(`Parse error: ${e.message}`);
            setImportPreview([]);
        }
    };

    // Handle import
    const handleImport = async () => {
        if (importPreview.length === 0) return;
        setImporting(true);
        try {
            const result = await bulkUpsert({ rows: importPreview });
            setImportResult(result);
            setImportDialogOpen(false);
            setImportText("");
            setImportPreview([]);
        } catch (e: any) {
            setImportError(`Import failed: ${e.message}`);
        } finally {
            setImporting(false);
        }
    };

    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Diagnostic Matrix</h1>
                    <p className="text-white/60 mt-1">
                        Arena × Energy × Source → Strategy (48 buckets)
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        onClick={handleOpenCreate}
                        className="bg-purple-600 hover:bg-purple-700"
                    >
                        <Plus className="h-4 w-4 mr-2" /> Add Row
                    </Button>
                    {/* AI Smart Import */}
                    <input
                        ref={aiFileInputRef}
                        type="file"
                        accept=".csv,.txt"
                        onChange={handleAiFileUpload}
                        className="hidden"
                    />
                    <Button
                        variant="outline"
                        className="border-purple-500/50 text-purple-300 hover:bg-purple-500/20"
                        onClick={() => {
                            setAiDialogOpen(true);
                            setAiError(null);
                            setAiExtractedRows([]);
                            setAiSourceText("");
                        }}
                    >
                        <Sparkles className="h-4 w-4 mr-2" /> Smart Import
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => setImportDialogOpen(true)}
                    >
                        <Upload className="h-4 w-4 mr-2" /> Import JSON
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowJson(!showJson)}
                    >
                        {showJson ? <Eye className="h-4 w-4 mr-2" /> : <Code className="h-4 w-4 mr-2" />}
                        {showJson ? "Table View" : "JSON View"}
                    </Button>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-4 gap-4">
                <Card className="bg-white/5 border-white/10">
                    <CardContent className="p-4">
                        <div className="text-2xl font-bold text-white">{matrixStats?.totalRows ?? 0}</div>
                        <p className="text-xs text-white/50">Rows Defined</p>
                    </CardContent>
                </Card>
                <Card className="bg-white/5 border-white/10">
                    <CardContent className="p-4">
                        <div className="text-2xl font-bold text-white">{matrixStats?.coverage ?? "0%"}</div>
                        <p className="text-xs text-white/50">Coverage</p>
                    </CardContent>
                </Card>
                <Card className="bg-white/5 border-white/10">
                    <CardContent className="p-4">
                        <div className="text-2xl font-bold text-red-400">{matrixStats?.byReaction?.["Fight"] ?? 0}</div>
                        <p className="text-xs text-white/50">Fight Responses</p>
                    </CardContent>
                </Card>
                <Card className="bg-white/5 border-white/10">
                    <CardContent className="p-4">
                        <div className="text-2xl font-bold text-blue-400">{matrixStats?.byReaction?.["Freeze"] ?? 0}</div>
                        <p className="text-xs text-white/50">Freeze Responses</p>
                    </CardContent>
                </Card>
            </div>

            {/* Filters */}
            <div className="flex items-center gap-4">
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

            {/* JSON View */}
            {showJson ? (
                <JsonEditor
                    title="Diagnostic Matrix (JSON)"
                    value={filteredRows || []}
                    readOnly={true}
                    minHeight="400px"
                />
            ) : (
                <>
                    {/* Table */}
                    <Card className="bg-white/5 border-white/10">
                        <Table>
                            <TableHeader>
                                <TableRow className="border-white/10">
                                    <TableHead className="text-white/60">Arena</TableHead>
                                    <TableHead className="text-white/60">Energy</TableHead>
                                    <TableHead className="text-white/60">Source</TableHead>
                                    <TableHead className="text-white/60">Reaction</TableHead>
                                    <TableHead className="text-white/60">Vector</TableHead>
                                    <TableHead className="text-white/60">Target Identity</TableHead>
                                    <TableHead className="text-white/60">Magic Question</TableHead>
                                    <TableHead className="text-white/60 w-20">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredRows?.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={8} className="text-center text-white/50 py-8">
                                            No matrix rows found. Click "Add Row" to create one.
                                        </TableCell>
                                    </TableRow>
                                )}
                                {filteredRows?.map((row) => (
                                    <TableRow key={row._id} className="border-white/10 hover:bg-white/5">
                                        <TableCell className="text-white">{row.arena}</TableCell>
                                        <TableCell className="text-white">{row.energy}</TableCell>
                                        <TableCell className="text-white">{row.source}</TableCell>
                                        <TableCell>
                                            <span className={`px-2 py-1 rounded text-xs ${getReactionColor(row.reaction)}`}>
                                                {row.reaction}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-white/70">{row.vector}</TableCell>
                                        <TableCell className="text-white/70 truncate max-w-[150px]">{row.targetIdentity}</TableCell>
                                        <TableCell className="text-white/50 truncate max-w-[200px] text-xs">{row.magicQuestion}</TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleOpenEdit(row)}
                                                >
                                                    <Edit className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => deleteRow({ rowId: row._id })}
                                                >
                                                    <Trash2 className="h-4 w-4 text-red-400" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </Card>
                </>
            )}
            {/* Add/Edit Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="bg-zinc-900 border-white/10 max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-white">
                            {editingRow ? "Edit Matrix Row" : "Add Matrix Row"}
                        </DialogTitle>
                        <DialogDescription>
                            Define the strategy for a specific Arena × Energy × Source combination
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        {/* Coordinates */}
                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <Label>Arena</Label>
                                <Select
                                    value={formData.arena}
                                    onValueChange={(v) => setFormData({ ...formData, arena: v })}
                                    disabled={!!editingRow}
                                >
                                    <SelectTrigger className="bg-white/5 border-white/10">
                                        <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {ARENAS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label>Energy</Label>
                                <Select
                                    value={formData.energy}
                                    onValueChange={(v) => setFormData({ ...formData, energy: v })}
                                    disabled={!!editingRow}
                                >
                                    <SelectTrigger className="bg-white/5 border-white/10">
                                        <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {ENERGIES.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label>Source</Label>
                                <Select
                                    value={formData.source}
                                    onValueChange={(v) => setFormData({ ...formData, source: v })}
                                    disabled={!!editingRow}
                                >
                                    <SelectTrigger className="bg-white/5 border-white/10">
                                        <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {SOURCES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {/* Outputs */}
                        <div>
                            <Label>Trap (The Pain Statement)</Label>
                            <Input
                                value={formData.trap}
                                onChange={(e) => setFormData({ ...formData, trap: e.target.value })}
                                placeholder="e.g., I carry this entire team"
                                className="bg-white/5 border-white/10"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label>Reaction</Label>
                                <Select
                                    value={formData.reaction}
                                    onValueChange={(v) => setFormData({ ...formData, reaction: v })}
                                >
                                    <SelectTrigger className="bg-white/5 border-white/10">
                                        <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {REACTIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label>Vector</Label>
                                <Select
                                    value={formData.vector}
                                    onValueChange={(v) => setFormData({ ...formData, vector: v })}
                                >
                                    <SelectTrigger className="bg-white/5 border-white/10">
                                        <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {VECTORS.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div>
                            <Label>Target Identity</Label>
                            <Input
                                value={formData.targetIdentity}
                                onChange={(e) => setFormData({ ...formData, targetIdentity: e.target.value })}
                                placeholder="e.g., The Standard"
                                className="bg-white/5 border-white/10"
                            />
                        </div>

                        <div>
                            <Label>Magic Question</Label>
                            <Textarea
                                value={formData.magicQuestion}
                                onChange={(e) => setFormData({ ...formData, magicQuestion: e.target.value })}
                                placeholder="e.g., Are you leading them, or fighting them?"
                                className="bg-white/5 border-white/10"
                            />
                        </div>

                        <div>
                            <Label>Sonic Palette (Optional)</Label>
                            <Input
                                value={formData.sonicPalette}
                                onChange={(e) => setFormData({ ...formData, sonicPalette: e.target.value })}
                                placeholder="e.g., The Ocean"
                                className="bg-white/5 border-white/10"
                            />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave} className="bg-purple-600 hover:bg-purple-700">
                            <Save className="h-4 w-4 mr-2" /> Save
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Import Dialog */}
            <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
                <DialogContent className="bg-zinc-900 border-white/10 max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-white">Import Matrix Data</DialogTitle>
                        <DialogDescription>
                            Upload a CSV or JSON file, or paste data directly
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        {/* File Upload */}
                        <div>
                            <input
                                ref={csvInputRef}
                                type="file"
                                accept=".csv,.json"
                                onChange={handleFileSelect}
                                className="hidden"
                            />
                            <Button
                                variant="outline"
                                onClick={() => csvInputRef.current?.click()}
                            >
                                <Upload className="h-4 w-4 mr-2" />
                                Choose File (CSV or JSON)
                            </Button>
                        </div>

                        {/* Or paste text */}
                        <div>
                            <Label>Or paste CSV/JSON data:</Label>
                            <Textarea
                                value={importText}
                                onChange={(e) => {
                                    setImportText(e.target.value);
                                    handleParseImport(e.target.value);
                                }}
                                placeholder={`arena,energy,source,trap,reaction,vector,targetIdentity,magicQuestion
Work,Heavy,People,I carry this team,Fight,Downregulate,The Standard,Are you leading or fighting?`}
                                className="bg-black/30 text-green-300 font-mono text-xs border-white/10 min-h-[150px] mt-2"
                            />
                        </div>

                        {/* Error */}
                        {importError && (
                            <div className="p-3 rounded bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
                                {importError}
                            </div>
                        )}

                        {/* Preview */}
                        {importPreview.length > 0 && (
                            <div className="p-3 rounded bg-green-500/10 border border-green-500/20">
                                <div className="text-green-300 text-sm">
                                    ✓ Ready to import {importPreview.length} rows
                                </div>
                                <div className="text-green-200/60 text-xs mt-1">
                                    First row: {importPreview[0].arena} / {importPreview[0].energy} / {importPreview[0].source}
                                </div>
                            </div>
                        )}

                        {/* Import Result */}
                        {importResult && (
                            <div className="p-3 rounded bg-blue-500/10 border border-blue-500/20 text-blue-300 text-sm">
                                Imported: {importResult.created} created, {importResult.updated} updated
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setImportDialogOpen(false)}>Cancel</Button>
                        <Button
                            onClick={handleImport}
                            disabled={importPreview.length === 0 || importing}
                            className="bg-purple-600 hover:bg-purple-700"
                        >
                            {importing ? "Importing..." : `Import ${importPreview.length} Rows`}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* AI Smart Import Dialog */}
            <Dialog open={aiDialogOpen} onOpenChange={setAiDialogOpen}>
                <DialogContent className="bg-zinc-900 border-white/10 max-w-2xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-white flex items-center gap-2">
                            <Sparkles className="h-5 w-5 text-purple-400" />
                            AI Smart Import
                        </DialogTitle>
                        <DialogDescription>
                            Paste text or upload a file for AI to extract matrix data
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                        {/* Agent Selector */}
                        <div className="space-y-2">
                            <label className="text-sm text-zinc-400">AI Agent (optional)</label>
                            <select
                                value={selectedAiAgent}
                                onChange={(e) => setSelectedAiAgent(e.target.value)}
                                className="w-full bg-zinc-800 border border-white/10 rounded-lg px-3 py-2 text-white"
                            >
                                <option value="">Default (GPT-4o)</option>
                                {agents?.map((agent) => (
                                    <option key={agent._id} value={agent._id}>
                                        {agent.name} ({agent.provider}/{agent.providerModel || agent.model})
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* File Upload or Paste Text - Show when not extracting and no rows yet */}
                        {!aiExtracting && aiExtractedRows.length === 0 && (
                            <div className="space-y-3">
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        onClick={() => aiFileInputRef.current?.click()}
                                    >
                                        <Upload className="h-4 w-4 mr-2" />
                                        Upload CSV/TXT
                                    </Button>
                                    <span className="text-white/40 self-center">or paste text below</span>
                                </div>

                                <Textarea
                                    value={aiSourceText}
                                    onChange={(e) => setAiSourceText(e.target.value)}
                                    placeholder={`Paste your matrix data here...

Example formats:
- CSV: arena,energy,source,trap,reaction,vector,targetIdentity,magicQuestion
- Plain text: "Work energy is heavy, source is people, the trap is 'I carry this team'..."
- Any format with matrix-like data`}
                                    className="bg-black/30 text-white/80 font-mono text-xs border-white/10 min-h-[150px]"
                                />

                                <Button
                                    onClick={async () => {
                                        if (!aiSourceText.trim()) return;
                                        setAiExtracting(true);
                                        setAiError(null);
                                        try {
                                            const result = await extractFromText({
                                                text: aiSourceText,
                                                source: 'text',
                                                agentId: selectedAiAgent ? selectedAiAgent as any : undefined
                                            });
                                            if (result.success) {
                                                setAiExtractedRows(result.rows);
                                            } else {
                                                setAiError(result.error || "Extraction failed");
                                            }
                                        } catch (err: any) {
                                            setAiError(err.message);
                                        } finally {
                                            setAiExtracting(false);
                                        }
                                    }}
                                    disabled={!aiSourceText.trim()}
                                    className="bg-purple-600 hover:bg-purple-700"
                                >
                                    <Sparkles className="h-4 w-4 mr-2" />
                                    Analyze with AI
                                </Button>
                            </div>
                        )}

                        {/* Extracting Status */}
                        {aiExtracting && (
                            <div className="flex items-center gap-3 p-4 rounded-lg bg-purple-500/10 border border-purple-500/20">
                                <Loader2 className="h-5 w-5 animate-spin text-purple-400" />
                                <span className="text-purple-300">Analyzing content with AI...</span>
                            </div>
                        )}

                        {/* Error */}
                        {aiError && (
                            <div className="flex items-start gap-3 p-4 rounded-lg bg-red-500/10 border border-red-500/20">
                                <AlertCircle className="h-5 w-5 text-red-400 mt-0.5" />
                                <div className="text-red-300 text-sm">{aiError}</div>
                            </div>
                        )}

                        {/* Source Preview - only show when rows are ready */}
                        {aiSourceText && aiExtractedRows.length > 0 && (
                            <div className="p-3 rounded-lg bg-white/5">
                                <div className="text-xs text-white/50 mb-1">Source Preview:</div>
                                <pre className="text-xs text-white/60 overflow-auto max-h-20">
                                    {aiSourceText.substring(0, 300)}{aiSourceText.length > 300 ? "..." : ""}
                                </pre>
                            </div>
                        )}

                        {/* Extracted Rows Preview */}
                        {aiExtractedRows.length > 0 && (
                            <div className="space-y-3">
                                <div className="flex items-center gap-2 text-green-300">
                                    <Check className="h-4 w-4" />
                                    <span>Found {aiExtractedRows.length} matrix rows</span>
                                </div>

                                <div className="max-h-80 overflow-auto space-y-2">
                                    {aiExtractedRows.map((row, i) => (
                                        <div key={i} className="p-3 rounded-lg bg-white/5 border border-white/10">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-sm font-medium text-white">
                                                    {row.arena} × {row.energy} × {row.source}
                                                </span>
                                                <span className={`text-xs px-2 py-0.5 rounded ${row.confidence >= 0.8 ? 'bg-green-500/20 text-green-300' :
                                                    row.confidence >= 0.5 ? 'bg-amber-500/20 text-amber-300' :
                                                        'bg-red-500/20 text-red-300'
                                                    }`}>
                                                    {Math.round(row.confidence * 100)}% confidence
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 text-xs">
                                                <div><span className="text-white/50">Trap:</span> <span className="text-white/80">{row.trap}</span></div>
                                                <div><span className="text-white/50">Reaction:</span> <span className="text-white/80">{row.reaction}</span></div>
                                                <div><span className="text-white/50">Vector:</span> <span className="text-white/80">{row.vector}</span></div>
                                                <div><span className="text-white/50">Identity:</span> <span className="text-white/80">{row.targetIdentity}</span></div>
                                            </div>
                                            <div className="text-xs mt-1">
                                                <span className="text-white/50">Magic Q:</span> <span className="text-purple-300">"{row.magicQuestion}"</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button variant="ghost" onClick={() => {
                            setAiDialogOpen(false);
                            setAiExtractedRows([]);
                            setAiError(null);
                        }}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleConfirmAiExtraction}
                            disabled={aiExtractedRows.length === 0 || aiExtracting}
                            className="bg-purple-600 hover:bg-purple-700"
                        >
                            {aiExtracting ? (
                                <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Check className="h-4 w-4 mr-2" />
                                    Confirm & Save {aiExtractedRows.length} Rows
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
