"use client";

import { useStudioStore } from "../studio/useStudioStore";
import { cn } from "@/lib/utils";
import { CheckCircle2 } from "lucide-react";

export default function ConsoleNav() {
    // Use the new store
    const { activeBlockIndex, setActiveBlockIndex, blocks } = useStudioStore();

    return (
        <div className="w-full border-b bg-background/95 backdrop-blur z-10 sticky top-0">
            <div className="container px-4 py-4 flex items-center justify-between">
                <div className="flex items-center space-x-1">
                    <div className="h-6 w-1 bg-primary rounded-full mr-3" />
                    <h2 className="font-bold text-lg tracking-tight">Studio Console</h2>
                </div>

                <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar max-w-[70vw]">
                    {blocks.map((block, index) => {
                        const isActive = index === activeBlockIndex;
                        const isPast = index < activeBlockIndex;

                        return (
                            <button
                                key={block}
                                onClick={() => setActiveBlockIndex(index)}
                                className={cn(
                                    "flex items-center px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 whitespace-nowrap",
                                    isActive ? "bg-primary text-primary-foreground shadow-md" :
                                        isPast ? "text-primary hover:bg-primary/10" : "text-muted-foreground hover:bg-muted"
                                )}
                            >
                                <span className="mr-2 font-mono opacity-70">0{index + 1}</span>
                                {block}
                                {isPast && <CheckCircle2 className="ml-2 w-3.5 h-3.5" />}
                            </button>
                        );
                    })}
                </div>

                <div className="text-xs font-mono text-muted-foreground hidden md:block">
                    V 2.0.0
                </div>
            </div>
        </div>
    );
}
