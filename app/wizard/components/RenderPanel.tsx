"use client";

import { useScriptStore } from "../useScriptStore";
import { Copy, Eye, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function RenderPanel() {
    const {
        getActiveBlockName,
        blocks,
        context
    } = useScriptStore();

    const blockName = getActiveBlockName();
    const currentBlockState = blocks[blockName];
    const templateText = currentBlockState.templateText || "";

    // Render logic: Split string by {{Var}} and replace
    // This is a simple parser.
    const renderContent = () => {
        if (!templateText) return <span className="text-muted-foreground italic">Select a template to begin...</span>;

        const parts = templateText.split(/({{.*?}})/g);

        return parts.map((part, i) => {
            if (part.startsWith('{{') && part.endsWith('}}')) {
                const varName = part.replace(/{{|}}/g, '').trim();
                // Try to find value in context (handling camelCase or exact match)
                const value = context[varName] || context[varName.charAt(0).toLowerCase() + varName.slice(1)];

                if (value) {
                    return (
                        <span key={i} className="font-bold text-primary bg-primary/10 px-1 rounded mx-0.5 border border-primary/20 animate-in fade-in">
                            {value}
                        </span>
                    );
                } else {
                    return (
                        <span key={i} className="font-bold text-destructive bg-destructive/10 px-1 rounded mx-0.5 border border-destructive/20 animate-pulse">
                            [SELECT {varName.toUpperCase()}]
                        </span>
                    );
                }
            }
            return <span key={i}>{part}</span>;
        });
    };

    return (
        <div className="h-full p-6 bg-background/50 flex flex-col">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-2">
                    <Eye className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold uppercase tracking-widest text-primary">Col 3: The Render</h3>
                </div>
                <Button size="sm" variant="ghost">
                    <Copy className="w-4 h-4 mr-2" /> Copy
                </Button>
            </div>

            <ScrollArea className="flex-1 bg-card border rounded-xl shadow-sm p-8 relative overflow-hidden">

                {/* "Paper" Effect */}
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/20 to-transparent" />

                <div className="max-w-prose mx-auto prose dark:prose-invert">
                    <h4 className="text-xs uppercase text-muted-foreground mb-4 font-mono border-b pb-2">
                        {blockName.toUpperCase()} BLOCK
                    </h4>
                    <p className="text-xl leading-loose font-serif">
                        {renderContent()}
                    </p>
                </div>
            </ScrollArea>

            <div className="mt-4 text-center">
                <p className="text-xs text-muted-foreground">
                    Current State: <span className="font-medium text-foreground">{context.tactic || "Neutral"}</span>
                    {context.tactic === 'Fight' && " 🔥"}
                    {context.tactic === 'Flight' && " 💨"}
                    {context.tactic === 'Freeze' && " ❄️"}
                </p>
            </div>
        </div>
    );
}
