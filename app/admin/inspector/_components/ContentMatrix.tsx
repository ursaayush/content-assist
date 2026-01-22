import { useState } from "react";
import { useQuery } from "convex/react";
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
import { Pencil, Plus } from "lucide-react";
import VariableDialog from "./VariableDialog";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

interface ContentMatrixProps {
    activeRule: {
        _id: Id<"logic_rules">;
        rule_name: string;
        effects: any;
    };
}

export default function ContentMatrix({ activeRule }: ContentMatrixProps) {
    // Extract pack_id from effects. 
    // Assuming the structure based on user request: "Extract the required_pack ID"
    // We'll check for a property that looks like a pack id, possibly 'pack_id' or 'required_pack'.
    // User example: "Heat_Pressure".
    const packId = activeRule.effects?.pack_id || activeRule.effects?.required_pack || "Default_Pack";

    const variables = useQuery(api.admin.getVariablesByPack, { packId: packId }) || [];

    const [dialogState, setDialogState] = useState<{
        isOpen: boolean;
        mode: "create" | "edit";
        variable?: any;
    }>({
        isOpen: false,
        mode: "create",
    });

    // Grouping variables by category
    const groupedVariables = variables.reduce((acc: any, curr: any) => {
        const category = curr.category || "Uncategorized";
        if (!acc[category]) acc[category] = [];
        acc[category].push(curr);
        return acc;
    }, {});

    const handleEdit = (variable: any) => {
        setDialogState({
            isOpen: true,
            mode: "edit",
            variable,
        });
    };

    const handleCreate = () => {
        setDialogState({
            isOpen: true,
            mode: "create",
        });
    };

    return (
        <div className="h-full flex flex-col space-y-4">
            <div className="flex justify-between items-center px-4 py-2 bg-muted/20 rounded-lg">
                <div>
                    <h2 className="text-lg font-semibold text-foreground">
                        {activeRule.rule_name}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Pack: <span className="font-mono text-primary">{packId}</span>
                    </p>
                </div>
                <Button onClick={handleCreate} size="sm">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Variable to Pack
                </Button>
            </div>

            <div className="flex-1 overflow-auto border rounded-md bg-background">
                {Object.keys(groupedVariables).length === 0 ? (
                    <div className="p-8 text-center text-muted-foreground">
                        No variables found for this pack. Add one to get started.
                    </div>
                ) : (
                    <div className="space-y-6 p-4">
                        {Object.entries(groupedVariables).map(([category, vars]: [string, any[]]) => (
                            <div key={category} className="space-y-2">
                                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider pl-2 border-l-2 border-primary">
                                    {category}
                                </h3>
                                <div className="border rounded-md">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Value</TableHead>
                                                <TableHead>Part of Speech</TableHead>
                                                <TableHead>Tags</TableHead>
                                                <TableHead className="w-[50px]"></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {vars.map((v) => (
                                                <TableRow key={v._id}>
                                                    <TableCell className="font-medium">{v.value}</TableCell>
                                                    <TableCell className="text-muted-foreground">
                                                        {v.meta?.part_of_speech || "-"}
                                                    </TableCell>
                                                    <TableCell>
                                                        {/* Assuming tags might be in meta, or just general rendering of meta if complex */}
                                                        {v.meta?.tags ? (
                                                            <div className="flex gap-1 flex-wrap">
                                                                {Array.isArray(v.meta.tags) ? v.meta.tags.map((t: string, i: number) => (
                                                                    <span key={i} className="px-1.5 py-0.5 bg-secondary text-secondary-foreground text-xs rounded-full">
                                                                        {t}
                                                                    </span>
                                                                )) : JSON.stringify(v.meta.tags)}
                                                            </div>
                                                        ) : <span className="text-xs text-muted-foreground">-</span>}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Button variant="ghost" size="icon" onClick={() => handleEdit(v)}>
                                                            <Pencil className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <VariableDialog
                isOpen={dialogState.isOpen}
                onOpenChange={(open) => setDialogState(prev => ({ ...prev, isOpen: open }))}
                mode={dialogState.mode}
                defaultPackId={packId}
                existingVariable={dialogState.variable}
                onSave={() => {
                    // Variable list updates automatically via convex subscription
                }}
            />
        </div>
    );
}
