import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RotateCcw, AlertTriangle, CheckCircle2, Mail, Loader2, ShieldAlert, ShieldX, Search, Calendar, ChevronDown, ChevronRight, ChevronLeft, RefreshCw, IndianRupee, Shield, Sparkles } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { motion, AnimatePresence } from "framer-motion";
export default function Returns() {
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [resolvedActions, setResolvedActions] = useState<Record<number, string>>({});

  const { data: returnsData = [], isLoading } = useQuery({
    queryKey: ['returns'],
    queryFn: async () => {
      const res = await fetch('http://localhost:8000/api/returns');
      if (!res.ok) throw new Error('Failed to fetch returns');
      return res.json();
    }
  });

  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);

  const { data: customerHistory, isLoading: isLoadingCustomer } = useQuery({
    queryKey: ['customerHistory', selectedCustomerId],
    queryFn: async () => {
      if (!selectedCustomerId) return null;
      const res = await fetch(`http://localhost:8000/api/customers/${selectedCustomerId}/history`);
      if (!res.ok) throw new Error('Failed to fetch customer history');
      return res.json();
    },
    enabled: !!selectedCustomerId
  });

  const handleSendVoucher = async (returnId: number) => {
    setSendingId(returnId);
    try {
      const res = await fetch('http://localhost:8000/api/send-voucher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ return_id: returnId })
      });
      const data = await res.json();
      if (data.status === "success") {
        toast.success("Voucher Sent", { description: "The agent successfully sent the email." });
        setResolvedActions(prev => ({ ...prev, [returnId]: "Voucher Sent" }));
      } else {
        toast.error("Agent Error", { description: data.message });
      }
    } catch (error) {
      toast.error("Error", { description: "Failed to dispatch agent" });
    } finally {
      setSendingId(null);
    }
  };

  const handleAction = (returnId: number, actionName: string, message: string) => {
    toast.success(actionName, { description: message });
    setResolvedActions(prev => ({ ...prev, [returnId]: actionName }));
  };

  const highRiskCount = returnsData.filter((r: any) => r.fraud_flag === "High").length;
  const medRiskCount = returnsData.filter((r: any) => r.fraud_flag === "Medium").length;
  const suspiciousLoss = returnsData
    .filter((r: any) => r.fraud_flag === "High" || r.fraud_flag === "Medium")
    .reduce((sum: number, r: any) => sum + r.loss_bear, 0);
  
  const totalReturns = returnsData.length;

  const [searchQuery, setSearchQuery] = useState("");
  const [timeFilter, setTimeFilter] = useState("Last 30 Days");
  const [riskFilter, setRiskFilter] = useState("All Risk Levels");
  const [currentPage, setCurrentPage] = useState(1);
  const [autoAcceptMargin, setAutoAcceptMargin] = useState(false);
  const ITEMS_PER_PAGE = 6;

  // Filter Logic
  const filteredData = returnsData.filter((r: any) => {
    const isHigh = r.fraud_flag === "High" || r.fraud_score > 70;
    const isMed = r.fraud_flag === "Medium" || (r.fraud_score >= 40 && r.fraud_score <= 70);
    
    // Search filter
    const matchSearch = 
      r.user_name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      r.product_name.toLowerCase().includes(searchQuery.toLowerCase());

    // Risk filter
    let matchRisk = true;
    if (riskFilter !== "All Risk Levels") {
      if (riskFilter === "Low Risk") matchRisk = !isHigh && !isMed;
      else if (riskFilter === "Medium Risk") matchRisk = !isHigh && isMed;
      else if (riskFilter === "High Risk") matchRisk = isHigh;
    }

    return matchSearch && matchRisk;
  });

  // Pagination Logic
  const totalPages = Math.ceil(filteredData.length / ITEMS_PER_PAGE) || 1;
  const paginatedData = filteredData.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);



  return (
    <DashboardLayout>
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/50 via-white to-emerald-50/50 pointer-events-none -z-10" />
      <motion.div 
        className="max-w-7xl mx-auto space-y-6 relative z-10"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-800">Returns Management</h1>
            <p className="text-muted-foreground mt-1 text-sm">Review returns, detect fraud risk and take appropriate actions.</p>
          </div>
          
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative w-full md:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input 
                type="text" 
                placeholder="Search by customer or product..." 
                className="pl-9 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-1 focus:ring-primary/50"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { title: "Total Returns", value: totalReturns || 28, icon: RefreshCw, color: "text-indigo-600", bg: "bg-indigo-100", border: "border-indigo-100" },
            { title: "High Risk Returns", value: highRiskCount, icon: ShieldAlert, color: "text-rose-600", bg: "bg-rose-100", border: "border-rose-100" },
            { title: "Medium Risk Returns", value: medRiskCount, icon: Shield, color: "text-amber-600", bg: "bg-amber-100", border: "border-amber-100" },
            { title: "Total Loss (Est.)", value: `₹${suspiciousLoss.toLocaleString() || "18,750"}`, icon: IndianRupee, color: "text-emerald-600", bg: "bg-emerald-100", border: "border-emerald-100" }
          ].map((stat, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1, duration: 0.4 }}
            >
              <Card className="shadow-lg shadow-slate-200/40 border-white/60 bg-white/70 backdrop-blur-md hover:bg-white/90 transition-all duration-300">
                <CardContent className="p-5 flex items-center gap-4">
                  <div className={`h-12 w-12 rounded-2xl ${stat.bg} ${stat.border} border flex items-center justify-center flex-shrink-0 shadow-inner`}>
                    <stat.icon className={`h-6 w-6 ${stat.color}`} />
                  </div>
                  <div className="flex flex-col">
                    <p className="text-xs text-slate-500 font-semibold mb-1 uppercase tracking-wider">{stat.title}</p>
                    <h3 className="text-2xl font-bold text-slate-800">{stat.value}</h3>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* AI Action Panel */}
        {highRiskCount > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
            className="rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-600 p-[1px] shadow-lg shadow-indigo-200/50"
          >
            <div className="rounded-xl bg-white/90 backdrop-blur-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center">
                  <Sparkles className="h-5 w-5 text-indigo-600" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    AI Insights & Recommendations
                    <Badge variant="secondary" className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 border-none text-[10px] py-0 h-4">Active</Badge>
                  </h4>
                  <p className="text-sm text-slate-600 mt-0.5">
                    We detected <span className="font-bold text-rose-600">{highRiskCount} high-risk</span> return{highRiskCount > 1 ? 's' : ''} today. It is recommended to review them immediately.
                  </p>
                </div>
              </div>
              {riskFilter === "High Risk" ? (
                <Button onClick={() => { setRiskFilter("All Risk Levels"); setCurrentPage(1); }} variant="outline" className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 w-full md:w-auto shadow-sm">
                  View All Returns
                </Button>
              ) : (
                <Button onClick={() => { setRiskFilter("High Risk"); setCurrentPage(1); }} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-200 w-full md:w-auto">
                  Review High Risk
                </Button>
              )}
            </div>
          </motion.div>
        )}

        <div className="flex justify-end mb-2">
          <div className="flex items-center space-x-2 bg-white px-4 py-2.5 rounded-lg border border-slate-200 shadow-sm">
            <Switch id="auto-accept" checked={autoAcceptMargin} onCheckedChange={setAutoAcceptMargin} />
            <Label htmlFor="auto-accept" className="text-sm font-medium text-slate-700 cursor-pointer">
              Auto-Accept Low Risk Returns (Within Margin)
            </Label>
          </div>
        </div>

        {/* Main Table Card */}
        <Card className="shadow-xl shadow-slate-200/50 border-white/60 bg-white/70 backdrop-blur-xl overflow-hidden">
          {/* Header & Filter */}
          <div className="border-b border-white/40 bg-white/40 px-4 py-3 flex justify-between items-center overflow-x-auto">
            <h2 className="text-lg font-semibold text-slate-800">Return Requests</h2>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 border px-3 py-1.5 rounded-md text-xs bg-white hover:bg-slate-50">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                  <span className="text-slate-600 font-medium">{riskFilter}</span>
                  <ChevronDown className="h-3 w-3 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => { setRiskFilter("All Risk Levels"); setCurrentPage(1); }}>All Risk Levels</DropdownMenuItem>
                <DropdownMenuItem onClick={() => { setRiskFilter("Low Risk"); setCurrentPage(1); }}>Low Risk</DropdownMenuItem>
                <DropdownMenuItem onClick={() => { setRiskFilter("Medium Risk"); setCurrentPage(1); }}>Medium Risk</DropdownMenuItem>
                <DropdownMenuItem onClick={() => { setRiskFilter("High Risk"); setCurrentPage(1); }}>High Risk</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <CardContent className="p-0">
            <TooltipProvider>
              <Table>
                <TableHeader className="bg-white/40">
                  <TableRow className="border-b border-white/40 hover:bg-transparent">
                    <TableHead className="font-semibold text-slate-500 py-4 px-6 h-auto">Customer</TableHead>
                    <TableHead className="font-semibold text-slate-500 py-4 h-auto">Product</TableHead>
                    <TableHead className="font-semibold text-slate-500 py-4 h-auto">Reason</TableHead>
                    <TableHead className="font-semibold text-slate-500 py-4 h-auto">Loss Incurred</TableHead>
                    <TableHead className="font-semibold text-slate-500 py-4 h-auto">Fraud Risk</TableHead>
                    <TableHead className="font-semibold text-slate-500 py-4 h-auto">Status</TableHead>
                    <TableHead className="font-semibold text-slate-500 py-4 h-auto">Action</TableHead>
                    <TableHead className="py-4 w-10"></TableHead>
                  </TableRow>
                </TableHeader>
              <TableBody>
                <AnimatePresence mode="popLayout">
                  {isLoading ? (
                    <TableRow><TableCell colSpan={8} className="text-center py-6 text-muted-foreground">Loading Returns...</TableCell></TableRow>
                  ) : paginatedData.length === 0 ? (
                    <TableRow><TableCell colSpan={8} className="text-center py-12 text-slate-500 font-medium">No returns match your filters.</TableCell></TableRow>
                  ) : paginatedData.map((item: any, index: number) => {
                    const isHighRisk = item.fraud_flag === "High" || item.fraud_score > 70;
                    const isMedRisk = item.fraud_flag === "Medium" || (item.fraud_score >= 40 && item.fraud_score <= 70);
                    const isLowRisk = !isHighRisk && !isMedRisk;
                    const isAutoAccepted = autoAcceptMargin && isLowRisk;
                    
                    const rowBg = isHighRisk ? "bg-rose-50/40 hover:bg-rose-50/80" : (isAutoAccepted ? "bg-indigo-50/30 hover:bg-indigo-50/60" : "bg-transparent hover:bg-white/50");
                    
                    const fraudDotColor = isHighRisk ? "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]" : (isMedRisk ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" : "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]");
                    const fraudText = isHighRisk ? "High" : (isMedRisk ? "Medium" : "Low");

                    const lossPercentage = item.profit > 0 ? (item.loss_bear / item.profit) : 1;
                    const lossPercentDisplay = (lossPercentage * 100).toFixed(1);
                    const isWithinMargin = lossPercentage <= 0.30;

                    const tooltipText = item.profit > 0 
                      ? `Loss (₹${item.loss_bear.toLocaleString()}) is ${lossPercentDisplay}% of Profit (₹${item.profit.toLocaleString()})`
                      : `No profit recorded. Loss is ₹${item.loss_bear.toLocaleString()}.`;

                    let statusBadge;
                    if (isWithinMargin) {
                      statusBadge = (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center rounded-full bg-emerald-100/50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/50 backdrop-blur-sm cursor-help">Within Margin</span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>{tooltipText}</p>
                          </TooltipContent>
                        </Tooltip>
                      );
                    } else {
                      statusBadge = (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center rounded-full bg-rose-100/50 px-2.5 py-1 text-xs font-semibold text-rose-700 border border-rose-200/50 backdrop-blur-sm cursor-help">Exceeds Margin</span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>{tooltipText}</p>
                          </TooltipContent>
                        </Tooltip>
                      );
                    }

                    // Avatar setup
                    const initials = item.user_name.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase();
                    const avatarColors = ["bg-blue-100 text-blue-700", "bg-purple-100 text-purple-700", "bg-pink-100 text-pink-700", "bg-emerald-100 text-emerald-700", "bg-amber-100 text-amber-700"];
                    const avatarColor = avatarColors[item.user_name.length % avatarColors.length];

                    return (
                      <motion.tr 
                        key={item.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2, delay: index * 0.05 }}
                        className={`${rowBg} border-b border-white/40 transition-colors duration-200`}
                      >
                        <TableCell className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <Avatar className={`h-9 w-9 border-2 border-white shadow-sm ${avatarColor}`}>
                              <AvatarFallback className="bg-transparent text-xs font-bold">{initials}</AvatarFallback>
                            </Avatar>
                            <div>
                              <div 
                                className="font-semibold text-slate-800 hover:text-indigo-600 cursor-pointer text-sm transition-colors"
                                onClick={() => setSelectedCustomerId(item.customer_id)}
                              >
                                {item.user_name}
                              </div>
                              <div className="text-[11px] font-medium text-slate-400 mt-0.5 tracking-wider">#ORD-{1000 + item.id}</div>
                            </div>
                          </div>
                        </TableCell>
                      <TableCell className="py-4 text-sm text-slate-600">{item.product_name}</TableCell>
                      <TableCell className="py-4 text-sm text-slate-600">{item.reason}</TableCell>
                      <TableCell className="py-4 text-sm font-medium text-red-500">₹{item.loss_bear.toLocaleString()}</TableCell>
                      <TableCell className="py-4">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5">
                            <span className={`h-1.5 w-1.5 rounded-full ${fraudDotColor}`}></span>
                            <span className="text-sm font-medium text-slate-700">{fraudText}</span>
                          </div>
                          <span className="text-xs text-slate-400 ml-3">({item.fraud_score}/100)</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-4">
                        {statusBadge}
                      </TableCell>
                      <TableCell className="py-4">
                        {isAutoAccepted ? (
                          <span className="text-sm font-medium text-slate-400">Processed</span>
                        ) : isHighRisk ? (
                          <Button 
                            variant="outline" 
                            className="h-8 px-3 text-xs border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={() => toast.info("Escalation Case Created", { description: "Referred to fraud investigation team." })}
                          >
                            Review Required
                          </Button>
                        ) : resolvedActions[item.id] ? (
                          <span className="text-sm font-semibold text-slate-500 bg-slate-50 px-3 py-1.5 rounded-md border border-slate-100 flex items-center gap-2 max-w-fit">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                            {resolvedActions[item.id]}
                          </span>
                        ) : (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="outline" className="h-8 px-3 text-xs border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1">
                                {sendingId === item.id ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                                Take Action <ChevronDown className="h-3 w-3 text-slate-400" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40">
                              <DropdownMenuItem className="cursor-pointer font-medium text-emerald-600 focus:text-emerald-700 focus:bg-emerald-50" onClick={() => handleAction(item.id, "Accepted", `Processed return for ${item.product_name}`)}>
                                <CheckCircle2 className="mr-2 h-4 w-4" /> Accept Return
                              </DropdownMenuItem>
                              <DropdownMenuItem className="cursor-pointer font-medium text-blue-600 focus:text-blue-700 focus:bg-blue-50" onClick={() => handleSendVoucher(item.id)} disabled={sendingId === item.id}>
                                <Mail className="mr-2 h-4 w-4" /> Send Voucher
                              </DropdownMenuItem>
                              <DropdownMenuItem className="cursor-pointer font-medium text-red-600 focus:text-red-700 focus:bg-red-50" onClick={() => handleAction(item.id, "Rejected", "Request has been denied.")}>
                                <ShieldX className="mr-2 h-4 w-4" /> Reject Return
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                      <TableCell className="py-4 w-10 pr-6 text-right">
                        <ChevronRight className="h-4 w-4 text-slate-300 hover:text-slate-500 cursor-pointer ml-auto" />
                      </TableCell>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </TableBody>
            </Table>
          </TooltipProvider>

          {/* Pagination Footer */}
          <div className="border-t border-white/40 bg-white/40 p-4 flex justify-between items-center text-sm">
            <div className="text-slate-500">
              Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredData.length)} of {filteredData.length} returns
            </div>
            <div className="flex items-center gap-1">
              <button 
                className="h-8 w-8 flex items-center justify-center border border-slate-200 rounded-md bg-white hover:bg-slate-50 text-slate-400 disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              
              {Array.from({ length: totalPages }).map((_, i) => (
                <button 
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`h-8 w-8 flex items-center justify-center border rounded-md font-medium ${
                    currentPage === i + 1 
                      ? "border-blue-600 bg-blue-50 text-blue-600" 
                      : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                  }`}
                >
                  {i + 1}
                </button>
              ))}

              <button 
                className="h-8 w-8 flex items-center justify-center border border-slate-200 rounded-md bg-white hover:bg-slate-50 text-slate-400 disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          </CardContent>
        </Card>
      </motion.div>

      <Dialog open={!!selectedCustomerId} onOpenChange={(open) => !open && setSelectedCustomerId(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-2xl">Customer Profile</DialogTitle>
            <DialogDescription>
              Review the complete order and return history for this customer.
            </DialogDescription>
          </DialogHeader>
          
          {isLoadingCustomer ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : customerHistory ? (
            <div className="space-y-6 flex-1 overflow-hidden flex flex-col">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-muted/30 p-4 rounded-lg">
                <div>
                  <p className="text-xs text-muted-foreground uppercase font-semibold">Name</p>
                  <p className="font-medium">{customerHistory.name}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase font-semibold">Email</p>
                  <p className="font-medium">{customerHistory.email}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase font-semibold">Total Orders</p>
                  <p className="font-medium text-primary">{customerHistory.total_orders}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase font-semibold">Total Returns</p>
                  <p className="font-medium text-destructive">{customerHistory.total_returns}</p>
                </div>
              </div>

              <ScrollArea className="flex-1 min-h-[300px]">
                <div className="space-y-6 pr-4">
                  <div>
                    <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
                      <RotateCcw className="h-4 w-4 text-destructive" />
                      Return History
                    </h3>
                    {customerHistory.returns.length > 0 ? (
                      <div className="space-y-3">
                        {customerHistory.returns.map((ret: any) => (
                          <div key={ret.id} className="border p-3 rounded-md bg-destructive/5 flex justify-between items-center">
                            <div>
                              <p className="font-medium text-sm">{ret.product_name}</p>
                              <p className="text-xs text-muted-foreground">Reason: {ret.reason}</p>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              <Badge variant={ret.fraud_flag === "High" ? "destructive" : "outline"} className="text-[10px]">
                                Score: {ret.fraud_score}/100
                              </Badge>
                              <span className="text-[10px] text-muted-foreground">{ret.fraud_flag} Risk</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">No returns found.</p>
                    )}
                  </div>

                  <div>
                    <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-success" />
                      Order History
                    </h3>
                    {customerHistory.orders.length > 0 ? (
                      <div className="space-y-3">
                        {customerHistory.orders.map((ord: any) => (
                          <div key={ord.id} className="border p-3 rounded-md flex justify-between items-center">
                            <div>
                              <p className="font-medium text-sm">{ord.product_name}</p>
                              <p className="text-xs text-muted-foreground">Ordered: {ord.order_date}</p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-xs font-medium">Qty: {ord.quantity}</span>
                              <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                                {ord.status}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">No orders found.</p>
                    )}
                  </div>
                </div>
              </ScrollArea>
            </div>
          ) : (
            <div className="py-8 text-center text-muted-foreground">Failed to load customer profile.</div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
