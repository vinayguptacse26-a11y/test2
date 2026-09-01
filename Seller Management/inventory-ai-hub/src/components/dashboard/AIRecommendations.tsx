import { useQuery } from "@tanstack/react-query";
import { Bot, Globe, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function AIRecommendations({ productId }: { productId: number }) {
  const { data, isLoading } = useQuery({
    queryKey: ['market-research', productId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/market-research?product_id=${productId}`);
      if (!res.ok) throw new Error('Failed to fetch research');
      return res.json();
    }
  });


  return (
    <Card className="h-full flex flex-col max-h-[400px]">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 shrink-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bot className="h-5 w-5 text-primary" />
          Market Research
        </CardTitle>
        <Badge className="bg-primary/10 text-primary border-primary/20 flex items-center gap-1" variant="outline">
          <Globe className="h-3 w-3" />
          Live Web Data
        </Badge>
      </CardHeader>
      <CardContent className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-full p-8 space-y-4">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
            <p className="text-sm text-muted-foreground animate-pulse">Running extensive Tavily web search...</p>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
            {data?.research || "No market research data found."}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
