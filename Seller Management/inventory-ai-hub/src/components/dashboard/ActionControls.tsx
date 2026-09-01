import { CheckCircle, Edit, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export function ActionControls() {
  const { toast } = useToast();

  const handleAction = (action: string) => {
    toast({
      title: `Order ${action}`,
      description: `The purchase order has been ${action.toLowerCase()}.`,
    });
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="text-base">Actions</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        <Button onClick={() => handleAction("Approved")} className="gap-2">
          <CheckCircle className="h-4 w-4" />
          Approve Order
        </Button>
        <Button variant="outline" onClick={() => handleAction("Modified")} className="gap-2">
          <Edit className="h-4 w-4" />
          Modify
        </Button>
        <Button variant="destructive" onClick={() => handleAction("Cancelled")} className="gap-2">
          <XCircle className="h-4 w-4" />
          Cancel
        </Button>
      </CardContent>
    </Card>
  );
}
