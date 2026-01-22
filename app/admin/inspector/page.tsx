"use client";

import { useState } from "react";
import LogicLayersList from "./_components/LogicLayersList";
import ContentMatrix from "./_components/ContentMatrix";
import { Id } from "@/convex/_generated/dataModel";

export default function LogicInspectorPage() {
    const [activeRule, setActiveRule] = useState<{
        _id: Id<"logic_rules">;
        rule_name: string;
        effects: any;
    } | null>(null);

    return (
        <div className="h-[calc(100vh-4rem)] flex overflow-hidden bg-background">
            {/* Left Sidebar */}
            <aside className="w-80 border-r bg-muted/10 overflow-y-auto">
                <LogicLayersList
                    activeRuleId={activeRule?._id || null}
                    onSelectRule={setActiveRule}
                />
            </aside>

            {/* Right Panel */}
            <main className="flex-1 overflow-hidden flex flex-col">
                {activeRule ? (
                    <ContentMatrix activeRule={activeRule} />
                ) : (
                    <div className="flex-1 flex items-center justify-center text-muted-foreground">
                        <div className="text-center">
                            <h3 className="text-lg font-medium mb-2">Select a Logic Layer</h3>
                            <p className="text-sm max-w-sm mx-auto">
                                Choose a rule from the sidebar to inspect the master variables associated with its pack.
                            </p>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
