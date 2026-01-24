"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
    BookOpen,
    Grid3X3,
    Wand2,
    FileText,
    ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

export default function FactoryOverviewPage() {
    const fileStats = useQuery(api.factory.files.getStats);
    const matrixStats = useQuery(api.factory.matrix.getMatrixStats);
    const templates = useQuery(api.factory.templates.listTemplates, { activeOnly: true });
    const schemas = useQuery(api.factory.schemas.listSchemas, { activeOnly: true });

    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-white">Script Factory</h1>
                <p className="text-white/60 mt-1">
                    Taxonomy-driven script generation with $0 strategy lookup
                </p>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="bg-white/5 border-white/10">
                    <CardHeader className="pb-2">
                        <CardDescription className="text-white/60">Knowledge Files</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-white">
                            {fileStats?.totalFiles ?? "—"}
                        </div>
                        <p className="text-xs text-white/40">
                            {fileStats?.totalChunks ?? 0} chunks indexed
                        </p>
                    </CardContent>
                </Card>

                <Card className="bg-white/5 border-white/10">
                    <CardHeader className="pb-2">
                        <CardDescription className="text-white/60">Matrix Coverage</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-white">
                            {matrixStats?.coverage ?? "—"}
                        </div>
                        <p className="text-xs text-white/40">
                            {matrixStats?.totalRows ?? 0} of {matrixStats?.totalPossible ?? 48} buckets
                        </p>
                    </CardContent>
                </Card>

                <Card className="bg-white/5 border-white/10">
                    <CardHeader className="pb-2">
                        <CardDescription className="text-white/60">Taxonomy Schemas</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-white">
                            {schemas?.length ?? "—"}
                        </div>
                        <p className="text-xs text-white/40">
                            Active classification systems
                        </p>
                    </CardContent>
                </Card>

                <Card className="bg-white/5 border-white/10">
                    <CardHeader className="pb-2">
                        <CardDescription className="text-white/60">Block Templates</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-white">
                            {templates?.length ?? "—"}
                        </div>
                        <p className="text-xs text-white/40">
                            Script structure blocks
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20 hover:border-blue-400/40 transition-colors">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-white">
                            <BookOpen className="h-5 w-5 text-blue-400" />
                            Knowledge Base
                        </CardTitle>
                        <CardDescription className="text-white/60">
                            Upload files and tag with taxonomies
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Link href="/dashboard/factory/knowledge">
                            <Button variant="outline" className="w-full border-blue-500/30 hover:bg-blue-500/10">
                                Manage Knowledge <ArrowRight className="ml-2 h-4 w-4" />
                            </Button>
                        </Link>
                    </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-amber-500/10 to-amber-600/5 border-amber-500/20 hover:border-amber-400/40 transition-colors">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-white">
                            <Grid3X3 className="h-5 w-5 text-amber-400" />
                            Diagnostic Matrix
                        </CardTitle>
                        <CardDescription className="text-white/60">
                            Configure the 48-bucket strategy system
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Link href="/dashboard/factory/matrix">
                            <Button variant="outline" className="w-full border-amber-500/30 hover:bg-amber-500/10">
                                Edit Matrix <ArrowRight className="ml-2 h-4 w-4" />
                            </Button>
                        </Link>
                    </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20 hover:border-purple-400/40 transition-colors">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-white">
                            <Wand2 className="h-5 w-5 text-purple-400" />
                            Generate Script
                        </CardTitle>
                        <CardDescription className="text-white/60">
                            Create a new script using the factory
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Link href="/dashboard/factory/generate">
                            <Button variant="outline" className="w-full border-purple-500/30 hover:bg-purple-500/10">
                                Start Generating <ArrowRight className="ml-2 h-4 w-4" />
                            </Button>
                        </Link>
                    </CardContent>
                </Card>
            </div>

            {/* How It Works */}
            <Card className="bg-white/5 border-white/10">
                <CardHeader>
                    <CardTitle className="text-white">How It Works</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center gap-4 text-sm">
                        <div className="flex-1 p-4 rounded-lg bg-white/5 text-center">
                            <div className="text-2xl mb-2">📍</div>
                            <div className="font-medium text-white">1. Select Coordinates</div>
                            <div className="text-white/50 text-xs mt-1">Arena × Energy × Source</div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-white/30" />
                        <div className="flex-1 p-4 rounded-lg bg-white/5 text-center">
                            <div className="text-2xl mb-2">🎯</div>
                            <div className="font-medium text-white">2. Get Strategy</div>
                            <div className="text-white/50 text-xs mt-1">$0 Matrix Lookup</div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-white/30" />
                        <div className="flex-1 p-4 rounded-lg bg-white/5 text-center">
                            <div className="text-2xl mb-2">🔍</div>
                            <div className="font-medium text-white">3. Filtered RAG</div>
                            <div className="text-white/50 text-xs mt-1">Taxonomy-driven retrieval</div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-white/30" />
                        <div className="flex-1 p-4 rounded-lg bg-white/5 text-center">
                            <div className="text-2xl mb-2">✨</div>
                            <div className="font-medium text-white">4. Generate</div>
                            <div className="text-white/50 text-xs mt-1">Single-shot script</div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
