import { useState } from "react";
import { AlertTriangle, Zap, Cloud, Loader2, CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

export type Scenario = {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  action: () => Promise<void>;
  severity: "warning" | "critical";
};

export function ScenarioManager({ scenarios }: { scenarios: Scenario[] }) {
  const [executing, setExecuting] = useState<string | null>(null);
  const [completed, setCompleted] = useState<string | null>(null);

  async function executeScenario(scenario: Scenario) {
    setExecuting(scenario.id);
    try {
      await scenario.action();
      setCompleted(scenario.id);
      toast.success(`${scenario.name} scenario activated`);
      setTimeout(() => setCompleted(null), 3000);
    } catch (e: any) {
      toast.error(e.message ?? "Scenario failed");
    } finally {
      setExecuting(null);
    }
  }

  return (
    <Card className="p-4 bg-card/50 border-border">
      <div className="mb-3 flex items-center gap-2">
        <Zap className="h-5 w-5 text-amber-500" />
        <h3 className="font-semibold text-sm">Disruption Scenarios</h3>
        <span className="text-xs text-muted-foreground ml-auto">For Demo/Testing</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {scenarios.map((scenario) => {
          const isExecuting = executing === scenario.id;
          const isCompleted = completed === scenario.id;

          return (
            <Button
              key={scenario.id}
              onClick={() => executeScenario(scenario)}
              disabled={isExecuting || executing !== null}
              variant="outline"
              size="sm"
              className={`justify-start text-left h-auto py-3 px-3 border transition-all ${
                isCompleted
                  ? "border-green-500/50 bg-green-50/30"
                  : scenario.severity === "critical"
                  ? "border-destructive/30 hover:border-destructive/60 hover:bg-destructive/5"
                  : "border-amber-500/30 hover:border-amber-500/60 hover:bg-amber-50/30"
              }`}
            >
              <div className="flex items-start gap-3 w-full">
                <div className={`mt-0.5 ${isCompleted ? "text-green-600" : isExecuting ? "text-amber-600 animate-spin" : scenario.color}`}>
                  {isCompleted ? <CheckCircle2 className="h-5 w-5" /> : isExecuting ? <Loader2 className="h-5 w-5" /> : scenario.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-xs line-clamp-1">{scenario.name}</div>
                  <div className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{scenario.description}</div>
                </div>
                {isCompleted && <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0" />}
              </div>
            </Button>
          );
        })}
      </div>

      <div className="mt-3 p-2 bg-muted/30 rounded text-[11px] text-muted-foreground">
        💡 <strong>Tip:</strong> Trigger a scenario to watch the system detect disruptions and auto-reroute orders in real-time.
      </div>
    </Card>
  );
}
