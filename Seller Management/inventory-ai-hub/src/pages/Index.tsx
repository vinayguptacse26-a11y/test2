import { DashboardLayout } from "@/components/DashboardLayout";
import { InventoryOverview } from "@/components/dashboard/InventoryOverview";
import { motion } from "framer-motion";

const Index = () => {

  return (
    <DashboardLayout>
      <motion.div 
        className="max-w-7xl mx-auto space-y-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        {/* Health Widget Removed */}
        <InventoryOverview />
      </motion.div>
    </DashboardLayout>
  );
};

export default Index;
