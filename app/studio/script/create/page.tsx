"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Loader2, Play, Plus, Trash2, Users } from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";

export default function CreateScriptPage() {
    const router = useRouter();
    const agents = useQuery(api.ai.listAgents);
    const createSession = useMutation(api.scripts.createScriptSession);
    const updateBlockAgent = useMutation(api.scripts.updateBlockAgent);
    const startScript = useMutation(api.scripts.startScript);

    // Step 1: Director & Outline
    const [title, setTitle] = useState("");
    const [directorId, setDirectorId] = useState<string>("");
    const [blockCount, setBlockCount] = useState<number>(3);
    const [isCreating, setIsCreating] = useState(false);

    // Step 2: Session Created, Assigning Agents
    const [sessionId, setSessionId] = useState<Id<"sessions"> | null>(null);
    const [scriptBlocks, setScriptBlocks] = useState<any[]>([]); // We'll fetch these after creation

    // Helper for Step 1
    const handleCreateDraft = async () => {
        if (!title || !directorId) {
            toast.error("Please provide a title and select a Director Agent.");
            return;
        }
        setIsCreating(true);
        try {
            const newSessionId = await createSession({
                title,
                directorAgentId: directorId as Id<"agents">,
                blockCount: Number(blockCount)
            });
            setSessionId(newSessionId);
            toast.success("Script Draft Created!");
        } catch (err: any) {
            toast.error("Failed to create draft: " + err.message);
        } finally {
            setIsCreating(false);
        }
    };

    // If session created, we should probably fetch it to get the block IDs to assign agents
    // We can use a query here enabled only when sessionId is present
    const sessionData = useQuery(api.scripts.getSession, sessionId ? { sessionId } : "skip");

    const handleAssignAgent = async (blockId: Id<"scriptBlocks">, agentId: string) => {
        try {
            await updateBlockAgent({ blockId, agentId: agentId as Id<"agents"> });
            toast.success("Agent Assigned");
        } catch (err: any) {
            toast.error("Failed to assign agent");
        }
    };

    const handleStartProduction = async () => {
        if (!sessionId) return;
        try {
            await startScript({ sessionId });
            toast.success("Production Started!");
            router.push(`/studio/script/${sessionId}`);
        } catch (err: any) {
            toast.error("Failed to start: " + err.message);
        }
    };

    return (
        <div className="min-h-screen bg-background text-foreground p-8 font-sans">
            <div className="max-w-3xl mx-auto space-y-8">

                <div className="flex items-center gap-3 mb-8">
                    <div className="p-3 bg-teal-500/10 rounded-xl">
                        <Users className="w-6 h-6 text-teal-400" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold">Script Factory</h1>
                        <p className="text-muted-foreground text-sm">Assemble your team of agents.</p>
                    </div>
                </div>

                {!sessionId ? (
                    <Card className="border-border bg-card">
                        <CardHeader>
                            <CardTitle>Phase 1: The Blueprint</CardTitle>
                            <CardDescription>Define the scope and the Director.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="space-y-2">
                                <Label>Script Title</Label>
                                <Input
                                    placeholder="e.g. Masterclass on Resilience"
                                    value={title}
                                    onChange={e => setTitle(e.target.value)}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Director Agent</Label>
                                    <Select value={directorId} onValueChange={setDirectorId}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Director" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {agents?.map(agent => (
                                                <SelectItem key={agent._id} value={agent._id as string}>
                                                    {agent.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-[10px] text-muted-foreground">The Director holds the master context.</p>
                                </div>

                                <div className="space-y-2">
                                    <Label>Number of Blocks</Label>
                                    <Input
                                        type="number"
                                        min={1}
                                        max={20}
                                        value={blockCount}
                                        onChange={e => setBlockCount(parseInt(e.target.value))}
                                    />
                                </div>
                            </div>

                            <Button onClick={handleCreateDraft} disabled={isCreating} className="w-full">
                                {isCreating ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : null}
                                Create Blueprint
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <Card className="border-border bg-card animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <CardHeader>
                            <CardTitle className="flex justify-between items-center">
                                <span>Phase 2: Casting</span>
                                <span className="text-sm font-normal text-muted-foreground">Session ID: {sessionId}</span>
                            </CardTitle>
                            <CardDescription>Assign specific agents to each block in the sequence.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">

                            {!sessionData ? (
                                <div className="flex justify-center p-8"><Loader2 className="animate-spin text-muted-foreground" /></div>
                            ) : (
                                <div className="space-y-4">
                                    {sessionData.blocks.map((block: any, index: number) => (
                                        <div key={block._id} className="flex items-center gap-4 p-4 border border-border rounded-lg bg-muted/30">
                                            <div className="flex flex-col items-center justify-center w-12 h-12 bg-muted rounded-full font-mono font-bold text-lg text-muted-foreground">
                                                {index + 1}
                                            </div>
                                            <div className="flex-1 space-y-1">
                                                <p className="text-sm font-medium">Block {index + 1}</p>
                                                <Select
                                                    value={block.agentId || sessionData.session.orchestratorAgentId}
                                                    onValueChange={(val) => handleAssignAgent(block._id, val)}
                                                >
                                                    <SelectTrigger className="h-8 text-xs">
                                                        <SelectValue placeholder="Select Agent" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value={(sessionData.session.orchestratorAgentId || "") as string}>
                                                            (Director) Default
                                                        </SelectItem>
                                                        {agents?.map(agent => (
                                                            <SelectItem key={agent._id} value={agent._id as string}>
                                                                {agent.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="pt-4 border-t border-border">
                                <Button size="lg" className="w-full bg-green-600 hover:bg-green-700 text-white" onClick={handleStartProduction}>
                                    <Play className="w-5 h-5 mr-2" />
                                    Start Production
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}
