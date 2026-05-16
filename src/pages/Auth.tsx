import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Activity, Loader2 } from "lucide-react";

export default function Auth() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) navigate("/", { replace: true });
  }, [user, navigate]);

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin text-primary" /></div>;
  if (user) return <Navigate to="/" replace />;

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: `${window.location.origin}/` },
        });
        if (error) throw error;
        toast.success("Account created. You're signed in.");
        // Bootstrap as admin if first user
        await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bootstrap-admin`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
          },
        }).catch(() => {});
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Signed in");
      }
    } catch (err: any) {
      toast.error(err.message ?? "Auth failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 grid-bg overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-destructive/10 pointer-events-none" />
        <div className="relative flex items-center gap-3">
          <div className="h-10 w-10 rounded-md bg-gradient-cyan grid place-items-center glow-cyan">
            <Activity className="h-5 w-5 text-primary-foreground" strokeWidth={2.5} />
          </div>
          <div>
            <div className="text-mono text-xs uppercase tracking-[0.2em] text-primary">TransitCortex</div>
            <div className="font-semibold">Mumbai Ops Control Tower</div>
          </div>
        </div>
        <div className="relative space-y-6">
          <h1 className="text-5xl font-bold leading-tight">
            Autonomous logistics,<br />
            <span className="bg-gradient-cyan bg-clip-text text-transparent">self-healing in 15 seconds.</span>
          </h1>
          <p className="text-muted-foreground max-w-md">
            Predictive friction scores, live heatmaps, and Gemini-powered ops briefings —
            from monsoon spikes in Andheri to SLA threats in Dadar.
          </p>
          <div className="flex gap-3 text-mono text-xs">
            <span className="px-3 py-1.5 rounded-full border border-border bg-card">6 HUBS LIVE</span>
            <span className="px-3 py-1.5 rounded-full border border-success/40 bg-success/10 text-success">ENGINE ONLINE</span>
            <span className="px-3 py-1.5 rounded-full border border-border bg-card">GEMINI 2.5</span>
          </div>
        </div>
        <div className="relative text-mono text-xs text-muted-foreground">
          v1.0 · MUMBAI / IST · STATUS: NOMINAL
        </div>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md space-y-8">
          <div>
            <h2 className="text-3xl font-bold">{mode === "signin" ? "Operator sign in" : "Create operator account"}</h2>
            <p className="text-muted-foreground mt-2 text-sm">
              {mode === "signin" ? "Access the Mumbai control tower." : "First operator becomes Admin."}
            </p>
          </div>

          <form onSubmit={handle} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ops@transitcortex.com" autoComplete="email" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete={mode === "signin" ? "current-password" : "new-password"} />
            </div>
            <Button type="submit" disabled={busy} className="w-full bg-gradient-cyan text-primary-foreground hover:opacity-90 font-semibold">
              {busy ? <Loader2 className="animate-spin h-4 w-4" /> : mode === "signin" ? "Enter Control Tower" : "Create account"}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="w-full text-sm text-muted-foreground hover:text-foreground transition"
          >
            {mode === "signin" ? "No account? Create one" : "Already have an account? Sign in"}
          </button>
        </div>
      </div>
    </div>
  );
}
