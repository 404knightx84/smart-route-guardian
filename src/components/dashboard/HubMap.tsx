import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet.heat";
import "./HubMap.css"; // Add styles for animations

export type Hub = {
  id: string;
  hub_code: string;
  name: string;
  zone: string;
  lat: number;
  lng: number;
  status: string;
  friction_score: number;
  weather_score: number;
  traffic_score: number;
  order_density: number;
  order_count: number;
  sla_percent: number;
};

const STATUS_COLOR: Record<string, string> = {
  healthy: "#22c55e",
  at_risk: "#f59e0b",
  critical: "#ef4444",
  rerouting: "#a855f7",
};

const STATUS_EMOJI: Record<string, string> = {
  healthy: "✅",
  at_risk: "⚠️",
  critical: "🚨",
  rerouting: "⚡",
};

export function HubMap({ hubs, onSelect }: { hubs: Hub[]; onSelect: (h: Hub) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const heatRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [19.1, 72.88],
      zoom: 11,
      zoomControl: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);
    mapRef.current = map;
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // clear
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    if (heatRef.current) { heatRef.current.remove(); heatRef.current = null; }

    // markers
    hubs.forEach((h) => {
      const color = STATUS_COLOR[h.status] ?? "#22c55e";
      const isDisrupted = h.status === "critical" || h.status === "rerouting";
      const pulse = isDisrupted ? "pulse-critical" : "";
      
      const icon = L.divIcon({
        className: "",
        html: `<div style="position:relative;width:48px;height:48px;display:flex;align-items:center;justify-content:center;" class="${pulse}">
          <div style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.2"></div>
          ${isDisrupted ? `<div style="position:absolute;inset:-8px;border-radius:9999px;border:2px solid ${color};opacity:0.3;animation:pulse 2s infinite"></div>` : ""}
          <div style="position:absolute;width:28px;height:28px;border-radius:9999px;background:${color};box-shadow:0 0 20px ${color};border:2px solid rgba(255,255,255,0.95)"></div>
          <div style="position:absolute;font-size:14px;font-weight:700;text-shadow:0 1px 3px #000">${h.friction_score < 30 ? "✓" : h.friction_score > 70 ? "⚠" : Math.round(h.friction_score)}</div>
        </div>`,
        iconSize: [48, 48],
        iconAnchor: [24, 24],
      });
      const marker = L.marker([h.lat, h.lng], { icon }).addTo(map);
      
      const disruptionIndicator = h.status === "critical" 
        ? `<div style="background:#fee2e2;border-left:4px solid #ef4444;padding:8px;margin-bottom:8px;border-radius:4px;font-size:12px;font-weight:600">
            🚨 DISRUPTION DETECTED - Auto-rerouting engaged
          </div>`
        : h.status === "rerouting"
        ? `<div style="background:#f3e8ff;border-left:4px solid #a855f7;padding:8px;margin-bottom:8px;border-radius:4px;font-size:12px;font-weight:600">
            ⚡ Rerouting orders to healthy hubs...
          </div>`
        : "";

      marker.bindPopup(`
        <div style="min-width:200px;font-family:system-ui">
          ${disruptionIndicator}
          <div style="font-weight:700;font-size:15px;margin-bottom:4px">${h.name}</div>
          <div style="font-size:11px;color:#64748b;margin-bottom:8px">${h.zone} · ${STATUS_EMOJI[h.status] || "•"} ${h.status.toUpperCase()}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;background:#f8fafc;padding:8px;border-radius:6px;margin-bottom:6px">
            <div><span style="color:#64748b">Friction</span><div style="font-weight:600;color:${color};font-size:14px">${h.friction_score.toFixed(1)}</div></div>
            <div><span style="color:#64748b">Weather</span><div style="font-weight:600">${h.weather_score.toFixed(0)}°</div></div>
            <div><span style="color:#64748b">Traffic</span><div style="font-weight:600">${h.traffic_score.toFixed(0)}%</div></div>
            <div><span style="color:#64748b">Density</span><div style="font-weight:600">${h.order_density.toFixed(0)}%</div></div>
            <div><span style="color:#64748b">Orders</span><div style="font-weight:600;font-size:14px">${h.order_count}</div></div>
            <div><span style="color:#64748b">SLA</span><div style="font-weight:600;color:${h.sla_percent >= 99 ? "#10b981" : h.sla_percent >= 95 ? "#f59e0b" : "#ef4444"}">${h.sla_percent.toFixed(1)}%</div></div>
          </div>
          <div style="font-size:10px;color:#94a3b8;padding-top:6px;border-top:1px solid #e2e8f0">
            Last updated: ${new Date().toLocaleTimeString()}
          </div>
        </div>`);
      marker.on("click", () => onSelect(h));
      markersRef.current.push(marker);
    });

    // heatmap - shows overall friction across network
    const points: [number, number, number][] = hubs.map((h) => [
      h.lat, h.lng, Math.min(1, h.friction_score / 100),
    ]);
    // @ts-ignore
    heatRef.current = L.heatLayer(points, {
      radius: 75, blur: 60, maxZoom: 13,
      gradient: { 0.0: "#22c55e", 0.4: "#84cc16", 0.55: "#f59e0b", 0.75: "#ef4444", 1.0: "#991b1b" },
    }).addTo(map);
  }, [hubs, onSelect]);

  return <div ref={containerRef} className="absolute inset-0 rounded-lg overflow-hidden" />;
}
