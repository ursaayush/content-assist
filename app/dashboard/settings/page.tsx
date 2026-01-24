"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Save, Settings, Key, CheckCircle2, XCircle, AlertCircle, Eye, EyeOff } from "lucide-react";

type ProviderType = "openai" | "gemini" | "anthropic";

interface ProviderConfig {
    id: ProviderType;
    name: string;
    description: string;
    required: boolean;
    envKey: string;
}

const PROVIDERS: ProviderConfig[] = [
    {
        id: "openai",
        name: "OpenAI",
        description: "Required for embeddings (RAG) and optional for generation (GPT-4, etc.)",
        required: true,
        envKey: "OPENAI_API_KEY"
    },
    {
        id: "gemini",
        name: "Google Gemini",
        description: "Used for PDF text extraction and optional for generation",
        required: true,
        envKey: "GEMINI_API_KEY"
    },
    {
        id: "anthropic",
        name: "Anthropic (Claude)",
        description: "Optional - for Claude agents only",
        required: false,
        envKey: "ANTHROPIC_API_KEY"
    }
];

function APIKeyCard({ provider, onValidate }: { provider: ProviderConfig; onValidate: (provider: ProviderType, key: string) => Promise<boolean> }) {
    const [apiKey, setApiKey] = useState("");
    const [showKey, setShowKey] = useState(false);
    const [status, setStatus] = useState<"idle" | "testing" | "valid" | "invalid">("idle");
    const [isSaving, setIsSaving] = useState(false);
    const updateConfig = useMutation(api.config.setSystemConfig);

    const handleTest = async () => {
        if (!apiKey.trim()) {
            toast.error("Please enter an API key first");
            return;
        }

        setStatus("testing");
        try {
            const isValid = await onValidate(provider.id, apiKey);
            setStatus(isValid ? "valid" : "invalid");
            if (isValid) {
                toast.success(`${provider.name} API key is valid!`);
            } else {
                toast.error(`${provider.name} API key is invalid`);
            }
        } catch (e: any) {
            setStatus("invalid");
            toast.error(`Failed to validate: ${e.message}`);
        }
    };

    const handleSave = async () => {
        if (!apiKey.trim()) {
            toast.error("Please enter an API key first");
            return;
        }

        setIsSaving(true);
        try {
            await updateConfig({ key: `${provider.id}_api_key`, value: apiKey });
            toast.success(`${provider.name} API key saved`);
        } catch (e: any) {
            toast.error(`Failed to save: ${e.message}`);
        } finally {
            setIsSaving(false);
        }
    };

    const getStatusIcon = () => {
        switch (status) {
            case "testing":
                return <Loader2 className="w-4 h-4 animate-spin text-blue-400" />;
            case "valid":
                return <CheckCircle2 className="w-4 h-4 text-green-400" />;
            case "invalid":
                return <XCircle className="w-4 h-4 text-red-400" />;
            default:
                return <AlertCircle className="w-4 h-4 text-muted-foreground" />;
        }
    };

    return (
        <div className="space-y-3 p-4 rounded-lg bg-slate-900/50 border border-white/5">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-primary" />
                    <span className="font-semibold">{provider.name}</span>
                    {provider.required && (
                        <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-400">Required</span>
                    )}
                </div>
                {getStatusIcon()}
            </div>
            <p className="text-xs text-muted-foreground">{provider.description}</p>
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <Input
                        type={showKey ? "text" : "password"}
                        placeholder={`Enter ${provider.name} API key...`}
                        value={apiKey}
                        onChange={(e) => {
                            setApiKey(e.target.value);
                            setStatus("idle");
                        }}
                        className="pr-10 bg-slate-950/50 border-slate-700 font-mono text-sm"
                    />
                    <button
                        type="button"
                        onClick={() => setShowKey(!showKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
                    >
                        {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTest}
                    disabled={status === "testing" || !apiKey.trim()}
                >
                    {status === "testing" ? <Loader2 className="w-4 h-4 animate-spin" /> : "Test"}
                </Button>
                <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={isSaving || !apiKey.trim()}
                >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                </Button>
            </div>
        </div>
    );
}

export default function SettingsPage() {
    const allConfig = useQuery(api.config.getAllConfig);
    const updateConfig = useMutation(api.config.setSystemConfig);
    const validateKey = useAction(api.aiProviders.validateKey);

    const [localConfig, setLocalConfig] = useState<any[]>([]);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (allConfig) {
            // Filter out API key configs from main display
            const filtered = allConfig.filter((item: any) =>
                !item.key.includes("api_key") &&
                !["default_ai_provider", "default_ai_model", "embedding_provider", "embedding_model"].includes(item.key)
            );
            setLocalConfig(filtered);
        }
    }, [allConfig]);

    const handleUpdate = (key: string, value: string) => {
        const updated = localConfig.map(item =>
            item.key === key ? { ...item, value } : item
        );
        setLocalConfig(updated);
    };

    const handleSave = async (key: string, value: string) => {
        setIsSaving(true);
        try {
            await updateConfig({ key, value });
            toast.success(`Updated ${key}`);
        } catch (e: any) {
            toast.error("Failed to update: " + e.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleValidateKey = async (provider: ProviderType, key: string): Promise<boolean> => {
        try {
            const result = await validateKey({ provider, apiKey: key });
            return result.valid;
        } catch (e) {
            return false;
        }
    };

    if (!allConfig) {
        return <div className="p-8 flex items-center justify-center"><Loader2 className="animate-spin mr-2" /> Loading Configuration...</div>;
    }

    return (
        <div className="max-w-4xl mx-auto space-y-8 p-8">
            <div className="space-y-2">
                <h1 className="text-3xl font-bold flex items-center gap-2">
                    <Settings className="w-8 h-8" /> System Configuration
                </h1>
                <p className="text-muted-foreground">
                    Configure AI providers, API keys, and system prompts.
                </p>
            </div>

            {/* AI Provider API Keys Section */}
            <Card className="bg-card/50 border-primary/20">
                <CardHeader className="pb-3 border-b border-white/5">
                    <CardTitle className="text-lg font-mono text-primary uppercase tracking-wider flex items-center gap-2">
                        <Key className="w-5 h-5" /> AI Provider API Keys
                    </CardTitle>
                    <CardDescription>
                        Configure API keys for AI providers. OpenAI is required for embeddings (RAG).
                        Keys are stored securely and only used server-side.
                    </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                    {PROVIDERS.map((provider) => (
                        <APIKeyCard
                            key={provider.id}
                            provider={provider}
                            onValidate={handleValidateKey}
                        />
                    ))}
                    <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                        <p className="text-sm text-blue-300">
                            <strong>Note:</strong> API keys entered here are for testing/validation only during this session.
                            For production, set keys in your Convex environment variables:
                            <code className="ml-2 px-2 py-0.5 bg-slate-800 rounded text-xs">OPENAI_API_KEY</code>,
                            <code className="ml-1 px-2 py-0.5 bg-slate-800 rounded text-xs">GEMINI_API_KEY</code>,
                            <code className="ml-1 px-2 py-0.5 bg-slate-800 rounded text-xs">ANTHROPIC_API_KEY</code>
                        </p>
                    </div>
                </CardContent>
            </Card>

            {/* System Prompts Section */}
            <div className="space-y-4">
                <h2 className="text-xl font-semibold text-muted-foreground">System Prompts & Templates</h2>
                <div className="grid gap-6">
                    {localConfig.map((item: any) => (
                        <Card key={item.key} className="bg-card/50 border-white/10">
                            <CardHeader className="pb-3 border-b border-white/5">
                                <CardTitle className="text-lg font-mono text-primary uppercase tracking-wider">
                                    {item.key.replace(/_/g, " ")}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-4">
                                <Textarea
                                    className="font-mono text-sm bg-slate-950/50 min-h-[150px] border-slate-800 focus:border-primary"
                                    value={item.value}
                                    onChange={(e) => handleUpdate(item.key, e.target.value)}
                                />
                                <div className="flex justify-end">
                                    <Button
                                        size="sm"
                                        onClick={() => handleSave(item.key, item.value)}
                                        disabled={isSaving}
                                    >
                                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                                        Save Changes
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        </div>
    );
}
