import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Send, Loader2, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export type Alert = {
  id: string;
  hub_name: string | null;
  briefing: string;
  severity: string;
  created_at: string;
  read: boolean;
};

const SEV: Record<string, string> = {
  critical: "border-l-destructive",
  warning: "border-l-warning",
  info: "border-l-primary",
};

export function AlertFeed({ alerts }: { alerts: Alert[] }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [alerts.length]);

  async function ask() {
    if (!q.trim()) return;
    setBusy(true);
    try {
      const session = (await supabase.auth.getSession()).data.session;
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/gemini-chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ question: q }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `Status ${res.status}`);
      }
      setQ("");
    } catch (e: any) {
      toast.error(e.message ?? "Chat failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <h3 className="font-semibold text-sm">Gemini Briefings</h3>
        <span className="ml-auto text-mono text-[10px] text-muted-foreground">{alerts.length} events</span>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
        {alerts.length === 0 && (
          <div className="text-center text-xs text-muted-foreground py-8">
            All quiet. Trigger the storm to see the engine respond.
          </div>
        )}
        {alerts.map((a) => (
          <div key={a.id} className={cn("rounded-md border border-border bg-card/60 p-3 border-l-2 animate-fade-in", SEV[a.severity])}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-mono text-[10px] uppercase tracking-wider text-primary">{a.hub_name ?? "System"}</span>
              <span className="text-mono text-[10px] text-muted-foreground">
                {new Date(a.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </span>
            </div>
            <p className="text-xs leading-relaxed whitespace-pre-wrap">{a.briefing}</p>
            {!a.read && <span className="inline-block mt-1.5 h-1.5 w-1.5 rounded-full bg-primary glow-cyan" />}
          </div>
        ))}
      </div>
      <div className="p-3 border-t border-border flex gap-2">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ask()}
          placeholder="Ask Gemini about ops..."
          disabled={busy}
          className="text-xs"
        />
        <Button size="icon" onClick={ask} disabled={busy || !q.trim()}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}
