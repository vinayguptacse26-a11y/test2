import { useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, CheckCircle, InfoIcon, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function ProductHealthWidget({ productId }: { productId: number }) {
  const { data: health, isLoading } = useQuery({
    queryKey: ["product-health", productId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/product-health/${productId}`);
      if (!res.ok) throw new Error("Failed to fetch health data");
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <Card className="mb-6 border-none shadow-sm bg-muted/20">
        <CardContent className="p-6 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  if (!health || health.error) return null;

  // Derive styles based on status
  const isExcellent = health.health_score >= 85 || health.status === "Excellent";
  const isWarning = health.health_score < 70 || health.status === "Warning" || health.status === "Warning ";
  const isCritical = health.health_score < 50 || health.status === "Critical" || health.status === "Critical ";

  let statusColor = "text-green-600 dark:text-green-500";
  let statusBg = "bg-green-500/10";
  let StatusIcon = CheckCircle;

  if (isCritical) {
    statusColor = "text-destructive";
    statusBg = "bg-destructive/10";
    StatusIcon = AlertTriangle;
  } else if (isWarning) {
    statusColor = "text-yellow-600 dark:text-yellow-500";
    statusBg = "bg-yellow-500/10";
    StatusIcon = InfoIcon;
  }

  return (
    <Card className="mb-8 border-primary/20 shadow-md bg-gradient-to-br from-card to-muted/30 overflow-hidden relative group">
      {/* Subtle animating background accent */}
      <div className={`absolute top-0 right-0 w-64 h-64 blur-3xl opacity-20 transition-all duration-1000 group-hover:opacity-40 rounded-full ${statusBg} -translate-y-1/2 translate-x-1/2`} />
      
      <CardContent className="p-6 relative z-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          
          {/* Score Section */}
          <div className="flex items-center gap-6 shrink-0">
            <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
               <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 100 100">
                  <circle className="text-muted/30 stroke-current" strokeWidth="8" cx="50" cy="50" r="40" fill="transparent" />
                  <circle 
                    className={`${statusColor} stroke-current transition-all duration-1000 ease-out`} 
                    strokeWidth="8" 
                    strokeLinecap="round" 
                    cx="50" 
                    cy="50" 
                    r="40" 
                    fill="transparent" 
                    strokeDasharray={`${251.2}`} 
                    strokeDashoffset={`${251.2 - (251.2 * health.health_score) / 100}`}
                  />
               </svg>
               <div className="absolute flex flex-col items-center justify-center">
                 <span className={`text-2xl font-bold ${statusColor}`}>{health.health_score}</span>
               </div>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Activity className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-bold tracking-tight">AI 360 Health</h2>
              </div>
              <div className="flex items-center gap-2">
                <StatusIcon className={`h-4 w-4 ${statusColor}`} />
                <span className={`font-semibold tracking-wide uppercase text-sm ${statusColor}`}>{health.status}</span>
              </div>
            </div>
          </div>

          <div className="hidden md:block w-px h-16 bg-border mx-2" />

          {/* Insights Section */}
          <div className="flex-1 space-y-3 w-full">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Primary Bottleneck</p>
              <p className="text-sm font-medium leading-relaxed">"{health.top_issue}"</p>
            </div>
            <div className="bg-background/60 p-3 rounded-md border shadow-sm">
              <p className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">Actionable Recommendation</p>
              <p className="text-sm font-semibold text-foreground">{health.actionable_recommendation}</p>
            </div>
          </div>

        </div>
      </CardContent>
    </Card>
  );
}
