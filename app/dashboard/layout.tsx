"use client";

import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { Brain, Settings, LayoutGrid, LogOut, Layers, ChevronDown, Plus, Sparkles } from "lucide-react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useState } from "react";
import { getCurrentUserId } from "@/lib/user";

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const router = useRouter();
    const sessionId = searchParams?.get("sessionId");
    const userId = getCurrentUserId();

    // Fetch sessions for dropdown
    const sessions = useQuery(api.sessions.listSessions, { userId });

    const isExperiencesActive = pathname.startsWith("/dashboard/experience") ||
        pathname.startsWith("/dashboard/mission") ||
        pathname.startsWith("/dashboard/review");

    return (
        <div className="min-h-screen bg-background text-foreground font-sans flex flex-col selection:bg-primary/30">
            {/* Premium Top Navigation Bar */}
            <header className="border-b border-border/50 bg-background/60 backdrop-blur-xl sticky top-0 z-50 shadow-lg shadow-black/5">
                <div className="container mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-10">
                        {/* Logo with Glow Effect */}
                        <Link href="/" className="flex items-center gap-3 font-bold text-xl tracking-tight group">
                            <div className="w-9 h-9 bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/30 group-hover:shadow-purple-500/50 transition-all duration-300 group-hover:scale-105">
                                <LayoutGrid className="w-5 h-5 text-white" />
                            </div>
                            <span className="bg-gradient-to-r from-foreground via-foreground to-foreground/80 bg-clip-text">
                                AATM Studio
                            </span>
                            <Badge variant="outline" className="text-[9px] font-mono border-primary/30 text-primary/70 -ml-1">
                                v2
                            </Badge>
                        </Link>

                        {/* Navigation with Premium Styling */}
                        <nav className="hidden md:flex items-center gap-1">
                            {/* The Brain */}
                            <Link
                                href="/dashboard/brain"
                                className={cn(
                                    "flex items-center gap-2.5 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200",
                                    pathname.startsWith("/dashboard/brain")
                                        ? "bg-primary/10 text-foreground shadow-inner border border-primary/20"
                                        : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                                )}
                            >
                                <Brain className={cn(
                                    "w-4 h-4 transition-colors",
                                    pathname.startsWith("/dashboard/brain") ? "text-primary" : "text-muted-foreground"
                                )} />
                                The Brain
                            </Link>

                            {/* Experiences Dropdown */}
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        className={cn(
                                            "flex items-center gap-2.5 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200",
                                            isExperiencesActive
                                                ? "bg-primary/10 text-foreground shadow-inner border border-primary/20"
                                                : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                                        )}
                                    >
                                        <Layers className={cn(
                                            "w-4 h-4 transition-colors",
                                            isExperiencesActive ? "text-primary" : "text-muted-foreground"
                                        )} />
                                        Experiences
                                        <ChevronDown className="w-3 h-3 opacity-50" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start" className="w-80 bg-card/95 backdrop-blur-xl border-border/50 shadow-xl">
                                    <DropdownMenuLabel className="text-xs uppercase text-muted-foreground tracking-wider font-semibold">
                                        Recent Experiences
                                    </DropdownMenuLabel>
                                    {sessions?.slice(0, 5).map((session) => (
                                        <DropdownMenuItem
                                            key={session._id}
                                            onClick={() => router.push(`/dashboard/experience?sessionId=${session._id}`)}
                                            className="cursor-pointer py-3 focus:bg-primary/10 rounded-lg mx-1 my-0.5"
                                        >
                                            <div className="flex items-center justify-between w-full gap-4">
                                                <span className="truncate font-medium">{session.title || "Untitled"}</span>
                                                <Badge
                                                    variant={session.status === "COMPLETED" ? "default" : "secondary"}
                                                    className={cn(
                                                        "text-[9px] px-2 shrink-0",
                                                        session.status === "COMPLETED" && "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                                    )}
                                                >
                                                    {session.status === "COMPLETED" ? "Ready" : session.status}
                                                </Badge>
                                            </div>
                                        </DropdownMenuItem>
                                    ))}
                                    {(!sessions || sessions.length === 0) && (
                                        <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                                            <Sparkles className="w-5 h-5 mx-auto mb-2 text-primary/50" />
                                            No experiences yet
                                        </div>
                                    )}
                                    <DropdownMenuSeparator className="bg-border/50" />
                                    <DropdownMenuItem
                                        onClick={() => router.push("/")}
                                        className="cursor-pointer mx-1 my-1 py-2.5 rounded-lg bg-primary/5 hover:bg-primary/10 focus:bg-primary/10"
                                    >
                                        <Plus className="w-4 h-4 mr-2 text-primary" />
                                        <span className="text-primary font-medium">New Experience</span>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>

                            {/* Settings */}
                            <Link
                                href="/dashboard/settings"
                                className={cn(
                                    "flex items-center gap-2.5 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200",
                                    pathname.startsWith("/dashboard/settings")
                                        ? "bg-primary/10 text-foreground shadow-inner border border-primary/20"
                                        : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                                )}
                            >
                                <Settings className={cn(
                                    "w-4 h-4 transition-colors",
                                    pathname.startsWith("/dashboard/settings") ? "text-primary" : "text-muted-foreground"
                                )} />
                                Settings
                            </Link>

                            {/* Script Factory */}
                            <Link
                                href="/dashboard/factory"
                                className={cn(
                                    "flex items-center gap-2.5 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200",
                                    pathname.startsWith("/dashboard/factory")
                                        ? "bg-gradient-to-r from-purple-500/20 to-indigo-500/20 text-foreground shadow-inner border border-purple-500/30"
                                        : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                                )}
                            >
                                <Sparkles className={cn(
                                    "w-4 h-4 transition-colors",
                                    pathname.startsWith("/dashboard/factory") ? "text-purple-400" : "text-muted-foreground"
                                )} />
                                Factory
                            </Link>
                        </nav>
                    </div>

                    {/* User / Actions */}
                    <div className="flex items-center gap-5">
                        <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground/70 font-mono bg-secondary/30 px-3 py-1.5 rounded-full border border-border/50">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Alpha
                        </div>
                        <Link
                            href="/"
                            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-all duration-200"
                        >
                            <LogOut className="w-5 h-5" />
                        </Link>
                    </div>
                </div>
            </header>

            {/* Main Content with Subtle Background */}
            <main className="flex-1 container mx-auto px-6 py-8 overflow-hidden flex flex-col relative">
                {/* Subtle gradient orb in background */}
                <div className="absolute -top-40 -right-40 w-96 h-96 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-20 -left-20 w-72 h-72 bg-violet-500/5 rounded-full blur-3xl pointer-events-none" />

                <ErrorBoundary>
                    {children}
                </ErrorBoundary>
            </main>
        </div>
    );
}
