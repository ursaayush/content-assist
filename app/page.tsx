"use client";

import { motion } from "framer-motion";
import { FileText, Music, Sparkles, Upload, BrainCircuit, Bot, Layout, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navbar */}
      <nav className="border-b border-border/40 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto flex h-16 items-center justify-between px-6">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <span>Atam Studio</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/admin" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Admin Console
            </Link>
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-6 py-12">
        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col items-center text-center space-y-6 max-w-4xl mx-auto mt-10"
        >
          <div className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-sm text-primary">
            <span className="flex h-2 w-2 rounded-full bg-primary mr-2"></span>
            AI-Powered Co-Creation
          </div>
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-br from-foreground to-foreground/70">
            The Studio Console
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl leading-relaxed">
            A context-aware workspace where you create content alongside custom AI Agents tailored to your methodology.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl pt-8">

            {/* Main Action: New Project */}
            <Link href="/studio/new" className="group">
              <div className="p-8 rounded-2xl border bg-card hover:border-primary hover:shadow-lg transition-all text-left space-y-4 h-full">
                <div className="flex items-center justify-between">
                  <div className="p-3 bg-primary/10 rounded-xl">
                    <Layout className="w-8 h-8 text-primary" />
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors transform group-hover:translate-x-1" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">Start New Session</h3>
                  <p className="text-muted-foreground mt-2">Begin the studio workflow. Define context, diagnose the gap, and build your script.</p>
                </div>
              </div>
            </Link>

            {/* Secondary: The Brain */}
            <Link href="/studio/brain" className="group">
              <div className="p-8 rounded-2xl border bg-card hover:border-purple-500 hover:shadow-lg transition-all text-left space-y-4 h-full">
                <div className="flex items-center justify-between">
                  <div className="p-3 bg-purple-500/10 rounded-xl">
                    <BrainCircuit className="w-8 h-8 text-purple-600" />
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-purple-600 transition-colors transform group-hover:translate-x-1" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">Configure The Brain</h3>
                  <p className="text-muted-foreground mt-2">Upload PDFs and build custom Agents ("Diagnostician", "Editor") to power the studio.</p>
                </div>
              </div>
            </Link>

          </div>
        </motion.div>

        {/* Footer/Utils */}
        <div className="mt-24 border-t pt-8 text-center text-sm text-muted-foreground">
          <Link href="/admin" className="hover:underline">Manage Master Data (Variables & Rules)</Link>
        </div>
      </main>
    </div>
  );
}
