import { useState, useEffect } from "react";
import { Id } from "@/convex/_generated/dataModel";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

interface VariableDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    mode: "create" | "edit";
    defaultPackId?: string;
    existingVariable?: {
        _id: Id<"master_variables">;
        category: string;
        pack_id: string;
        value: string;
        meta?: any;
    };
    onSave?: () => void;
}

export default function VariableDialog({
    isOpen,
    onOpenChange,
    mode,
    defaultPackId,
    existingVariable,
    onSave,
}: VariableDialogProps) {
    const createVariable = useMutation(api.admin.createVariable);
    const updateVariable = useMutation(api.admin.updateVariable);

    const [formData, setFormData] = useState({
        category: "",
        pack_id: "",
        value: "",
        meta: "{}",
    });

    useEffect(() => {
        if (isOpen) {
            if (mode === "edit" && existingVariable) {
                setFormData({
                    category: existingVariable.category,
                    pack_id: existingVariable.pack_id,
                    value: existingVariable.value,
                    meta: JSON.stringify(existingVariable.meta || {}, null, 2),
                });
            } else {
                setFormData({
                    category: "",
                    pack_id: defaultPackId || "",
                    value: "",
                    meta: "{}",
                });
            }
        }
    }, [isOpen, mode, existingVariable, defaultPackId]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const metaJson = JSON.parse(formData.meta || "{}");
            if (mode === "edit" && existingVariable) {
                await updateVariable({
                    id: existingVariable._id,
                    value: formData.value,
                    meta: metaJson,
                });
            } else {
                await createVariable({
                    category: formData.category,
                    packId: formData.pack_id,
                    value: formData.value,
                    meta: metaJson,
                });
            }
            onOpenChange(false);
            if (onSave) onSave();
        } catch (err) {
            console.error("Failed to save variable:", err);
            alert("Error saving variable. Check console.");
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{mode === "edit" ? "Edit" : "Create"} Variable</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid w-full items-center gap-1.5">
                        <Label htmlFor="category">Category</Label>
                        <Input
                            id="category"
                            value={formData.category}
                            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                            placeholder="e.g. Metaphor"
                            disabled={mode === "edit"} // Assuming category shouldn't change easily on edit, or maybe it can? adhering to "update that specific variable (e.g., changing 'Shield' to 'Titanium Wall')" implies value change mostly. But let's allow category edit if needed, or maybe just read only. The prompt doesn't explicitly forbid, but typical for these things to be fixed. I'll leave it editable but create is pre-filled.
                            required
                        />
                    </div>
                    <div className="grid w-full items-center gap-1.5">
                        <Label htmlFor="pack_id">Pack ID</Label>
                        <Input
                            id="pack_id"
                            value={formData.pack_id}
                            onChange={(e) => setFormData({ ...formData, pack_id: e.target.value })}
                            placeholder="e.g. Heat_Pack"
                            disabled={mode === "edit" || !!defaultPackId} // Lock pack ID if creating for specific pack or editing
                            required
                        />
                    </div>
                    <div className="grid w-full items-center gap-1.5">
                        <Label htmlFor="value">Value</Label>
                        <Input
                            id="value"
                            value={formData.value}
                            onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                            placeholder="e.g. Shield"
                            required
                            autoFocus
                        />
                    </div>
                    <div className="grid w-full items-center gap-1.5">
                        <Label htmlFor="meta">Meta (JSON)</Label>
                        <Input
                            id="meta"
                            value={formData.meta}
                            onChange={(e) => setFormData({ ...formData, meta: e.target.value })}
                            placeholder="{}"
                        />
                    </div>
                    <DialogFooter>
                        <Button type="submit">Save</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
