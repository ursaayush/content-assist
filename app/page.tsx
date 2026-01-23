"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, ArrowRight, Workflow, LayoutGrid, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { getCurrentUserId } from "@/lib/user";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Home() {
  const router = useRouter();
  const userId = getCurrentUserId(); // Centralized for auth-readiness
  const createSession = useMutation(api.sessions.createSession);
  const recentSessions = useQuery(api.sessions.listSessions, { userId });

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newSessionName, setNewSessionName] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateSession = async () => {
    if (!newSessionName) return;
    setIsCreating(true);
    try {
      const id = await createSession({
        userId,
        title: newSessionName,
        globalContext: {
          arena: "", energy: "",
          profile: { persona: "Autopilot", reaction: "Observe", winningForce: "Presence", currentIdentity: "", targetIdentity: "Visionary" },
          physics: { theme: "General", sensation: "", breathType: "Deep" }
        }
      });
      router.push(`/dashboard/mission?sessionId=${id}`);
    } catch (error) {
      console.error(error);
      setIsCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/30">

      {/* Abstract Background Grid */}
      <div className="fixed inset-0 z-0 bg-[url('/grid-pattern.svg')] opacity-5 pointer-events-none" />

      {/* Navbar */}
      <nav className="border-b border-border bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto flex h-16 items-center justify-between px-6">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(124,58,237,0.5)]">
              <LayoutGrid className="w-5 h-5 text-primary-foreground" />
            </div>
            <span>AATM Studio</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/dashboard/brain" className="text-sm font-medium text-muted-foreground hover:text-foreground">
              The Brain
            </Link>
            <Link href="/dashboard/mission" className="text-sm font-medium text-muted-foreground hover:text-foreground">
              Mission Control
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
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/30 bg-primary/10 text-primary text-xs font-medium uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              System Online
            </div>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-foreground leading-[1.1]">
              Construct your <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-purple-400">Narrative Assembly Line</span>
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl font-light leading-relaxed">
              Define the Initial State. Target the Destination. <br />
              Deploy specialized AI Agents to bridge the gap, block by block.
            </p>
          </motion.div>

          {/* Main Action Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="flex justify-center mb-16"
          >
            <Button
              onClick={() => setIsDialogOpen(true)}
              className="group relative overflow-hidden rounded-full bg-foreground px-8 py-8 h-auto transition-all hover:scale-105 hover:bg-white/90"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-primary/0 via-primary/10 to-primary/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 animate-pulse" />
              <span className="relative flex items-center gap-3 text-lg font-bold text-background tracking-tight">
                <Sparkles className="w-5 h-5 text-primary" />
                Architect New Experience
                <ArrowRight className="w-5 h-5" />
              </span>
            </Button>
          </motion.div>

          <div className="grid grid-cols-1 gap-6">

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Recent Sessions */}
              <div className="md:col-span-2 rounded-3xl border border-border bg-card/50 p-8 hover:border-primary/50 transition-colors">
                <div className="flex items-center gap-3 mb-6">
                  <Workflow className="w-5 h-5 text-muted-foreground" />
                  <h4 className="text-lg font-semibold text-foreground">Recent Assemblies</h4>
                </div>
                <div className="space-y-3">
                  {recentSessions?.slice(0, 3).map((session) => (
                    <Link key={session._id} href={`/dashboard/mission?sessionId=${session._id}`} className="p-4 rounded-xl bg-card border border-border flex items-center justify-between group cursor-pointer hover:border-primary/50 transition-colors">
                      <div>
                        <div className="text-sm font-medium text-foreground">{session.title || "Untitled Session"}</div>
                        <div className="text-xs text-muted-foreground mt-1 flex gap-2">
                          <span className={cn("px-1.5 py-0.5 rounded-full bg-secondary", session.status === "COMPLETED" ? "text-green-400" : "text-amber-400")}>{session.status}</span>
                          <span>{new Date(session.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                    </Link>
                  ))}
                  {(!recentSessions || recentSessions.length === 0) && (
                    <div className="p-4 text-sm text-muted-foreground italic">No recent sessions found.</div>
                  )}
                </div>
              </div>

              {/* System Status Tile */}
              <div className="rounded-3xl border border-border bg-card/50 p-6 flex flex-col justify-between hover:border-primary/50 transition-colors">
                <div>
                  <h4 className="text-xs font-bold uppercase text-muted-foreground tracking-widest mb-4">System Pulse</h4>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground">Agents Online</span>
                      <span className="font-mono text-primary">Active</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground">Vector Link</span>
                      <span className="font-mono text-primary"> Stable</span>
                    </div>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-border text-xs text-muted-foreground">
                  AATM Studio v2.0
                </div>
              </div>
            </div>

          </div>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New Experience</DialogTitle>
                <DialogDescription>Give this session a name to start.</DialogDescription>
              </DialogHeader>
              <div className="py-4">
                <Label>Experience Name (Title)</Label>
                <Input
                  value={newSessionName}
                  onChange={(e) => setNewSessionName(e.target.value)}
                  placeholder="e.g. Project Apollo 1"
                  onKeyDown={(e) => e.key === "Enter" && handleCreateSession()}
                />
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleCreateSession} disabled={isCreating || !newSessionName}>
                  {isCreating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Create Experience
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

        </div>
      </main>
    </div>
  );
}
