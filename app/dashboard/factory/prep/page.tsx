"use client";

import { useState } from "react";
import { useQuery, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
    Wand2,
    FileText,
    Tags,
    Download,
    Database,
    AlertTriangle,
    CheckCircle,
    Loader2,
    Trash2,
    Edit,
    Eye,
    ChevronDown,
    ChevronUp,
    Sparkles,
} from "lucide-react";

interface SuggestedDocument {
    title: string;
    content: string;
    predictedTags: Record<string, { value: string; confidence: number }>;
    qualityScore: {
        density: number;
        focus: number;
        retrievability: number;
        schemaFit: number;
    };
    reasoning: string;
}

interface AnalysisResult {
    suggestedDocuments: SuggestedDocument[];
    removedContent: string;
    summary: string;
    gapAnalysis: {
        totalMatrixCoordinates: number;
        existingChunks: number;
        taggedChunks: number;
        newDocumentsCount: number;
        newCoverageHints: string[];
    };
    schemasUsed: { id: string; name: string }[];
}

export default function ContentPrepPage() {
    // Data
    const schemas = useQuery(api.factory.schemas.listSchemas, { activeOnly: true });
    const agents = useQuery(api.ai.listAgents, {});

    // Actions
    const analyzeContent = useAction(api.factory.prep.analyzeContent);
    const directIngest = useAction(api.factory.prep.directIngest);

    // State
    const [rawContent, setRawContent] = useState("");
    const [selectedSchemaIds, setSelectedSchemaIds] = useState<Id<"taxonomy_schemas">[]>([]);
    const [selectedAgentId, setSelectedAgentId] = useState<string>("");
    const [analyzing, setAnalyzing] = useState(false);
    const [ingesting, setIngesting] = useState(false);
    const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
    const [expandedDoc, setExpandedDoc] = useState<number | null>(null);
    const [selectedDocs, setSelectedDocs] = useState<Set<number>>(new Set());

    const handleAnalyze = async () => {
        if (!rawContent.trim() || selectedSchemaIds.length === 0) return;

        setAnalyzing(true);
        try {
            const result = await analyzeContent({
                rawContent,
                schemaIds: selectedSchemaIds,
                agentId: selectedAgentId ? selectedAgentId as any : undefined,
            });
            setAnalysisResult(result as AnalysisResult);
            // Select all documents by default
            setSelectedDocs(new Set(result.suggestedDocuments.map((_: any, i: number) => i)));
        } catch (error) {
            console.error("Analysis failed:", error);
        } finally {
            setAnalyzing(false);
        }
    };

    const handleDirectIngest = async () => {
        if (!analysisResult) return;

        const docsToIngest = analysisResult.suggestedDocuments
            .filter((_, i) => selectedDocs.has(i))
            .map(doc => ({
                title: doc.title,
                content: doc.content,
                tags: doc.predictedTags,
                schemaIds: selectedSchemaIds,
            }));

        if (docsToIngest.length === 0) return;

        setIngesting(true);
        try {
            await directIngest({ documents: docsToIngest });
            // Reset after successful ingest
            setRawContent("");
            setAnalysisResult(null);
            setSelectedDocs(new Set());
        } catch (error) {
            console.error("Ingestion failed:", error);
        } finally {
            setIngesting(false);
        }
    };

    const toggleDocSelection = (index: number) => {
        const newSelected = new Set(selectedDocs);
        if (newSelected.has(index)) {
            newSelected.delete(index);
        } else {
            newSelected.add(index);
        }
        setSelectedDocs(newSelected);
    };

    const getQualityColor = (score: number) => {
        if (score >= 8) return "text-green-400";
        if (score >= 5) return "text-amber-400";
        return "text-red-400";
    };

    const getConfidenceColor = (confidence: number) => {
        if (confidence >= 0.9) return "bg-green-500/20 text-green-300";
        if (confidence >= 0.7) return "bg-amber-500/20 text-amber-300";
        return "bg-red-500/20 text-red-300";
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 p-6">
            <div className="max-w-6xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex items-center gap-3">
                    <Sparkles className="h-8 w-8 text-purple-400" />
                    <div>
                        <h1 className="text-2xl font-bold text-white">Content Preparation</h1>
                        <p className="text-white/60 text-sm">
                            Transform raw content into focused, pre-classified documents
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left: Input Panel */}
                    <div className="lg:col-span-2 space-y-4">
                        {/* Schema Selection */}
                        <Card className="bg-white/5 border-white/10">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-white text-sm flex items-center gap-2">
                                    <Tags className="h-4 w-4 text-purple-400" />
                                    Select Schemas for Classification
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex flex-wrap gap-2">
                                    {schemas?.map(schema => (
                                        <div
                                            key={schema._id}
                                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer transition-all ${selectedSchemaIds.includes(schema._id)
                                                ? "bg-purple-600/30 border border-purple-500/50"
                                                : "bg-white/5 border border-white/10 hover:border-white/30"
                                                }`}
                                            onClick={() => {
                                                setSelectedSchemaIds(prev =>
                                                    prev.includes(schema._id)
                                                        ? prev.filter(id => id !== schema._id)
                                                        : [...prev, schema._id]
                                                );
                                            }}
                                        >
                                            <Checkbox
                                                checked={selectedSchemaIds.includes(schema._id)}
                                                className="h-3 w-3"
                                            />
                                            <span className="text-sm text-white">{schema.name}</span>
                                            <span className="text-xs text-white/40">
                                                ({schema.dimensions.length} dims)
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Raw Content Input */}
                        <Card className="bg-white/5 border-white/10">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-white text-sm flex items-center gap-2">
                                    <FileText className="h-4 w-4 text-blue-400" />
                                    Paste Raw Content
                                </CardTitle>
                                <CardDescription>
                                    Audio transcripts, notes, copied PDF text, or any unstructured content
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Textarea
                                    value={rawContent}
                                    onChange={(e) => setRawContent(e.target.value)}
                                    placeholder="Paste your raw content here..."
                                    className="min-h-[300px] bg-black/30 border-white/10 text-white resize-none"
                                />
                                <div className="flex justify-between items-center mt-3">
                                    <span className="text-xs text-white/40">
                                        {rawContent.length.toLocaleString()} characters
                                    </span>
                                    <Button
                                        onClick={handleAnalyze}
                                        disabled={analyzing || !rawContent.trim() || selectedSchemaIds.length === 0}
                                        className="bg-purple-600 hover:bg-purple-700"
                                    >
                                        {analyzing ? (
                                            <>
                                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                Analyzing...
                                            </>
                                        ) : (
                                            <>
                                                <Wand2 className="h-4 w-4 mr-2" />
                                                Analyze Content
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Analysis Results */}
                        {analysisResult && (
                            <Card className="bg-white/5 border-white/10">
                                <CardHeader>
                                    <CardTitle className="text-white flex items-center justify-between">
                                        <span className="flex items-center gap-2">
                                            <CheckCircle className="h-5 w-5 text-green-400" />
                                            {analysisResult.suggestedDocuments.length} Documents Detected
                                        </span>
                                        <div className="flex gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setSelectedDocs(new Set(
                                                    analysisResult.suggestedDocuments.map((_, i) => i)
                                                ))}
                                            >
                                                Select All
                                            </Button>
                                            <Button
                                                onClick={handleDirectIngest}
                                                disabled={ingesting || selectedDocs.size === 0}
                                                className="bg-green-600 hover:bg-green-700"
                                            >
                                                {ingesting ? (
                                                    <>
                                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                        Ingesting...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Database className="h-4 w-4 mr-2" />
                                                        Ingest {selectedDocs.size} Selected
                                                    </>
                                                )}
                                            </Button>
                                        </div>
                                    </CardTitle>
                                    {analysisResult.summary && (
                                        <CardDescription className="text-white/60">
                                            {analysisResult.summary}
                                        </CardDescription>
                                    )}
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {analysisResult.suggestedDocuments.map((doc, index) => (
                                        <div
                                            key={index}
                                            className={`border rounded-lg transition-all ${selectedDocs.has(index)
                                                ? "bg-green-500/10 border-green-500/30"
                                                : "bg-white/5 border-white/10"
                                                }`}
                                        >
                                            <div
                                                className="p-3 flex items-start gap-3 cursor-pointer"
                                                onClick={() => toggleDocSelection(index)}
                                            >
                                                <Checkbox
                                                    checked={selectedDocs.has(index)}
                                                    className="mt-1"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="font-medium text-white">
                                                            {doc.title}
                                                        </span>
                                                        {Object.entries(doc.predictedTags).map(([key, tag]) => (
                                                            <Badge
                                                                key={key}
                                                                className={`text-xs ${getConfidenceColor(tag.confidence)}`}
                                                            >
                                                                {key}: {tag.value} ({Math.round(tag.confidence * 100)}%)
                                                            </Badge>
                                                        ))}
                                                    </div>
                                                    <div className="flex items-center gap-4 mt-1 text-xs text-white/50">
                                                        <span>{doc.content.length} chars</span>
                                                        <span className={getQualityColor(doc.qualityScore.density)}>
                                                            Density: {doc.qualityScore.density}/10
                                                        </span>
                                                        <span className={getQualityColor(doc.qualityScore.focus)}>
                                                            Focus: {doc.qualityScore.focus}/10
                                                        </span>
                                                    </div>
                                                </div>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setExpandedDoc(expandedDoc === index ? null : index);
                                                    }}
                                                >
                                                    {expandedDoc === index ? (
                                                        <ChevronUp className="h-4 w-4" />
                                                    ) : (
                                                        <Eye className="h-4 w-4" />
                                                    )}
                                                </Button>
                                            </div>
                                            {expandedDoc === index && (
                                                <div className="px-3 pb-3 pt-0">
                                                    <div className="bg-black/30 rounded p-3 text-sm text-white/80 max-h-40 overflow-y-auto">
                                                        {doc.content}
                                                    </div>
                                                    {doc.reasoning && (
                                                        <p className="text-xs text-white/40 mt-2 italic">
                                                            {doc.reasoning}
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        )}
                    </div>

                    {/* Right: Info Panel */}
                    <div className="space-y-4">
                        {/* Gap Analysis */}
                        {analysisResult?.gapAnalysis && (
                            <Card className="bg-gradient-to-br from-purple-500/10 to-pink-500/10 border-purple-500/20">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-white text-sm">📊 Gap Analysis</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-white/60">Matrix Coordinates</span>
                                        <span className="text-white">{analysisResult.gapAnalysis.totalMatrixCoordinates}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-white/60">Existing Chunks</span>
                                        <span className="text-white">{analysisResult.gapAnalysis.existingChunks}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-white/60">Tagged Chunks</span>
                                        <span className="text-white">{analysisResult.gapAnalysis.taggedChunks}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-white/60">New Documents</span>
                                        <span className="text-green-400 font-semibold">+{analysisResult.gapAnalysis.newDocumentsCount}</span>
                                    </div>
                                    {analysisResult.gapAnalysis.newCoverageHints.length > 0 && (
                                        <div className="pt-2 border-t border-white/10">
                                            <span className="text-xs text-white/40">New coverage:</span>
                                            <div className="flex flex-wrap gap-1 mt-1">
                                                {analysisResult.gapAnalysis.newCoverageHints.map((hint, i) => (
                                                    <Badge key={i} variant="outline" className="text-xs text-green-300 border-green-500/30">
                                                        {hint}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {/* Instructions */}
                        <Card className="bg-white/5 border-white/10">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-white text-sm">📋 How It Works</CardTitle>
                            </CardHeader>
                            <CardContent className="text-sm text-white/60 space-y-2">
                                <div className="flex gap-2">
                                    <span className="text-purple-400">1.</span>
                                    <span>Select schemas to classify against</span>
                                </div>
                                <div className="flex gap-2">
                                    <span className="text-purple-400">2.</span>
                                    <span>Paste your raw content</span>
                                </div>
                                <div className="flex gap-2">
                                    <span className="text-purple-400">3.</span>
                                    <span>AI splits into focused pieces & pre-tags</span>
                                </div>
                                <div className="flex gap-2">
                                    <span className="text-purple-400">4.</span>
                                    <span>Review & adjust selections</span>
                                </div>
                                <div className="flex gap-2">
                                    <span className="text-purple-400">5.</span>
                                    <span>Ingest directly (skip PDF upload!)</span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Tips */}
                        <Card className="bg-amber-500/10 border-amber-500/20">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-amber-300 text-sm flex items-center gap-2">
                                    <AlertTriangle className="h-4 w-4" />
                                    Pro Tips
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="text-sm text-white/60 space-y-2">
                                <p>• One topic per document = better retrieval</p>
                                <p>• Remove meta-content (instructions, system notes)</p>
                                <p>• Use terminology that matches your schemas</p>
                                <p>• Review confidence scores before ingesting</p>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}
