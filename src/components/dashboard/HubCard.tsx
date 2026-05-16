import type { Hub } from "./HubMap";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Activity } from "lucide-react";

const STATUS_STYLES: Record<string, { border: string; chip: string; label: string }> = {
  healthy: { border: "border-success/40", chip: "bg-success/15 text-success", label: "HEALTHY" },
  at_risk: { border: "border-warning/40", chip: "bg-warning/15 text-warning", label: "AT RISK" },
  critical: { border: "border-destructive/50 glow-danger", chip: "bg-destructive/20 text-destructive", label: "CRITICAL" },
  rerouting: { border: "border-primary/50 glow-cyan", chip: "bg-primary/20 text-primary", label: "REROUTING" },
};

export function HubCard({ hub, onClick }: { hub: Hub; onClick?: () => void }) {
  const s = STATUS_STYLES[hub.status] ?? STATUS_STYLES.healthy;
  const trend = hub.friction_score > 50 ? <TrendingUp className="h-3 w-3 text-destructive" /> : <TrendingDown className="h-3 w-3 text-success" />;

  return (
    <button
      onClick={onClick}
      className={cn(
        "relative w-full text-left rounded-lg border bg-card/70 backdrop-blur-sm p-3 transition-all hover:bg-card hover:scale-[1.02]",
        s.border,
        hub.status === "critical" && "pulse-ring"
      )}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="font-semibold text-sm">{hub.name}</div>
          <div className="text-mono text-[10px] text-muted-foreground">{hub.hub_code}</div>
        </div>
        <span className={cn("text-mono text-[9px] font-bold px-1.5 py-0.5 rounded", s.chip)}>{s.label}</span>
      </div>
      <div className="flex items-end justify-between">
        <div>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-bold count-tick">{Math.round(hub.friction_score)}</span>
            <span className="text-xs text-muted-foreground">/ 100</span>
            {trend}
          </div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">friction</div>
        </div>
        <div className="text-right space-y-0.5">
          <div className="flex items-center gap-1 text-xs"><Activity className="h-3 w-3 text-primary" />{hub.order_count} orders</div>
          <div className="text-xs text-muted-foreground">SLA {hub.sla_percent}%</div>
        </div>
      </div>
    </button>
  );
}
