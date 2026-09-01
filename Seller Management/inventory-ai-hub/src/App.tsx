import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import Home from "./pages/Home.tsx";
import NotFound from "./pages/NotFound.tsx";
import Returns from "./pages/Returns.tsx";
import Logistics from "./pages/Logistics.tsx";
import Procurement from "./pages/Procurement.tsx";
import Marketing from "./pages/Marketing.tsx";
import Feedback from "./pages/Feedback.tsx";
import AgentChat from "./pages/AgentChat.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/inventory" element={<Index />} />
          <Route path="/returns" element={<Returns />} />
          <Route path="/logistics" element={<Logistics />} />
          <Route path="/procurement" element={<Procurement />} />
          <Route path="/marketing" element={<Marketing />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/chat" element={<AgentChat />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
