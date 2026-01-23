"use client";

import { useStudioStore } from "./useStudioStore";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useMemo, useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Loader2, Sparkles, Bot, AlertCircle, BookOpen, Plus, Trash2, GripVertical, FileText, ArrowDown, ThumbsUp, ThumbsDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Id } from "@/convex/_generated/dataModel";
import { DeepVerificationDialog } from "./DeepVerificationDialog";
import BrainManagerDialog from "./BrainManagerDialog";

export default function TimelinePanel({ sessionId: propSessionId }: { sessionId?: string }) {
    const {
        setActiveBlockIndex
    } = useStudioStore();

    // APIs
    const agents = useQuery(api.ai.listAgents) || [];
    const updateBlock = useMutation(api.blocks.updateBlock);
    const updateBlockStatus = useMutation(api.scripts.updateBlockStatus);
    const deleteBlock = useMutation(api.scripts.deleteBlock);
    const insertBlock = useMutation(api.scripts.insertBlock);

    const updateGlobalAgent = useMutation(api.sessions.updateGlobalAgent);

    // State
    const [isLibraryOpen, setIsLibraryOpen] = useState(true);
    const [generatingBlockId, setGeneratingBlockId] = useState<string | null>(null);

    // DnD State
    const [draggedAgentId, setDraggedAgentId] = useState<string | null>(null);

    // Session Management
    const sessions = useQuery(api.sessions.listSessions, { userId: "demo_user" });
    const latestSessionId = sessions?.[0]?._id;
    const sessionId = (propSessionId as Id<"sessions">) || latestSessionId;

    const sessionData = useQuery(api.blocks.getSession, sessionId ? { sessionId } : "skip");
    const scriptBlocks = useQuery(api.blocks.listBlocks, sessionId ? { sessionId } : "skip");

    // Actions
    const generateContent = useAction(api.ai_actions.generateBlockContent);
    const previewBlock = useAction(api.ai_actions.previewBlockPrompt);
    const resetSubsequent = useMutation(api.scripts.resetSubsequentBlocks);

    // Verification State
    const [isVerificationOpen, setIsVerificationOpen] = useState(false);
    const [verificationData, setVerificationData] = useState<any>(null);
    const [pendingBlockId, setPendingBlockId] = useState<string | null>(null);

    const handleBlockSelect = (index: number) => {
        setActiveBlockIndex(index);
    };

    // 1. Trigger Verification
    const handleGenerateClick = async (blockId: string, orderIndex: number) => {
        if (!sessionId || !scriptBlocks) return;

        // Cascade Warning logic (keep existing)
        const nextBlocks = scriptBlocks.filter(b => b.orderIndex > orderIndex && b.status === "COMPLETED");
        if (nextBlocks.length > 0) {
            const confirmed = window.confirm(`Regenerating this block will reset subsequent blocks to maintain the chain. Proceed?`);
            if (!confirmed) return;
            toast.info("Resetting chain...");
            await resetSubsequent({ sessionId, startOrderIndex: orderIndex });
        }

        setGeneratingBlockId(blockId); // Show loader while fetching preview
        try {
            // Fetch Preview Data
            const data = await previewBlock({ sessionId, blockId: blockId as Id<"scriptBlocks"> });
            setVerificationData(data);
            setPendingBlockId(blockId);
            setIsVerificationOpen(true);
        } catch (e: any) {
            toast.error("Preview failed: " + e.message);
        } finally {
            setGeneratingBlockId(null);
        }
    };

    // 2. Confirm Execution
    const handleConfirmExecution = async () => {
        if (!pendingBlockId || !sessionId) return;
        setGeneratingBlockId(pendingBlockId); // Show loader on button
        try {
            await generateContent({ sessionId, blockId: pendingBlockId as Id<"scriptBlocks"> });
            toast.success("Generated Content");
            setIsVerificationOpen(false);
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setGeneratingBlockId(null);
        }
    };

    // Structural Edits
    const handleUpdateMeta = async (blockId: string, field: 'name' | 'expectedOutcome' | 'customDirective', value: string) => {
        await updateBlockStatus({ blockId: blockId as Id<"scriptBlocks">, [field]: value });
    };

    const handleDelete = async (blockId: string) => {
        if (!sessionId) return;
        if (confirm("Delete this step from the assembly line?")) {
            await deleteBlock({ blockId: blockId as Id<"scriptBlocks">, sessionId });
            toast.success("Step Removed");
        }
    };

    const handleInsert = async (index: number) => {
        if (!sessionId) return;
        await insertBlock({ sessionId, atIndex: index });
        toast.success("New Step Inserted");
    };


    // DnD
    const handleDragStart = (e: React.DragEvent, agentId: string) => {
        setDraggedAgentId(agentId);
        e.dataTransfer.setData("agentId", agentId);
        e.dataTransfer.effectAllowed = "copy";
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
    };

    const handleDrop = async (e: React.DragEvent, blockId: string) => {
        e.preventDefault();
        const agentId = e.dataTransfer.getData("agentId");
        if (agentId) {
            await updateBlock({ blockId: blockId as Id<"scriptBlocks">, agentId: agentId as Id<"agents"> });
            toast.success("Agent Assigned!");
        }
        setDraggedAgentId(null);
    };

    return (
        <div className="h-full flex bg-background">
            <DeepVerificationDialog
                isOpen={isVerificationOpen}
                onClose={() => setIsVerificationOpen(false)}
                onConfirm={handleConfirmExecution}
                data={verificationData}
                isExecuting={!!generatingBlockId}
            />

            {/* Left: Component Library (Agents Only Now) */}
            <div className={`border-r transition-all duration-300 ${isLibraryOpen ? 'w-56' : 'w-0'} overflow-hidden bg-muted/5 flex flex-col`}>
                <div className="h-12 border-b flex items-center justify-between px-4 font-bold text-xs uppercase tracking-wider text-muted-foreground">
                    <span>Staffing Agency</span>
                    <BrainManagerDialog trigger={
                        <Button variant="ghost" size="icon" className="h-6 w-6">
                            <Bot className="w-3 h-3" />
                        </Button>
                    } />
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                    <p className="text-[10px] text-muted-foreground uppercase px-1">Specialists</p>
                    {agents.map((agent: any) => (
                        <div
                            key={agent._id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, agent._id)}
                            className="p-3 bg-card border rounded-lg shadow-sm cursor-grab hover:border-primary/50 group active:cursor-grabbing flex items-center gap-2"
                        >
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                                <Bot className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-xs font-bold">{agent.name}</div>
                                <div className="text-[10px] text-muted-foreground">{agent.role}</div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Main: The Assembly Line */}
            <div className="flex-1 flex flex-col h-full bg-background relative">
                {/* Header */}
                <div className="h-12 border-b flex items-center justify-between px-4 bg-background z-10 sticky top-0">
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" size="icon" className="h-8 w-8 -ml-2 mr-2" onClick={() => setIsLibraryOpen(!isLibraryOpen)}>
                            <GripVertical className="w-4 h-4" />
                        </Button>
                        <span className="text-xs font-bold uppercase tracking-widest ">Assembly Line Configuration</span>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-2" onClick={() => handleInsert(scriptBlocks?.length || 0)}>
                        <Plus className="w-3 h-3" /> Add Step at End
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-8 relative">
                    <div className="max-w-4xl mx-auto relative h-full">
                        {!sessionId && <div className="text-sm text-muted-foreground">Loading...</div>}

                        {/* The Spine */}
                        <div className="absolute left-[3.25rem] top-0 bottom-0 w-[2px] bg-border z-0" />

                        <div className="space-y-0 relative z-10">
                            {scriptBlocks?.map((block: any, index: number) => (
                                <div key={block._id} className="relative group">
                                    {/* Insert Button (Hover Area) */}
                                    <div className="absolute -top-4 left-6 right-0 h-8 flex items-center justify-center opacity-0 hover:opacity-100 z-20 transition-opacity">
                                        <Button
                                            size="icon"
                                            variant="secondary"
                                            className="h-6 w-6 rounded-full shadow-md bg-background border ml-[-12px]"
                                            onClick={() => handleInsert(index)}
                                            title="Insert Step Here"
                                        >
                                            <Plus className="w-3 h-3" />
                                        </Button>
                                    </div>

                                    <div className="flex gap-6 pb-8 pl-4">
                                        {/* Number Node */}
                                        <div
                                            onClick={() => handleBlockSelect(index)}
                                            className={cn(
                                                "w-8 h-8 rounded-full border-2 flex items-center justify-center bg-background text-xs font-bold cursor-pointer transition-all z-10 mt-6",
                                                block.status === "COMPLETED" ? "border-primary text-primary bg-primary/10" : "border-muted-foreground text-muted-foreground hover:border-primary",
                                                generatingBlockId === block._id && "animate-pulse border-amber-500 text-amber-500"
                                            )}
                                        >
                                            {index + 1}
                                        </div>

                                        {/* The Block Config Card */}
                                        <div
                                            className={cn(
                                                "flex-1 border rounded-xl overflow-hidden bg-card shadow-sm transition-all",
                                                draggedAgentId ? "border-dashed border-primary/40 bg-primary/5" : "group-hover:border-primary/50",
                                                block.status === "COMPLETED" && "border-l-4 border-l-primary"
                                            )}
                                            onDragOver={handleDragOver}
                                            onDrop={(e) => handleDrop(e, block._id)}
                                            onClick={() => handleBlockSelect(index)}
                                        >
                                            {/* Card Header & Controls */}
                                            <div className="p-3 border-b flex items-center gap-3 bg-muted/10">
                                                <Input
                                                    className="h-7 text-sm font-bold bg-transparent border-transparent hover:border-input focus:bg-background w-[200px]"
                                                    defaultValue={block.name || block.templateName}
                                                    onBlur={(e) => handleUpdateMeta(block._id, 'name', e.target.value)}
                                                />

                                                <div className="flex-1" />

                                                {/* Actions */}
                                                <Button
                                                    size="sm"
                                                    variant={block.status === "COMPLETED" ? "ghost" : "default"}
                                                    className="h-7 text-xs"
                                                    onClick={(e) => { e.stopPropagation(); handleGenerateClick(block._id, block.orderIndex); }}
                                                    disabled={generatingBlockId === block._id}
                                                >
                                                    {generatingBlockId === block._id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 mr-1" />}
                                                    {block.status === "COMPLETED" ? "Regenerate" : "Generate"}
                                                </Button>

                                                <Button
                                                    size="icon"
                                                    variant="ghost"
                                                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                                    onClick={(e) => { e.stopPropagation(); handleDelete(block._id); }}
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>

                                            {/* Card Body */}
                                            <div className="p-5 flex flex-col gap-6">

                                                {/* 1. Configuration Row */}
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div className="space-y-1.5">
                                                        <Label className="text-[11px] uppercase text-muted-foreground font-bold tracking-wide">Goal (Expected Outcome)</Label>
                                                        <Textarea
                                                            className="min-h-[80px] text-sm resize-none bg-muted/30 focus:bg-background border-transparent focus:border-input transition-all"
                                                            placeholder="What should this step achieve?"
                                                            defaultValue={block.expectedOutcome || ""}
                                                            onBlur={(e) => handleUpdateMeta(block._id, 'expectedOutcome', e.target.value)}
                                                        />
                                                    </div>
                                                    <div className="space-y-1.5">
                                                        <Label className="text-[11px] uppercase text-muted-foreground font-bold tracking-wide">Assigned Agent</Label>
                                                        {block.assignedAgentId ? (
                                                            <div className="h-[80px] flex items-center justify-center gap-3 p-4 rounded-lg border bg-primary/5 border-primary/20 text-sm font-medium text-primary">
                                                                <div className="p-2 bg-primary/10 rounded-full"><Bot className="w-5 h-5" /></div>
                                                                <span className="text-lg">{agents.find((a: any) => a._id === block.assignedAgentId)?.name || "Unknown Agent"}</span>
                                                            </div>
                                                        ) : (
                                                            <div className="h-[80px] flex 
                                                            items-center justify-center gap-2 p-4 rounded-lg border-2 border-dashed text-sm text-muted-foreground bg-muted/20 hover:bg-muted/30 transition-colors">
                                                                Drag an Agent here...
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* 2. Output & Reasoning (Full Width) */}
                                                <div className="space-y-4 pt-4 border-t">
                                                    <div className="flex items-center justify-between">
                                                        <Label className="text-xs uppercase text-foreground font-bold flex items-center gap-2">
                                                            <FileText className="w-4 h-4 text-primary" /> Generated Script
                                                        </Label>
                                                        {block.status === "COMPLETED" && (
                                                            <div className="flex items-center gap-2 bg-secondary/30 px-2 py-1 rounded-full">
                                                                <span className="text-[10px] text-muted-foreground uppercase font-bold">Feedback</span>
                                                                <div className="h-3 w-[1px] bg-border" />
                                                                <div className="flex gap-1">
                                                                    <Button
                                                                        size="icon" variant="ghost" className={cn("h-6 w-6 rounded-full", block.rating === "THUMBS_UP" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "text-muted-foreground hover:bg-green-100 dark:hover:bg-green-900/20")}
                                                                        onClick={(e) => { e.stopPropagation(); updateBlockStatus({ blockId: block._id, rating: "THUMBS_UP" }) }}
                                                                    >
                                                                        <ThumbsUp className="w-3.5 h-3.5" />
                                                                    </Button>
                                                                    <Button
                                                                        size="icon" variant="ghost" className={cn("h-6 w-6 rounded-full", block.rating === "THUMBS_DOWN" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" : "text-muted-foreground hover:bg-red-100 dark:hover:bg-red-900/20")}
                                                                        onClick={(e) => { e.stopPropagation(); updateBlockStatus({ blockId: block._id, rating: "THUMBS_DOWN" }) }}
                                                                    >
                                                                        <ThumbsDown className="w-3.5 h-3.5" />
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="bg-muted/10 p-6 rounded-xl border min-h-[120px]">
                                                        {block.generatedText ? (
                                                            <div className="prose prose-sm dark:prose-invert max-w-none font-serif text-base leading-relaxed whitespace-pre-wrap">
                                                                {block.generatedText}
                                                            </div>
                                                        ) : (
                                                            <div className="h-full flex flex-col items-center justify-center text-muted-foreground/40 italic py-8">
                                                                <FileText className="w-8 h-8 mb-2 opacity-20" />
                                                                No content generated yet. Run the protocol.
                                                            </div>
                                                        )}
                                                    </div>

                                                    {block.reasoning && (
                                                        <div className="bg-teal-50/50 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-900 rounded-lg p-4 flex gap-4">
                                                            <div className="shrink-0 pt-1">
                                                                <div className="w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900 flex items-center justify-center text-teal-600 dark:text-teal-400">
                                                                    <Bot className="w-3.5 h-3.5" />
                                                                </div>
                                                            </div>
                                                            <div className="space-y-1">
                                                                <p className="text-[10px] font-bold uppercase text-teal-600 dark:text-teal-400 tracking-wider">Agent Logic Layer</p>
                                                                <p className="text-sm text-teal-800 dark:text-teal-200/80 italic leading-relaxed">
                                                                    "{block.reasoning}"
                                                                </p>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
