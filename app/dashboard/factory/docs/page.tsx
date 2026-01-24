"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    BookOpen,
    Upload,
    Tags,
    Wand2,
    Database,
    Settings,
    FileText,
    Layers,
    Filter,
    CheckCircle,
    ArrowRight,
    Lightbulb,
    AlertTriangle,
    Sparkles,
    Search,
    Users,
    FileCheck,
    Cpu,
    Target,
    Workflow,
    X
} from "lucide-react";

type TabKey = "overview" | "setup" | "classification" | "generation" | "agents" | "reference" | "troubleshooting";

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: "overview", label: "Overview", icon: <BookOpen className="h-4 w-4" /> },
    { key: "setup", label: "Setup Guide", icon: <Settings className="h-4 w-4" /> },
    { key: "classification", label: "Classification", icon: <Tags className="h-4 w-4" /> },
    { key: "generation", label: "Generation", icon: <Wand2 className="h-4 w-4" /> },
    { key: "agents", label: "Agents & Files", icon: <Users className="h-4 w-4" /> },
    { key: "reference", label: "Quick Reference", icon: <FileCheck className="h-4 w-4" /> },
    { key: "troubleshooting", label: "Troubleshooting", icon: <AlertTriangle className="h-4 w-4" /> },
];

export default function FactoryDocsPage() {
    const [activeTab, setActiveTab] = useState<TabKey>("overview");
    const [searchQuery, setSearchQuery] = useState("");

    const renderTabContent = () => {
        switch (activeTab) {
            case "overview":
                return <OverviewTab />;
            case "setup":
                return <SetupTab />;
            case "classification":
                return <ClassificationTab />;
            case "generation":
                return <GenerationTab />;
            case "agents":
                return <AgentsTab />;
            case "reference":
                return <ReferenceTab searchQuery={searchQuery} />;
            case "troubleshooting":
                return <TroubleshootingTab />;
            default:
                return <OverviewTab />;
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 p-6">
            <div className="max-w-6xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <BookOpen className="h-8 w-8 text-purple-400" />
                        <div>
                            <h1 className="text-2xl font-bold text-white">Factory Documentation</h1>
                            <p className="text-white/60 text-sm">Complete guide to the Script Factory system</p>
                        </div>
                    </div>
                    {activeTab === "reference" && (
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                            <Input
                                placeholder="Search reference..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-9 w-64 bg-white/5 border-white/10"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2"
                                >
                                    <X className="h-4 w-4 text-white/40 hover:text-white" />
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Tab Navigation */}
                <div className="flex flex-wrap gap-2 border-b border-white/10 pb-4">
                    {TABS.map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${activeTab === tab.key
                                    ? "bg-purple-600 text-white"
                                    : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
                                }`}
                        >
                            {tab.icon}
                            <span className="text-sm">{tab.label}</span>
                        </button>
                    ))}
                </div>

                {/* Tab Content */}
                <div className="space-y-6">
                    {renderTabContent()}
                </div>

                {/* Footer */}
                <div className="text-center pt-8 border-t border-white/10">
                    <p className="text-white/40 text-sm">
                        Factory Documentation v2.0 — Last updated January 2026
                    </p>
                </div>
            </div>
        </div>
    );
}

// ============================================
// TAB: Overview
// ============================================
function OverviewTab() {
    return (
        <div className="space-y-6">
            {/* Hero */}
            <Card className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 border-purple-500/20">
                <CardContent className="p-6">
                    <h2 className="text-xl font-bold text-white mb-4">What is the Script Factory?</h2>
                    <p className="text-white/80 mb-4">
                        The Script Factory is an AI-powered content generation system that creates personalized
                        transformational scripts by combining your knowledge, psychological strategies, and AI generation.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="bg-white/5 p-4 rounded-lg text-center">
                            <Database className="h-8 w-8 text-blue-400 mx-auto mb-2" />
                            <h4 className="font-semibold text-white">Knowledge Base</h4>
                            <p className="text-xs text-white/60">Your PDFs & content</p>
                        </div>
                        <div className="bg-white/5 p-4 rounded-lg text-center">
                            <Tags className="h-8 w-8 text-green-400 mx-auto mb-2" />
                            <h4 className="font-semibold text-white">Taxonomy</h4>
                            <p className="text-xs text-white/60">Classification system</p>
                        </div>
                        <div className="bg-white/5 p-4 rounded-lg text-center">
                            <Layers className="h-8 w-8 text-amber-400 mx-auto mb-2" />
                            <h4 className="font-semibold text-white">Strategy Matrix</h4>
                            <p className="text-xs text-white/60">Psychological approach</p>
                        </div>
                        <div className="bg-white/5 p-4 rounded-lg text-center">
                            <Wand2 className="h-8 w-8 text-purple-400 mx-auto mb-2" />
                            <h4 className="font-semibold text-white">AI Generation</h4>
                            <p className="text-xs text-white/60">Creates scripts</p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Data Flow Diagram */}
            <Card className="bg-white/5 border-white/10">
                <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                        <Workflow className="h-5 w-5 text-purple-400" />
                        How It Works: Data Flow
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-white/10">
                                    <th className="text-left p-3 text-white/60">Step</th>
                                    <th className="text-left p-3 text-white/60">Process</th>
                                    <th className="text-left p-3 text-white/60">Input</th>
                                    <th className="text-left p-3 text-white/60">Output</th>
                                </tr>
                            </thead>
                            <tbody className="text-white/80">
                                <tr className="border-b border-white/5">
                                    <td className="p-3"><span className="bg-blue-600 px-2 py-0.5 rounded text-xs">1</span></td>
                                    <td className="p-3">Upload PDFs</td>
                                    <td className="p-3">PDF files</td>
                                    <td className="p-3">Stored files</td>
                                </tr>
                                <tr className="border-b border-white/5">
                                    <td className="p-3"><span className="bg-blue-600 px-2 py-0.5 rounded text-xs">2</span></td>
                                    <td className="p-3">Process (Extract + Embed)</td>
                                    <td className="p-3">PDF content</td>
                                    <td className="p-3">Text chunks + vectors</td>
                                </tr>
                                <tr className="border-b border-white/5">
                                    <td className="p-3"><span className="bg-green-600 px-2 py-0.5 rounded text-xs">3</span></td>
                                    <td className="p-3">Tag with Schema</td>
                                    <td className="p-3">Chunks + Schema</td>
                                    <td className="p-3">Classified chunks</td>
                                </tr>
                                <tr className="border-b border-white/5">
                                    <td className="p-3"><span className="bg-amber-600 px-2 py-0.5 rounded text-xs">4</span></td>
                                    <td className="p-3">Select Coordinates</td>
                                    <td className="p-3">Arena/Energy/Source</td>
                                    <td className="p-3">Strategy lookup</td>
                                </tr>
                                <tr className="border-b border-white/5">
                                    <td className="p-3"><span className="bg-purple-600 px-2 py-0.5 rounded text-xs">5</span></td>
                                    <td className="p-3">RAG Retrieval</td>
                                    <td className="p-3">Coordinates + Filters</td>
                                    <td className="p-3">Relevant chunks</td>
                                </tr>
                                <tr>
                                    <td className="p-3"><span className="bg-pink-600 px-2 py-0.5 rounded text-xs">6</span></td>
                                    <td className="p-3">AI Generation</td>
                                    <td className="p-3">Strategy + Chunks + Templates</td>
                                    <td className="p-3">Complete script</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>

            {/* Two Types of Knowledge */}
            <Card className="bg-amber-500/10 border-amber-500/20">
                <CardHeader>
                    <CardTitle className="text-amber-300 flex items-center gap-2">
                        <Lightbulb className="h-5 w-5" />
                        Critical Concept: Two Types of Knowledge
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-black/30 p-4 rounded-lg">
                            <h4 className="font-semibold text-green-400 mb-2">✅ RAG Content (Knowledge Base)</h4>
                            <p className="text-sm text-white/70 mb-2">
                                User-facing techniques, stories, exercises that are <strong>retrieved conditionally</strong> based on coordinates.
                            </p>
                            <ul className="text-xs text-white/60 space-y-1">
                                <li>• Breathwork techniques</li>
                                <li>• Guided exercises</li>
                                <li>• Client stories & examples</li>
                                <li>• Specific interventions per coordinate</li>
                            </ul>
                        </div>
                        <div className="bg-black/30 p-4 rounded-lg">
                            <h4 className="font-semibold text-purple-400 mb-2">📎 Agent Files (Always Injected)</h4>
                            <p className="text-sm text-white/70 mb-2">
                                Philosophy, methodology, structure guidelines that are <strong>always included</strong> via agent attachments.
                            </p>
                            <ul className="text-xs text-white/60 space-y-1">
                                <li>• System philosophy</li>
                                <li>• Writing style guides</li>
                                <li>• Methodology documentation</li>
                                <li>• Structure/format instructions</li>
                            </ul>
                        </div>
                    </div>
                    <p className="text-sm text-amber-200 mt-4">
                        <strong>Key Insight:</strong> Don't put philosophy docs in the Knowledge Base — attach them to your generation agents instead!
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}

// ============================================
// TAB: Setup Guide
// ============================================
function SetupTab() {
    return (
        <div className="space-y-6">
            <Card className="bg-white/5 border-white/10">
                <CardHeader>
                    <CardTitle className="text-white">First-Time Setup Checklist</CardTitle>
                    <CardDescription>Complete these steps in order</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        {[
                            { step: 1, title: "Create Taxonomy Schemas", location: "Settings → Taxonomy Schemas", desc: "Define how content will be classified (e.g., Reaction: Fight/Freeze/Flee/Fawn)" },
                            { step: 2, title: "Create Block Templates", location: "Settings → Block Templates", desc: "Define script structure (Hook, Breath, Reframe, Activation)" },
                            { step: 3, title: "Upload PDFs", location: "Knowledge", desc: "Upload your source material (techniques, exercises, stories)" },
                            { step: 4, title: "Process PDFs", location: "Knowledge → Process button", desc: "AI extracts text and creates searchable chunks" },
                            { step: 5, title: "Tag Content", location: "Knowledge → Tag button", desc: "AI classifies each chunk using your schemas" },
                            { step: 6, title: "Fill Diagnostic Matrix", location: "Matrix", desc: "Define strategy for each coordinate (Arena/Energy/Source)" },
                            { step: 7, title: "Configure Agent", location: "Brain → Agent Roster", desc: "Attach philosophy PDFs to your generation agent" },
                            { step: 8, title: "Generate!", location: "Generate", desc: "Select coordinates and create scripts" },
                        ].map(item => (
                            <div key={item.step} className="flex items-start gap-4 p-3 bg-white/5 rounded-lg">
                                <span className="bg-purple-600 text-white text-sm px-2.5 py-1 rounded shrink-0">
                                    {item.step}
                                </span>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <strong className="text-white">{item.title}</strong>
                                        <span className="text-xs bg-white/10 px-2 py-0.5 rounded text-white/60">{item.location}</span>
                                    </div>
                                    <p className="text-sm text-white/60 mt-1">{item.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

// ============================================
// TAB: Classification
// ============================================
function ClassificationTab() {
    return (
        <div className="space-y-6">
            <Card className="bg-white/5 border-white/10">
                <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                        <Tags className="h-5 w-5 text-green-400" />
                        How Classification Works
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <p className="text-white/80">
                        Classification is what makes your content retrievable. When you "Tag" a PDF,
                        AI reads each chunk and assigns values from your schema dimensions.
                    </p>

                    <div className="bg-black/30 p-4 rounded-lg">
                        <h4 className="text-white font-semibold mb-2">Example: Tagging a Breathwork PDF</h4>
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-white/10">
                                    <th className="text-left p-2 text-white/60">Chunk Text</th>
                                    <th className="text-left p-2 text-white/60">Assigned Tags</th>
                                </tr>
                            </thead>
                            <tbody className="text-white/80">
                                <tr className="border-b border-white/5">
                                    <td className="p-2">"When anxiety rises, try 4-7-8 breathing..."</td>
                                    <td className="p-2">
                                        <span className="bg-green-500/20 text-green-300 text-xs px-2 py-0.5 rounded mr-1">reaction: FIGHT</span>
                                        <span className="bg-blue-500/20 text-blue-300 text-xs px-2 py-0.5 rounded">energy: HEAVY</span>
                                    </td>
                                </tr>
                                <tr>
                                    <td className="p-2">"For grounding after work stress..."</td>
                                    <td className="p-2">
                                        <span className="bg-amber-500/20 text-amber-300 text-xs px-2 py-0.5 rounded mr-1">arena: WORK</span>
                                        <span className="bg-blue-500/20 text-blue-300 text-xs px-2 py-0.5 rounded">contentType: BREATHWORK</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>

            <Card className="bg-white/5 border-white/10">
                <CardHeader>
                    <CardTitle className="text-white">Multi-Schema Tagging</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <p className="text-white/80">
                        You can tag the same content with multiple schemas. This creates richer metadata for retrieval.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-white/5 p-4 rounded-lg">
                            <h5 className="font-semibold text-purple-400 mb-2">Schema 1: Psychological</h5>
                            <ul className="text-sm text-white/70 space-y-1">
                                <li>• reaction: Fight, Freeze, Flee, Fawn</li>
                                <li>• energy: Heavy, Steady, Flowing</li>
                                <li>• arena: Work, Home, Social, Self</li>
                            </ul>
                        </div>
                        <div className="bg-white/5 p-4 rounded-lg">
                            <h5 className="font-semibold text-green-400 mb-2">Schema 2: Content Type</h5>
                            <ul className="text-sm text-white/70 space-y-1">
                                <li>• contentType: Theory, Breathwork, Exercise, Story</li>
                                <li>• phase: Opening, Core, Closing</li>
                            </ul>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card className="bg-purple-500/10 border-purple-500/20">
                <CardHeader>
                    <CardTitle className="text-purple-300 flex items-center gap-2">
                        <Sparkles className="h-5 w-5" />
                        Content Prep Tool (NEW!)
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <p className="text-white/80">
                        The <strong>Content Prep</strong> tool lets you bypass PDF upload entirely.
                        Paste raw content (transcripts, notes, copied text) and:
                    </p>
                    <ul className="text-white/70 space-y-2 text-sm">
                        <li className="flex items-start gap-2">
                            <CheckCircle className="h-4 w-4 text-green-400 mt-0.5" />
                            <span>AI splits it into focused documents based on your schemas</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <CheckCircle className="h-4 w-4 text-green-400 mt-0.5" />
                            <span>Each piece is pre-classified with confidence scores</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <CheckCircle className="h-4 w-4 text-green-400 mt-0.5" />
                            <span>Gap Analysis shows what coverage you're adding</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <CheckCircle className="h-4 w-4 text-green-400 mt-0.5" />
                            <span>Direct Ingest — no PDF conversion needed!</span>
                        </li>
                    </ul>
                </CardContent>
            </Card>
        </div>
    );
}

// ============================================
// TAB: Generation
// ============================================
function GenerationTab() {
    return (
        <div className="space-y-6">
            <Card className="bg-white/5 border-white/10">
                <CardHeader>
                    <CardTitle className="text-white">The Generation Pipeline</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        <div className="flex items-start gap-4 p-3 bg-white/5 rounded-lg">
                            <Target className="h-6 w-6 text-amber-400 shrink-0" />
                            <div>
                                <h4 className="font-semibold text-white">1. Coordinate Selection</h4>
                                <p className="text-sm text-white/60">
                                    Select Arena, Energy, and Source. This looks up the strategy from your Diagnostic Matrix.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-4 p-3 bg-white/5 rounded-lg">
                            <Database className="h-6 w-6 text-blue-400 shrink-0" />
                            <div>
                                <h4 className="font-semibold text-white">2. RAG Retrieval</h4>
                                <p className="text-sm text-white/60">
                                    System finds chunks that match your filters (reaction, energy, content type).
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-4 p-3 bg-white/5 rounded-lg">
                            <FileText className="h-6 w-6 text-pink-400 shrink-0" />
                            <div>
                                <h4 className="font-semibold text-white">3. Prompt Assembly</h4>
                                <p className="text-sm text-white/60">
                                    Strategy + RAG chunks + Block templates + Agent files = Complete prompt
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-4 p-3 bg-white/5 rounded-lg">
                            <Cpu className="h-6 w-6 text-purple-400 shrink-0" />
                            <div>
                                <h4 className="font-semibold text-white">4. AI Generation</h4>
                                <p className="text-sm text-white/60">
                                    AI (OpenAI/Gemini/Claude) generates the script following your structure.
                                </p>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card className="bg-white/5 border-white/10">
                <CardHeader>
                    <CardTitle className="text-white">RAG Filter Modes</CardTitle>
                </CardHeader>
                <CardContent>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-white/10">
                                <th className="text-left p-3 text-white/60">Mode</th>
                                <th className="text-left p-3 text-white/60">Behavior</th>
                                <th className="text-left p-3 text-white/60">Best For</th>
                            </tr>
                        </thead>
                        <tbody className="text-white/80">
                            <tr className="border-b border-white/5">
                                <td className="p-3"><span className="text-green-400 font-semibold">Require Any</span></td>
                                <td className="p-3">Must match at least one filter</td>
                                <td className="p-3">Default — balanced results</td>
                            </tr>
                            <tr className="border-b border-white/5">
                                <td className="p-3"><span className="text-amber-400 font-semibold">Require All</span></td>
                                <td className="p-3">Must match every filter</td>
                                <td className="p-3">Precise, specific content</td>
                            </tr>
                            <tr>
                                <td className="p-3"><span className="text-blue-400 font-semibold">Boost Only</span></td>
                                <td className="p-3">All content, matches ranked higher</td>
                                <td className="p-3">Broad context, exploration</td>
                            </tr>
                        </tbody>
                    </table>
                </CardContent>
            </Card>
        </div>
    );
}

// ============================================
// TAB: Agents & Files
// ============================================
function AgentsTab() {
    return (
        <div className="space-y-6">
            <Card className="bg-purple-500/10 border-purple-500/20">
                <CardHeader>
                    <CardTitle className="text-purple-300 flex items-center gap-2">
                        <Users className="h-5 w-5" />
                        Agent File Attachments
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <p className="text-white/80">
                        When you attach PDFs to an Agent (in Brain → Agent Roster), those files are
                        <strong className="text-purple-300"> always included </strong> when that agent generates content.
                    </p>

                    <div className="bg-black/30 p-4 rounded-lg">
                        <h4 className="text-white font-semibold mb-3">What to attach to agents:</h4>
                        <ul className="space-y-2 text-sm text-white/70">
                            <li className="flex items-center gap-2">
                                <CheckCircle className="h-4 w-4 text-green-400" />
                                Philosophy & methodology documents
                            </li>
                            <li className="flex items-center gap-2">
                                <CheckCircle className="h-4 w-4 text-green-400" />
                                Writing style guides
                            </li>
                            <li className="flex items-center gap-2">
                                <CheckCircle className="h-4 w-4 text-green-400" />
                                Brand voice documentation
                            </li>
                            <li className="flex items-center gap-2">
                                <CheckCircle className="h-4 w-4 text-green-400" />
                                Script structure examples
                            </li>
                        </ul>
                    </div>

                    <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-lg">
                        <p className="text-sm text-red-300">
                            <strong>❌ Do NOT put in Knowledge Base:</strong> Philosophy docs, agent instructions,
                            meta-documentation about the system. These should be agent attachments, not RAG content.
                        </p>
                    </div>
                </CardContent>
            </Card>

            <Card className="bg-white/5 border-white/10">
                <CardHeader>
                    <CardTitle className="text-white">Provider Support for Agent Files</CardTitle>
                </CardHeader>
                <CardContent>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-white/10">
                                <th className="text-left p-3 text-white/60">Provider</th>
                                <th className="text-left p-3 text-white/60">File Support</th>
                                <th className="text-left p-3 text-white/60">Notes</th>
                            </tr>
                        </thead>
                        <tbody className="text-white/80">
                            <tr className="border-b border-white/5">
                                <td className="p-3 font-semibold text-purple-400">Gemini</td>
                                <td className="p-3"><span className="text-green-400">✓ Full support</span></td>
                                <td className="p-3">PDFs sent as native attachments</td>
                            </tr>
                            <tr className="border-b border-white/5">
                                <td className="p-3 font-semibold text-blue-400">OpenAI</td>
                                <td className="p-3"><span className="text-amber-400">○ Partial</span></td>
                                <td className="p-3">System prompt included, files as context</td>
                            </tr>
                            <tr>
                                <td className="p-3 font-semibold text-orange-400">Claude</td>
                                <td className="p-3"><span className="text-amber-400">○ Partial</span></td>
                                <td className="p-3">System prompt included, files as context</td>
                            </tr>
                        </tbody>
                    </table>
                    <p className="text-xs text-white/50 mt-3">
                        For best results with agent files, use Gemini which natively supports PDF attachments.
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}

// ============================================
// TAB: Quick Reference
// ============================================
function ReferenceTab({ searchQuery }: { searchQuery: string }) {
    const items = [
        { term: "Chunk", definition: "A segment of text extracted from a PDF, stored with embeddings for search", category: "Knowledge" },
        { term: "Schema", definition: "Defines classification dimensions (e.g., Reaction, Energy, Arena)", category: "Classification" },
        { term: "Dimension", definition: "A category within a schema (e.g., reaction: Fight/Freeze/Flee/Fawn)", category: "Classification" },
        { term: "Tag", definition: "A value assigned to a chunk (e.g., reaction=FREEZE)", category: "Classification" },
        { term: "Matrix Row", definition: "Strategy for a specific coordinate (Arena+Energy+Source)", category: "Strategy" },
        { term: "Trap", definition: "The limiting belief to address in a script", category: "Strategy" },
        { term: "Vector", definition: "Direction of intervention (Upregulate, Downregulate, Balance)", category: "Strategy" },
        { term: "Magic Question", definition: "The reframe question that shifts perspective", category: "Strategy" },
        { term: "Block Template", definition: "Defines a section of the script (e.g., Hook, Breath, Reframe)", category: "Generation" },
        { term: "RAG", definition: "Retrieval-Augmented Generation — finding relevant content for AI", category: "Generation" },
        { term: "Agent Files", definition: "PDFs attached to an agent, always included in generation", category: "Generation" },
        { term: "Content Prep", definition: "Tool to prepare raw content without PDF upload", category: "Tools" },
        { term: "Direct Ingest", definition: "Skipping PDF upload, creating chunks directly from text", category: "Tools" },
        { term: "Filter Mode", definition: "How strictly RAG matches chunks (Require Any/All, Boost Only)", category: "Generation" },
        { term: "Coordinates", definition: "Arena + Energy + Source = unique user state identifier", category: "Strategy" },
    ];

    const filteredItems = searchQuery
        ? items.filter(item =>
            item.term.toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.definition.toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.category.toLowerCase().includes(searchQuery.toLowerCase())
        )
        : items;

    return (
        <div className="space-y-6">
            <Card className="bg-white/5 border-white/10">
                <CardHeader>
                    <CardTitle className="text-white">Glossary ({filteredItems.length} terms)</CardTitle>
                </CardHeader>
                <CardContent>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-white/10">
                                <th className="text-left p-3 text-white/60">Term</th>
                                <th className="text-left p-3 text-white/60">Definition</th>
                                <th className="text-left p-3 text-white/60">Category</th>
                            </tr>
                        </thead>
                        <tbody className="text-white/80">
                            {filteredItems.map(item => (
                                <tr key={item.term} className="border-b border-white/5 hover:bg-white/5">
                                    <td className="p-3 font-semibold text-purple-300">{item.term}</td>
                                    <td className="p-3">{item.definition}</td>
                                    <td className="p-3">
                                        <span className="bg-white/10 px-2 py-0.5 rounded text-xs">{item.category}</span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </CardContent>
            </Card>
        </div>
    );
}

// ============================================
// TAB: Troubleshooting
// ============================================
function TroubleshootingTab() {
    const issues = [
        {
            problem: "No RAG context in preview",
            cause: "Chunks don't have matching tags for your filters",
            solution: "Re-tag your content, or use 'Boost Only' filter mode"
        },
        {
            problem: "Scripts seem generic",
            cause: "RAG chunks are too broad or contain meta-content",
            solution: "Upload focused PDFs about specific topics, remove philosophy docs from Knowledge Base"
        },
        {
            problem: "High token costs",
            cause: "Large PDF chunks or too many RAG results",
            solution: "Use stricter filter modes, smaller focused PDFs"
        },
        {
            problem: "No strategy found",
            cause: "Missing row in Diagnostic Matrix for this coordinate",
            solution: "Add the row in Factory → Matrix"
        },
        {
            problem: "Agent files not appearing",
            cause: "Agent not selected, or files not attached",
            solution: "Go to Brain → Agent Roster, attach PDFs to your agent"
        },
        {
            problem: "Wrong classification",
            cause: "AI misinterpreted content context",
            solution: "Use Force Re-tag option, check schema dimension clarity"
        },
        {
            problem: "Content Prep splits wrong",
            cause: "Raw content is too unstructured",
            solution: "Pre-organize content by topic before pasting"
        }
    ];

    return (
        <div className="space-y-6">
            <Card className="bg-white/5 border-white/10">
                <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5 text-amber-400" />
                        Common Issues & Fixes
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        {issues.map((issue, i) => (
                            <div key={i} className="border-b border-white/10 pb-4 last:border-0">
                                <h4 className="font-semibold text-red-400">{issue.problem}</h4>
                                <p className="text-sm text-white/60 mt-1">
                                    <strong className="text-white/80">Cause:</strong> {issue.cause}
                                </p>
                                <p className="text-sm text-green-400 mt-1">
                                    <strong>Fix:</strong> {issue.solution}
                                </p>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
