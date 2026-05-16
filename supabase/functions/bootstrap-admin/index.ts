// Promotes the first signed-up user to admin (so seeded data can be written from UI if needed).
// Also lets a logged-in user grant themselves admin if no admin exists yet.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return json({ error: "Unauthorized" }, 401);
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    const { data: { user } } = await supabase.auth.getUser(auth.replace("Bearer ", ""));
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { count } = await supabase.from("user_roles")
      .select("*", { count: "exact", head: true }).eq("role", "admin");

    if ((count ?? 0) === 0) {
      await supabase.from("user_roles").insert({ user_id: user.id, role: "admin" });
      return json({ promoted: true });
    }
    return json({ promoted: false, reason: "admin already exists" });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});

function json(o: unknown, s = 200) {
  return new Response(JSON.stringify(o), {
    status: s, headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}
