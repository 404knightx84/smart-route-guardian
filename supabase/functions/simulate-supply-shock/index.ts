// Supply shock simulation: sudden influx of orders overwhelms a hub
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

    // Simulate sudden order influx
    const weather = hub.weather_score;
    const traffic = hub.traffic_score;
    const density = 95 + Math.random() * 5; // Nearly capacity
    const friction = +(weather * 0.35 + traffic * 0.4 + density * 0.25).toFixed(1);

    // Add orders to simulate shock
    const newOrderCount = Math.floor(150 + Math.random() * 100);
    const orderPromises = Array.from({ length: newOrderCount }, (_, i) => ({
      order_code: `SHOCK-${hub.hub_code}-${Date.now()}-${i}`,
      hub_id: hub.id,
      status: "pending",
      priority: Math.random() > 0.7 ? "high" : "normal",
      rerouted: false,
    }));

    await supabase.from("orders").insert(orderPromises);

    await supabase.from("hubs").update({
      weather_score: weather,
      traffic_score: traffic,
      order_density: density,
      friction_score: friction,
      order_count: (hub.order_count || 0) + newOrderCount,
      status: "critical",
      updated_at: new Date().toISOString(),
    }).eq("id", hub.id);

    await supabase.from("alerts").insert({
      hub_id: hub.id,
      hub_name: hub.name,
      briefing: `📦 SUPPLY SHOCK: Sudden influx of ${newOrderCount} orders at ${hub.name}! Order density at critical levels (${density.toFixed(0)}%). Capacity breached. Triggering load balancing and emergency reroute.`,
      severity: "critical",
    });

    // Trigger reroute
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
        orders_added: newOrderCount,
        density: density.toFixed(0),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("supply shock error", e);
    return new Response(
      JSON.stringify({ error: String(e) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
