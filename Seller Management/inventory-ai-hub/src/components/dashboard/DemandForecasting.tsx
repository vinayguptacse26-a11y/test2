import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";

// Data fetched via API

export function DemandForecasting({ productId }: { productId: number }) {
  const [range, setRange] = useState<"7" | "30">("7");
  
  const { data = [] } = useQuery({
    queryKey: ['forecast', range, productId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/forecast?product_id=${productId}&days=${range}`);
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    }
  });

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-4">
        <CardTitle className="flex items-center gap-2 text-base whitespace-nowrap">
          <TrendingUp className="h-5 w-5 text-primary" />
          Demand Forecasting
        </CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="bg-warning/10 text-warning border-warning/20 gap-1 whitespace-nowrap">
            <AlertTriangle className="h-3 w-3" />
            High demand expected
          </Badge>
          <div className="flex rounded-lg border overflow-hidden shrink-0">
            <Button
              variant={range === "7" ? "default" : "ghost"}
              size="sm"
              className="rounded-none h-8 px-3 text-xs"
              onClick={() => setRange("7")}
            >
              7 Days
            </Button>
            <Button
              variant={range === "30" ? "default" : "ghost"}
              size="sm"
              className="rounded-none h-8 px-3 text-xs"
              onClick={() => setRange("30")}
            >
              30 Days
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={data}>
            <defs>
              <linearGradient id="demandGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(217, 91%, 60%)" stopOpacity={0.2} />
                <stop offset="95%" stopColor="hsl(217, 91%, 60%)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 13%, 91%)" />
            <XAxis dataKey="day" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis fontSize={12} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                borderRadius: "8px",
                border: "1px solid hsl(220, 13%, 91%)",
                boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
              }}
            />
            <Area
              type="monotone"
              dataKey="demand"
              stroke="hsl(217, 91%, 60%)"
              strokeWidth={2}
              fill="url(#demandGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
