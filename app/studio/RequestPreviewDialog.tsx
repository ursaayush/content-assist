"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { FileText, Database, Sparkles, BrainCircuit } from "lucide-react";

interface RequestPreviewDialogProps {
    isOpen: boolean;
    onClose: () => void;
    data: {
        agentName: string;
        model: string;
        systemPrompt: string;
        files: { name: string; mimeType: string }[];
        finalUserPrompt: string;
    } | null;
}

export function RequestPreviewDialog({ isOpen, onClose, data }: RequestPreviewDialogProps) {
    if (!data) return null;

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-6xl w-[95vw] h-[90vh] flex flex-col overflow-hidden">
                <DialogHeader className="flex-none">
                    <DialogTitle className="flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-purple-500" />
                        Preview Agent Request
                    </DialogTitle>
                    <DialogDescription>
                        Validating data payload for <strong>{data.agentName}</strong>
                    </DialogDescription>
                </DialogHeader>

                <div className="flex items-center gap-4 py-2 border-b">
                    <div className="flex items-center gap-2 text-xs">
                        <BrainCircuit className="w-4 h-4 text-muted-foreground" />
                        <span className="font-semibold text-muted-foreground">Model:</span>
                        <Badge variant="outline">{data.model}</Badge>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                        <FileText className="w-4 h-4 text-muted-foreground" />
                        <span className="font-semibold text-muted-foreground">Files:</span>
                        <Badge variant="secondary">{data.files.length}</Badge>
                    </div>
                </div>

                <Tabs defaultValue="prompt" className="flex-1 flex flex-col min-h-0">
                    <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="prompt">Compiled User Prompt</TabsTrigger>
                        <TabsTrigger value="system">System Persona</TabsTrigger>
                        <TabsTrigger value="files">Attached Files</TabsTrigger>
                    </TabsList>

                    <TabsContent value="prompt" className="flex-1 overflow-hidden relative mt-2">
                        <ScrollArea className="h-full w-full rounded-md border bg-muted/50 p-4">
                            <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed">
                                {data.finalUserPrompt}
                            </pre>
                        </ScrollArea>
                    </TabsContent>

                    <TabsContent value="system" className="flex-1 overflow-hidden relative mt-2">
                        <ScrollArea className="h-full w-full rounded-md border bg-muted/50 p-4">
                            <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed text-muted-foreground">
                                {data.systemPrompt}
                            </pre>
                        </ScrollArea>
                    </TabsContent>

                    <TabsContent value="files" className="flex-1 overflow-hidden relative mt-2">
                        {data.files.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
                                <Database className="w-12 h-12 mb-4 opacity-20" />
                                <p className="text-sm">No files attached to this agent.</p>
                            </div>
                        ) : (
                            <ScrollArea className="h-full w-full">
                                <div className="grid grid-cols-2 gap-2 p-4">
                                    {data.files.map((f, idx) => (
                                        <div key={idx} className="flex items-center gap-3 p-3 rounded-lg border bg-card">
                                            <div className="p-2 bg-blue-500/10 rounded">
                                                <FileText className="w-4 h-4 text-blue-500" />
                                            </div>
                                            <div className="overflow-hidden">
                                                <p className="text-sm font-medium truncate">{f.name}</p>
                                                <p className="text-[10px] text-muted-foreground uppercase">{f.mimeType}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        )}
                    </TabsContent>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
