// Traffic jam simulation: spikes traffic at a random hub
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    // Pick a random healthy hub
    const { data: hubs } = await supabase.from("hubs").select("*").eq("status", "healthy").limit(10);
    if (!hubs || hubs.length === 0) throw new Error("No healthy hubs available");
    
    const hub = hubs[Math.floor(Math.random() * hubs.length)];

    const weather = hub.weather_score;
    const traffic = 90 + Math.random() * 10; // Heavy traffic
    const density = hub.order_density + Math.random() * 20;
    const friction = +(weather * 0.35 + traffic * 0.4 + density * 0.25).toFixed(1);

    await supabase.from("hubs").update({
      weather_score: weather,
      traffic_score: traffic,
      order_density: Math.min(100, density),
      friction_score: friction,
      status: friction > 70 ? "critical" : "at_risk",
      updated_at: new Date().toISOString(),
    }).eq("id", hub.id);

    await supabase.from("alerts").insert({
      hub_id: hub.id,
      hub_name: hub.name,
      briefing: `🚦 Traffic jam detected at ${hub.name}. Road network congestion at ${traffic.toFixed(0)}%, delivery delays expected. Recommending route diversification and off-peak scheduling.`,
      severity: "warning",
    });

    // If critical, trigger reroute
    if (friction > 70) {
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
    }

    return new Response(
      JSON.stringify({
        triggered: true,
        hub: hub.name,
        friction: friction.toFixed(1),
        traffic: traffic.toFixed(0),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("traffic scenario error", e);
    return new Response(
      JSON.stringify({ error: String(e) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
