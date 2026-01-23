"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Save, Settings } from "lucide-react";

export default function SettingsPage() {
    const allConfig = useQuery(api.config.getAllConfig);
    const updateConfig = useMutation(api.config.setSystemConfig);

    const [localConfig, setLocalConfig] = useState<any[]>([]);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (allConfig) {
            setLocalConfig(allConfig);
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
                    Define the core instructions and methodology used by the AI Architect.
                    These values act as the "Ground Truth" for all agent Swarms.
                </p>
            </div>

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
    );
}
