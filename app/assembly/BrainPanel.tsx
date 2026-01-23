"use client";

import { useStudioStore } from "./useStudioStore";
import { Copy, Eye, Save, BrainCircuit, MessageSquareQuote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function BrainPanel({ sessionId }: { sessionId?: string }) {
    const {
        activeBlockIndex, // This is an index (number)
    } = useStudioStore();

    // We need to fetch blocks again here or pass them down. Fetching is safer for distinct component.
    const blocks = useQuery(api.blocks.listBlocks, sessionId ? { sessionId: sessionId as Id<"sessions"> } : "skip");

    // Safety check
    const activeBlock = blocks?.find((b: any) => b.orderIndex === activeBlockIndex);

    if (!activeBlock) {
        return (
            <div className="h-full p-6 bg-background/50 flex flex-col justify-center items-center text-muted-foreground">
                <BrainCircuit className="w-12 h-12 mb-4 opacity-20" />
                <p>Select a block to view its Brain.</p>
            </div>
        );
    }

    return (
        <div className="h-full p-6 bg-background/50 flex flex-col">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-2">
                    <BrainCircuit className="w-4 h-4 text-purple-500" />
                    <h3 className="text-sm font-bold uppercase tracking-widest text-purple-600">Col 3: The Brain</h3>
                </div>
                {/* Actions */}
                <div className="flex items-center space-x-2">
                    <Button size="sm" variant="ghost">
                        <Copy className="w-4 h-4 mr-2" /> Copy
                    </Button>
                </div>
            </div>

            <div className="flex-1 flex flex-col overflow-hidden bg-card border rounded-xl shadow-sm">
                <Tabs defaultValue="reasoning" className="flex-1 flex flex-col">
                    <div className="border-b px-4 py-2 bg-muted/20">
                        <TabsList className="w-full grid grid-cols-2">
                            <TabsTrigger value="reasoning" className="text-xs">
                                <BrainCircuit className="w-3 h-3 mr-2" /> The Reasoning
                            </TabsTrigger>
                            <TabsTrigger value="output" className="text-xs">
                                <MessageSquareQuote className="w-3 h-3 mr-2" /> The Content
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    <TabsContent value="reasoning" className="flex-1 p-0 m-0 overflow-hidden">
                        <ScrollArea className="h-full p-6">
                            <div className="prose dark:prose-invert prose-sm">
                                <h4 className="text-xs uppercase text-muted-foreground mb-4 font-mono">
                                    Why did the Agent write this?
                                </h4>
                                {activeBlock.reasoning ? (
                                    <div className="bg-purple-500/10 border border-purple-500/20 p-4 rounded-lg text-purple-200 italic leading-relaxed">
                                        "{activeBlock.reasoning}"
                                    </div>
                                ) : (
                                    <div className="text-muted-foreground italic">
                                        No reasoning generated yet. Click "Generate" on the block.
                                    </div>
                                )}

                                <div className="mt-8 pt-8 border-t">
                                    <h4 className="text-xs uppercase text-muted-foreground mb-4 font-mono">
                                        Assigned Agent
                                    </h4>
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                                            <BotIcon />
                                        </div>
                                        <div className="font-bold">
                                            {/* We'd need to fetch agent name here or pass it. 
                                                For now we assume the user knows which agent it is from Timeline */}
                                            Specialist Agent
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </ScrollArea>
                    </TabsContent>

                    <TabsContent value="output" className="flex-1 p-0 m-0 overflow-hidden">
                        <ScrollArea className="h-full p-8 bg-background relative">
                            {/* "Paper" Effect */}
                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/20 to-transparent" />

                            <div className="max-w-prose mx-auto prose dark:prose-invert">
                                <h4 className="text-xs uppercase text-muted-foreground mb-4 font-mono border-b pb-2">
                                    {activeBlock.templateName}
                                </h4>
                                {activeBlock.generatedText ? (
                                    <p className="text-xl leading-loose font-serif whitespace-pre-wrap">
                                        {activeBlock.generatedText}
                                    </p>
                                ) : (
                                    <p className="text-muted-foreground italic">
                                        Content not generated yet.
                                    </p>
                                )}
                            </div>
                        </ScrollArea>
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}

function BotIcon() {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-4 h-4"
        >
            <path d="M12 8V4H8" />
            <rect width="16" height="12" x="4" y="8" rx="2" />
            <path d="M2 14h2" />
            <path d="M20 14h2" />
            <path d="M15 13v2" />
            <path d="M9 13v2" />
        </svg>
    )
}
