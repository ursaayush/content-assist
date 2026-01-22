"use client";

import { useState } from "react";
import { runWorkflow } from "@/app/actions/workflow";
import { Loader2, Music, FileText, Sparkles, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

export default function WorkflowPage() {
    const [prompt, setPrompt] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [result, setResult] = useState<any>(null);

    async function handleGenerate() {
        if (!prompt.trim()) return;
        setIsLoading(true);
        setResult(null);

        const apiResult = await runWorkflow(prompt);

        if (apiResult.success) {
            setResult(apiResult.data);
        } else {
            console.error("Failure details:", apiResult);
            // Detailed alert to help debug
            alert(`Error: ${apiResult.error || "Unknown error"}`);
        }

        setIsLoading(false);
    }

    return (
        <div className="min-h-screen bg-background text-foreground flex flex-col">
            <nav className="border-b border-border bg-background">
                <div className="container mx-auto flex h-16 items-center px-6">
                    <a href="/" className="font-bold text-xl tracking-tight mr-8">ContentFlow</a>
                    <span className="text-muted-foreground">/</span>
                    <span className="font-medium ml-4">Studio</span>
                </div>
            </nav>

            <main className="flex-1 container mx-auto px-6 py-12 max-w-5xl flex gap-12">
                {/* Input Section */}
                <div className="flex-1 max-w-lg space-y-8">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight mb-4">Create Content</h1>
                        <p className="text-muted-foreground">
                            Describe what you want to create. usage context from your Knowledge Base automatically.
                        </p>
                    </div>

                    <div className="space-y-4">
                        <textarea
                            className="w-full h-40 p-4 rounded-xl bg-card border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none resize-none text-lg transition-all"
                            placeholder="e.g. Write a 30s promo script for our new coffee line, focusing on the sustainability angle."
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                        />

                        <button
                            onClick={handleGenerate}
                            disabled={isLoading || !prompt.trim()}
                            className="w-full py-4 rounded-xl bg-primary text-primary-foreground font-bold text-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 className="animate-spin w-5 h-5" />
                                    Generating...
                                </>
                            ) : (
                                <>
                                    <Sparkles className="w-5 h-5" />
                                    Generate Magic
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Output Section */}
                <div className="flex-1 border-l border-border pl-12 min-h-[500px]">
                    {!result && !isLoading && (
                        <div className="h-full flex flex-col items-center justify-center text-muted-foreground/50 space-y-4">
                            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                                <ArrowRight className="w-6 h-6" />
                            </div>
                            <p>Your results will appear here</p>
                        </div>
                    )}

                    {result && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="space-y-8"
                        >
                            {/* Music Suggestion Card */}
                            <div className="p-6 rounded-xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20">
                                <div className="flex items-center gap-3 mb-4 text-indigo-400">
                                    <Music className="w-5 h-5" />
                                    <h3 className="font-semibold uppercase tracking-wider text-xs">Audio Direction</h3>
                                </div>
                                <h4 className="text-xl font-bold mb-2">{result.music_suggestion.mood} • {result.music_suggestion.genre}</h4>
                                <p className="text-muted-foreground">{result.music_suggestion.description}</p>
                            </div>

                            {/* Script Card */}
                            <div className="space-y-4">
                                <div className="flex items-center gap-3 text-muted-foreground">
                                    <FileText className="w-5 h-5" />
                                    <h3 className="font-semibold uppercase tracking-wider text-xs">Generated Script</h3>
                                </div>

                                <div className="p-8 rounded-xl bg-card border border-border whitespace-pre-wrap font-mono text-sm leading-relaxed shadow-sm">
                                    {result.script}
                                </div>

                                {result.script_notes && (
                                    <div className="p-4 rounded-lg bg-orange-500/5 border border-orange-500/10 text-orange-200/80 text-sm">
                                        <span className="font-bold text-orange-400 block mb-1">Notes:</span>
                                        {result.script_notes}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </div>
            </main>
        </div>
    );
}
