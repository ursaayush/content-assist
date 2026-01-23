"use client";

import { Badge } from "@/components/ui/badge";
import { Coins, TrendingDown, TrendingUp, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

interface TokenUsageDisplayProps {
    inputTokens: number;
    outputTokens: number;
    cachedTokens?: number;
    totalTokens: number;
    className?: string;
}

/**
 * TokenUsageDisplay Component
 * Shows token breakdown with cost estimates and caching savings.
 */
export default function TokenUsageDisplay({
    inputTokens,
    outputTokens,
    cachedTokens = 0,
    totalTokens,
    className
}: TokenUsageDisplayProps) {
    // Gemini 1.5 Pro pricing (approximate)
    const INPUT_COST_PER_M = 3.50;  // $3.50 per 1M tokens
    const OUTPUT_COST_PER_M = 10.50; // $10.50 per 1M tokens
    const CACHED_COST_PER_M = 0.875; // 75% discount on cached

    const inputCost = ((inputTokens - cachedTokens) / 1_000_000) * INPUT_COST_PER_M;
    const cachedCost = (cachedTokens / 1_000_000) * CACHED_COST_PER_M;
    const outputCost = (outputTokens / 1_000_000) * OUTPUT_COST_PER_M;
    const totalCost = inputCost + cachedCost + outputCost;

    // What it would have cost without caching
    const uncachedCost = (inputTokens / 1_000_000) * INPUT_COST_PER_M + outputCost;
    const savings = uncachedCost - totalCost;
    const hasSavings = savings > 0.001;

    return (
        <div className={cn(
            "flex flex-wrap items-center gap-2",
            className
        )}>
            {/* Input Tokens */}
            <Badge variant="outline" className="text-[10px] px-2 py-1 bg-blue-950/50 border-blue-500/30 text-blue-400 font-mono">
                <Zap className="w-3 h-3 mr-1" />
                In: {inputTokens.toLocaleString()}
            </Badge>

            {/* Output Tokens */}
            <Badge variant="outline" className="text-[10px] px-2 py-1 bg-purple-950/50 border-purple-500/30 text-purple-400 font-mono">
                Out: {outputTokens.toLocaleString()}
            </Badge>

            {/* Cached Tokens (if any) */}
            {cachedTokens > 0 && (
                <Badge variant="outline" className="text-[10px] px-2 py-1 bg-emerald-950/50 border-emerald-500/30 text-emerald-400 font-mono">
                    <TrendingDown className="w-3 h-3 mr-1" />
                    Cached: {cachedTokens.toLocaleString()}
                </Badge>
            )}

            {/* Cost */}
            <Badge variant="outline" className="text-[10px] px-2 py-1 bg-amber-950/50 border-amber-500/30 text-amber-400 font-mono">
                <Coins className="w-3 h-3 mr-1" />
                ${totalCost.toFixed(4)}
            </Badge>

            {/* Savings (if any) */}
            {hasSavings && (
                <Badge className="text-[10px] px-2 py-1 bg-green-500/20 text-green-400 border-0 font-mono">
                    <TrendingUp className="w-3 h-3 mr-1" />
                    Saved ${savings.toFixed(4)}
                </Badge>
            )}
        </div>
    );
}

/**
 * Parse token usage from session log message
 */
export function parseTokenLog(logMessage: string): TokenUsageDisplayProps | null {
    const tokenMatch = logMessage.match(/\[TOKENS\] In: (\d+) \| Out: (\d+) \| Cached: (\d+) \| Total: (\d+)/);
    if (!tokenMatch) return null;

    return {
        inputTokens: parseInt(tokenMatch[1], 10),
        outputTokens: parseInt(tokenMatch[2], 10),
        cachedTokens: parseInt(tokenMatch[3], 10),
        totalTokens: parseInt(tokenMatch[4], 10)
    };
}
