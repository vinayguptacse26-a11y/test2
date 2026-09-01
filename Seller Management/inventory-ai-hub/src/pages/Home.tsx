import { useNavigate } from "react-router-dom";
import { GlobeInteractive } from "@/components/ui/cobe-globe-interactive";
import { TiltCard } from "@/components/ui/tilt-card";
import { Card, CardContent } from "@/components/ui/card";
import { Package, Truck, RotateCcw, MessageSquare, Megaphone, ShoppingCart } from "lucide-react";
import { motion } from "framer-motion";
import { Player } from "@remotion/player";
import { MarkerHighlight } from "@/components/ui/marker-highlight";
import { GradientBackground } from "@/components/ui/gradient-backgrounds";

function MarkerHighlightScene() {
  return (
    <MarkerHighlight
      before="Welcome to "
      highlight="Merchant AI"
      after=""
      markerColor="#818cf8"
      baseColor="#0f172a"
      highlightedTextColor="#ffffff"
      backgroundColor="transparent"
      fontSize={60}
      fontWeight={800}
      speed={1}
    />
  );
}

export default function Home() {
  const navigate = useNavigate();

  const modules = [
    {
      title: "Inventory & Demand",
      description: "AI-driven stock predictions and optimization.",
      icon: <Package className="h-8 w-8 text-indigo-500 mb-4" />,
      url: "/inventory",
      color: "bg-indigo-50"
    },
    {
      title: "Procurement",
      description: "Smart vendor comparisons and automated PO generation.",
      icon: <ShoppingCart className="h-8 w-8 text-emerald-500 mb-4" />,
      url: "/procurement",
      color: "bg-emerald-50"
    },
    {
      title: "Logistics",
      description: "Real-time delivery tracking and carrier analytics.",
      icon: <Truck className="h-8 w-8 text-blue-500 mb-4" />,
      url: "/logistics",
      color: "bg-blue-50"
    },
    {
      title: "Returns",
      description: "Fraud detection and return rate optimization.",
      icon: <RotateCcw className="h-8 w-8 text-rose-500 mb-4" />,
      url: "/returns",
      color: "bg-rose-50"
    },
    {
      title: "Marketing",
      description: "AI Ad Generator and active campaign tracking.",
      icon: <Megaphone className="h-8 w-8 text-purple-500 mb-4" />,
      url: "/marketing",
      color: "bg-purple-50"
    },
    {
      title: "Feedback",
      description: "Automated sentiment analysis for customer reviews.",
      icon: <MessageSquare className="h-8 w-8 text-amber-500 mb-4" />,
      url: "/feedback",
      color: "bg-amber-50"
    }
  ];

  return (
    <div className="min-h-screen w-full relative overflow-x-hidden bg-transparent">
      <GradientBackground />
      <motion.div 
        className="max-w-6xl mx-auto py-8 px-4 space-y-16"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        
        {/* Hero Section */}
        <div className="flex flex-col items-center justify-center space-y-6 text-center">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.8 }}
            className="w-full max-w-[400px] h-[400px] relative flex items-center justify-center"
          >
            {/* Soft background glow for the globe */}
            <div className="absolute inset-0 bg-indigo-500/10 blur-[100px] rounded-full" />
            <GlobeInteractive speed={0.005} />
          </motion.div>
          
          <div className="space-y-4 max-w-2xl z-10">
            <div className="w-full flex justify-center -my-8">
              <Player
                component={MarkerHighlightScene}
                durationInFrames={90}
                fps={30}
                compositionWidth={800}
                compositionHeight={150}
                controls={false}
                autoPlay
                loop
                style={{ width: "100%", maxWidth: "800px", height: "150px" }}
              />
            </div>
            <p className="text-lg text-slate-600 font-medium">
              Your centralized, AI-powered nexus for total retail operations management.
            </p>
          </div>
        </div>

        {/* Modules Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules.map((mod, idx) => (
            <motion.div
              key={mod.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 * idx + 0.4, duration: 0.5 }}
            >
              <TiltCard 
                tiltLimit={10} 
                scale={1.03} 
                spotlight={true} 
                className="h-full rounded-2xl cursor-pointer shadow-sm hover:shadow-md transition-shadow"
              >
                <div onClick={() => navigate(mod.url)} className="h-full">
                  <Card className="h-full border-slate-200/60 bg-white/80 backdrop-blur-sm overflow-hidden flex flex-col justify-between">
                    <CardContent className="p-8">
                      <div className={`inline-flex items-center justify-center p-3 rounded-xl mb-4 ${mod.color}`}>
                        {mod.icon}
                      </div>
                      <h3 className="text-xl font-bold text-slate-800 mb-2">{mod.title}</h3>
                      <p className="text-slate-500 text-sm leading-relaxed">{mod.description}</p>
                    </CardContent>
                  </Card>
                </div>
              </TiltCard>
            </motion.div>
          ))}
        </div>

      </motion.div>
    </div>
  );
}
