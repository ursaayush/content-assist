"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Settings,
    BookOpen,
    Grid3X3,
    Wand2,
    History,
    Factory,
    HelpCircle,
    Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

const factoryNavItems = [
    { href: "/dashboard/factory", label: "Overview", icon: Factory },
    { href: "/dashboard/factory/prep", label: "Content Prep", icon: Sparkles },
    { href: "/dashboard/factory/settings", label: "Settings", icon: Settings },
    { href: "/dashboard/factory/knowledge", label: "Knowledge", icon: BookOpen },
    { href: "/dashboard/factory/matrix", label: "Matrix", icon: Grid3X3 },
    { href: "/dashboard/factory/generate", label: "Generate", icon: Wand2 },
    { href: "/dashboard/factory/history", label: "History", icon: History },
    { href: "/dashboard/factory/docs", label: "Documentation", icon: HelpCircle },
];

export default function FactoryLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();

    return (
        <div className="flex h-full">
            {/* Sidebar */}
            <aside className="w-56 border-r border-white/10 bg-black/20 flex flex-col">
                <div className="p-4 border-b border-white/10">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <Factory className="h-5 w-5 text-purple-400" />
                        Script Factory
                    </h2>
                    <p className="text-xs text-white/50 mt-1">
                        Taxonomy-driven generation
                    </p>
                </div>

                <nav className="flex-1 p-2 space-y-1">
                    {factoryNavItems.map((item) => {
                        const isActive = pathname === item.href ||
                            (item.href !== "/dashboard/factory" && pathname?.startsWith(item.href));

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                                    isActive
                                        ? "bg-purple-500/20 text-purple-300"
                                        : "text-white/60 hover:text-white hover:bg-white/5"
                                )}
                            >
                                <item.icon className="h-4 w-4" />
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="p-4 border-t border-white/10">
                    <Link
                        href="/dashboard/brain"
                        className="text-xs text-white/40 hover:text-white/60 transition-colors"
                    >
                        ← Back to Brain
                    </Link>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto">
                {children}
            </main>
        </div>
    );
}
