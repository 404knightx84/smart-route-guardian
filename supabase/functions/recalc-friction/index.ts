// Recalculates friction scores for all hubs and triggers reroute on critical hubs.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const { data: hubs, error } = await supabase.from("hubs").select("*");
    if (error) throw error;

    const updated: any[] = [];
    for (const h of hubs!) {
      // Add slight randomness to weather/traffic to feel "live"
      const weather = clamp(h.weather_score + rand(-5, 5));
      const traffic = clamp(h.traffic_score + rand(-4, 4));
      const density = clamp(h.order_density + rand(-3, 3));
      const friction = +(weather * 0.35 + traffic * 0.4 + density * 0.25).toFixed(1);
      const status = friction >= 71 ? "critical" : friction >= 41 ? "at_risk" : "healthy";

      await supabase.from("hubs").update({
        weather_score: weather,
        traffic_score: traffic,
        order_density: density,
        friction_score: friction,
        status,
        updated_at: new Date().toISOString(),
      }).eq("id", h.id);

      updated.push({ id: h.id, name: h.name, friction, status });
    }

    // Auto-heal: any critical hub triggers a reroute
    for (const h of updated.filter((u) => u.friction >= 71)) {
      await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/auto-reroute`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
        },
        body: JSON.stringify({ hub_id: h.id }),
      });
    }

    return new Response(JSON.stringify({ updated }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("recalc error", e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function clamp(n: number) { return Math.max(0, Math.min(100, n)); }
function rand(min: number, max: number) { return Math.random() * (max - min) + min; }
