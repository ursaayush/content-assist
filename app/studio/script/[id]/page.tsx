"use client";

import { useEffect, useState, useRef } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Play, CheckCircle2, Circle, AlertCircle, RefreshCw, Eye, Lock } from "lucide-react";
import { toast } from "sonner";
import { Id } from "../../../../convex/_generated/dataModel";
import ReactMarkdown from "react-markdown";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";

export default function ScriptExecutionPage() {
    const params = useParams();
    const sessionId = params.id as Id<"sessions">;

    const sessionData = useQuery(api.scripts.getSession, { sessionId });
    const generateBlock = useAction(api.ai_actions.generateBlockContent);
    const previewPrompt = useAction(api.ai_actions.previewBlockPrompt);
    const updateBlockStatus = useMutation(api.scripts.updateBlockStatus);

    const [processingBlockId, setProcessingBlockId] = useState<string | null>(null);
    const [customInstructions, setCustomInstructions] = useState<Record<string, string>>({});
    const [previewData, setPreviewData] = useState<any>(null);
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);

    const handleGenerate = async (blockId: Id<"scriptBlocks">) => {
        if (processingBlockId) return;
        setProcessingBlockId(blockId);

        try {
            await updateBlockStatus({ blockId, status: "RUNNING" });
            await generateBlock({
                sessionId,
                blockId,
                additionalInstructions: customInstructions[blockId]
            });
            toast.success("Block generated!");
        } catch (err: any) {
            console.error(err);
            toast.error("Generation failed: " + err.message);
            await updateBlockStatus({ blockId, status: "FAILED" });
        } finally {
            setProcessingBlockId(null);
        }
    };

    const handlePreview = async (blockId: Id<"scriptBlocks">) => {
        setIsPreviewLoading(true);
        try {
            const data = await previewPrompt({
                sessionId,
                blockId,
                additionalInstructions: customInstructions[blockId]
            });
            setPreviewData(data);
        } catch (err: any) {
            toast.error("Preview failed: " + err.message);
        } finally {
            setIsPreviewLoading(false);
        }
    };

    if (!sessionData) {
        return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>;
    }

    const { session, blocks } = sessionData;

    return (
        <div className="min-h-screen bg-neutral-950 text-foreground p-6 md:p-12 font-sans">
            <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">

                {/* LEFT: Context & Control */}
                <div className="space-y-6">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight mb-2">{session.title}</h1>
                        <div className="flex items-center gap-2">
                            <Badge variant={session.status === "RUNNING" ? "default" : "secondary"}>
                                {session.status}
                            </Badge>
                            <span className="text-xs text-muted-foreground">{blocks.length} Blocks</span>
                        </div>
                    </div>

                    <Card className="bg-neutral-900 border-neutral-800">
                        <CardHeader>
                            <CardTitle className="text-sm uppercase tracking-widest text-neutral-400">Director</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center gap-2">
                                <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center">
                                    <UsersIcon className="w-5 h-5 text-indigo-400" />
                                </div>
                                <div>
                                    <p className="font-medium text-sm text-neutral-200">Orchestrator</p>
                                    <p className="text-[10px] text-neutral-500">Master Context Holder</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Progress */}
                    <div className="space-y-4 relative pl-4 border-l border-neutral-800 ml-4">
                        {blocks.map((block, i) => (
                            <div key={block._id} className="relative">
                                <div className={`absolute -left-[21px] top-1 w-3 h-3 rounded-full border-2 ${block.status === "COMPLETED" ? "bg-green-500 border-green-500" :
                                        block.status === "RUNNING" ? "bg-amber-500 border-amber-500 animate-pulse" :
                                            block.status === "FAILED" ? "bg-red-500 border-red-500" :
                                                "bg-neutral-950 border-neutral-700"
                                    }`} />
                                <p className={`text-sm ${block.status === "RUNNING" ? "text-amber-400 font-bold" :
                                        block.status === "COMPLETED" ? "text-green-400" : "text-muted-foreground"
                                    }`}>Block {i + 1}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* RIGHT: Content Stream */}
                <div className="lg:col-span-2 space-y-6">
                    {blocks.map((block: any, index: number) => {
                        // Logic for active state: 
                        // It is active if it is NOT completed AND (it is the first block OR the previous block is completed)
                        const isCompleted = block.status === "COMPLETED";
                        const previousBlock = index > 0 ? blocks[index - 1] : null;
                        const previousCompleted = !previousBlock || previousBlock.status === "COMPLETED";
                        const isActive = !isCompleted && previousCompleted;
                        const isLocked = !previousCompleted;

                        return (
                            <div key={block._id} className={`transition-all duration-500 ${isLocked ? "opacity-40 grayscale" : "opacity-100"}`}>
                                <Card className={`bg-neutral-900 border-neutral-800 overflow-hidden ${block.status === "RUNNING" ? "ring-2 ring-amber-500/50" : ""}`}>
                                    <CardHeader className="bg-neutral-950/50 pb-3">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-6 h-6 rounded-full bg-neutral-800 flex items-center justify-center text-xs font-mono">{index + 1}</div>
                                                <CardTitle className="text-base">Block {index + 1}</CardTitle>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {block.status === "FAILED" && (
                                                    <Button size="sm" variant="destructive" onClick={() => handleGenerate(block._id)}>
                                                        <RefreshCw className="w-3 h-3 mr-2" /> Retry
                                                    </Button>
                                                )}
                                                {block.status === "RUNNING" && <Loader2 className="w-4 h-4 text-amber-500 animate-spin" />}
                                                {block.status === "COMPLETED" && <CheckCircle2 className="w-4 h-4 text-green-500" />}

                                                {isActive && !processingBlockId && (
                                                    <>
                                                        <Dialog onOpenChange={(open) => !open && setPreviewData(null)}>
                                                            <DialogTrigger asChild>
                                                                <Button variant="ghost" size="sm" onClick={() => handlePreview(block._id)}>
                                                                    <Eye className="w-4 h-4 mr-2" /> Preview
                                                                </Button>
                                                            </DialogTrigger>
                                                            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto bg-neutral-900 border-neutral-800 text-neutral-100">
                                                                <DialogHeader>
                                                                    <DialogTitle>Prompt Preview</DialogTitle>
                                                                    <DialogDescription>Exact context sent to {previewData?.agentName}</DialogDescription>
                                                                </DialogHeader>
                                                                {isPreviewLoading ? (
                                                                    <div className="py-8 flex justify-center"><Loader2 className="animate-spin" /></div>
                                                                ) : previewData ? (
                                                                    <div className="space-y-4 text-xs font-mono">
                                                                        <div className="p-4 rounded bg-black/50 overflow-auto max-h-[400px] whitespace-pre-wrap text-neutral-400">
                                                                            {previewData.finalUserPrompt}
                                                                        </div>
                                                                        <div className="flex gap-2">
                                                                            <Badge variant="outline">{previewData.model}</Badge>
                                                                            <Badge variant="outline">{previewData.files.length} Files</Badge>
                                                                        </div>
                                                                    </div>
                                                                ) : null}
                                                            </DialogContent>
                                                        </Dialog>

                                                        <Button size="sm" className="bg-teal-600 hover:bg-teal-700 text-white" onClick={() => handleGenerate(block._id)}>
                                                            <Play className="w-3 h-3 mr-2" /> Generate
                                                        </Button>
                                                    </>
                                                )}
                                                {isLocked && <Lock className="w-4 h-4 text-neutral-600" />}
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="pt-4 text-sm leading-relaxed text-neutral-300">
                                        {isActive && !block.generatedText && (
                                            <div className="mb-4">
                                                <Textarea
                                                    placeholder="Add custom instructions just for this run... (e.g. 'Make it punchy')"
                                                    className="bg-neutral-950 border-neutral-800 text-neutral-300 text-xs resize-none focus:border-teal-500/50"
                                                    value={customInstructions[block._id] || ""}
                                                    onChange={(e) => setCustomInstructions(prev => ({ ...prev, [block._id]: e.target.value }))}
                                                />
                                            </div>
                                        )}

                                        {block.status === "RUNNING" && <div className="space-y-2">
                                            <div className="h-4 bg-neutral-800 rounded animate-pulse w-3/4" />
                                            <div className="h-4 bg-neutral-800 rounded animate-pulse w-full" />
                                            <div className="h-4 bg-neutral-800 rounded animate-pulse w-5/6" />
                                        </div>}

                                        {block.generatedText && (
                                            <div className="prose prose-invert prose-sm max-w-none">
                                                <ReactMarkdown>
                                                    {block.generatedText}
                                                </ReactMarkdown>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        )
                    })}

                    {blocks.every(b => b.status === "COMPLETED") && (
                        <div className="p-8 border-2 border-dashed border-green-900/50 rounded-xl bg-green-900/10 text-center animate-in zoom-in-50">
                            <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-4" />
                            <h2 className="text-xl font-bold text-green-400">Script Completed</h2>
                            <p className="text-green-200/50 text-sm mt-2">All blocks have been successfully generated.</p>
                            <Button className="mt-4 bg-green-600 text-white hover:bg-green-700">Export Script</Button>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}

function UsersIcon(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
    )
}
