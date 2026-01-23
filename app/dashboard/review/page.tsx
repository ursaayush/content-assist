"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useSearchParams, useRouter } from "next/navigation";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileText, CheckCircle, ArrowRight, Loader2, Copy } from "lucide-react";
import { toast } from "sonner";

export default function ReviewPage() {
    const searchParams = useSearchParams();
    const sessionId = searchParams?.get("sessionId");
    const router = useRouter();

    const sessionData = useQuery(api.scripts.getSession, sessionId ? { sessionId: sessionId as any } : "skip");

    // State
    const [selectedTab, setSelectedTab] = useState("A");

    // Memoized Grouping
    const variations = useMemo(() => {
        if (!sessionData?.blocks) return {};

        const groups: Record<string, any[]> = {};
        sessionData.blocks.forEach((block: any) => {
            const vid = block.variationId || "A"; // Default to A if missing (legacy)
            if (!groups[vid]) groups[vid] = [];
            groups[vid].push(block);
        });

        // Sort blocks within variation
        Object.keys(groups).forEach(key => {
            groups[key].sort((a, b) => a.orderIndex - b.orderIndex);
        });

        return groups;
    }, [sessionData]);

    const variationKeys = Object.keys(variations).sort();

    if (!sessionData) {
        return <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin" /></div>;
    }

    const currentBlocks = variations[selectedTab] || [];

    const handleCopy = () => {
        const text = currentBlocks.map((b: any) => `## ${b.name}\n${b.generatedText}`).join("\n\n");
        navigator.clipboard.writeText(text);
        toast.success("Script copied to clipboard");
    };

    const handleSelect = async () => {
        toast.success(`Variation ${selectedTab} Selected for Production`);
        // We could verify this selection in DB, but for now just move to Export
        router.push(`/dashboard/export?sessionId=${sessionId}&variation=${selectedTab}`);
    };

    return (
        <div className="h-full flex flex-col max-w-6xl mx-auto p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Variation Review</h1>
                    <p className="text-muted-foreground">Compare the generated drafts and select the best candidate.</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => router.push(`/dashboard/mission?sessionId=${sessionId}&edit=true`)}>Edit Parameters</Button>
                    <Button variant="outline" onClick={handleCopy}><Copy className="w-4 h-4 mr-2" /> Copy Text</Button>
                    <Button onClick={handleSelect} className="bg-primary text-primary-foreground">
                        Select Variation {selectedTab} <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                </div>
            </div>

            {variationKeys.length === 0 ? (
                <div className="text-center p-12 border border-dashed rounded-lg text-muted-foreground">
                    No variations found. Please go back to Mission Control to generate.
                </div>
            ) : (
                <Tabs value={selectedTab} onValueChange={setSelectedTab} className="flex-1 flex flex-col min-h-0">
                    <TabsList className="w-full justify-start h-12 p-1 bg-muted/50">
                        {variationKeys.map(key => (
                            <TabsTrigger key={key} value={key} className="flex-1 text-sm font-bold data-[state=active]:bg-background data-[state=active]:shadow-sm">
                                Variation {key}
                                <Badge variant="secondary" className="ml-2 text-[10px]">{variations[key].length} Blocks</Badge>
                            </TabsTrigger>
                        ))}
                    </TabsList>

                    <div className="flex-1 mt-4 min-h-0 border rounded-xl bg-card shadow-sm overflow-hidden flex flex-col">
                        <ScrollArea className="flex-1 p-8">
                            <div className="max-w-3xl mx-auto space-y-8 pb-12">
                                {/* Header for the Script */}
                                <div className="text-center space-y-2 mb-12">
                                    <h2 className="text-2xl font-serif font-bold text-foreground">
                                        {sessionData.session?.title || "Untitled Session"}
                                    </h2>
                                    <Badge variant="outline" className="uppercase tracking-widest text-[10px]">
                                        Variation {selectedTab}
                                    </Badge>
                                </div>

                                {currentBlocks.map((block: any, i: number) => (
                                    <div key={block._id} className="space-y-4 prose prose-invert max-w-none">
                                        <div className="flex items-center gap-4 text-muted-foreground">
                                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">BLOCK {i + 1}</span>
                                            <span className="text-xs uppercase tracking-wider font-bold">{block.name}</span>
                                        </div>

                                        <div className="text-lg leading-relaxed font-serif text-foreground/90 whitespace-pre-wrap">
                                            {block.generatedText || <span className="italic opacity-50 text-base font-sans">Generating content...</span>}
                                        </div>

                                        {block.reasoning && (
                                            <div className="text-xs text-muted-foreground italic pl-4 border-l-2 border-primary/20">
                                                AI Note: {block.reasoning}
                                            </div>
                                        )}

                                        {i < currentBlocks.length - 1 && <hr className="border-border/50 my-8" />}
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    </div>
                </Tabs>
            )}
        </div>
    );
}
