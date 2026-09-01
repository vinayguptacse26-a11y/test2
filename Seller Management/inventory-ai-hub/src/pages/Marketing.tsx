import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { DashboardLayout } from "@/components/DashboardLayout";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TiltCard } from "@/components/ui/tilt-card";
import { Megaphone, TrendingUp, AlertTriangle, Play, Pause, Edit, Sparkles, Box, CheckCircle2, DollarSign, Users, ImagePlus, Send } from "lucide-react";

export default function Marketing() {
  const [sliderDiscount, setSliderDiscount] = useState([15]);
  const [editingCampaign, setEditingCampaign] = useState<any>(null);
  const [editName, setEditName] = useState("");
  const [editDiscount, setEditDiscount] = useState([15]);

  const [segment, setSegment] = useState("");
  const [offerTitle, setOfferTitle] = useState("");
  const [offerType, setOfferType] = useState("Percentage Discount");
  const [offerValue, setOfferValue] = useState("20");
  const [offerMessage, setOfferMessage] = useState("");
  
  const [imagePrompt, setImagePrompt] = useState("");
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [imageHistory, setImageHistory] = useState<any[]>([]);

  const fetchImageHistory = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/images/history");
      const data = await res.json();
      if (data.status === "success") {
        setImageHistory(data.history);
      }
    } catch (e) {
      toast.error("Failed to fetch image history");
    }
  };

  // Fetch all campaigns
  const { data: campaigns = [], isLoading, refetch } = useQuery({
    queryKey: ['campaigns'],
    queryFn: async () => {
      const res = await fetch('http://localhost:8000/api/campaigns');
      if (!res.ok) throw new Error("Failed to fetch campaigns");
      return res.json();
    }
  });

  // Dynamic AI Simulation query
  const { data: simulation, isLoading: simLoading } = useQuery({
    queryKey: ['campaign-simulate', sliderDiscount[0]],
    queryFn: async () => {
      const res = await fetch('http://localhost:8000/api/campaigns/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ discount_percent: sliderDiscount[0] })
      });
      return res.json();
    }
  });

  const activeCampaigns = Array.isArray(campaigns) ? campaigns.filter((c: any) => c.status === "Active" || c.status === "Ending Soon") : [];
  const pastCampaigns = Array.isArray(campaigns) ? campaigns.filter((c: any) => c.status === "Completed") : [];

  const handleLaunch = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/campaigns/launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ discount_percent: sliderDiscount[0] })
      });
      if (res.ok) {
        toast.success("Campaign Scheduled", {
          description: `AI Suggested Campaign launched at ${sliderDiscount[0]}% discount.`
        });
        refetch();
      }
    } catch (e) {
      toast.error("Failed to launch campaign");
    }
  };

  const handleToggleStatus = async (id: number, currentStatus: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/campaigns/${id}/toggle`, { method: "PUT" });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Campaign ${data.new_status}`, { description: "Campaign status updated successfully." });
        refetch();
      }
    } catch (e) {
      toast.error("Failed to update status");
    }
  };

  const openEditModal = (camp: any) => {
    setEditingCampaign(camp);
    setEditName(camp.name);
    setEditDiscount([camp.discount]);
  };

  const handleEditSubmit = async () => {
    if (!editingCampaign) return;
    try {
      const res = await fetch(`http://localhost:8000/api/campaigns/${editingCampaign.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName, discount: editDiscount[0] })
      });
      if (res.ok) {
        toast.success("Campaign Updated", { description: "Campaign details modified successfully." });
        setEditingCampaign(null);
        refetch();
      }
    } catch (e) {
      toast.error("Failed to update campaign");
    }
  };

  const handleGenerateImage = async () => {
    if (!imagePrompt) {
      toast.error("Missing Prompt", { description: "Please describe the image you want to generate." });
      return;
    }
    setIsGeneratingImage(true);
    try {
      const res = await fetch("http://localhost:8000/api/generate-ad-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          prompt: imagePrompt,
          title: offerTitle,
          offer_type: offerType,
          offer_value: offerValue,
          segment: segment
        })
      });
      const data = await res.json();
      if (data.status === "success") {
        setGeneratedImage(`http://localhost:8000${data.image_url}`);
        toast.success("Image Generated!", { description: data.cached ? "Loaded from local cache." : "Generated fresh from Azure AI." });
      } else {
        toast.error("Generation Failed", { description: data.message });
      }
    } catch (e) {
      toast.error("Network Error", { description: "Failed to connect to the image generation service." });
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleSendOffer = async () => {
    if (!segment) {
      toast.error("Missing Segment", { description: "Please select a target customer segment." });
      return;
    }
    if (!offerTitle || !offerMessage) {
      toast.error("Missing Details", { description: "Please provide a title and message for the offer." });
      return;
    }
    if (!generatedImage) {
      toast.error("Missing Image", { description: "Please generate an ad graphic before dispatching." });
      return;
    }
    
    setIsDispatching(true);
    try {
      const res = await fetch("http://localhost:8000/api/campaigns/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          segment: segment,
          offer_title: offerTitle,
          message: offerMessage,
          image_url: generatedImage
        })
      });
      const data = await res.json();
      if (data.status === "success") {
        toast.success("Offers Dispatched!", { description: `Email sent to configured static address.` });
        setSegment("");
        setOfferTitle("");
        setOfferMessage("");
        setGeneratedImage(null);
        setImagePrompt("");
      } else {
        toast.error("Dispatch Failed", { description: data.message });
      }
    } catch (e) {
      toast.error("Network Error", { description: "Failed to dispatch campaign via email." });
    } finally {
      setIsDispatching(false);
    }
  };

  return (
    <DashboardLayout>
      <motion.div 
        className="max-w-7xl mx-auto space-y-8"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 flex items-center gap-2">
            <Megaphone className="h-7 w-7 text-blue-600" />
            Marketing Campaigns
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Track active campaigns, evaluate historical performance, and leverage AI to launch optimal promotions.
          </p>
        </div>

        {/* 1. Active Campaigns Section */}
        <section>
          <h2 className="text-xl font-semibold mb-4 text-slate-800 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Active Campaigns
          </h2>
          {isLoading ? (
            <p className="text-sm text-slate-500">Loading campaigns...</p>
          ) : activeCampaigns.length === 0 ? (
            <p className="text-sm text-slate-500">No active campaigns.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {activeCampaigns.map((camp: any) => (
                <TiltCard key={camp.id} tiltLimit={8} scale={1.02} spotlight={true} className="rounded-xl h-full w-full">
                  <Card className="h-full shadow-sm border-slate-200 overflow-hidden">
                    <div className={`h-1 w-full ${camp.status === "Active" ? "bg-emerald-500" : "bg-amber-500"}`} />
                    <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">{camp.name}</CardTitle>
                        <CardDescription className="text-xs mt-1">
                          {camp.start_date} to {camp.end_date}
                        </CardDescription>
                      </div>
                      <Badge variant="outline" className={camp.status === "Active" ? "bg-emerald-50 text-emerald-600 border-emerald-200" : "bg-amber-50 text-amber-600 border-amber-200"}>
                        {camp.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2 mb-4">
                      <span className="text-3xl font-black text-blue-600">{camp.discount}%</span>
                      <span className="text-sm font-medium text-slate-500">Off</span>
                    </div>
                    
                    <div className="bg-slate-50 rounded-md p-3 space-y-2 mb-4">
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Revenue Impact</span>
                        <span className="font-semibold text-emerald-600">+₹{camp.revenue_impact?.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Units Sold Gain</span>
                        <span className="font-semibold text-slate-700">+{camp.units_sold}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Profit Impact</span>
                        <span className={`font-semibold ${camp.profit_impact >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                          {camp.profit_impact >= 0 ? "+" : ""}₹{camp.profit_impact?.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1 text-slate-600 hover:text-slate-800" onClick={() => handleToggleStatus(camp.id, camp.status)}>
                        {camp.status === "Paused" ? <Play className="h-4 w-4 mr-1" /> : <Pause className="h-4 w-4 mr-1" />} 
                        {camp.status === "Paused" ? "Resume" : "Pause"}
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1 text-slate-600 hover:text-slate-800" onClick={() => openEditModal(camp)}>
                        <Edit className="h-4 w-4 mr-1" /> Edit
                      </Button>
                    </div>
                  </CardContent>
                </Card>
                </TiltCard>
              ))}
            </div>
          )}
        </section>

        {/* 2. Past Campaign Performance */}
        <section>
          <h2 className="text-xl font-semibold mb-4 text-slate-800">Past Campaign Performance</h2>
          <Card className="shadow-sm border-slate-200">
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="font-semibold">Campaign Name</TableHead>
                    <TableHead className="font-semibold">Discount</TableHead>
                    <TableHead className="font-semibold">Revenue Gain</TableHead>
                    <TableHead className="font-semibold">Profit Impact</TableHead>
                    <TableHead className="font-semibold">Units Sold Increase</TableHead>
                    <TableHead className="font-semibold">Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pastCampaigns.map((camp: any) => (
                    <TableRow key={camp.id}>
                      <TableCell className="font-medium text-slate-700">{camp.name}</TableCell>
                      <TableCell>{camp.discount}%</TableCell>
                      <TableCell className="text-emerald-600 font-medium">+₹{camp.revenue_impact?.toLocaleString()}</TableCell>
                      <TableCell className={camp.profit_impact >= 0 ? "text-emerald-600" : "text-red-500"}>
                        {camp.profit_impact >= 0 ? "+" : ""}₹{camp.profit_impact?.toLocaleString()}
                      </TableCell>
                      <TableCell>+{camp.units_sold}</TableCell>
                      <TableCell>
                        {camp.profit_impact > 0 ? (
                          <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-none">Success</Badge>
                        ) : camp.profit_impact === 0 ? (
                          <Badge className="bg-slate-100 text-slate-700 hover:bg-slate-100 border-none">Neutral</Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-700 hover:bg-red-100 border-none">Loss</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {pastCampaigns.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center py-6">No historical data.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
            
            {/* AI Insight Block */}
            <div className="bg-blue-50/50 p-4 border-t border-slate-100 flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-blue-600 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-blue-900">AI Insight</p>
                <p className="text-sm text-blue-800 mt-1">
                  Historical data indicates that discounts above 15% consistently drive massive revenue spikes but often reduce overall net profit margins. Target 10-15% for optimal equilibrium.
                </p>
              </div>
            </div>
          </Card>
        </section>

        {/* 3. AI Suggested Campaign */}
        <section>
          <h2 className="text-xl font-semibold mb-4 text-slate-800">AI Suggested Campaign</h2>
          <Card className="border-2 border-blue-200 shadow-md bg-white relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4">
               <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-none shadow-none flex items-center gap-1">
                 <Sparkles className="h-3 w-3" /> AI Optimized
               </Badge>
            </div>
            
            <CardHeader>
              <CardTitle className="text-xl text-blue-900">Flash Sale Configuration</CardTitle>
              <CardDescription>
                Simulate elastic demand and launch the most profitable scenario. Recommended duration: 3 Days.
              </CardDescription>
            </CardHeader>
            
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                
                {/* Simulator Controls */}
                <div className="space-y-6">
                  <div>
                    <div className="flex justify-between items-end mb-4">
                      <label className="text-sm font-semibold text-slate-700">Target Discount</label>
                      <span className="text-3xl font-black text-blue-600">{sliderDiscount[0]}%</span>
                    </div>
                    <Slider 
                      defaultValue={[15]} 
                      max={30} 
                      min={5} 
                      step={1}
                      value={sliderDiscount}
                      onValueChange={setSliderDiscount}
                      className="cursor-pointer"
                    />
                    <div className="flex justify-between text-xs text-slate-400 mt-2 font-medium">
                      <span>5% (Conservative)</span>
                      <span>30% (Aggressive)</span>
                    </div>
                  </div>
                  
                  {simulation?.risk_warning && (
                    <div className={`p-3 rounded-md text-sm flex items-start gap-2 ${
                      simulation.risk_warning.includes("CRITICAL") ? "bg-red-50 text-red-700 border border-red-200" :
                      simulation.risk_warning.includes("High discount") ? "bg-amber-50 text-amber-700 border border-amber-200" :
                      "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    }`}>
                      {simulation.risk_warning.includes("CRITICAL") ? <AlertTriangle className="h-4 w-4 mt-0.5" /> : 
                       simulation.risk_warning.includes("High discount") ? <AlertTriangle className="h-4 w-4 mt-0.5" /> :
                       <CheckCircle2 className="h-4 w-4 mt-0.5" />}
                      <span className="font-medium">{simulation.risk_warning}</span>
                    </div>
                  )}

                  <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white shadow-md font-semibold h-11" onClick={handleLaunch}>
                    <Play className="h-4 w-4 mr-2" /> Launch Campaign
                  </Button>
                </div>

                {/* Simulated Impact Metrics */}
                <div className="bg-slate-50 rounded-lg p-6 border border-slate-100 flex flex-col justify-center space-y-6">
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">Expected 30-Day Impact</h3>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="bg-blue-100 p-2 rounded-md"><TrendingUp className="h-5 w-5 text-blue-600" /></div>
                      <span className="font-medium text-slate-700">Revenue Increase</span>
                    </div>
                    <span className="text-xl font-bold text-slate-800">
                      {simLoading ? "..." : `+₹${simulation?.revenue_projection?.toLocaleString(undefined, {maximumFractionDigits: 0})}`}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="bg-emerald-100 p-2 rounded-md"><DollarSign className="h-5 w-5 text-emerald-600" /></div>
                      <span className="font-medium text-slate-700">Profit Impact</span>
                    </div>
                    <span className={`text-xl font-bold ${simulation?.profit_projection >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                      {simLoading ? "..." : `${simulation?.profit_projection >= 0 ? "+" : ""}₹${simulation?.profit_projection?.toLocaleString(undefined, {maximumFractionDigits: 0})}`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="bg-purple-100 p-2 rounded-md"><Box className="h-5 w-5 text-purple-600" /></div>
                      <span className="font-medium text-slate-700">Units Sold Boost</span>
                    </div>
                    <span className="text-xl font-bold text-slate-800">
                      {simLoading ? "..." : `+${simulation?.units_sold}`}
                    </span>
                  </div>

                </div>

              </div>
            </CardContent>
          </Card>
        </section>

        {/* 4. Customer Segmentation & Offers */}
        <section>
          <h2 className="text-xl font-semibold mb-4 text-slate-800 flex items-center gap-2">
            <Users className="h-6 w-6 text-purple-600" />
            Customer Segmentation & Offers
          </h2>
          <Card className="border shadow-sm bg-white overflow-hidden">
            <CardHeader className="bg-slate-50 border-b border-slate-100 pb-4">
              <CardTitle className="text-lg text-slate-800">Targeted Offer Generator</CardTitle>
              <CardDescription>
                Merge similar types of users into a segment, build a custom offer template, and auto-generate an ad graphic via Azure AI.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                
                {/* Left Side: Segment & Template */}
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-700">Target Segment</Label>
                    <Select value={segment} onValueChange={setSegment}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a user segment..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="High-Value VIPs">High-Value VIPs (450 users)</SelectItem>
                        <SelectItem value="At-Risk of Churn">At-Risk of Churn (120 users)</SelectItem>
                        <SelectItem value="Discount Seekers">Discount Seekers (890 users)</SelectItem>
                        <SelectItem value="Cart Abandoners">Cart Abandoners (340 users)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-700">Offer Title</Label>
                    <Input 
                      placeholder="e.g., Exclusive VIP Weekend Pass!" 
                      value={offerTitle}
                      onChange={(e) => setOfferTitle(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-700">Offer Type</Label>
                    <Select value={offerType} onValueChange={(val) => {
                      setOfferType(val);
                      if (val === "Percentage Discount") setOfferValue("20");
                      else if (val === "Flat Amount Off") setOfferValue("500");
                      else setOfferValue("");
                    }}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select offer type..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Percentage Discount">Percentage Discount</SelectItem>
                        <SelectItem value="Flat Amount Off">Flat Amount Off</SelectItem>
                        <SelectItem value="Buy 1 Get 1 Free (BOGO)">Buy 1 Get 1 Free (BOGO)</SelectItem>
                        <SelectItem value="Free Shipping">Free Shipping</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {offerType === "Percentage Discount" && (
                    <div className="space-y-4">
                      <div className="flex justify-between items-end">
                        <Label className="text-sm font-semibold text-slate-700">Discount Percentage</Label>
                        <span className="text-xl font-bold text-purple-600">{offerValue}%</span>
                      </div>
                      <Slider 
                        defaultValue={[20]} 
                        max={50} 
                        min={5} 
                        step={5}
                        value={[parseInt(offerValue) || 20]}
                        onValueChange={(val) => setOfferValue(val[0].toString())}
                        className="cursor-pointer"
                      />
                    </div>
                  )}

                  {offerType === "Flat Amount Off" && (
                    <div className="space-y-2">
                      <Label className="text-sm font-semibold text-slate-700">Amount Off (₹)</Label>
                      <Input 
                        type="number"
                        placeholder="e.g., 500" 
                        value={offerValue}
                        onChange={(e) => setOfferValue(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-700">Custom Message Template</Label>
                    <Textarea 
                      placeholder="Write your personalized message here. Use [Name] for dynamic insertion..." 
                      className="min-h-[120px]"
                      value={offerMessage}
                      onChange={(e) => setOfferMessage(e.target.value)}
                    />
                  </div>
                  
                  <Button 
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white shadow-md font-semibold h-11 disabled:opacity-50" 
                    onClick={handleSendOffer}
                    disabled={isDispatching}
                  >
                    <Send className="h-4 w-4 mr-2" /> {isDispatching ? "Dispatching..." : "Dispatch Offers to Segment"}
                  </Button>
                </div>

                {/* Right Side: AI Image Generator */}
                <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-6 flex flex-col h-full relative group">
                  <Badge className="absolute top-4 right-4 bg-purple-100 text-purple-700 hover:bg-purple-100 border-none">
                    AI Generated
                  </Badge>
                  <div className="flex items-center gap-2 mb-6">
                    <Sparkles className="h-5 w-5 text-purple-600" />
                    <h3 className="font-semibold text-slate-800">AI Image Generation</h3>
                  </div>

                  <div className="flex-1 flex flex-col items-center justify-center text-center border-2 border-dashed border-purple-200 bg-white rounded-lg mb-6 overflow-hidden min-h-[250px]">
                    {generatedImage ? (
                      <img src={generatedImage} alt="Generated Ad" className="w-full h-full object-contain" />
                    ) : (
                      <div className="flex flex-col items-center justify-center space-y-4 py-8">
                        <div className="h-16 w-16 bg-purple-50 rounded-full flex items-center justify-center">
                          <ImagePlus className="h-8 w-8 text-purple-400" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-600">Ad Graphic Preview</p>
                          <p className="text-xs text-slate-400 max-w-[200px] mt-1">Generated images will appear here for review before sending.</p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 mt-auto">
                    <Label className="text-sm font-medium text-slate-700">Image Generation Prompt</Label>
                    <Textarea 
                      placeholder="Describe the exact promotional image you want to generate (e.g., A sleek modern smartphone on a premium dark background with neon purple lighting...)" 
                      className="resize-none h-[80px]"
                      value={imagePrompt}
                      onChange={(e) => setImagePrompt(e.target.value)}
                      disabled={isGeneratingImage}
                    />
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        className="flex-1 border-slate-300 text-slate-700 hover:bg-slate-50" 
                        onClick={() => { setIsGalleryOpen(true); fetchImageHistory(); }}
                      >
                        Recent Graphics
                      </Button>
                      <Button 
                        variant="outline" 
                        className="flex-1 border-purple-200 text-purple-700 hover:bg-purple-50" 
                        onClick={handleGenerateImage}
                        disabled={isGeneratingImage || !imagePrompt}
                      >
                        {isGeneratingImage ? "Generating..." : "Generate AI Graphic"}
                      </Button>
                    </div>
                  </div>
                </div>

              </div>
            </CardContent>
          </Card>
        </section>
      </motion.div>

      <Dialog open={isGalleryOpen} onOpenChange={setIsGalleryOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Recent Graphics Gallery</DialogTitle>
            <DialogDescription>
              Select a previously generated ad graphic to reuse it for your campaign.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 py-4 max-h-[60vh] overflow-y-auto">
            {imageHistory.length === 0 ? (
              <p className="text-slate-500 text-center col-span-full py-8">No cached images found. Generate some first!</p>
            ) : (
              imageHistory.map((item, idx) => (
                <div 
                  key={idx} 
                  className="border rounded-lg overflow-hidden cursor-pointer hover:ring-2 hover:ring-purple-500 transition-all bg-slate-50 relative group"
                  onClick={() => {
                    setGeneratedImage(`http://localhost:8000${item.url}`);
                    setIsGalleryOpen(false);
                    toast.success("Image selected from gallery.");
                  }}
                >
                  <img src={`http://localhost:8000${item.url}`} alt={`Cached Ad ${idx}`} className="w-full h-32 object-contain" />
                  <div className="absolute inset-0 bg-purple-600/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="bg-white text-purple-700 font-semibold px-3 py-1 rounded-full text-xs shadow-sm">Use Image</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingCampaign} onOpenChange={(open) => !open && setEditingCampaign(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Campaign</DialogTitle>
            <DialogDescription>
              Modify the campaign details below. Changes to discount will recalculate AI projections.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="name" className="text-right">Name</Label>
              <Input
                id="name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="discount" className="text-right">Discount</Label>
              <div className="col-span-3 space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-xl font-bold text-blue-600">{editDiscount[0]}%</span>
                </div>
                <Slider 
                  max={30} 
                  min={5} 
                  step={1}
                  value={editDiscount}
                  onValueChange={setEditDiscount}
                  className="cursor-pointer"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingCampaign(null)}>Cancel</Button>
            <Button onClick={handleEditSubmit}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
