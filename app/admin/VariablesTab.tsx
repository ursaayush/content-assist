"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Pencil, Trash, Database } from "lucide-react";

export default function VariablesTab() {
    const variables = useQuery(api.variables.list);
    const createVariable = useMutation(api.variables.create);
    const updateVariable = useMutation(api.variables.update);
    const removeVariable = useMutation(api.variables.remove);
    const seedData = useMutation(api.seed.seedDefaults);

    const handleSeed = async () => {
        if (confirm("This will add default data. Continue?")) {
            await seedData({});
            alert("Seeding complete!");
        }
    };

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingId, setEditingId] = useState<Id<"master_variables"> | null>(null);
    const [formData, setFormData] = useState({
        category: "",
        pack_id: "",
        value: "",
        meta: "{}",
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const metaJson = JSON.parse(formData.meta || "{}");
            if (editingId) {
                await updateVariable({
                    id: editingId,
                    category: formData.category,
                    pack_id: formData.pack_id,
                    value: formData.value,
                    meta: metaJson,
                });
            } else {
                await createVariable({
                    category: formData.category,
                    pack_id: formData.pack_id,
                    value: formData.value,
                    meta: metaJson,
                });
            }
            setIsDialogOpen(false);
            resetForm();
        } catch (err) {
            console.error("Failed to save variable:", err);
            alert("Error saving variable. Check console.");
        }
    };

    const handleEdit = (v: any) => {
        setEditingId(v._id);
        setFormData({
            category: v.category,
            pack_id: v.pack_id,
            value: v.value,
            meta: JSON.stringify(v.meta || {}, null, 2),
        });
        setIsDialogOpen(true);
    };

    const resetForm = () => {
        setEditingId(null);
        setFormData({ category: "", pack_id: "", value: "", meta: "{}" });
    };

    if (!variables) return <div>Loading variables...</div>;

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold">Master Variables</h2>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={handleSeed}>
                        <Database className="w-4 h-4 mr-2" /> Seed Defaults
                    </Button>
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button onClick={resetForm}>
                                <Plus className="w-4 h-4 mr-2" /> Add Variable
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>{editingId ? "Edit" : "Create"} Variable</DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="grid w-full items-center gap-1.5">
                                    <Label htmlFor="category">Category</Label>
                                    <Input
                                        id="category"
                                        value={formData.category}
                                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                        placeholder="e.g. Metaphor"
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
                                <Button type="submit" className="w-full">Save</Button>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <div className="border rounded-md">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Category</TableHead>
                            <TableHead>Pack ID</TableHead>
                            <TableHead>Value</TableHead>
                            <TableHead>Meta</TableHead>
                            <TableHead className="w-[100px]">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {variables.map((v) => (
                            <TableRow key={v._id}>
                                <TableCell>{v.category}</TableCell>
                                <TableCell>{v.pack_id}</TableCell>
                                <TableCell className="font-medium">{v.value}</TableCell>
                                <TableCell className="font-mono text-xs text-muted-foreground truncate max-w-[200px]">
                                    {JSON.stringify(v.meta)}
                                </TableCell>
                                <TableCell className="flex gap-2">
                                    <Button variant="ghost" size="icon" onClick={() => handleEdit(v)}>
                                        <Pencil className="w-4 h-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="text-destructive hover:text-destructive/90"
                                        onClick={() => {
                                            if (confirm('Are you sure?')) removeVariable({ id: v._id });
                                        }}
                                    >
                                        <Trash className="w-4 h-4" />
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
