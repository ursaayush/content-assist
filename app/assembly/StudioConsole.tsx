"use client";

import ConsoleNav from "./ConsoleNav";
import BiologyPanel from "./BiologyPanel";
import ConstructorPanel from "./ConstructorPanel";
import RenderPanel from "./RenderPanel";

export default function StudioConsole({ sessionId }: { sessionId?: string }) {
    return (
        <div className="flex flex-col h-[100dvh] max-h-[100dvh] bg-background text-foreground overflow-hidden font-sans">
            <ConsoleNav />

            <div className="flex-1 grid grid-cols-12 h-full overflow-hidden">
                {/* Column 1: The Biology (Fixed Width) */}
                <div className="col-span-3 lg:col-span-2 h-full overflow-hidden border-r bg-muted/5">
                    <BiologyPanel sessionId={sessionId} />
                </div>

                {/* Column 2: The Constructor (Fixed Width) */}
                <div className="col-span-4 lg:col-span-3 h-full overflow-hidden border-r">
                    <ConstructorPanel sessionId={sessionId} />
                </div>

                {/* Column 3: The Render (Flexible Width) */}
                <div className="col-span-5 lg:col-span-7 h-full overflow-hidden bg-dot-pattern">
                    <RenderPanel />
                </div>
            </div>
        </div>
    );
}
