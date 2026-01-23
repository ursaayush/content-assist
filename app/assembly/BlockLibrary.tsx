"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useStudioStore } from "../studio/useStudioStore";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, BookOpen, GripVertical } from "lucide-react";

export default function BlockLibrary() {
    const templates = useQuery(api.blocks.listTemplates);
    const { blocks, updateStore } = useStudioStore((state: any) => ({
        blocks: state.blocks,
        updateStore: (updates: any) => state.set(updates) // Hacky if store doesn't expose set
    }));

    // Better way to access store actions if I can't set directly
    const addBlock = useStudioStore(state => (blockName: string) => {
        useStudioStore.setState({ blocks: [...state.blocks, blockName] });
    });

    if (!templates) return <div className="p-4 text-xs text-muted-foreground">Loading specific blocks...</div>;

    return (
        <div className="flex flex-col h-full bg-muted/10 border-r">
            <div className="p-4 border-b flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-foreground">Block Library</h3>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {templates.map((template: any) => (
                    <Card key={template._id} className="group hover:border-primary/50 transition-all cursor-grab active:cursor-grabbing relative">
                        <CardHeader className="p-3">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-sm font-medium">{template.name}</CardTitle>
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={() => addBlock(template.name)}
                                >
                                    <Plus className="w-4 h-4 text-primary" />
                                </Button>
                            </div>
                            <CardDescription className="text-[10px] line-clamp-2 mt-1">
                                {template.defaultDirective}
                            </CardDescription>

                            <div className="flex gap-1 mt-2">
                                <span className="text-[9px] px-1.5 py-0.5 bg-muted rounded uppercase tracking-wider text-muted-foreground">
                                    {template.phase}
                                </span>
                                {template.agentId && (
                                    <span className="text-[9px] px-1.5 py-0.5 bg-blue-500/10 text-blue-400 rounded uppercase tracking-wider">
                                        Agent Linked
                                    </span>
                                )}
                            </div>
                        </CardHeader>
                    </Card>
                ))}
            </div>
        </div>
    );
}
