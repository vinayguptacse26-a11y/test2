import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Filter, Package, ShoppingCart, Loader2, Zap } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import React from "react";
import { InventoryUrgency } from "./InventoryUrgency";
import { DemandForecasting } from "./DemandForecasting";
import { AIRecommendations } from "./AIRecommendations";

// Fetched dynamically now

const statusStyles: Record<string, string> = {
  "In Stock": "bg-success/10 text-success border-success/20",
  "Low Stock": "bg-warning/10 text-warning border-warning/20",
  "Reorder Needed": "bg-destructive/10 text-destructive border-destructive/20",
};

export function InventoryOverview() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isAutoReordering, setIsAutoReordering] = useState(false);
  const [autoReorderEnabled, setAutoReorderEnabled] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState<number | null>(null);
  const navigate = useNavigate();

  const { data: inventoryData = [], isLoading } = useQuery({
    queryKey: ['inventory'],
    queryFn: async () => {
      const res = await fetch('http://localhost:8000/api/inventory');
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    }
  });

  const handleAutoReorderToggle = async (checked: boolean) => {
    setAutoReorderEnabled(checked);
    if (!checked) return; 
    
    const lowStockItems = inventoryData.filter((item: any) => item.status === "Low Stock" || item.status === "Reorder Needed");
    
    if (lowStockItems.length === 0) {
      toast.info("No low stock items to auto-reorder at this time.");
      setAutoReorderEnabled(false);
      return;
    }

    setIsAutoReordering(true);
    toast.info(`Starting auto-reorder process for ${lowStockItems.length} items...`);
    
    try {
      for (const item of lowStockItems) {
        const qty = Math.max(50, Math.round(item.avgSales * 14));
        const price = item.price || 15.0;
        const vendorName = "Express Vendors";

        // Create Purchase Order
        await fetch('http://localhost:8000/api/purchase-orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            vendor: vendorName, 
            product: item.name, 
            quantity: qty, 
            price: price 
          })
        });
        
        // Draft Email
        const draftRes = await fetch('http://localhost:8000/api/draft-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            product_name: item.name,
            quantity: qty,
            vendor_name: vendorName
          })
        });
        const draft = await draftRes.json();
        
        // Send Email
        await fetch('http://localhost:8000/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: "vendor@example.com",
            subject: draft.subject,
            body: draft.body
          })
        });
      }
      
      toast.success(`Successfully auto-reordered and emailed vendors for ${lowStockItems.length} items!`);
    } catch (e) {
      toast.error("Auto-reorder encountered an error while processing.");
    } finally {
      setIsAutoReordering(false);
      setAutoReorderEnabled(false); // Turn off after batch finishes
    }
  };

  const filtered = inventoryData.filter((item: any) => {
    const matchSearch = item.name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || item.status === statusFilter;
    return matchSearch && matchStatus;
  }).sort((a: any, b: any) => {
    const getPriority = (status: string) => {
      if (status === "Reorder Needed") return 1;
      if (status === "Low Stock") return 2;
      if (status === "In Stock") return 3;
      return 4;
    };
    return getPriority(a.status) - getPriority(b.status);
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Package className="h-5 w-5 text-primary" />
          Inventory Overview
        </CardTitle>
        <div className="flex items-center gap-4">
          <div className="flex items-center space-x-2 bg-primary/5 px-3 py-1.5 rounded-lg border border-primary/20">
            {isAutoReordering ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Zap className="h-4 w-4 text-primary" />}
            <Label htmlFor="autoReorder" className="text-sm font-semibold cursor-pointer text-primary">
              Auto Reorder Low Stock
            </Label>
            <Switch 
              id="autoReorder" 
              checked={autoReorderEnabled} 
              onCheckedChange={handleAutoReorderToggle}
              disabled={isAutoReordering}
            />
          </div>
          
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              className="pl-8 w-[200px] h-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px] h-9">
              <Filter className="h-3.5 w-3.5 mr-1" />
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="In Stock">In Stock</SelectItem>
              <SelectItem value="Low Stock">Low Stock</SelectItem>
              <SelectItem value="Reorder Needed">Reorder Needed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product Name</TableHead>
              <TableHead className="text-center">Current Stock</TableHead>
              <TableHead className="text-center">Avg Daily Sales</TableHead>
              <TableHead className="text-center">Days Left</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-4">Loading...</TableCell>
              </TableRow>
            ) : filtered.map((item: any) => (
              <React.Fragment key={item.id}>
                <TableRow
                  onClick={() => setExpandedRowId(expandedRowId === item.id ? null : item.id)}
                  className={`cursor-pointer transition-colors ${
                    expandedRowId === item.id
                      ? "bg-primary/5" 
                      : item.status === "Reorder Needed"
                      ? "bg-destructive/5"
                      : item.status === "Low Stock"
                      ? "bg-warning/5"
                      : ""
                  }`}
                >
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell className="text-center">{item.stock}</TableCell>
                  <TableCell className="text-center">{Math.round(item.avgSales)}/day</TableCell>
                  <TableCell className="text-center font-medium">
                    {item.avgSales > 0 ? Math.round(item.stock / item.avgSales) : "∞"}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className={statusStyles[item.status] || ""}>
                      {item.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {(item.status === "Low Stock" || item.status === "Reorder Needed") && (
                      <Button 
                        size="sm" 
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/procurement?product=${item.id}`);
                        }}
                        className="h-8 gap-1"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" />
                        Order Now
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
                {expandedRowId === item.id && (
                  <TableRow className="bg-muted/10">
                    <TableCell colSpan={6} className="p-0 border-b">
                      <div className="p-6">
                        <div className="flex flex-col space-y-2 mb-6">
                          <h3 className="text-xl font-semibold text-primary">Insights: {item.name}</h3>
                          <p className="text-sm text-muted-foreground">
                            Detailed supply, demand, and market research for this product.
                          </p>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                          <InventoryUrgency productId={item.id} />
                          <DemandForecasting productId={item.id} />
                          <AIRecommendations productId={item.id} />
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
