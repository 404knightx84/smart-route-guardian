import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { HubMap, type Hub } from "@/components/dashboard/HubMap";
import { HubCard } from "@/components/dashboard/HubCard";
import { AlertFeed, type Alert } from "@/components/dashboard/AlertFeed";
import { MetricsBar } from "@/components/dashboard/MetricsBar";
import { ScenarioManager, type Scenario } from "@/components/dashboard/ScenarioManager";
import { Button } from "@/components/ui/button";
import { Activity, Loader2, LogOut, Zap, RefreshCw, Cloud, Flame, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

export default function Dashboard() {
  const { user, role, loading } = useAuth();
  const [hubs, setHubs] = useState<Hub[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [storming, setStorming] = useState(false);
  const [savedOrders, setSavedOrders] = useState(0);
  const [selected, setSelected] = useState<Hub | null>(null);

  // Predefined scenarios for demo
  const scenarios: Scenario[] = useMemo(() => [
    {
      id: "storm",
      name: "🌩️ Storm Warning",
      description: "Severe weather hits a major hub, causing spikes in weather, traffic, and order density",
      icon: <Cloud className="h-5 w-5" />,
      color: "text-destructive",
      severity: "critical",
      action: async () => {
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/simulate-storm`, { method: "POST" });
        if (!res.ok) throw new Error("Storm scenario failed");
      }
    },
    {
      id: "traffic",
      name: "🚦 Traffic Jam",
      description: "Road network congestion causes traffic score to spike dramatically",
      icon: <AlertTriangle className="h-5 w-5" />,
      color: "text-amber-600",
      severity: "warning",
      action: async () => {
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/simulate-traffic`, { method: "POST" });
        if (!res.ok) throw new Error("Traffic scenario not yet available");
        // If fails, it's ok - feature may not be ready
      }
    },
    {
      id: "supply-shock",
      name: "📦 Supply Shock",
      description: "Sudden influx of orders overwhelms hub capacity and order density",
      icon: <Flame className="h-5 w-5" />,
      color: "text-orange-600",
      severity: "critical",
      action: async () => {
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/simulate-supply-shock`, { method: "POST" });
        if (!res.ok) throw new Error("Supply shock scenario not yet available");
      }
    }
  ], []);

  // Initial load + realtime
  useEffect(() => {
    if (!user) return;
    let mounted = true;

    (async () => {
      const { data: h } = await supabase.from("hubs").select("*").order("name");
      if (mounted) {
        setHubs(h as Hub[]);
        
        // Auto-bootstrap if empty
        if (!h || h.length === 0) {
          try {
            await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bootstrap-demo`, { method: "POST" });
            toast.message("🚀 Demo environment initialized with realistic data");
            // Reload hubs
            const { data: newHubs } = await supabase.from("hubs").select("*").order("name");
            if (mounted && newHubs) setHubs(newHubs as Hub[]);
          } catch (e) {
            console.warn("bootstrap failed, continuing", e);
          }
        }
      }
      
      const { data: a } = await supabase.from("alerts").select("*").order("created_at", { ascending: false }).limit(50);
      if (mounted && a) setAlerts(a as Alert[]);
      const { data: logs } = await supabase.from("action_logs").select("orders_rerouted");
      if (mounted && logs) setSavedOrders(logs.reduce((s, l) => s + (l.orders_rerouted ?? 0), 0));
    })();

    const hubChan = supabase
      .channel("hubs-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "hubs" }, (payload) => {
        setHubs((prev) => prev.map((h) => (h.id === (payload.new as Hub).id ? (payload.new as Hub) : h)));
      })
      .subscribe();

    const alertChan = supabase
      .channel("alerts-rt")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "alerts" }, (payload) => {
        setAlerts((prev) => [payload.new as Alert, ...prev].slice(0, 50));
      })
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(hubChan);
      supabase.removeChannel(alertChan);
    };
  }, [user]);

  // Auto-recalc every 30s
  useEffect(() => {
    if (!user) return;
    const id = setInterval(() => {
      fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/recalc-friction`, { method: "POST" }).catch(() => {});
    }, 30_000);
    return () => clearInterval(id);
  }, [user]);

  async function triggerStorm() {
    setStorming(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/simulate-storm`, { method: "POST" });
      if (!res.ok) throw new Error("Failed");
      toast.success("Storm injected — engine engaging");
      setTimeout(() => {
        supabase.from("action_logs").select("orders_rerouted").then(({ data }) =>
          data && setSavedOrders(data.reduce((s, l) => s + (l.orders_rerouted ?? 0), 0))
        );
      }, 4000);
    } catch (e: any) {
      toast.error(e.message ?? "Storm failed");
    } finally {
      setTimeout(() => setStorming(false), 8000);
    }
  }

  async function manualRecalc() {
    toast.message("Recalculating friction…");
    await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/recalc-friction`, { method: "POST" });
  }

  const today = useMemo(
    () => alerts.filter((a) => new Date(a.created_at).toDateString() === new Date().toDateString()).length,
    [alerts]
  );

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin text-primary" /></div>;
  if (!user) return <Navigate to="/auth" replace />;

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center gap-4 px-4 py-2.5 border-b border-border bg-card/80 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-md bg-gradient-cyan grid place-items-center glow-cyan">
            <Activity className="h-4 w-4 text-primary-foreground" strokeWidth={2.5} />
          </div>
          <div>
            <div className="font-bold tracking-tight leading-none">TransitCortex</div>
            <div className="text-mono text-[9px] uppercase tracking-[0.2em] text-primary">CONTROL TOWER</div>
          </div>
        </div>

        <div className="flex-1 text-center">
          <div className="text-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Region</div>
          <div className="font-semibold">Mumbai · IST</div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <div className="text-xs font-medium truncate max-w-[180px]">{user.email}</div>
            <span className="text-mono text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary">
              {role}
            </span>
          </div>
          <Button variant="outline" size="icon" onClick={manualRecalc} title="Recalc">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button
            onClick={triggerStorm}
            disabled={storming}
            className="bg-gradient-danger text-destructive-foreground hover:opacity-90 font-semibold gap-2 shadow-glow-danger"
          >
            {storming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
            {storming ? "Engine responding…" : "Trigger Storm — Andheri"}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => supabase.auth.signOut()} title="Sign out">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Body: 3 columns */}
      <div className="flex-1 grid grid-cols-12 min-h-0">
        {/* Left: alert feed */}
        <aside className="col-span-12 md:col-span-3 lg:col-span-3 border-r border-border bg-card/40 min-h-0">
          <AlertFeed alerts={alerts} />
        </aside>

        {/* Center: map */}
        <main className="col-span-12 md:col-span-6 lg:col-span-6 relative min-h-[400px]">
          <HubMap hubs={hubs} onSelect={setSelected} />
          {selected && (
            <div className="absolute top-3 left-3 z-[400] w-72 rounded-lg border border-primary/40 bg-card/95 backdrop-blur p-4 shadow-card animate-fade-in">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-bold">{selected.name}</h3>
                  <div className="text-mono text-[10px] text-muted-foreground">{selected.zone}</div>
                </div>
                <button onClick={() => setSelected(null)} className="text-muted-foreground hover:text-foreground text-lg leading-none">×</button>
              </div>
              <div className="space-y-1.5 text-xs">
                <Row label="Friction Score" value={selected.friction_score.toFixed(1)} accent />
                <Row label="Weather" value={Math.round(selected.weather_score).toString()} />
                <Row label="Traffic" value={Math.round(selected.traffic_score).toString()} />
                <Row label="Order Density" value={Math.round(selected.order_density).toString()} />
                <Row label="Pending Orders" value={selected.order_count.toString()} />
                <Row label="SLA" value={`${selected.sla_percent}%`} />
                <Row label="Status" value={selected.status.toUpperCase()} />
                {selected.friction_score >= 71 && (
                  <div className="mt-2 text-[11px] text-destructive">Breach ETA ~ {Math.max(5, Math.round((100 - selected.friction_score) / 2))} min</div>
                )}
              </div>
            </div>
          )}
        </main>

        {/* Right: hub cards */}
        <aside className="col-span-12 md:col-span-3 lg:col-span-3 border-l border-border bg-card/40 overflow-y-auto p-3 space-y-3 min-h-0">
          <ScenarioManager scenarios={scenarios} />
          <div className="text-mono text-[10px] uppercase tracking-wider text-muted-foreground px-1 mb-1">Hub Status · Live</div>
          {hubs.map((h) => (
            <HubCard key={h.id} hub={h} onClick={() => setSelected(h)} />
          ))}
        </aside>
      </div>

      {/* Bottom metrics */}
      <MetricsBar hubs={hubs} savedOrders={savedOrders} alertsToday={today} />
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={accent ? "font-bold text-primary text-sm" : "font-medium"}>{value}</span>
    </div>
  );
}
