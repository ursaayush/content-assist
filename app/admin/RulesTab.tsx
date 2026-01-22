"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea"; // Assuming you have this or use Input
import { Plus, Trash, Save } from "lucide-react";

export default function RulesTab() {
    const rules = useQuery(api.rules.list);
    const createRule = useMutation(api.rules.create);
    const updateRule = useMutation(api.rules.update);
    const removeRule = useMutation(api.rules.remove);

    const [editingId, setEditingId] = useState<Id<"logic_rules"> | null>(null);

    // Simple form state for creating/editing
    const [formData, setFormData] = useState({
        rule_name: "",
        trigger_conditions: "{}",
        effects: "{}",
    });

    const handleCreate = async () => {
        try {
            await createRule({
                rule_name: "New Rule",
                trigger_conditions: {},
                effects: {},
            });
        } catch (e) {
            console.error(e);
        }
    };

    const handleSave = async (id: Id<"logic_rules">, data: any) => {
        try {
            await updateRule({
                id,
                rule_name: data.rule_name,
                trigger_conditions: typeof data.trigger_conditions === 'string' ? JSON.parse(data.trigger_conditions) : data.trigger_conditions,
                effects: typeof data.effects === 'string' ? JSON.parse(data.effects) : data.effects,
            });
            setEditingId(null);
        } catch (e) {
            alert("Invalid JSON format");
        }
    };

    if (!rules) return <div>Loading rules...</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold">Logic Rules</h2>
                <Button onClick={handleCreate}>
                    <Plus className="w-4 h-4 mr-2" /> Create Rule
                </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {rules.map((rule) => (
                    <RuleCard
                        key={rule._id}
                        rule={rule}
                        onSave={(data) => handleSave(rule._id, data)}
                        onDelete={() => removeRule({ id: rule._id })}
                    />
                ))}
            </div>
        </div>
    );
}

function RuleCard({ rule, onSave, onDelete }: { rule: any, onSave: (data: any) => void, onDelete: () => void }) {
    const [isEditing, setIsEditing] = useState(false);
    const [localData, setLocalData] = useState({
        rule_name: rule.rule_name,
        trigger_conditions: JSON.stringify(rule.trigger_conditions, null, 2),
        effects: JSON.stringify(rule.effects, null, 2),
    });

    const handleSaveClick = () => {
        onSave(localData);
        setIsEditing(false);
    };

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                    {isEditing ? (
                        <Input
                            value={localData.rule_name}
                            onChange={(e) => setLocalData({ ...localData, rule_name: e.target.value })}
                        />
                    ) : (
                        rule.rule_name
                    )}
                </CardTitle>
                <div className="flex gap-1">
                    {isEditing ? (
                        <Button variant="ghost" size="icon" onClick={handleSaveClick}>
                            <Save className="w-4 h-4" />
                        </Button>
                    ) : (
                        <Button variant="ghost" size="icon" onClick={() => setIsEditing(true)}>
                            <PencilIcon className="w-4 h-4" />
                        </Button>
                    )}
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={onDelete}>
                        <Trash className="w-4 h-4" />
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="space-y-2 mt-2">
                <div>
                    <Label className="text-xs text-muted-foreground">IF (Triggers)</Label>
                    {isEditing ? (
                        <Textarea
                            className="font-mono text-xs h-24"
                            value={localData.trigger_conditions}
                            onChange={(e) => setLocalData({ ...localData, trigger_conditions: e.target.value })}
                        />
                    ) : (
                        <pre className="bg-muted p-2 rounded text-xs overflow-auto h-24">
                            {JSON.stringify(rule.trigger_conditions, null, 2)}
                        </pre>
                    )}
                </div>
                <div>
                    <Label className="text-xs text-muted-foreground">THEN (Effects)</Label>
                    {isEditing ? (
                        <Textarea
                            className="font-mono text-xs h-24"
                            value={localData.effects}
                            onChange={(e) => setLocalData({ ...localData, effects: e.target.value })}
                        />
                    ) : (
                        <pre className="bg-muted p-2 rounded text-xs overflow-auto h-24">
                            {JSON.stringify(rule.effects, null, 2)}
                        </pre>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

function PencilIcon(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
            <path d="m15 5 4 4" />
        </svg>
    )
}
