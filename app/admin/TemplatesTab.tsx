"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Plus, Trash, Save } from "lucide-react";

export default function TemplatesTab() {
    const templates = useQuery(api.templates.listTemplates);
    const saveTemplate = useMutation(api.templates.saveTemplate);

    // Placeholders until backend is ready
    const createTemplate = async (args: any) => { console.log("Create not implemented", args); };
    const updateTemplate = async (args: any) => { console.log("Update not implemented", args); };
    const removeTemplate = async (args: any) => { console.log("Remove not implemented", args); };

    const [activeId, setActiveId] = useState<Id<"script_templates"> | "new" | null>(null);

    // Form state
    const [formData, setFormData] = useState({
        block_type: "",
        template_text: "",
        tags: "",
    });

    const handleEdit = (tmpl: any) => {
        setActiveId(tmpl._id);
        setFormData({
            block_type: tmpl.block_type,
            template_text: tmpl.template_text,
            tags: tmpl.tags.join(", "),
        });
    };

    const handleNew = () => {
        setActiveId("new");
        setFormData({ block_type: "", template_text: "", tags: "" });
    };

    const handleSave = async () => {
        const tagsArray = formData.tags.split(",").map(t => t.trim()).filter(Boolean);

        if (activeId === "new") {
            await createTemplate({
                block_type: formData.block_type,
                template_text: formData.template_text,
                tags: tagsArray,
            });
        } else if (activeId) {
            await updateTemplate({
                id: activeId as Id<"script_templates">,
                block_type: formData.block_type,
                template_text: formData.template_text,
                tags: tagsArray,
            });
        }
        setActiveId(null);
    };

    if (!templates) return <div>Loading templates...</div>;

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[calc(100vh-200px)]">
            {/* Sidebar List */}
            <div className="md:col-span-1 border rounded-lg p-4 space-y-4 overflow-y-auto">
                <div className="flex justify-between items-center">
                    <h3 className="font-semibold">Templates</h3>
                    <Button size="sm" onClick={handleNew}><Plus className="w-4 h-4" /></Button>
                </div>
                <div className="space-y-2">
                    {templates.map(tmpl => (
                        <div
                            key={tmpl._id}
                            className={`p-3 rounded-md border cursor-pointer hover:bg-muted ${activeId === tmpl._id ? 'bg-muted border-primary' : ''}`}
                            onClick={() => handleEdit(tmpl)}
                        >
                            <div className="font-medium">{tmpl.block_type}</div>
                            <div className="text-xs text-muted-foreground truncate">{tmpl.template_text}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Editor Area */}
            <div className="md:col-span-2">
                {activeId ? (
                    <Card className="h-full flex flex-col">
                        <CardHeader>
                            <CardTitle>{activeId === 'new' ? 'New Template' : 'Edit Template'}</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4 flex-1 flex flex-col">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Block Type</Label>
                                    <Input
                                        value={formData.block_type}
                                        onChange={e => setFormData({ ...formData, block_type: e.target.value })}
                                        placeholder="e.g. Intro"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Tags (comma separated)</Label>
                                    <Input
                                        value={formData.tags}
                                        onChange={e => setFormData({ ...formData, tags: e.target.value })}
                                        placeholder="e.g. Somatic, Direct"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2 flex-1 flex flex-col">
                                <Label>Template Text</Label>
                                <Textarea
                                    className="flex-1 font-mono resize-none p-4 leading-relaxed"
                                    value={formData.template_text}
                                    onChange={e => setFormData({ ...formData, template_text: e.target.value })}
                                    placeholder="Welcome, {{identity}}..."
                                />
                                <p className="text-xs text-muted-foreground">
                                    Use {'{{variable_name}}'} to insert dynamic content.
                                </p>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                {activeId !== 'new' && (
                                    <Button variant="destructive" onClick={() => {
                                        if (confirm("Delete this template?")) {
                                            removeTemplate({ id: activeId as Id<"script_templates"> });
                                            setActiveId(null);
                                        }
                                    }}>Delete</Button>
                                )}
                                <Button onClick={handleSave}>Save Template</Button>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="h-full flex items-center justify-center text-muted-foreground border rounded-lg border-dashed">
                        Select a template to edit or create a new one.
                    </div>
                )}
            </div>
        </div>
    );
}
