import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShoppingCart, Loader2, Sparkles, Mail, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const PRODUCT_VARIANTS: Record<string, {name: string, options: string[]}[]> = {
  "Chair": [
    { name: "Color", options: ["Black", "Grey", "Blue", "Red"] },
    { name: "Material", options: ["Mesh", "Leather", "Fabric"] },
    { name: "Type", options: ["Ergonomic", "Executive", "Task"] }
  ],
  "Desk": [
    { name: "Color", options: ["Wood", "Black", "White"] },
    { name: "Size", options: ["48 inch", "55 inch", "60 inch"] }
  ],
  "Headphones": [
    { name: "Color", options: ["Black", "White", "Silver"] },
    { name: "Type", options: ["Over-Ear", "On-Ear", "In-Ear"] }
  ],
  "Monitor": [
    { name: "Resolution", options: ["1080p", "1440p", "4K"] },
    { name: "Size", options: ["24 inch", "27 inch", "32 inch"] }
  ],
  "Keyboard": [
    { name: "Switch Type", options: ["Red (Linear)", "Blue (Clicky)", "Brown (Tactile)", "Membrane"] },
    { name: "Layout", options: ["Full Size", "TKL", "60%"] }
  ],
  "Mouse": [
    { name: "Color", options: ["Black", "White"] },
    { name: "Type", options: ["Wireless", "Wired"] }
  ],
  "Default": [
    { name: "Variant", options: ["Standard", "Premium"] },
    { name: "Color", options: ["Black", "White", "Grey"] }
  ]
};

const getVariantsForProduct = (productName: string) => {
  if (!productName) return [];
  const key = Object.keys(PRODUCT_VARIANTS).find(k => productName.toLowerCase().includes(k.toLowerCase()));
  return key ? PRODUCT_VARIANTS[key] : PRODUCT_VARIANTS["Default"];
};

export function PurchaseOrderGenerator({ 
  productId, 
  productName,
  onPOCreated
}: { 
  productId: number, 
  productName: string,
  onPOCreated?: (po: {vendor: string, product: string, quantity: number}) => void
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"order" | "email">("order");
  
  // PO State
  const [quantity, setQuantity] = useState("0");
  const [price, setPrice] = useState("0.00");
  const [vendor, setVendor] = useState("");
  const [selectedProduct, setSelectedProduct] = useState(productName);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generateEmail, setGenerateEmail] = useState(true);
  const total = (parseFloat(quantity || "0") * parseFloat(price || "0")).toFixed(2);

  // Email State
  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [isDrafting, setIsDrafting] = useState(false);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    setSelectedProduct(productName);
    setSelectedVariants({});
  }, [productName]);

  const { data: vendorsList } = useQuery({
    queryKey: ['vendors-all'],
    queryFn: async () => {
      const res = await fetch('http://localhost:8000/api/vendors/all');
      return res.json();
    }
  });

  const { data: recommendations } = useQuery({
    queryKey: ['recommendations', productId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/recommendations?product_id=${productId}`);
      return res.json();
    }
  });

  const { data: vendorComparison } = useQuery({
    queryKey: ['vendors', productId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:8000/api/vendors?product_id=${productId}`);
      return res.json();
    }
  });

  useEffect(() => {
    if (recommendations && recommendations.length > 0) {
      const rec = recommendations[0];
      setQuantity(rec.suggestedReorder > 0 ? rec.suggestedReorder.toString() : "50");
    }
    
    if (vendorComparison && vendorComparison.vendors && vendorComparison.vendors.length > 0) {
      let bestVendor = [...vendorComparison.vendors].sort((a: any, b: any) => a.price - b.price)[0];
      const aiAnalysis = vendorComparison.ai_analysis;
      
      if (aiAnalysis && typeof aiAnalysis === 'object' && aiAnalysis.recommended_vendor?.name) {
          const recName = aiAnalysis.recommended_vendor.name;
          const found = vendorComparison.vendors.find((v: any) => v.name === recName || v.name.includes(recName) || recName.includes(v.name));
          if (found) bestVendor = found;
      }
      
      setVendor(bestVendor.name);
      setPrice(bestVendor.price.toString());
    }
  }, [recommendations, vendorComparison, productId]);

  const { data: productsList } = useQuery({
    queryKey: ['inventory-all'],
    queryFn: async () => {
      const res = await fetch('http://localhost:8000/api/inventory');
      return res.json();
    }
  });

  const generateDraft = async () => {
    setIsDrafting(true);
    const variantString = Object.entries(selectedVariants).filter(([_, v]) => v).map(([k, v]) => `${k}: ${v}`).join(", ");
    const fullProductName = variantString ? `${selectedProduct} (${variantString})` : selectedProduct;
    try {
      const res = await fetch('http://localhost:8000/api/draft-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_name: fullProductName,
          quantity: parseInt(quantity),
          vendor_name: vendor
        })
      });
      const data = await res.json();
      setSubject(data.subject);
      setBody(data.body);
    } catch (err) {
      toast.error('Failed to generate email draft.');
    } finally {
      setIsDrafting(false);
    }
  };

  const confirmOrder = async () => {
    if (!vendor) {
      toast.error("Please select a vendor.");
      return;
    }
    const variantsList = getVariantsForProduct(selectedProduct);
    for (const v of variantsList) {
      if (!selectedVariants[v.name]) {
        toast.error(`Please select a ${v.name}.`);
        return;
      }
    }

    setIsSubmitting(true);
    const variantString = Object.entries(selectedVariants).filter(([_, v]) => v).map(([k, v]) => `${k}: ${v}`).join(", ");
    const fullProductName = variantString ? `${selectedProduct} (${variantString})` : selectedProduct;

    try {
      await fetch('http://localhost:8000/api/purchase-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vendor, product: fullProductName, quantity: parseInt(quantity), price: parseFloat(price) })
      });
      toast.success('Order Confirmed successfully!');
      if (onPOCreated) {
        onPOCreated({ vendor, product: fullProductName, quantity: parseInt(quantity) });
      }

      if (generateEmail) {
        setView("email");
        setToEmail("vendor@example.com"); // Placeholder
        await generateDraft();
      } else {
        setOpen(false); // Close dialog
      }

    } catch (e) {
      toast.error('Failed to confirm order');
    } finally {
      setIsSubmitting(false);
    }
  };

  const sendEmail = async () => {
    if (!toEmail) {
      toast.error("Please provide a recipient email address.");
      return;
    }
    setIsSending(true);
    try {
      const res = await fetch('http://localhost:8000/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toEmail,
          subject: subject,
          body: body
        })
      });
      const data = await res.json();
      if (data.status === "success") {
        toast.success("Email successfully sent!");
        setOpen(false); // Close dialog
        setTimeout(() => setView("order"), 500); // Reset view for next time
      } else {
        toast.error("Failed to send email. Ensure backend SMTP is configured.");
      }
    } catch (err) {
      toast.error("Failed to send email. Check network connection.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <ShoppingCart className="h-5 w-5 text-primary" />
          Purchase Order Generator
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Dialog open={open} onOpenChange={(val) => {
          setOpen(val);
          if (!val) setTimeout(() => setView("order"), 500);
        }}>
          <DialogTrigger asChild>
            <Button className="w-full">Generate Purchase Order</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            {view === "order" ? (
              <>
                <DialogHeader>
                  <DialogTitle>New Purchase Order</DialogTitle>
                </DialogHeader>
                <div className="text-xs text-primary flex items-center gap-1 bg-primary/10 p-2 rounded-md">
                  <Sparkles className="h-3 w-3" /> Auto-filled based on AI recommendations and best vendor price.
                </div>
                <div className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label>Vendor</Label>
                    <Select value={vendor} onValueChange={setVendor}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select Vendor" />
                      </SelectTrigger>
                      <SelectContent>
                        {vendorsList?.map((v: any) => (
                          <SelectItem key={v.id} value={v.name}>{v.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Product</Label>
                    <Select value={selectedProduct} onValueChange={(val) => {
                      setSelectedProduct(val);
                      setSelectedVariants({});
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select Product" />
                      </SelectTrigger>
                      <SelectContent>
                        {productsList?.map((p: any) => (
                          <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {getVariantsForProduct(selectedProduct).length > 0 && (
                    <div className="grid grid-cols-2 gap-3">
                      {getVariantsForProduct(selectedProduct).map((v) => (
                        <div key={v.name} className="space-y-2">
                          <Label>{v.name}</Label>
                          <Select 
                            value={selectedVariants[v.name] || ""} 
                            onValueChange={(val) => setSelectedVariants({...selectedVariants, [v.name]: val})}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder={`Select ${v.name}`} />
                            </SelectTrigger>
                            <SelectContent>
                              {v.options.map(opt => (
                                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Quantity</Label>
                      <Input type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Price per Unit (₹)</Label>
                      <Input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted p-3 flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Total Cost</span>
                    <span className="text-lg font-bold">₹{total}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox id="generateEmail" checked={generateEmail} onCheckedChange={(c) => setGenerateEmail(!!c)} />
                    <Label htmlFor="generateEmail" className="text-sm font-medium leading-none cursor-pointer">
                      Auto-generate vendor email draft after confirming
                    </Label>
                  </div>
                  <Button className="w-full" onClick={confirmOrder} disabled={isSubmitting}>
                    {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...</> : "Confirm Order"}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2"><Mail className="h-5 w-5" /> Review Vendor Email</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 pt-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">To</Label>
                    <Input value={toEmail} onChange={(e) => setToEmail(e.target.value)} placeholder="vendor@example.com" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Subject</Label>
                    <Input value={subject} onChange={(e) => setSubject(e.target.value)} disabled={isDrafting} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Body</Label>
                    <Textarea
                      rows={8}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      className="text-sm border-primary/20 bg-muted/20"
                      disabled={isDrafting}
                    />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button onClick={sendEmail} className="flex-1 font-bold shadow-md" disabled={isSending || isDrafting}>
                      {isSending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                      Send Email
                    </Button>
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
