"use client";

import { motion } from "framer-motion";
import { Sparkles, ArrowRight, Layers, Workflow, PlusCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

export default function Home() {
  const recentSessions = useQuery(api.sessions.listSessions, { userId: "demo_user" });
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 font-sans selection:bg-teal-500/30">

      {/* Abstract Background Grid */}
      <div className="fixed inset-0 z-0 bg-[url('/grid-pattern.svg')] opacity-5 pointer-events-none" />

      {/* Navbar */}
      <nav className="border-b border-neutral-800 bg-neutral-950/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto flex h-16 items-center justify-between px-6">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
            <div className="w-8 h-8 bg-teal-500 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(20,184,166,0.5)]">
              <Workflow className="w-5 h-5 text-black" />
            </div>
            <span>Atam Scripture</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/studio/brain" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors">
              Agent Brain
            </Link>
            <Link href="/admin" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors">
              Admin
            </Link>
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-6 py-20 relative z-10">
        <div className="max-w-5xl mx-auto">

          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="space-y-6 mb-16"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-teal-500/30 bg-teal-500/10 text-teal-400 text-xs font-medium uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
              System Online
            </div>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-white leading-[1.1]">
              Construct your <br />
              <span className="text-transparemt bg-clip-text text-neutral-500">Narrative Assembly Line</span>
            </h1>
            <p className="text-xl text-neutral-400 max-w-2xl font-light leading-relaxed">
              Define the Initial State. Target the Destination. <br />
              Deploy specialized AI Agents to bridge the gap, block by block.
            </p>
          </motion.div>

          {/* Main Action Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="grid grid-cols-1 gap-6"
          >
            <Link href="/studio/script/create" className="group relative overflow-hidden rounded-3xl border border-neutral-800 bg-neutral-900/50 p-10 hover:border-teal-500/50 hover:bg-neutral-900/80 transition-all duration-500">
              <div className="absolute inset-0 bg-gradient-to-r from-teal-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
                <div className="space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-neutral-800 group-hover:bg-teal-500/20 flex items-center justify-center transition-colors duration-500 border border-neutral-700 group-hover:border-teal-500/50">
                    <PlusCircle className="w-8 h-8 text-neutral-300 group-hover:text-teal-400 transition-colors" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-white group-hover:text-teal-50 transition-colors">Start New Assembly</h3>
                    <p className="text-neutral-400 group-hover:text-neutral-300 transition-colors mt-1">Initialize a blank script line. Set your coordinators.</p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-neutral-500 group-hover:text-teal-400/70 uppercase tracking-widest hidden md:block">Ready to Deploy</span>
                  <div className="w-12 h-12 rounded-full border border-neutral-700 group-hover:border-teal-500 flex items-center justify-center bg-neutral-950 group-hover:bg-teal-500 text-white transition-all duration-500 transform group-hover:rotate-[-45deg]">
                    <ArrowRight className="w-5 h-5" />
                  </div>
                </div>
              </div>
            </Link>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Recent Sessions Placeholder */}
              <div className="rounded-3xl border border-neutral-800 bg-neutral-950/50 p-8 hover:border-neutral-700 transition-colors">
                <div className="flex items-center gap-3 mb-6">
                  <Layers className="w-5 h-5 text-neutral-500" />
                  <h4 className="text-lg font-semibold text-neutral-300">Recent Assemblies</h4>
                </div>
                <div className="space-y-4">
                  {recentSessions?.map((session) => (
                    <Link key={session._id} href={`/studio/script/${session._id}`} className="p-4 rounded-xl bg-neutral-900 border border-neutral-800/50 flex items-center justify-between group cursor-pointer hover:border-neutral-700 transition-colors">
                      <div>
                        <div className="text-sm font-medium text-neutral-300">{session.title || "Untitled Session"}</div>
                        <div className="text-xs text-neutral-500 mt-1">
                          {new Date(session.created_at).toLocaleDateString()} • {session.status}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-neutral-600 group-hover:text-white transition-colors" />
                    </Link>
                  ))}
                  {(!recentSessions || recentSessions.length === 0) && (
                    <div className="p-4 text-sm text-neutral-500 italic">No recent sessions found.</div>
                  )}
                </div>
              </div>

              {/* Stats / Info */}
              <div className="rounded-3xl border border-neutral-800 bg-neutral-950/50 p-8 hover:border-neutral-700 transition-colors flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-6">
                    <Sparkles className="w-5 h-5 text-purple-500" />
                    <h4 className="text-lg font-semibold text-neutral-300">System Status</h4>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800/50">
                      <div className="text-2xl font-bold text-white">4</div>
                      <div className="text-xs text-neutral-500 uppercase tracking-wider mt-1">Active Agents</div>
                    </div>
                    <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800/50">
                      <div className="text-2xl font-bold text-white">12</div>
                      <div className="text-xs text-neutral-500 uppercase tracking-wider mt-1">Templates</div>
                    </div>
                  </div>
                </div>
                <div className="mt-8 pt-6 border-t border-neutral-800">
                  <Link href="/studio/brain" className="text-xs text-neutral-500 hover:text-teal-400 transition-colors flex items-center gap-2">
                    Configure System Architecture <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>

          </motion.div>

        </div>
      </main>
    </div>
  );
}
