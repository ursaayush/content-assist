"use client";

import { useState } from "react";
import { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Loader2, Lock, Unlock, Play, RefreshCw, Pen, Quote } from "lucide-react";

interface ScriptBlockCardProps {
    block: any; // Ideally we have a strict type, but using any for agility now
    isGenerating: boolean;
    onGenerate: () => void;
    onUpdate: (text: string) => void;
    onToggleLock: () => void;
}

export function ScriptBlockCard({
    block,
    isGenerating,
    onGenerate,
    onUpdate,
    onToggleLock
}: ScriptBlockCardProps) {
    const isFilled = !!block.generatedText;

    return (
        <Card className={`overflow-hidden border transition-all duration-300 ${isGenerating
                ? "border-emerald-500/50 bg-slate-900 shadow-[0_0_20px_rgba(16,185,129,0.1)]"
                : "border-slate-800 bg-slate-900/40 hover:border-slate-700"
            }`}>
            {/* HEADER */}
            <CardHeader className="flex flex-row items-center justify-between py-3 pb-2 bg-slate-900/60 border-b border-slate-800/50">
                <div className="flex items-center gap-3">
                    <Badge variant="outline" className="bg-slate-950 text-slate-400 border-slate-800 font-mono">
                        {block.orderIndex + 1}
                    </Badge>
                    <div className="flex flex-col">
                        <CardTitle className="text-sm font-medium text-slate-200 tracking-wide">
                            {block.templateName || `Block ${block.orderIndex}`}
                        </CardTitle>
                        {block.phase && <span className="text-[10px] uppercase text-slate-500 tracking-wider font-bold">{block.phase}</span>}
                    </div>
                </div>
                <div className="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={onToggleLock}
                        className={`h-7 w-7 transition-colors ${block.isLocked ? "text-amber-500 hover:text-amber-400" : "text-slate-600 hover:text-slate-400"}`}
                    >
                        {block.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </Button>
                </div>
            </CardHeader>

            {/* CONTENT AREA */}
            <CardContent className="p-0">
                {isFilled ? (
                    // STATE B: FILLED
                    <div className="relative group">
                        <Textarea
                            value={block.generatedText}
                            onChange={(e) => onUpdate(e.target.value)}
                            readOnly={block.isLocked}
                            className={`
                                w-full min-h-[160px] p-6 
                                bg-transparent border-none focus-visible:ring-0
                                text-lg leading-relaxed text-slate-200
                                font-serif tracking-wide
                                resize-none
                            `}
                        />
                        {/* Overlay Controls */}
                        {!block.isLocked && (
                            <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                                <Badge variant="secondary" className="bg-slate-800/80 text-slate-400 cursor-none pointer-events-none">
                                    <Pen className="w-3 h-3 mr-1" /> Edit Mode
                                </Badge>
                            </div>
                        )}
                    </div>
                ) : (
                    // STATE A: EMPTY
                    <div className="p-6 space-y-4">
                        <div className="rounded-md border border-slate-800 bg-slate-950/30 p-4">
                            <div className="flex items-center gap-2 mb-2 text-xs font-bold text-emerald-500/80 uppercase tracking-widest">
                                <Quote className="w-3 h-3" />
                                Directive from Architect
                            </div>
                            <p className="text-sm text-slate-400 font-mono leading-relaxed opacity-80">
                                {block.customDirective}
                            </p>
                        </div>
                    </div>
                )}
            </CardContent>

            {/* FOOTER ACTIONS */}
            <CardFooter className="py-3 px-4 bg-slate-900/30 border-t border-slate-800/50 justify-between items-center">
                <div className="text-xs text-slate-600 font-mono">
                    {/* Optional metadata like word count could go here */}
                    {isFilled && `${block.generatedText.split(" ").length} words`}
                </div>

                <div className="flex gap-2">
                    <Button
                        size="sm"
                        onClick={onGenerate}
                        disabled={isGenerating || block.isLocked}
                        className={`
                            gap-2 h-8 text-xs font-semibold tracking-wide transition-all
                            ${isFilled
                                ? "bg-slate-800 hover:bg-slate-700 text-slate-300"
                                : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20"}
                        `}
                    >
                        {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : (isFilled ? <RefreshCw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />)}
                        {isFilled ? "Regenerate" : "Generate Script"}
                    </Button>
                </div>
            </CardFooter>
        </Card>
    );
}
