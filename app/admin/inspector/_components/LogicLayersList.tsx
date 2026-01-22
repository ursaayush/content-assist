import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface LogicLayersListProps {
    activeRuleId: Id<"logic_rules"> | null;
    onSelectRule: (rule: any) => void;
}

export default function LogicLayersList({ activeRuleId, onSelectRule }: LogicLayersListProps) {
    const rules = useQuery(api.admin.getRules);

    if (!rules) {
        return <div className="p-4 text-sm text-muted-foreground">Loading layers...</div>;
    }

    if (rules.length === 0) {
        return <div className="p-4 text-sm text-muted-foreground">No logic layers found.</div>;
    }

    return (
        <div className="space-y-3 p-2">
            <h2 className="px-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
                Logic Layers
            </h2>
            <div className="space-y-2">
                {rules.map((rule) => {
                    const isActive = activeRuleId === rule._id;
                    return (
                        <div
                            key={rule._id}
                            onClick={() => onSelectRule(rule)}
                            className={cn(
                                "cursor-pointer transition-all duration-200 border rounded-lg p-3 hover:bg-accent/50",
                                isActive
                                    ? "bg-accent border-primary/50 shadow-sm"
                                    : "bg-card border-border hover:border-primary/20"
                            )}
                        >
                            <div className="font-medium text-sm text-foreground">
                                {rule.rule_name}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground line-clamp-2">
                                {rule.trigger_conditions ? (
                                    <div className="flex flex-wrap gap-1">
                                        {Object.entries(rule.trigger_conditions).map(([key, val]) => (
                                            <span key={key} className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-secondary text-secondary-foreground">
                                                {key}: {String(val)}
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <span>No triggers</span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
