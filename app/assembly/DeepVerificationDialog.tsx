"use client";

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Bot, FileText, Globe, Link as LinkIcon, AlertTriangle, Play, Sparkles } from "lucide-react";

interface VerificationDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    data: any; // The preview data from the backend
    isExecuting: boolean;
}

export function DeepVerificationDialog({
    isOpen,
    onClose,
    onConfirm,
    data,
    isExecuting,
}: VerificationDialogProps) {
    if (!data) return null;

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0 gap-0 overflow-hidden bg-background border-red-500/20 shadow-2xl">

                {/* Header - The "Red Phone" Aesthetic */}
                <div className="bg-red-950/30 border-b border-red-900/50 p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/50 text-red-500 animate-pulse">
                            <AlertTriangle className="w-5 h-5" />
                        </div>
                        <div>
                            <DialogTitle className="text-lg font-bold uppercase tracking-widest text-red-500">Deep Verification Protocol</DialogTitle>
                            <p className="text-xs text-red-400/70 font-mono">Review context inheritance before execution.</p>
                        </div>
                    </div>
                    <Badge variant="outline" className="text-red-500 border-red-500/50 font-mono">
                        MODEL: {data.model}
                    </Badge>
                </div>

                {/* Content Body */}
                <div className="flex-1 grid grid-cols-2 overflow-hidden">

                    {/* Left Col: Inheritance (The Context) */}
                    <div className="border-r bg-muted/5 flex flex-col overflow-hidden">
                        <div className="p-3 border-b bg-muted/20 text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                            <Globe className="w-3 h-3" /> Inherited Context
                        </div>
                        <ScrollArea className="flex-1 p-4 space-y-6">

                            {/* 1. Master Strategy */}
                            <div className="space-y-2">
                                <label className="text-[10px] uppercase font-bold text-indigo-400 flex items-center gap-1">
                                    <Sparkles className="w-3 h-3" /> Master Strategy (Tab 2)
                                </label>
                                <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-md text-sm text-indigo-200 italic font-serif">
                                    "{data.context?.masterGoal || "No Master Goal Defined"}"
                                </div>
                            </div>

                            {/* 2. Chain Context */}
                            <div className="space-y-2">
                                <label className="text-[10px] uppercase font-bold text-amber-400 flex items-center gap-1">
                                    <LinkIcon className="w-3 h-3" /> Sequential Chain (Tab 3)
                                </label>
                                <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-md text-xs font-mono text-amber-200/80">
                                    {data.context?.previousBlocksSummary === "Included" ? (
                                        <span className="flex items-center gap-2">
                                            <span className="w-2 h-2 rounded-full bg-green-500" />
                                            Successfully inheritted output from previous blocks.
                                        </span>
                                    ) : (
                                        <span className="text-muted-foreground">No previous blocks to inherit.</span>
                                    )}
                                </div>
                            </div>

                            {/* 3. Global Variables */}
                            <div className="space-y-2">
                                <label className="text-[10px] uppercase font-bold text-muted-foreground">Biology Variables (Tab 1)</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {data.context?.userVariables && Object.entries(data.context?.userVariables || {}).map(([k, v]: any) => {
                                        if (k === "profile" || k === "physics") return null; // Skip complex objs for summary

                                        const displayValue = (typeof v === 'object' && v !== null)
                                            ? Object.values(v).filter(Boolean).join(", ")
                                            : v;

                                        return (
                                            <div key={k} className="bg-card border px-2 py-1 rounded text-[10px] font-mono flex justify-between gap-2">
                                                <span className="opacity-50 uppercase">{k}</span>
                                                <span className="font-bold truncate text-right" title={String(displayValue)}>{displayValue}</span>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>

                        </ScrollArea>
                    </div>

                    {/* Right Col: Execution (The Agent) */}
                    <div className="flex flex-col overflow-hidden bg-background">
                        <div className="p-3 border-b bg-muted/10 text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                            <Bot className="w-3 h-3" /> Execution Agent
                        </div>
                        <ScrollArea className="flex-1 p-4 space-y-6">

                            {/* Agent Identity */}
                            <div className="flex items-center gap-3 p-4 bg-muted/10 border rounded-lg">
                                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                    <Bot className="w-6 h-6" />
                                </div>
                                <div>
                                    <div className="font-bold text-lg">{data.agentName}</div>
                                    <div className="text-xs text-muted-foreground">{data.files.length} attached knowledge files</div>
                                </div>
                            </div>

                            {/* Final Prompt Preview */}
                            <div className="space-y-2">
                                <label className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-2">
                                    System Prompt (Persona)
                                </label>
                                <div className="text-xs text-muted-foreground font-mono bg-muted/20 p-3 rounded-md max-h-32 overflow-y-auto border">
                                    {data.systemPrompt}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] uppercase font-bold text-foreground flex items-center gap-2">
                                    <FileText className="w-3 h-3" /> Files available to Agent
                                </label>
                                {data.files.length > 0 ? (
                                    <div className="grid grid-cols-2 gap-2">
                                        {data.files.map((f: any, i: number) => (
                                            <div key={i} className="flex items-center gap-2 text-xs p-2 bg-card border rounded shadow-sm">
                                                <FileText className="w-3 h-3 text-red-400" />
                                                <span className="truncate">{f.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-xs text-muted-foreground italic">No specialized files attached.</div>
                                )}
                            </div>
                        </ScrollArea>
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="p-4 border-t bg-muted/5 flex items-center justify-end gap-3">
                    <Button variant="ghost" onClick={onClose} disabled={isExecuting}>
                        Abort
                    </Button>
                    <Button
                        onClick={onConfirm}
                        disabled={isExecuting}
                        className="bg-red-600 hover:bg-red-700 text-white gap-2 pl-6 pr-6 shadow-red-500/20 shadow-lg"
                    >
                        {isExecuting ? (
                            <>Running Injection...</>
                        ) : (
                            <>
                                <Play className="w-4 h-4 fill-current" /> EXECUTE PROTOCOL
                            </>
                        )}
                    </Button>
                </div>

            </DialogContent>
        </Dialog>
    );
}
