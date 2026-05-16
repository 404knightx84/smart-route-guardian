// Bootstrap realistic hub demo data across Mumbai
// Endpoint: POST /functions/v1/bootstrap-demo
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    // Clear old demo data (optional)
    // await supabase.from("hubs").delete().eq("zone", "demo");

    const demoHubs = [
      { code: "AND-W", name: "Andheri West Hub", zone: "north", lat: 19.1136, lng: 72.8226, capacity: 500 },
      { code: "AND-E", name: "Andheri East Hub", zone: "north", lat: 19.1142, lng: 72.8368, capacity: 450 },
      { code: "CHB", name: "Chakala Hub", zone: "north", lat: 19.1159, lng: 72.8567, capacity: 350 },
      { code: "DAD-W", name: "Dadabhai Naoroji Hub", zone: "south", lat: 19.0062, lng: 72.8277, capacity: 600 },
      { code: "CST", name: "Central Hub (CST)", zone: "south", lat: 18.9676, lng: 72.8194, capacity: 700 },
      { code: "BOR", name: "Borstal Road Hub", zone: "south", lat: 18.9544, lng: 72.8225, capacity: 400 },
      { code: "KAL", name: "Kalyan Hub", zone: "east", lat: 19.2403, lng: 73.1305, capacity: 300 },
      { code: "MAR", name: "Mira Road Hub", zone: "north", lat: 19.2751, lng: 72.8397, capacity: 350 },
      { code: "VAS", name: "Vasai Hub", zone: "west", lat: 19.4707, lng: 72.7897, capacity: 250 },
      { code: "BOI", name: "Borivali Hub", zone: "north", lat: 19.2298, lng: 72.8064, capacity: 500 },
      { code: "NVL", name: "Nerul Hub", zone: "east", lat: 19.0319, lng: 73.0205, capacity: 350 },
      { code: "PAN", name: "Panvel Hub", zone: "east", lat: 19.0176, lng: 73.1205, capacity: 280 },
      { code: "THN", name: "Thane Hub", zone: "east", lat: 19.2183, lng: 72.9781, capacity: 450 },
      { code: "BKC", name: "BKC Hub", zone: "south", lat: 19.0176, lng: 72.8479, capacity: 600 },
      { code: "DON", name: "Dongri Hub", zone: "south", lat: 19.0066, lng: 72.8281, capacity: 350 },
    ];

    const hubs = demoHubs.map(h => ({
      hub_code: h.code,
      name: h.name,
      zone: h.zone,
      lat: h.lat,
      lng: h.lng,
      status: "healthy",
      friction_score: Math.random() * 40,
      weather_score: Math.random() * 30,
      traffic_score: Math.random() * 35,
      order_density: Math.random() * 50,
      order_count: Math.floor(Math.random() * h.capacity * 0.6),
      sla_percent: 98 + Math.random() * 2,
    }));

    // Upsert hubs
    const { error: hubError, data: createdHubs } = await supabase
      .from("hubs")
      .upsert(hubs, { onConflict: "hub_code" })
      .select();

    if (hubError) throw hubError;

    // Create sample orders for each hub
    const orderPromises = (createdHubs || []).map(async (h: any) => {
      const orderCount = Math.floor(Math.random() * 30) + 10;
      const orders = Array.from({ length: orderCount }, (_, i) => ({
        order_code: `ORD-${h.hub_code}-${Date.now()}-${i}`,
        hub_id: h.id,
        status: "pending",
        priority: Math.random() > 0.8 ? "high" : "normal",
        rerouted: false,
      }));
      return supabase.from("orders").insert(orders);
    });

    await Promise.all(orderPromises);

    // Log demo bootstrap
    await supabase.from("alerts").insert({
      hub_name: "System",
      briefing: `✅ Demo bootstrap complete: ${createdHubs?.length || 0} hubs seeded with realistic data across Mumbai. Ready for disruption scenarios.`,
      severity: "info",
    });

    return new Response(
      JSON.stringify({
        success: true,
        hubs_created: createdHubs?.length || 0,
        message: "Demo data bootstrapped successfully",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("bootstrap error", e);
    return new Response(
      JSON.stringify({ error: String(e) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
