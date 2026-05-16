import type { Hub } from "./HubMap";
import { Package, AlertTriangle, ShieldCheck, Clock, TrendingUp, Zap } from "lucide-react";

export function MetricsBar({ hubs, savedOrders, alertsToday }: { hubs: Hub[]; savedOrders: number; alertsToday: number }) {
  const ordersActive = hubs.reduce((s, h) => s + h.order_count, 0);
  const breaches = hubs.filter((h) => h.sla_percent < 95).length;
  const criticalHubs = hubs.filter((h) => h.status === "critical").length;
  const avgDelivery = Math.round(28 + (hubs.reduce((s, h) => s + h.friction_score, 0) / Math.max(1, hubs.length)) * 0.4);
  const estimatedDelayCost = savedOrders * 125; // Approx $125 per delivery SLA breach
  const avgSLA = Math.round((hubs.reduce((s, h) => s + h.sla_percent, 0) / Math.max(1, hubs.length)) * 10) / 10;

  const items = [
    { label: "🚨 Critical Hubs", value: criticalHubs, subtext: "Active disruptions", icon: AlertTriangle, color: "text-destructive", highlight: criticalHubs > 0 },
    { label: "✅ Orders Saved", value: savedOrders, subtext: "Auto-rerouted", icon: ShieldCheck, color: "text-success", highlight: savedOrders > 0 },
    { label: "💰 Cost Prevented", value: `$${estimatedDelayCost.toLocaleString()}`, subtext: "SLA delays averted", icon: TrendingUp, color: "text-green-500", highlight: false },
    { label: "📊 Network SLA", value: `${avgSLA}%`, subtext: "Maintained", icon: Zap, color: "text-cyan-500", highlight: avgSLA > 98 },
    { label: "📦 Active Orders", value: ordersActive, subtext: "In transit", icon: Package, color: "text-primary", highlight: false },
    { label: "⏱️ Avg Delivery", value: `${avgDelivery}m`, subtext: "ETA impact", icon: Clock, color: "text-foreground", highlight: false },
  ];

  return (
    <div className="border-t border-border bg-card/60 backdrop-blur overflow-x-auto">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 px-3 py-3 min-w-max lg:min-w-full">
        {items.map((m) => (
          <div 
            key={m.label} 
            className={`flex flex-col gap-2 px-3 py-2 rounded-md border transition-all ${
              m.highlight 
                ? "border-destructive bg-destructive/5 shadow-sm shadow-destructive/20" 
                : "border-border bg-background/40"
            }`}
          >
            <div className="flex items-center gap-2">
              <m.icon className={`h-4 w-4 ${m.color}`} />
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{m.label}</div>
            </div>
            <div className="text-lg font-bold">{m.value}</div>
            <div className="text-[9px] text-muted-foreground">{m.subtext}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
