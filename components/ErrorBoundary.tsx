"use client";

import { Component, ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorBoundaryProps {
    children: ReactNode;
    fallback?: ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
}

/**
 * Error Boundary component to catch and display errors gracefully.
 * Prevents entire app from crashing on component errors.
 * 
 * Usage:
 * <ErrorBoundary>
 *   <YourComponent />
 * </ErrorBoundary>
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        // Log error to console (could send to error tracking service)
        console.error("ErrorBoundary caught an error:", error, errorInfo);
    }

    handleReset = () => {
        this.setState({ hasError: false, error: null });
    };

    render() {
        if (this.state.hasError) {
            // Custom fallback if provided
            if (this.props.fallback) {
                return this.props.fallback;
            }

            // Default error UI
            return (
                <div className="flex flex-col items-center justify-center min-h-[200px] p-8 text-center bg-destructive/5 border border-destructive/20 rounded-lg">
                    <AlertTriangle className="w-12 h-12 text-destructive mb-4" />
                    <h2 className="text-lg font-semibold text-destructive mb-2">
                        Something went wrong
                    </h2>
                    <p className="text-sm text-muted-foreground mb-4 max-w-md">
                        {this.state.error?.message || "An unexpected error occurred."}
                    </p>
                    <Button
                        variant="outline"
                        onClick={this.handleReset}
                        className="gap-2"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Try Again
                    </Button>
                </div>
            );
        }

        return this.props.children;
    }
}

/**
 * Simple error fallback component for inline use
 */
export function ErrorFallback({
    message = "Failed to load content",
    onRetry
}: {
    message?: string;
    onRetry?: () => void;
}) {
    return (
        <div className="flex flex-col items-center justify-center p-6 text-center bg-muted/50 rounded-lg border border-border">
            <AlertTriangle className="w-8 h-8 text-amber-500 mb-3" />
            <p className="text-sm text-muted-foreground mb-3">{message}</p>
            {onRetry && (
                <Button variant="ghost" size="sm" onClick={onRetry} className="gap-2">
                    <RefreshCw className="w-3 h-3" />
                    Retry
                </Button>
            )}
        </div>
    );
}
