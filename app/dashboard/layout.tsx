"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Brain, Map, Settings, LayoutGrid, LogOut } from "lucide-react";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();

    const tabs = [
        { name: "The Brain", href: "/dashboard/brain", icon: Brain },
        { name: "The Mission", href: "/dashboard/mission", icon: Map },
        { name: "Settings", href: "/dashboard/settings", icon: Settings },
    ];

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

                        {/* Navigation Tabs */}
                        <nav className="hidden md:flex items-center gap-1">
                            {tabs.map((tab) => {
                                const isActive = pathname.startsWith(tab.href);
                                return (
                                    <Link
                                        key={tab.href}
                                        href={tab.href}
                                        className={cn(
                                            "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200",
                                            isActive
                                                ? "bg-secondary text-secondary-foreground shadow-sm"
                                                : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                                        )}
                                    >
                                        <tab.icon className={cn("w-4 h-4", isActive ? "text-primary" : "text-muted-foreground")} />
                                        {tab.name}
                                    </Link>
                                );
                            })}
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
