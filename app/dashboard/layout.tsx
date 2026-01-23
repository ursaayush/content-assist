"use client";

import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { Brain, Settings, LayoutGrid, LogOut, Layers, ChevronDown, Plus } from "lucide-react";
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
            {/* Top Navigation Bar */}
            <header className="border-b border-border bg-background/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="container mx-auto px-4 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-8">
                        {/* Logo */}
                        <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight hover:opacity-80 transition-opacity">
                            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(124,58,237,0.5)]">
                                <LayoutGrid className="w-5 h-5 text-primary-foreground" />
                            </div>
                            <span>AATM Studio</span>
                        </Link>

                        {/* Navigation */}
                        <nav className="hidden md:flex items-center gap-1">
                            {/* The Brain */}
                            <Link
                                href="/dashboard/brain"
                                className={cn(
                                    "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200",
                                    pathname.startsWith("/dashboard/brain")
                                        ? "bg-secondary text-secondary-foreground shadow-sm"
                                        : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                                )}
                            >
                                <Brain className={cn("w-4 h-4", pathname.startsWith("/dashboard/brain") ? "text-primary" : "text-muted-foreground")} />
                                The Brain
                            </Link>

                            {/* Experiences Dropdown */}
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        className={cn(
                                            "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200",
                                            isExperiencesActive
                                                ? "bg-secondary text-secondary-foreground shadow-sm"
                                                : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                                        )}
                                    >
                                        <Layers className={cn("w-4 h-4", isExperiencesActive ? "text-primary" : "text-muted-foreground")} />
                                        Experiences
                                        <ChevronDown className="w-3 h-3 opacity-50" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start" className="w-72">
                                    <DropdownMenuLabel className="text-xs uppercase text-muted-foreground">Recent Experiences</DropdownMenuLabel>
                                    {sessions?.slice(0, 5).map((session) => (
                                        <DropdownMenuItem
                                            key={session._id}
                                            onClick={() => router.push(`/dashboard/experience?sessionId=${session._id}`)}
                                            className="cursor-pointer"
                                        >
                                            <div className="flex items-center justify-between w-full gap-4">
                                                <span className="truncate font-medium">{session.title || "Untitled"}</span>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <Badge
                                                        variant={session.status === "COMPLETED" ? "default" : "secondary"}
                                                        className="text-[9px] px-1.5"
                                                    >
                                                        {session.status === "COMPLETED" ? "Ready" : session.status}
                                                    </Badge>
                                                </div>
                                            </div>
                                        </DropdownMenuItem>
                                    ))}
                                    {(!sessions || sessions.length === 0) && (
                                        <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                                            No experiences yet
                                        </div>
                                    )}
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onClick={() => router.push("/")} className="cursor-pointer text-primary">
                                        <Plus className="w-4 h-4 mr-2" />
                                        New Experience
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>

                            {/* Settings */}
                            <Link
                                href="/dashboard/settings"
                                className={cn(
                                    "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200",
                                    pathname.startsWith("/dashboard/settings")
                                        ? "bg-secondary text-secondary-foreground shadow-sm"
                                        : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                                )}
                            >
                                <Settings className={cn("w-4 h-4", pathname.startsWith("/dashboard/settings") ? "text-primary" : "text-muted-foreground")} />
                                Settings
                            </Link>
                        </nav>
                    </div>

                    {/* User / Actions */}
                    <div className="flex items-center gap-4">
                        <div className="text-xs text-muted-foreground font-mono hidden md:block">
                            v2.0.0 (Alpha)
                        </div>
                        <Link href="/" className="text-muted-foreground hover:text-foreground transition-colors">
                            <LogOut className="w-5 h-5" />
                        </Link>
                    </div>
                </div>
            </header>

            {/* Main Content - Wrapped in ErrorBoundary to prevent app crashes */}
            <main className="flex-1 container mx-auto px-4 py-8 overflow-hidden flex flex-col">
                <ErrorBoundary>
                    {children}
                </ErrorBoundary>
            </main>
        </div>
    );
}
