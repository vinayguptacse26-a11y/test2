import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Clock, Loader2, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function InventoryUrgency({ productId }: { productId: number }) {
  const { data, isLoading } = useQuery({
    queryKey: ['inventory-urgency', productId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/inventory-urgency?product_id=${productId}`);
      if (!res.ok) throw new Error('Failed to fetch urgency');
      return res.json();
    }
  });

  // Determine badge color based on decision
  let decisionBadgeColor = "bg-primary text-primary-foreground";
  if (data?.decision) {
      if (data.decision.toLowerCase().includes("immediate") || data.decision.toLowerCase().includes("reorder") || data.decision.toLowerCase().includes("order")) {
         decisionBadgeColor = "bg-destructive text-destructive-foreground hover:bg-destructive/90";
      } else if (data.decision.toLowerCase().includes("healthy")) {
         decisionBadgeColor = "bg-green-600 text-white hover:bg-green-700";
      } else if (data.decision.toLowerCase().includes("wait")) {
         decisionBadgeColor = "bg-yellow-500 text-white hover:bg-yellow-600";
      }
  }

  return (
    <Card className="h-full flex flex-col max-h-[400px]">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 shrink-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="h-5 w-5 text-primary" />
          Urgency Analysis
        </CardTitle>
        <Badge className="bg-destructive/10 text-destructive border-destructive/20 flex items-center gap-1" variant="outline">
          <AlertCircle className="h-3 w-3" />
          AI Monitored
        </Badge>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-full p-8 space-y-4">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
            <p className="text-sm text-muted-foreground animate-pulse">Calculating 30-day velocity vs stock metrics...</p>
          </div>
        ) : (
          <div className="flex flex-col h-full overflow-hidden">
            {data?.decision && (
              <div className="flex items-center flex-wrap gap-2 pb-3 mb-3 border-b shrink-0">
                 <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">AI Decision:</span>
                 <Badge className={`${decisionBadgeColor} px-2.5 py-1 text-sm font-bold shadow-sm`}>
                    {data.decision}
                 </Badge>
              </div>
            )}
            <div className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed overflow-y-auto pr-2 pb-2">
              {data?.urgency_analysis || "No urgency data found."}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
