import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // Base styles
        "h-10 w-full min-w-0 rounded-lg border bg-background/50 px-4 py-2 text-sm",
        "placeholder:text-muted-foreground/60",
        "transition-all duration-200 ease-out",
        // Border and shadow
        "border-border/60 shadow-sm",
        // Focus state - premium glow effect
        "focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/20 focus:shadow-[0_0_0_3px_hsl(265_85%_63%/0.1)]",
        // Hover state
        "hover:border-border hover:bg-background/70",
        // File input
        "file:h-8 file:-my-2 file:-ml-4 file:mr-4 file:border-0 file:border-r file:border-border/50 file:bg-secondary/50 file:px-4 file:text-sm file:font-medium file:text-foreground file:transition-colors file:hover:bg-secondary",
        // Selection
        "selection:bg-primary/20 selection:text-foreground",
        // Disabled state
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted/50",
        // Error state
        "aria-invalid:border-destructive/60 aria-invalid:ring-destructive/20 aria-invalid:focus:border-destructive aria-invalid:focus:ring-destructive/30",
        className
      )}
      {...props}
    />
  )
}

export { Input }
