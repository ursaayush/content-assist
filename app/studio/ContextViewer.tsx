"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import { ScriptContext } from "./useStudioStore";

interface ContextViewerProps {
    context: ScriptContext;
}

export function ContextViewer({ context }: ContextViewerProps) {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 h-7 text-xs">
                    <Eye className="w-3 h-3" /> View Live Context
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
                <DialogHeader>
                    <DialogTitle>Live Agent Context</DialogTitle>
                    <DialogDescription>
                        This is the exact data snapshot that will be sent to the AI Agent.
                    </DialogDescription>
                </DialogHeader>
                <div className="flex-1 overflow-auto p-4 bg-muted/50 rounded-md border border-border mt-4">
                    <pre className="text-xs font-mono whitespace-pre-wrap text-muted-foreground">
                        {JSON.stringify(context, null, 2)}
                    </pre>
                </div>
            </DialogContent>
        </Dialog>
    );
}
