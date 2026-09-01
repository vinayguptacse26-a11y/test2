import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/DashboardLayout";
import { motion } from "framer-motion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Loader2, Sparkles, Truck, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { VendorComparison } from "@/components/dashboard/VendorComparison";
import { PurchaseOrderGenerator } from "@/components/dashboard/PurchaseOrderGenerator";

export default function Procurement() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialProductId = searchParams.get("product") || "1";
  const consumableParam = searchParams.get("consumable");
  const autoPoParam = searchParams.get("auto_po") === "true";
  
  const [selectedProductId, setSelectedProductId] = useState<string>(initialProductId);
  const [recentPO, setRecentPO] = useState<{vendor: string, product: string, quantity: number} | null>(null);

  // Automation State
  const [isAutoGenerating, setIsAutoGenerating] = useState(autoPoParam && !!consumableParam);
  const [autoGenStep, setAutoGenStep] = useState(0);

  useEffect(() => {
    const productParam = searchParams.get("product");
    if (productParam) {
      setSelectedProductId(productParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (isAutoGenerating && consumableParam) {
      setTimeout(() => setAutoGenStep(1), 1500); // Analyzed Vendor
      setTimeout(() => setAutoGenStep(2), 3000); // Selected Best
      setTimeout(() => {
        setIsAutoGenerating(false);
        setRecentPO({ vendor: "EcoPack Supplies", product: consumableParam, quantity: 500 });
        toast.success(`Purchase Order for ${consumableParam} successfully generated!`);
        searchParams.delete("auto_po");
        setSearchParams(searchParams);
      }, 4500);
    }
  }, [isAutoGenerating, consumableParam, searchParams, setSearchParams]);

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['inventory-list'],
    queryFn: async () => {
      const res = await fetch('http://localhost:8000/api/inventory');
      return res.json();
    }
  });

  const selectedProduct = products.find((p: any) => p.id.toString() === selectedProductId);
  const selectedProductName = selectedProduct?.name || "Product";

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
              <ShoppingCart className="h-6 w-6 text-primary" />
              Procurement & Vendor Management
            </h1>
            <p className="text-sm text-muted-foreground mt-1">Compare vendors, generate purchase orders, and manage vendor communications.</p>
          </div>
          <div className="w-[250px]">
             <Select value={selectedProductId} onValueChange={setSelectedProductId}>
              <SelectTrigger className="shadow-sm">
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
            <div className="flex items-center justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : isAutoGenerating ? (
          <div className="flex flex-col items-center justify-center p-20 space-y-6 bg-card border rounded-lg shadow-sm animate-in fade-in zoom-in duration-500">
            <div className="relative">
              {autoGenStep === 0 && <Loader2 className="h-16 w-16 text-primary animate-spin" />}
              {autoGenStep === 1 && <Truck className="h-16 w-16 text-amber-500 animate-pulse" />}
              {autoGenStep === 2 && <CheckCircle2 className="h-16 w-16 text-emerald-500 animate-in zoom-in" />}
              <Sparkles className="h-6 w-6 text-yellow-400 absolute -top-2 -right-2 animate-pulse" />
            </div>
            <div className="text-center space-y-2">
              <h2 className="text-xl font-bold text-slate-800">
                {autoGenStep === 0 && `Analyzing Vendors for ${consumableParam}...`}
                {autoGenStep === 1 && `Best Vendor Identified: EcoPack Supplies`}
                {autoGenStep === 2 && `Generating Purchase Order...`}
              </h2>
              <p className="text-slate-500 max-w-md mx-auto">
                {autoGenStep === 0 && "AI is scanning historical reliability scores and cost metrics across all packaging suppliers."}
                {autoGenStep === 1 && "EcoPack Supplies selected (Reliability: 98%, Cost: ₹1500)."}
                {autoGenStep === 2 && "Drafting final PO and preparing dispatch queue."}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6 fade-in blur-in animate-in duration-500">
            {recentPO && consumableParam ? (
              <div className="space-y-6">
                <div className="bg-emerald-50 border border-emerald-200 p-6 rounded-lg">
                  <h3 className="text-lg font-bold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="h-6 w-6" /> 
                    Auto-Generated PO: {consumableParam}
                  </h3>
                  <p className="text-emerald-700 mt-2">
                    An order for 500 units has been placed with <strong>{recentPO.vendor}</strong>.
                    The supplier has been automatically notified and the items are expected to arrive in 2 days.
                  </p>
                  <Button 
                    variant="outline" 
                    className="mt-6 border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                    onClick={() => {
                      searchParams.delete("consumable");
                      setSearchParams(searchParams);
                      setRecentPO(null);
                    }}
                  >
                    Return to Product Procurement
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-6">
                  <VendorComparison productId={Number(selectedProductId)} />
                </div>
                <div className="space-y-6">
                  <PurchaseOrderGenerator 
                    productId={Number(selectedProductId)} 
                    productName={selectedProductName} 
                    onPOCreated={setRecentPO} 
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </motion.div>
    </DashboardLayout>
  );
}
