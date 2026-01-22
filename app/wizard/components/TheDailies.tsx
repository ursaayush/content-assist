"use client";

import { useEffect, useState } from "react";
import { useScriptStore } from "../useScriptStore";
import { useAction, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, Sparkles, BookOpen, Info } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export default function TheDailies() {
    const { context, logicState, generatedScript, setGeneratedScript, setView } = useScriptStore();
    const generateScript = useAction(api.openai.generateScript);
    const templates = useQuery(api.templates.list);

    const [isGenerating, setIsGenerating] = useState(false);
    const [selectedVariable, setSelectedVariable] = useState<{ key: string, value: string } | null>(null);

    // Trigger generation on mount if empty
    useEffect(() => {
        if (!generatedScript && !isGenerating && templates) {
            handleGenerate();
        }
    }, [templates]); // Run once when templates are ready

    const handleGenerate = async () => {
        setIsGenerating(true);
        try {
            const templateObj = templates?.find(t => t.block_type === "Intro");
            const templateText = templateObj ? templateObj.template_text : "Please write a script based on this context.";

            // We pass the full context including the user-selected variables from Storyboard
            const result = await generateScript({
                context: context,
                template: templateText
            });
            setGeneratedScript(result || "No output generated.");
        } catch (err) {
            console.error(err);
            setGeneratedScript("Error generating script. Is OPENAI_API_KEY set?");
        } finally {
            setIsGenerating(false);
        }
    };

    // Component to render text with highlighted variables
    const ScriptRenderer = ({ text }: { text: string }) => {
        if (!text) return null;

        // Simple strategy: Split text by known variable values and wrap them
        // This is a basic implementation. Ideally, we'd have the LLM return marked up text.
        // We will iterate through context values and replace them with <mark> logic

        // 1. Create a map of value -> key
        const valueToKey: Record<string, string> = {};
        Object.entries(context).forEach(([k, v]) => {
            if (typeof v === 'string' && v.length > 2) { // Avoid short common words
                valueToKey[v.toLowerCase()] = k;
            }
        });

        // 2. Tokenize and reconstruct (simplified)
        // We will use a regex to find all occurrences of the values
        const regexPattern = new RegExp(`(${Object.keys(valueToKey).map(v => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');

        if (Object.keys(valueToKey).length === 0) return <p className="whitespace-pre-wrap leading-relaxed font-serif text-lg">{text}</p>;

        const parts = text.split(regexPattern);

        return (
            <p className="whitespace-pre-wrap leading-relaxed font-serif text-lg text-foreground/80">
                {parts.map((part, i) => {
                    const lower = part.toLowerCase();
                    if (valueToKey[lower]) {
                        const key = valueToKey[lower];
                        return (
                            <span
                                key={i}
                                onClick={() => setSelectedVariable({ key, value: part })}
                                className="inline-block px-1.5 py-0.5 mx-0.5 bg-primary/10 text-primary rounded-md cursor-pointer hover:bg-primary/20 hover:scale-105 transition-all text-base font-medium border border-primary/20"
                            >
                                {part}
                            </span>
                        );
                    }
                    return <span key={i}>{part}</span>;
                })}
            </p>
        );
    };

    return (
        <div className="flex h-full min-h-[80vh]">
            {/* Main Script View */}
            <div className="flex-1 flex flex-col p-8 max-w-4xl mx-auto w-full">

                <div className="flex items-center justify-between mb-8">
                    <Button variant="ghost" onClick={() => setView('STORYBOARD')}>
                        <ArrowLeft className="mr-2 w-4 h-4" /> Back to Storyboard
                    </Button>
                    <h1 className="text-2xl font-serif font-bold">The Dailies</h1>
                    <Button onClick={handleGenerate} disabled={isGenerating} size="sm" variant="outline">
                        {isGenerating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Sparkles className="w-4 h-4 mr-2" />}
                        Regenerate
                    </Button>
                </div>

                <div className="bg-card border shadow-sm rounded-xl min-h-[500px] p-12 relative">
                    {isGenerating ? (
                        <div className="absolute inset-0 flex items-center justify-center">
                            <div className="flex flex-col items-center gap-4 text-muted-foreground animate-pulse">
                                <BookOpen className="w-8 h-8" />
                                <p>Printing Dailies...</p>
                            </div>
                        </div>
                    ) : (
                        <ScriptRenderer text={generatedScript} />
                    )}
                </div>
            </div>

            {/* "Why" Mode Sidebar */}
            <Sheet open={!!selectedVariable} onOpenChange={(open) => !open && setSelectedVariable(null)}>
                <SheetContent side="right" className="w-[400px] sm:w-[540px]">
                    <SheetHeader className="mb-6">
                        <SheetTitle className="flex items-center gap-2">
                            <Info className="w-5 h-5 text-primary" />
                            Chain of Reason
                        </SheetTitle>
                        <SheetDescription>
                            Why the machine chose this specific element.
                        </SheetDescription>
                    </SheetHeader>

                    {selectedVariable && (
                        <div className="space-y-6">
                            <Card className="bg-muted/50">
                                <CardContent className="pt-6">
                                    <h3 className="text-xs font-bold uppercase text-muted-foreground mb-1">Variable</h3>
                                    <p className="text-2xl font-serif">{selectedVariable.value}</p>
                                    <Badge variant="outline" className="mt-2">{selectedVariable.key}</Badge>
                                </CardContent>
                            </Card>

                            <div className="space-y-4 relative pl-4 border-l-2 border-primary/20">
                                <div className="space-y-1">
                                    <h4 className="text-sm font-semibold">1. The Origin</h4>
                                    <p className="text-sm text-muted-foreground">
                                        Derived from the <span className="text-foreground font-medium">{context.arena} / {context.energy}</span> context.
                                    </p>
                                </div>
                                <div className="space-y-1">
                                    <h4 className="text-sm font-semibold">2. The Logic</h4>
                                    <p className="text-sm text-muted-foreground">
                                        Matched Rule: <span className="text-foreground font-medium italic">{logicState.matchedRules[0] || "Default Logic"}</span>
                                    </p>
                                    <p className="text-sm text-muted-foreground mt-1">
                                        This logic dictates a <span className="font-medium text-primary">{context.tactic}</span> response, requiring elements from the active pack.
                                    </p>
                                </div>
                                <div className="space-y-1">
                                    <h4 className="text-sm font-semibold">3. The Outcome</h4>
                                    <p className="text-sm text-muted-foreground">
                                        Using "{selectedVariable.value}" aims to achieve psychological
                                        <span className="font-medium text-primary"> {context.tactic === 'Fight' ? 'Validation' : context.tactic === 'Flight' ? 'Stabilization' : 'Ease'}</span>.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </SheetContent>
            </Sheet>
        </div>
    );
}

