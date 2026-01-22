"use client";

import { useState } from "react";
import { uploadFile, deleteFile } from "@/app/actions/kb";
import { Loader2, Trash2, FileText, Upload, CheckCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface FileData {
    name: string;
    displayName: string;
    uri: string;
    mimeType: string;
    state: string;
}

export function KBManager({ initialFiles }: { initialFiles: FileData[] }) {
    const [files, setFiles] = useState<FileData[]>(initialFiles);
    const [isUploading, setIsUploading] = useState(false);

    async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
        if (!e.target.files?.length) return;
        setIsUploading(true);

        const formData = new FormData();
        formData.append("file", e.target.files[0]);

        const result = await uploadFile(formData);

        if (result.success && result.file) {
            // Optimistic update or wait for revalidate. 
            // result.file from API might be different shape in List vs Upload response.
            // Usually Upload returns `File` object.
            // We'll rely on server revalidation eventually, but locally we can add it.
            // For now, let's just refresh roughly or rely on router.
            // Since we called revalidatePath, a router.refresh() might be needed if we want strict sync.
            // But typically we can just add to local state if the shape matches.
            // Note: result.file might lack some fields like 'state' initially.
            const newFile = result.file as unknown as FileData;
            setFiles((prev) => [newFile, ...prev]);
        } else {
            alert(`Upload failed: ${result.error || "Unknown error"}`);
        }

        setIsUploading(false);
        // Reset input
        e.target.value = "";
    }

    async function handleDelete(name: string) {
        const confirm = window.confirm("Delete this file?");
        if (!confirm) return;

        setFiles((prev) => prev.filter((f) => f.name !== name)); // Optimistic delete
        const result = await deleteFile(name);
        if (!result.success) {
            alert("Delete failed");
            // revert?
        }
    }

    return (
        <div className="space-y-8">
            {/* Upload Area */}
            <div className="rounded-xl border border-dashed border-border bg-card/50 p-8 text-center transition-colors hover:bg-card hover:border-primary/50">
                <div className="mx-auto flex max-w-[420px] flex-col items-center justify-center text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 mb-4">
                        {isUploading ? (
                            <Loader2 className="h-5 w-5 animate-spin text-primary" />
                        ) : (
                            <Upload className="h-5 w-5 text-primary" />
                        )}
                    </div>
                    <h3 className="text-lg font-semibold">Upload Knowledge</h3>
                    <p className="mb-4 mt-2 text-sm text-muted-foreground">
                        Drag and drop or click to upload PDF, TXT, or Markdown files.
                    </p>
                    <label className="cursor-pointer rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                        Select File
                        <input
                            type="file"
                            className="hidden"
                            onChange={handleUpload}
                            disabled={isUploading}
                        />
                    </label>
                </div>
            </div>

            {/* File List */}
            <div className="bg-card rounded-xl border border-border shadow-sm">
                <div className="p-6 border-b border-border">
                    <h2 className="text-xl font-semibold">Indexed Files ({files.length})</h2>
                </div>
                <div className="divide-y divide-border">
                    <AnimatePresence initial={false}>
                        {files.map((file) => (
                            <motion.div
                                key={file.name}
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors"
                            >
                                <div className="flex items-center gap-4">
                                    <div className="p-2 rounded bg-background border border-border">
                                        <FileText className="w-5 h-5 text-muted-foreground" />
                                    </div>
                                    <div>
                                        <p className="font-medium">{file.displayName}</p>
                                        <p className="text-xs text-muted-foreground font-mono">{file.name}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className={`text-xs px-2 py-1 rounded-full ${file.state === 'ACTIVE' ? 'bg-green-500/10 text-green-500' : 'bg-yellow-500/10 text-yellow-500'}`}>
                                        {file.state}
                                    </span>
                                    <button
                                        onClick={() => handleDelete(file.name)}
                                        className="p-2 text-muted-foreground hover:text-red-500 transition-colors"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                    {files.length === 0 && (
                        <div className="p-12 text-center text-muted-foreground">
                            No files indexed yet. Upload one to get started.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
