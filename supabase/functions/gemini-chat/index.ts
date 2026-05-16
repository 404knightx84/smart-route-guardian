// Manager follow-up Q&A through Gemini. JWT-validated via Supabase client.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: { user } } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { question } = await req.json();
    if (!question || typeof question !== "string") return json({ error: "Invalid question" }, 400);

    const { data: hubs } = await supabase.from("hubs").select("name,friction_score,status,order_count,sla_percent");
    const context = (hubs ?? []).map((h) =>
      `${h.name}: friction ${h.friction_score}, status ${h.status}, orders ${h.order_count}, SLA ${h.sla_percent}%`
    ).join("\n");

    const prompt = `You are TransitCortex AI, a Mumbai logistics ops assistant. Current state:\n${context}\n\nDispatcher question: "${question}"\n\nAnswer in EXACTLY 2 sentences. Plain English. No markdown, no bullets.`;

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")!}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (aiRes.status === 429) return json({ error: "Rate limit, try again shortly." }, 429);
    if (aiRes.status === 402) return json({ error: "AI credits exhausted." }, 402);
    if (!aiRes.ok) return json({ error: "AI gateway error" }, 500);

    const j = await aiRes.json();
    const answer = j.choices?.[0]?.message?.content?.trim() || "Unable to answer right now.";

    // Save to alert feed as a chat exchange
    await supabase.from("alerts").insert({
      hub_name: "Dispatcher Q&A",
      briefing: `Q: ${question}\nA: ${answer}`,
      severity: "info",
    });

    return json({ answer });
  } catch (e) {
    console.error("chat error", e);
    return json({ error: String(e) }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
