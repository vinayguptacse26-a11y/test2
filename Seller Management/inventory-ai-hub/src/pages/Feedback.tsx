import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/DashboardLayout";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Star, Sparkles, Loader2, AlertTriangle, User, RefreshCw } from "lucide-react";

export default function Feedback() {
  const [selectedProductId, setSelectedProductId] = useState<string>("1");

  const { data: products = [] } = useQuery({
    queryKey: ['inventory-list'],
    queryFn: async () => {
      const res = await fetch('http://localhost:8000/api/inventory');
      return res.json();
    }
  });

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['feedback-summary', selectedProductId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/feedback/summary/${selectedProductId}`);
      return res.json();
    }
  });

  const { data: feedbacks = [], isLoading: feedbackLoading } = useQuery({
    queryKey: ['feedback-list', selectedProductId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/feedback/${selectedProductId}`);
      return res.json();
    }
  });

  const { data: insights, isLoading: insightsLoading } = useQuery({
    queryKey: ['feedback-insights', selectedProductId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/feedback/insights/${selectedProductId}`);
      return res.json();
    }
  });

  return (
    <DashboardLayout>
      <motion.div 
        className="max-w-7xl mx-auto space-y-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <div className="flex justify-between items-center bg-card p-4 rounded-lg border shadow-sm">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2 text-foreground">
              <MessageSquare className="h-6 w-6 text-primary" />
              Feedback Intelligence
            </h1>
            <p className="text-sm text-muted-foreground mt-1">AI-driven sentiment analysis and product quality evaluation.</p>
          </div>
          <div className="w-[250px]">
             <Select value={selectedProductId} onValueChange={setSelectedProductId}>
              <SelectTrigger>
                <SelectValue placeholder="Select Product" />
              </SelectTrigger>
              <SelectContent>
                {products.map((p: any) => (
                  <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {summaryLoading ? (
            <div className="flex items-center justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : summary ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardContent className="p-6 flex items-center gap-4">
                  <div className="bg-yellow-500/10 p-3 rounded-full text-yellow-500"><Star className="h-6 w-6" /></div>
                  <div>
                    <p className="text-sm text-muted-foreground">Average Rating</p>
                    <p className="text-2xl font-bold">{summary.avg_rating} / 5.0</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6 flex items-center gap-4">
                  <div className="bg-blue-500/10 p-3 rounded-full text-blue-500"><MessageSquare className="h-6 w-6" /></div>
                  <div>
                    <p className="text-sm text-muted-foreground">Total Reviews</p>
                    <p className="text-2xl font-bold">{summary.total_reviews}</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="md:col-span-2">
                <CardContent className="p-6">
                  <p className="text-sm text-muted-foreground mb-3 font-medium">Sentiment Breakdown</p>
                  <div className="flex items-center w-full h-8 rounded-full overflow-hidden mb-2">
                    {summary.total_reviews > 0 ? (
                      <>
                        <div style={{width: `${(summary.positive / summary.total_reviews) * 100}%`}} className="h-full bg-success transition-all"></div>
                        <div style={{width: `${(summary.neutral / summary.total_reviews) * 100}%`}} className="h-full bg-yellow-400 transition-all"></div>
                        <div style={{width: `${(summary.negative / summary.total_reviews) * 100}%`}} className="h-full bg-destructive transition-all"></div>
                      </>
                    ) : (
                      <div className="w-full h-full bg-muted"></div>
                    )}
                  </div>
                  <div className="flex justify-between text-xs font-semibold px-1">
                     <span className="text-success">{summary.positive} Positive</span>
                     <span className="text-yellow-500">{summary.neutral} Neutral</span>
                     <span className="text-destructive">{summary.negative} Negative</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              <Card className="lg:col-span-1 flex flex-col border-primary/20 bg-primary/5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-primary">
                    <Sparkles className="h-5 w-5" />
                    AI Insights
                  </CardTitle>
                  <CardDescription>Synthesized core product issues.</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col pt-2">
                  {insightsLoading ? (
                    <div className="flex-1 flex flex-col items-center justify-center space-y-4 py-8">
                      <Loader2 className="h-8 w-8 text-primary animate-spin" />
                      <p className="text-sm font-medium animate-pulse text-primary/80">Running AI evaluation...</p>
                    </div>
                  ) : insights ? (
                    <div className="space-y-6 flex-1">
                      <div>
                        {insights.priority === "Critical" || insights.priority === "High" ? (
                          <Badge variant="destructive" className="mb-2 uppercase"><AlertTriangle className="w-3 h-3 mr-1" /> {insights.priority} PRIORITY</Badge>
                        ) : (
                          <Badge className="bg-yellow-500 mb-2 uppercase">{insights.priority} PRIORITY</Badge>
                        )}
                        <h4 className="font-bold text-lg leading-tight mt-1 mb-2">Detected Issue:</h4>
                        <p className="text-sm text-foreground/80 leading-relaxed font-semibold italic">"{insights.issue}"</p>
                      </div>
                      
                      <div className="pt-4 border-t border-primary/10">
                        <h4 className="font-bold text-sm mb-2 text-primary">AI Recommended Action:</h4>
                        <p className="text-sm text-muted-foreground">{insights.recommendation}</p>
                      </div>
                    </div>
                  ) : (
                     <div className="text-sm text-muted-foreground flex items-center p-4">Not enough data to synthesize logic.</div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader className="pb-3 border-b">
                  <CardTitle className="text-lg">Raw Customer Feed</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                   <div className="overflow-y-auto max-h-[500px]">
                      {feedbackLoading ? (
                        <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
                      ) : feedbacks.length > 0 ? (
                         feedbacks.map((f: any) => (
                           <div key={f.id} className="p-4 border-b border-border/50 hover:bg-muted/30 transition-colors">
                              <div className="flex justify-between items-start mb-2">
                                <div className="flex items-center gap-2">
                                  <div className="bg-primary/10 p-1.5 rounded-full"><User className="w-4 h-4 text-primary" /></div>
                                  <span className="font-medium text-sm">{f.customer_id}</span>
                                  <span className="text-xs text-muted-foreground ml-2">{f.created_at}</span>
                                </div>
                                <div className="flex">
                                  {[...Array(5)].map((_, i) => (
                                    <Star key={i} className={`w-4 h-4 ${i < f.rating ? 'fill-yellow-400 text-yellow-400' : 'text-muted'}`} />
                                  ))}
                                </div>
                              </div>
                              <p className="text-sm text-foreground mb-3 pl-10 pr-4">{f.review_text}</p>
                              <div className="flex gap-2 pl-10">
                                <Badge variant="outline" className={f.sentiment === 'positive' ? 'text-success border-success/30 bg-success/10' : f.sentiment === 'negative' ? 'text-destructive border-destructive/30 bg-destructive/10' : 'text-yellow-600 border-yellow-600/30 bg-yellow-600/10'}>
                                  {f.sentiment}
                                </Badge>
                                <Badge variant="secondary" className="capitalize">
                                  {f.category} Note
                                </Badge>
                              </div>
                           </div>
                         ))
                      ) : (
                         <div className="p-8 text-center text-sm text-muted-foreground">No customer feedback reported natively for this target yet.</div>
                      )}
                   </div>
                </CardContent>
              </Card>

            </div>
          </div>
        ) : null}
      </motion.div>
    </DashboardLayout>
  );
}
