// Auto-reroutes orders from a critical hub to the healthiest neighbor
// and posts a Gemini-generated briefing to the alert feed.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;

  try {
    const { hub_id } = await req.json();
    const { data: fromHub } = await supabase.from("hubs").select("*").eq("id", hub_id).single();
    if (!fromHub) throw new Error("Hub not found");

    // Find healthiest hub (lowest friction, < 50)
    const { data: candidates } = await supabase
      .from("hubs").select("*").neq("id", hub_id).lt("friction_score", 50)
      .order("friction_score", { ascending: true }).limit(1);
    const toHub = candidates?.[0];
    if (!toHub) {
      return new Response(JSON.stringify({ skipped: "no healthy hub" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Mark hub as rerouting
    await supabase.from("hubs").update({ status: "rerouting" }).eq("id", hub_id);

    // Move 60% of pending orders
    const { data: pending } = await supabase.from("orders")
      .select("id").eq("hub_id", hub_id).eq("status", "pending").eq("rerouted", false);
    const toMove = (pending ?? []).slice(0, Math.ceil((pending?.length ?? 0) * 0.6));
    if (toMove.length) {
      await supabase.from("orders").update({
        rerouted: true, rerouted_to: toHub.id, hub_id: toHub.id,
      }).in("id", toMove.map((o) => o.id));
    }

    // Recompute order counts
    for (const id of [hub_id, toHub.id]) {
      const { count } = await supabase.from("orders")
        .select("*", { count: "exact", head: true }).eq("hub_id", id).eq("status", "pending");
      await supabase.from("hubs").update({ order_count: count ?? 0 }).eq("id", id);
    }

    // Gemini briefing
    const prompt = `You are an autonomous logistics ops AI. Write exactly 3 sentences in plain English, no bullet points, no markdown, no headers.
Sentence 1: what happened at ${fromHub.name} (friction ${fromHub.friction_score}, weather ${fromHub.weather_score}, traffic ${fromHub.traffic_score}, density ${fromHub.order_density}).
Sentence 2: what was done automatically (rerouted ${toMove.length} orders to ${toHub.name}).
Sentence 3: what the dispatcher should do next.`;

    let briefing = `Critical friction at ${fromHub.name} (score ${fromHub.friction_score}). Auto-rerouted ${toMove.length} orders to ${toHub.name}. Monitor SLA over the next 30 minutes.`;
    try {
      const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (aiRes.ok) {
        const j = await aiRes.json();
        briefing = j.choices?.[0]?.message?.content?.trim() || briefing;
      } else {
        console.error("gemini status", aiRes.status, await aiRes.text());
      }
    } catch (e) { console.error("gemini fail", e); }

    await supabase.from("alerts").insert({
      hub_id: fromHub.id, hub_name: fromHub.name, briefing, severity: "critical",
    });
    await supabase.from("action_logs").insert({
      action: "auto_reroute", from_hub: fromHub.id, to_hub: toHub.id,
      orders_rerouted: toMove.length, friction_score: fromHub.friction_score,
      reason: "Friction score crossed 71", briefing,
    });

    // After-action: relax the hub a touch
    await supabase.from("hubs").update({
      status: "at_risk",
      friction_score: Math.max(40, fromHub.friction_score - 25),
      order_density: Math.max(20, fromHub.order_density - 30),
    }).eq("id", fromHub.id);

    return new Response(JSON.stringify({ rerouted: toMove.length, to: toHub.name, briefing }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("reroute error", e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
