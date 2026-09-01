import { useQuery } from "@tanstack/react-query";
import { Store, Sparkles, Loader2, Star } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// Vendor data fetched via API

export function VendorComparison({ productId }: { productId: number }) {
  const { data, isLoading } = useQuery({
    queryKey: ['vendors', productId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/vendors?product_id=${productId}`);
      if (!res.ok) throw new Error('Failed to fetch vendors');
      return res.json();
    }
  });

  const vendors = data?.vendors || [];
  const aiAnalysis = data?.ai_analysis;

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Store className="h-5 w-5 text-primary" />
          Vendor Comparison
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h4 className="font-semibold text-sm text-primary">AI Vendor Recommendation</h4>
          </div>
          {isLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground animate-pulse mt-2">
               <Loader2 className="h-3 w-3 animate-spin text-primary"/> Analyzing historical supplier timelines vs pricing...
            </div>
          ) : aiAnalysis && typeof aiAnalysis === 'object' ? (
             <div className="text-sm text-slate-700 space-y-3 mt-2">
               {aiAnalysis.recommended_vendor?.name && (
                 <p className="font-medium text-slate-800 text-base">
                   Recommendation: <span className="text-primary">{aiAnalysis.recommended_vendor.name}</span>
                 </p>
               )}
               
               {aiAnalysis.reasons && aiAnalysis.reasons.length > 0 && (
                 <div>
                   <p className="font-medium mb-1">Key Reasons:</p>
                   <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                     {aiAnalysis.reasons.map((r: string, i: number) => <li key={i}>{r}</li>)}
                   </ul>
                 </div>
               )}
               
               {aiAnalysis.tradeoffs && aiAnalysis.tradeoffs.length > 0 && (
                 <div>
                   <p className="font-medium mb-1">Tradeoffs:</p>
                   <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                     {aiAnalysis.tradeoffs.map((t: string, i: number) => <li key={i}>{t}</li>)}
                   </ul>
                 </div>
               )}
               
               {aiAnalysis.insight && (
                 <div className="bg-white/60 p-3 rounded-md border border-primary/10 mt-3">
                   <p className="italic text-slate-600">"{aiAnalysis.insight}"</p>
                 </div>
               )}
             </div>
          ) : (
             <div className="text-sm text-muted-foreground mt-2">No AI recommendation available at this time.</div>
          )}
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vendor</TableHead>
              <TableHead>Rating</TableHead>
              <TableHead>Price/Unit</TableHead>
              <TableHead>Delivery</TableHead>
              <TableHead>Score</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-4">Loading...</TableCell></TableRow>
            ) : [...vendors].sort((a: any, b: any) => {
              const scoreA = aiAnalysis?.vendors?.find((av: any) => av.name === a.name)?.score || 0;
              const scoreB = aiAnalysis?.vendors?.find((av: any) => av.name === b.name)?.score || 0;
              const isRecA = aiAnalysis?.recommended_vendor?.name === a.name;
              const isRecB = aiAnalysis?.recommended_vendor?.name === b.name;
              if (isRecA && !isRecB) return -1;
              if (!isRecA && isRecB) return 1;
              return scoreB - scoreA;
            }).map((v: any) => {
              const aiVendor = aiAnalysis?.vendors?.find((av: any) => av.name === v.name);
              const score = aiVendor?.score;
              const isRecommended = aiAnalysis?.recommended_vendor?.name === v.name;
              
              return (
              <TableRow key={v.name} className={isRecommended ? "bg-success/5" : ""}>
                <TableCell className="font-medium">{v.name}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                    <span>{v.rating?.toFixed(1) || "-"}</span>
                  </div>
                </TableCell>
                <TableCell>₹{v.price}</TableCell>
                <TableCell>{v.delivery_time} days</TableCell>
                <TableCell>{score ? <span className="font-semibold text-primary">{score}/10</span> : <span className="text-muted-foreground">-</span>}</TableCell>
                <TableCell>
                  {isRecommended && (
                    <Badge className="bg-success/10 text-success border-success/20" variant="outline">
                      Recommended
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            )})}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
