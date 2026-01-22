import { listFiles } from "@/app/actions/kb";
import { KBManager } from "@/components/kb-manager";

// We force dynamic because we want the file list to be fresh
export const dynamic = 'force-dynamic';

export default async function KnowledgeBasePage() {
    const { files, success, error } = await listFiles();

    if (!success) {
        // In a real app we'd handle error UI better, maybe redirect or show toast
        // For now, let's pass empty array and maybe show an error banner client side, 
        // or just render a basic error.
    }

    // Handle nullable files
    const fileList = files || [];

    return (
        <div className="min-h-screen bg-background text-foreground">
            <nav className="border-b border-border bg-background">
                <div className="container mx-auto flex h-16 items-center px-6">
                    <a href="/" className="font-bold text-xl tracking-tight mr-8">ContentFlow</a>
                    <span className="text-muted-foreground">/</span>
                    <span className="font-medium ml-4">Knowledge Base</span>
                </div>
            </nav>

            <main className="container mx-auto px-6 py-12 max-w-4xl">
                <div className="mb-10">
                    <h1 className="text-3xl font-bold tracking-tight">Manage Context</h1>
                    <p className="text-muted-foreground mt-2 text-lg">
                        Files uploaded here will be used as the "Memory" for your content generation workflows.
                    </p>
                </div>

                {error ? (
                    <div className="p-4 rounded-lg bg-red-500/10 text-red-500 mb-8 border border-red-500/20">
                        Error loading files: {error}. Check your API Key.
                    </div>
                ) : null}

                <KBManager initialFiles={fileList as any} />
            </main>
        </div>
    );
}
