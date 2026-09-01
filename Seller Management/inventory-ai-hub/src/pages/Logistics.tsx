import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { 
  Truck, Loader2, Box, Clock, DollarSign, Package, AlertTriangle, 
  Lightbulb, BrainCircuit, Activity, ShoppingCart, RefreshCw, BarChart2, Calendar, CheckCircle2, Info, Bell
} from "lucide-react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { toast } from "sonner";

export default function Logistics() {
  const navigate = useNavigate();
  const [selectedProductId, setSelectedProductId] = useState<string>("1");

  const { data: products = [] } = useQuery({
    queryKey: ['inventory-list'],
    queryFn: async () => {
      const res = await fetch('http://localhost:8000/api/inventory');
      return res.json();
    }
  });

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['logistics-summary', selectedProductId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/logistics/summary/${selectedProductId}`);
      return res.json();
    }
  });

  const { data: rawLogistics = [], isLoading: rawLoading } = useQuery({
    queryKey: ['logistics-raw', selectedProductId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/logistics/${selectedProductId}`);
      return res.json();
    }
  });

  const { data: intelligence, isLoading: intelligenceLoading } = useQuery({
    queryKey: ['logistics-intelligence', selectedProductId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/logistics/intelligence/${selectedProductId}`);
      return res.json();
    }
  });

  const { data: consumables = [], isLoading: consumablesLoading } = useQuery({
    queryKey: ['logistics-consumables'],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/logistics/consumables`);
      return res.json();
    }
  });

  const { data: vendors = [], isLoading: vendorsLoading } = useQuery({
    queryKey: ['logistics-vendors', selectedProductId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/logistics/vendors/${selectedProductId}`);
      return res.json();
    }
  });

  const chartData = rawLogistics.map((l: any) => {
    const d = new Date(l.created_at);
    return {
      id: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      delivery: l.delivery_cost,
      return: l.return_cost,
      packaging: l.packaging_cost,
      time: l.processing_time_hours,
    };
  }).reverse();

  const handleAction = (msg: string) => {
    toast.success("Action Triggered", { description: msg });
  };

  const isLoading = summaryLoading || intelligenceLoading || rawLoading || consumablesLoading || vendorsLoading;

  // Calculate Consumable Metrics
  const { total_stock, total_daily_usage, monthly_usage, monthly_spend, stock_coverage_days, low_stock_items, critical_items } = React.useMemo(() => {
    let tStock = 0;
    let tUsage = 0;
    let mSpend = 0;
    let lowCount = 0;
    let critCount = 0;

    consumables.forEach((item: any) => {
      tStock += item.stock;
      tUsage += item.daily_usage || 0;
      mSpend += (item.daily_usage || 0) * item.cost * 30;
      
      const daysLeft = Math.floor(item.stock / (item.daily_usage || 1));
      if (daysLeft < 5) critCount++;
      else if (daysLeft < 15) lowCount++;
    });

    return {
      total_stock: tStock,
      total_daily_usage: tUsage,
      monthly_usage: tUsage * 30,
      monthly_spend: mSpend,
      stock_coverage_days: tUsage > 0 ? Math.floor(tStock / tUsage) : 0,
      low_stock_items: lowCount,
      critical_items: critCount
    };
  }, [consumables]);

  return (
    <DashboardLayout>
      <motion.div 
        className="max-w-7xl mx-auto space-y-8 pb-10"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        
        {/* Header Setup */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2 text-slate-800">
              <Truck className="h-8 w-8 text-blue-600" />
              Logistics Decision System
            </h1>
            <p className="text-sm text-slate-500 mt-1">AI-driven insights and operational control.</p>
          </div>
          <div className="w-[250px]">
             <Select value={selectedProductId} onValueChange={setSelectedProductId}>
              <SelectTrigger className="bg-white border-slate-200">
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

        {isLoading ? (
            <div className="flex items-center justify-center py-20"><Loader2 className="h-10 w-10 animate-spin text-blue-600" /></div>
        ) : (
          <div className="space-y-8 animate-in fade-in duration-700">

            {/* ATTENTION REQUIRED CARD */}
            {(critical_items > 0 || low_stock_items > 0) && (
              <div className="bg-[#fffdf7] border border-amber-100 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="bg-amber-100/60 rounded-full p-2.5">
                    <Bell className="h-6 w-6 text-amber-500" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-800">Attention Required</h3>
                    <p className="text-sm text-slate-600 mt-0.5">
                      {critical_items} {critical_items === 1 ? 'item needs' : 'items need'} reordering and {low_stock_items} {low_stock_items === 1 ? 'item is' : 'items are'} low on stock.
                    </p>
                  </div>
                </div>
                
                {/* RECOMMENDATIONS MODAL */}
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="bg-transparent border-blue-200 text-blue-600 hover:bg-blue-50 h-10 px-5 text-sm font-medium whitespace-nowrap">
                      View Recommendations
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle className="flex items-center gap-2">
                        <BrainCircuit className="h-5 w-5 text-indigo-600" />
                        AI Procurement Recommendations
                      </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-4">
                      {consumables.filter((c: any) => Math.floor(c.stock / (c.daily_usage || 1)) < 15).map((item: any) => {
                        const daysLeft = Math.floor(item.stock / (item.daily_usage || 1));
                        const isCritical = daysLeft < 5;
                        return (
                          <div key={item.id} className={`p-3 rounded-lg border ${isCritical ? 'bg-red-50 border-red-100' : 'bg-amber-50 border-amber-100'}`}>
                            <div className="flex justify-between items-start mb-2">
                              <h4 className={`font-semibold text-sm ${isCritical ? 'text-red-800' : 'text-amber-800'}`}>{isCritical ? 'Urgent Reorder' : 'Monitor Stock'}</h4>
                              <Badge variant={isCritical ? "destructive" : "secondary"} className={isCritical ? "" : "bg-amber-100 text-amber-800"}>{daysLeft} Days Left</Badge>
                            </div>
                            <p className={`text-sm ${isCritical ? 'text-red-700' : 'text-amber-700'}`}>
                              {isCritical 
                                ? `Reorder ${Math.ceil(item.daily_usage * 30)} units of ${item.name} immediately to prevent operational blocking.`
                                : `${item.name} is running low. Consider optimizing usage or preparing a draft PO.`}
                            </p>
                            <Button 
                              className={`w-full mt-3 h-8 text-xs ${isCritical ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-white border-amber-300 text-amber-800 hover:bg-amber-100'}`} 
                              variant={isCritical ? "default" : "outline"}
                              onClick={() => navigate(`/procurement?consumable=${encodeURIComponent(item.name)}&auto_po=true`)}
                            >
                              Execute Reorder Workflow
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            )}
            
            {/* 1. KPI HEADER */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="border-slate-100 shadow-sm">
                <CardContent className="p-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-1">Avg Delivery Cost</p>
                      <h3 className="text-2xl font-bold text-slate-800">₹{summary?.avg_delivery_cost?.toLocaleString() || 0}</h3>
                    </div>
                    <div className="bg-blue-50 p-2 rounded-md"><Truck className="h-4 w-4 text-blue-600" /></div>
                  </div>
                  <div className="mt-4 flex items-center text-xs font-medium text-red-500">
                    ▲ {summary?.delivery_trend}% vs last month
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-100 shadow-sm">
                <CardContent className="p-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-1">Avg Return Cost</p>
                      <h3 className="text-2xl font-bold text-slate-800">₹{summary?.avg_return_cost?.toLocaleString() || 0}</h3>
                    </div>
                    <div className="bg-red-50 p-2 rounded-md"><RefreshCw className="h-4 w-4 text-red-600" /></div>
                  </div>
                  <div className="mt-4 flex items-center text-xs font-medium text-emerald-500">
                    ▼ {Math.abs(summary?.return_trend || 0)}% vs last month
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-100 shadow-sm">
                <CardContent className="p-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-1">Avg Processing</p>
                      <h3 className="text-2xl font-bold text-slate-800">{summary?.avg_processing_time || 0} hrs</h3>
                    </div>
                    <div className="bg-amber-50 p-2 rounded-md"><Clock className="h-4 w-4 text-amber-600" /></div>
                  </div>
                  <div className="mt-4 flex items-center text-xs font-medium text-red-500">
                    ▲ {summary?.processing_trend}% vs last month
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-100 shadow-sm">
                <CardContent className="p-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-1">Total Logistics Cost</p>
                      <h3 className="text-2xl font-bold text-slate-800">₹{summary?.total_logistics_cost?.toLocaleString() || 0}</h3>
                    </div>
                    <div className="bg-emerald-50 p-2 rounded-md"><DollarSign className="h-4 w-4 text-emerald-600" /></div>
                  </div>
                  <div className="mt-4 flex items-center text-xs font-medium text-red-500">
                    ▲ {summary?.total_trend}% vs last month
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* 2. MASTER INSIGHT CARD */}
            <Card className="border-red-200 shadow-md bg-gradient-to-r from-red-50 to-white overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-red-500"></div>
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="bg-red-100 p-3 rounded-full mt-1">
                    <AlertTriangle className="h-6 w-6 text-red-600" />
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="destructive" className="bg-red-500 hover:bg-red-600">CRITICAL ISSUE</Badge>
                      <span className="font-semibold text-lg text-slate-900">{intelligence?.ai_insight?.master_insight?.key_issue || "Analyzing operational data..."}</span>
                    </div>
                    <p className="text-slate-700 text-sm">
                      <span className="font-medium text-red-600">Impact: </span> 
                      {intelligence?.ai_insight?.master_insight?.profit_impact}
                    </p>
                    <p className="text-slate-700 text-sm">
                      <span className="font-medium">Root Cause: </span> 
                      {intelligence?.ai_insight?.master_insight?.root_cause}
                    </p>
                    <div className="pt-2">
                      <Button onClick={() => handleAction(intelligence?.ai_insight?.master_insight?.recommended_action || "Executing Action")} className="bg-red-600 hover:bg-red-700 text-white shadow-sm h-9">
                        Execute: {intelligence?.ai_insight?.master_insight?.recommended_action || "Resolve Issue"}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 3. ANALYTICS SECTION */}
            <div className="grid grid-cols-1 gap-6">
              <Card className="shadow-sm border-slate-100">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold text-slate-800">Logistics Costs Over Time</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="id" tickLine={false} axisLine={false} tick={{fontSize: 12, fill: '#64748b'}} />
                        <YAxis tickFormatter={(val) => `₹${val}`} tickLine={false} axisLine={false} tick={{fontSize: 12, fill: '#64748b'}} />
                        <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                        <Legend wrapperStyle={{fontSize: '12px'}} />
                        <Bar dataKey="delivery" name="Delivery" stackId="a" fill="#3b82f6" radius={[0, 0, 4, 4]} />
                        <Bar dataKey="packaging" name="Packaging" stackId="a" fill="#10b981" />
                        <Bar dataKey="return" name="Returns" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 bg-slate-50 p-3 rounded-md text-sm text-slate-600 flex items-center gap-2 border border-slate-100">
                    <Lightbulb className="h-4 w-4 text-amber-500" />
                    <span>Return cost spikes detected during promotional periods.</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 4. COST INTELLIGENCE PANEL */}
              <Card className="shadow-sm border-slate-100">
                <CardHeader className="pb-2 border-b border-slate-100">
                   <CardTitle className="text-base font-semibold flex items-center gap-2">
                     <DollarSign className="w-5 h-5 text-emerald-600"/> Cost Intelligence
                   </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <p className="text-xs text-slate-500 font-medium">Delivery Cost Total</p>
                      <p className="text-lg font-bold text-slate-800">₹{intelligence?.cost_breakdown?.delivery_total?.toLocaleString() || 0}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <p className="text-xs text-slate-500 font-medium">Packaging Cost Total</p>
                      <p className="text-lg font-bold text-slate-800">₹{intelligence?.cost_breakdown?.packaging_total?.toLocaleString() || 0}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <p className="text-xs text-slate-500 font-medium">Return Cost Total</p>
                      <p className="text-lg font-bold text-red-600">₹{intelligence?.cost_breakdown?.return_total?.toLocaleString() || 0}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <p className="text-xs text-slate-500 font-medium">Avg Cost per Shipment</p>
                      <p className="text-lg font-bold text-blue-600">₹{intelligence?.cost_breakdown?.cost_per_shipment?.toLocaleString() || 0}</p>
                    </div>
                  </div>
                  <div className="bg-blue-50/50 p-3 rounded-md text-sm border-l-2 border-blue-500 font-medium text-slate-700">
                    Insight: {intelligence?.cost_breakdown?.insight || "Analyzing cost distribution..."}
                  </div>
                </CardContent>
              </Card>

              {/* 8. LOGISTICS INTELLIGENCE (AI) */}
              <Card className="shadow-sm border-slate-100">
                <CardHeader className="pb-2 border-b border-slate-100">
                   <CardTitle className="text-base font-semibold flex items-center gap-2">
                     <BrainCircuit className="w-5 h-5 text-indigo-600"/> AI Intelligence
                   </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={`
                      ${intelligence?.ai_insight?.intelligence?.priority === "High" || intelligence?.ai_insight?.intelligence?.priority === "Critical" ? "border-red-500 text-red-600 bg-red-50" : 
                        intelligence?.ai_insight?.intelligence?.priority === "Medium" ? "border-amber-500 text-amber-600 bg-amber-50" : "border-emerald-500 text-emerald-600 bg-emerald-50"}
                    `}>
                      Priority: {intelligence?.ai_insight?.intelligence?.priority || "Medium"}
                    </Badge>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Key Finding</p>
                      <p className="text-sm text-slate-800 font-medium mt-1">{intelligence?.ai_insight?.intelligence?.key_finding || "Gathering insights..."}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Secondary Observations</p>
                      <p className="text-sm text-slate-600 mt-1">{intelligence?.ai_insight?.intelligence?.secondary_observations || "-"}</p>
                    </div>
                    <div className="bg-indigo-50/50 p-3 rounded-md text-sm border border-indigo-100">
                      <p className="text-xs font-semibold text-indigo-800 uppercase tracking-wider mb-1">Recommendation</p>
                      <p className="text-indigo-900 font-medium">{intelligence?.ai_insight?.intelligence?.recommendation || "Maintain current operations."}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* 5. PACKAGING & CONSUMABLES (REFACTORED) */}
            <div className="grid grid-cols-1 gap-6">
              
              <div className="space-y-6">
                
                {/* CONSUMABLES TABLE */}
                <Card className="shadow-sm border-slate-100">
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-white">
                        <TableRow className="border-b-slate-100">
                          <TableHead className="py-5 px-6 font-semibold text-slate-500">Item</TableHead>
                          <TableHead className="font-semibold text-slate-500">Current Stock</TableHead>
                          <TableHead className="font-semibold text-slate-500">Daily Usage</TableHead>
                          <TableHead className="font-semibold text-slate-500 flex items-center gap-1.5 py-5">Days Left <Info className="h-3.5 w-3.5 text-slate-400" /></TableHead>
                          <TableHead className="font-semibold text-slate-500">Cost / Unit</TableHead>
                          <TableHead className="font-semibold text-slate-500">Status</TableHead>
                          <TableHead className="text-right px-6 font-semibold text-slate-500">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {consumables.slice(0, 4).map((item: any) => {
                          const daysLeft = Math.floor(item.stock / (item.daily_usage || 1));
                          const isCritical = daysLeft < 5;
                          const isLow = daysLeft >= 5 && daysLeft < 15;
                          
                          const nameParts = item.name.split(' (');
                          const mainName = nameParts[0];
                          const subName = nameParts.length > 1 ? `(${nameParts[1]}` : '';

                          let iconBg = "bg-blue-50";
                          let iconText = "text-blue-500";
                          let Icon = Box;
                          if (mainName.includes("Tape")) {
                            Icon = RefreshCw;
                          } else if (mainName.includes("Bubble")) {
                            Icon = Package;
                          }
                          
                          let badgeBg = "bg-slate-100";
                          let badgeText = "text-slate-600";
                          let dotColor = "bg-slate-400";
                          let statusText = "In Stock";
                          let daysColor = "text-slate-700";
                          
                          if (isCritical) { 
                            badgeBg = "bg-red-50";
                            badgeText = "text-red-600";
                            dotColor = "bg-red-500";
                            statusText = "Reorder Needed";
                            daysColor = "text-red-500";
                          } else if (isLow) { 
                            badgeBg = "bg-amber-50";
                            badgeText = "text-amber-600";
                            dotColor = "bg-amber-500";
                            statusText = "Low Stock";
                            daysColor = "text-amber-500";
                          }
                          
                          return (
                            <TableRow key={item.id} className="border-b-slate-100 border-b last:border-0 hover:bg-slate-50/50">
                              <TableCell className="px-6 py-4">
                                <div className="flex items-center gap-4">
                                  <div className={`h-10 w-10 rounded-full flex items-center justify-center ${iconBg}`}>
                                    <Icon className={`h-5 w-5 ${iconText}`} />
                                  </div>
                                  <div>
                                    <p className="font-medium text-slate-800">{mainName}</p>
                                    {subName && <p className="text-sm text-slate-500">{subName}</p>}
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="font-medium text-slate-700">{item.stock}</TableCell>
                              <TableCell className="text-slate-600">{item.daily_usage}</TableCell>
                              <TableCell className={`font-medium ${daysColor}`}>
                                {daysLeft} days
                              </TableCell>
                              <TableCell className="text-slate-600">₹{item.cost}</TableCell>
                              <TableCell>
                                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${badgeBg} ${badgeText}`}>
                                  <div className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                                  {statusText}
                                </div>
                              </TableCell>
                              <TableCell className="text-right px-6">
                                {(isCritical || isLow || item.status === "Reorder Needed") ? (
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={() => navigate(`/procurement?consumable=${encodeURIComponent(item.name)}&auto_po=true`)} 
                                    className="h-8 text-xs font-medium border-blue-200 text-blue-600 hover:bg-blue-50 hover:text-blue-700 w-[80px]"
                                  >
                                    <ShoppingCart className="h-3.5 w-3.5 mr-1.5" /> Order
                                  </Button>
                                ) : (
                                  <span className="text-slate-400 font-medium px-4">—</span>
                                )}
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>

              </div>
            </div>


          </div>
        )}
      </motion.div>
    </DashboardLayout>
  );
}
