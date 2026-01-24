"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Code, Eye, Save, AlertCircle, CheckCircle, Copy, Download } from "lucide-react";
import { cn } from "@/lib/utils";

interface JsonEditorProps {
    value: any;
    onChange?: (value: any) => void;
    onSave?: (value: any) => void;
    title?: string;
    readOnly?: boolean;
    className?: string;
    minHeight?: string;
}

export function JsonEditor({
    value,
    onChange,
    onSave,
    title = "JSON Editor",
    readOnly = false,
    className,
    minHeight = "200px",
}: JsonEditorProps) {
    const [mode, setMode] = useState<"view" | "edit">("view");
    const [jsonText, setJsonText] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    // Sync from value to text
    useEffect(() => {
        try {
            setJsonText(JSON.stringify(value, null, 2));
            setError(null);
        } catch (e) {
            setError("Failed to stringify value");
        }
    }, [value]);

    const handleTextChange = (text: string) => {
        setJsonText(text);
        try {
            const parsed = JSON.parse(text);
            setError(null);
            if (onChange) {
                onChange(parsed);
            }
        } catch (e: any) {
            setError(e.message);
        }
    };

    const handleSave = () => {
        if (error) return;
        try {
            const parsed = JSON.parse(jsonText);
            if (onSave) {
                onSave(parsed);
            }
            setMode("view");
        } catch (e: any) {
            setError(e.message);
        }
    };

    const handleCopy = async () => {
        await navigator.clipboard.writeText(jsonText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        const blob = new Blob([jsonText], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${title.toLowerCase().replace(/\s+/g, "_")}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <Card className={cn("bg-white/5 border-white/10", className)}>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
                    <Code className="h-4 w-4 text-purple-400" />
                    {title}
                </CardTitle>
                <div className="flex items-center gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleCopy}
                        className="h-7 px-2"
                    >
                        {copied ? (
                            <CheckCircle className="h-3.5 w-3.5 text-green-400" />
                        ) : (
                            <Copy className="h-3.5 w-3.5" />
                        )}
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleDownload}
                        className="h-7 px-2"
                    >
                        <Download className="h-3.5 w-3.5" />
                    </Button>
                    {!readOnly && (
                        <div className="flex items-center rounded-lg bg-white/5 p-0.5">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setMode("view")}
                                className={cn(
                                    "h-7 px-3 rounded-md",
                                    mode === "view" && "bg-purple-500/20 text-purple-300"
                                )}
                            >
                                <Eye className="h-3.5 w-3.5 mr-1" />
                                View
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setMode("edit")}
                                className={cn(
                                    "h-7 px-3 rounded-md",
                                    mode === "edit" && "bg-purple-500/20 text-purple-300"
                                )}
                            >
                                <Code className="h-3.5 w-3.5 mr-1" />
                                Edit
                            </Button>
                        </div>
                    )}
                </div>
            </CardHeader>
            <CardContent className="pt-0">
                {mode === "view" || readOnly ? (
                    <pre
                        className="p-3 rounded-lg bg-black/30 text-sm text-green-300 font-mono overflow-auto whitespace-pre-wrap"
                        style={{ minHeight }}
                    >
                        {jsonText}
                    </pre>
                ) : (
                    <div className="space-y-3">
                        <Textarea
                            value={jsonText}
                            onChange={(e) => handleTextChange(e.target.value)}
                            className="font-mono text-sm bg-black/30 text-green-300 border-white/10 focus:border-purple-500"
                            style={{ minHeight }}
                        />
                        {error && (
                            <div className="flex items-center gap-2 p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
                                <AlertCircle className="h-4 w-4" />
                                {error}
                            </div>
                        )}
                        <div className="flex justify-end gap-2">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setJsonText(JSON.stringify(value, null, 2));
                                    setError(null);
                                    setMode("view");
                                }}
                            >
                                Cancel
                            </Button>
                            <Button
                                size="sm"
                                onClick={handleSave}
                                disabled={!!error}
                                className="bg-purple-600 hover:bg-purple-700"
                            >
                                <Save className="h-3.5 w-3.5 mr-1" />
                                Save JSON
                            </Button>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

// Compact inline toggle for showing JSON alongside forms
interface JsonToggleProps {
    data: any;
    onUpdate?: (data: any) => void;
    label?: string;
}

export function JsonToggle({ data, onUpdate, label = "JSON" }: JsonToggleProps) {
    const [showJson, setShowJson] = useState(false);
    const [jsonText, setJsonText] = useState("");
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setJsonText(JSON.stringify(data, null, 2));
    }, [data]);

    const handleSave = () => {
        try {
            const parsed = JSON.parse(jsonText);
            if (onUpdate) {
                onUpdate(parsed);
            }
            setError(null);
        } catch (e: any) {
            setError(e.message);
        }
    };

    return (
        <div className="space-y-2">
            <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowJson(!showJson)}
                className="h-7 px-2 text-xs text-white/50 hover:text-white"
            >
                <Code className="h-3 w-3 mr-1" />
                {showJson ? "Hide" : "Show"} {label}
            </Button>

            {showJson && (
                <div className="space-y-2">
                    <Textarea
                        value={jsonText}
                        onChange={(e) => {
                            setJsonText(e.target.value);
                            try {
                                JSON.parse(e.target.value);
                                setError(null);
                            } catch (err: any) {
                                setError(err.message);
                            }
                        }}
                        className="font-mono text-xs bg-black/30 text-green-300 border-white/10 min-h-[100px]"
                    />
                    {error && (
                        <p className="text-xs text-red-400">{error}</p>
                    )}
                    {onUpdate && (
                        <Button
                            size="sm"
                            onClick={handleSave}
                            disabled={!!error}
                            className="h-7 text-xs bg-purple-600 hover:bg-purple-700"
                        >
                            Apply JSON
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
