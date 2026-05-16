// Crisis simulation: spikes weather + traffic + density at a random hub, then triggers recalc.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    // Get a random hub that's healthy first (for impact)
    const { data: hubs } = await supabase.from("hubs").select("*").eq("status", "healthy").limit(10);
    if (!hubs || hubs.length === 0) throw new Error("No healthy hubs available");
    
    const hub = hubs[Math.floor(Math.random() * hubs.length)];
    if (!hub) throw new Error("Hub selection failed");

    const weather = 85 + Math.random() * 15;
    const traffic = 82 + Math.random() * 18;
    const density = 90 + Math.random() * 10;
    const friction = +(weather * 0.35 + traffic * 0.4 + density * 0.25).toFixed(1);

    await supabase.from("hubs").update({
      weather_score: weather,
      traffic_score: traffic,
      order_density: density,
      friction_score: friction,
      status: "critical",
      updated_at: new Date().toISOString(),
    }).eq("id", hub.id);

    await supabase.from("alerts").insert({
      hub_id: hub.id,
      hub_name: hub.name,
      briefing: `🌩️ Storm warning detected at ${hub.name}. Weather score ${weather.toFixed(0)}°, traffic congestion ${traffic.toFixed(0)}%, order density critical. Autonomous healing system engaging immediately.`,
      severity: "critical",
    });

    // Trigger reroute pipeline
    try {
      await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/auto-reroute`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
        },
        body: JSON.stringify({ hub_id: hub.id }),
      });
    } catch (e) {
      console.warn("reroute trigger failed", e);
    }

    return new Response(
      JSON.stringify({
        triggered: true,
        hub: hub.name,
        friction: friction.toFixed(1),
        weather: weather.toFixed(0),
        traffic: traffic.toFixed(0),
        density: density.toFixed(0),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("simulate error", e);
    return new Response(
      JSON.stringify({ error: String(e) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
