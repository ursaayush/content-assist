"use client";

import { useState } from "react";
import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Database,
    Trash2,
    RefreshCw,
    AlertTriangle,
    Coins,
    Clock,
    Loader2,
    ChevronDown,
    ChevronUp
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface CacheEntry {
    name: string;
    model: string;
    expiresAt: number;
    tokenCount?: number;
    expiresIn: string;
}

interface CacheManagerProps {
    className?: string;
    onCacheCleared?: () => void;
}

/**
 * CacheManager Component
 * Displays active Gemini context caches and allows deletion.
 * Integrates with the AuditStep for cost transparency.
 */
export default function CacheManager({ className, onCacheCleared }: CacheManagerProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [caches, setCaches] = useState<CacheEntry[]>([]);
    const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

    const listCaches = useAction(api.cacheManager.listContextCaches);
    const deleteCache = useAction(api.cacheManager.deleteContextCache);
    const clearAllCaches = useAction(api.cacheManager.clearAllContextCaches);

    const loadCaches = async () => {
        setIsLoading(true);
        try {
            const result = await listCaches({});
            setCaches(result.caches);
            setLastRefreshed(new Date());
        } catch (e: any) {
            toast.error("Failed to load caches: " + e.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeleteCache = async (cacheName: string) => {
        try {
            await deleteCache({ cacheName });
            toast.success("Cache deleted");
            await loadCaches();
            onCacheCleared?.();
        } catch (e: any) {
            toast.error("Delete failed: " + e.message);
        }
    };

    const handleClearAll = async () => {
        if (!confirm("This will delete ALL cached content. Your next generation will reprocess all PDFs. Continue?")) {
            return;
        }
        try {
            const result = await clearAllCaches({});
            toast.success(`Cleared ${result.deletedCount} caches`);
            setCaches([]);
            onCacheCleared?.();
        } catch (e: any) {
            toast.error("Clear failed: " + e.message);
        }
    };

    const totalCachedTokens = caches.reduce((sum, c) => sum + (c.tokenCount || 0), 0);

    return (
        <div className={cn(
            "border border-slate-800 rounded-xl bg-slate-900/50 overflow-hidden",
            className
        )}>
            {/* Header - Always Visible */}
            <button
                onClick={() => {
                    setIsExpanded(!isExpanded);
                    if (!isExpanded && caches.length === 0) {
                        loadCaches();
                    }
                }}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-800/50 transition-colors"
            >
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-purple-950/50 flex items-center justify-center">
                        <Database className="w-4 h-4 text-purple-400" />
                    </div>
                    <div className="text-left">
                        <h4 className="text-sm font-bold text-white">Context Cache</h4>
                        <p className="text-[10px] text-slate-500">
                            {caches.length > 0
                                ? `${caches.length} active · ${totalCachedTokens.toLocaleString()} tokens`
                                : "Expand to view cached content"
                            }
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {caches.length > 0 && (
                        <Badge variant="outline" className="text-[10px] bg-purple-950/50 border-purple-500/30 text-purple-400">
                            <Coins className="w-3 h-3 mr-1" />
                            Saving ~${(totalCachedTokens * 0.0000025 * 14).toFixed(2)}/run
                        </Badge>
                    )}
                    {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                </div>
            </button>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="border-t border-slate-800">
                    {/* Actions Bar */}
                    <div className="px-4 py-3 bg-slate-800/30 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={loadCaches}
                                disabled={isLoading}
                                className="text-xs h-7 px-2 gap-1 border-slate-700"
                            >
                                {isLoading ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                    <RefreshCw className="w-3 h-3" />
                                )}
                                Refresh
                            </Button>
                            {lastRefreshed && (
                                <span className="text-[10px] text-slate-500">
                                    Updated {lastRefreshed.toLocaleTimeString()}
                                </span>
                            )}
                        </div>
                        {caches.length > 0 && (
                            <Button
                                size="sm"
                                variant="destructive"
                                onClick={handleClearAll}
                                className="text-xs h-7 px-2 gap-1"
                            >
                                <Trash2 className="w-3 h-3" />
                                Clear All
                            </Button>
                        )}
                    </div>

                    {/* Cache List */}
                    <ScrollArea className="max-h-48">
                        <div className="p-3 space-y-2">
                            {isLoading && caches.length === 0 ? (
                                <div className="text-center py-6 text-slate-500 text-sm">
                                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                                    Loading caches...
                                </div>
                            ) : caches.length === 0 ? (
                                <div className="text-center py-6">
                                    <AlertTriangle className="w-5 h-5 text-amber-500 mx-auto mb-2" />
                                    <p className="text-sm text-slate-500">No active caches</p>
                                    <p className="text-[10px] text-slate-600 mt-1">
                                        Caches are created automatically during generation
                                    </p>
                                </div>
                            ) : (
                                caches.map((cache) => (
                                    <div
                                        key={cache.name}
                                        className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50 border border-slate-700/50"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-blue-950/50 flex items-center justify-center">
                                                <Database className="w-4 h-4 text-blue-400" />
                                            </div>
                                            <div>
                                                <p className="text-xs font-mono text-slate-300 truncate max-w-[200px]">
                                                    {cache.name.split('/').pop()}
                                                </p>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    <span className="text-[10px] text-slate-500">
                                                        {cache.model}
                                                    </span>
                                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-slate-900/50 border-slate-700">
                                                        <Clock className="w-2.5 h-2.5 mr-1" />
                                                        {cache.expiresIn}
                                                    </Badge>
                                                    {cache.tokenCount && (
                                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-emerald-950/50 border-emerald-700/50 text-emerald-400">
                                                            {cache.tokenCount.toLocaleString()} tokens
                                                        </Badge>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={() => handleDeleteCache(cache.name)}
                                            className="h-7 w-7 text-red-400 hover:text-red-300 hover:bg-red-950/50"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>
                                ))
                            )}
                        </div>
                    </ScrollArea>

                    {/* Info Footer */}
                    <div className="px-4 py-2 bg-amber-950/20 border-t border-amber-900/30">
                        <p className="text-[10px] text-amber-400/80">
                            ⚠️ Clear cache if you've updated PDF files to ensure fresh content is used
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
