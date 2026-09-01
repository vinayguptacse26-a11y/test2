import { useState, useEffect, useRef } from "react";
import { Mail, Loader2, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const defaultSubject = "";
const defaultBody = "";

export function EmailDraftGenerator({ 
  productId, 
  productName,
  recentPO
}: { 
  productId: number, 
  productName: string,
  recentPO?: {vendor: string, product: string, quantity: number} | null
}) {
  const [showDraft, setShowDraft] = useState(false);
  const [isDrafting, setIsDrafting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const [toEmail, setToEmail] = useState("");

  const prevPoRef = useRef(recentPO);

  useEffect(() => {
    if (recentPO && recentPO !== prevPoRef.current) {
      prevPoRef.current = recentPO;
      generateDraft(recentPO);
    }
  }, [recentPO]);

  const generateDraft = async (overridePO?: {vendor: string, product: string, quantity: number}) => {
    setIsDrafting(true);
    try {
      const res = await fetch('http://localhost:8000/api/draft-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_name: overridePO?.product || productName,
          quantity: overridePO?.quantity || 200,
          vendor_name: overridePO?.vendor || 'TechSupply Co.'
        })
      });
      const data = await res.json();
      setSubject(data.subject);
      setBody(data.body);
      setShowDraft(true);
    } catch (err) {
      console.error(err);
      setSubject("Error generating draft");
      setBody("Could not contact the backend.");
      setShowDraft(true);
    } finally {
      setIsDrafting(false);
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
        setShowDraft(false); // Reset to allow drafting another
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
          <Mail className="h-5 w-5 text-primary" />
          Email Draft Generator
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!showDraft ? (
          <Button onClick={() => generateDraft()} className="w-full" disabled={isDrafting}>
            {isDrafting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating via Agent...</> : "Generate Email to Vendor"}
          </Button>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
               <Badge className="bg-primary/10 text-primary border-primary/20" variant="outline">
                 AI Generated Draft
               </Badge>
               <Button variant="ghost" size="sm" onClick={() => setShowDraft(false)} className="text-xs h-6">Discard</Button>
            </div>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">To (Email)</Label>
                <Input value={toEmail} onChange={(e) => setToEmail(e.target.value)} placeholder="vendor@example.com" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Subject</Label>
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Body</Label>
                <Textarea
                  rows={8}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="text-sm border-primary/20 bg-muted/20"
                />
              </div>
              <Button onClick={sendEmail} className="w-full font-bold shadow-md" disabled={isSending}>
                {isSending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                Send Live Email
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
