import { useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Bot, User, Send, Loader2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import ReactMarkdown from "react-markdown";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const AgentChat = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hello! I am your MerchantAI Database Administrator. How can I help you manage or query your Salesforce data today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    
    // We create the new message history locally
    const newMessages: Message[] = [...messages, { role: "user", content: userMessage }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      const res = await fetch("http://localhost:8000/api/agent/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        // We slice(1) to avoid sending the initial hardcoded assistant greeting to the API
        body: JSON.stringify({ messages: newMessages.slice(1) }),
      });

      const data = await res.json();

      if (res.ok && data.response) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.response },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Sorry, I encountered an error. Please try again." },
        ]);
      }
    } catch (error) {
      console.error("Chat error:", error);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Network error connecting to the AI backend." },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">AI Database Agent</h1>
          <p className="text-gray-500 mt-2">Chat with your universal Salesforce CRUD assistant.</p>
        </div>

        <Card className="h-[75vh] flex flex-col shadow-sm border-gray-200">
          <CardContent className="flex-1 overflow-hidden flex flex-col p-0">
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-6">
                {messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-4 ${
                      msg.role === "assistant" ? "flex-row" : "flex-row-reverse"
                    }`}
                  >
                    <div
                      className={`p-2 rounded-full flex-shrink-0 ${
                        msg.role === "assistant"
                          ? "bg-blue-100 text-blue-600"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {msg.role === "assistant" ? <Bot size={20} /> : <User size={20} />}
                    </div>
                    <div
                      className={`px-4 py-3 rounded-2xl max-w-[80%] ${
                        msg.role === "assistant"
                          ? "bg-gray-50 text-gray-800 rounded-tl-none border border-gray-100"
                          : "bg-blue-600 text-white rounded-tr-none shadow-sm"
                      }`}
                    >
                      <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-gray-800 prose-pre:text-gray-100 prose-code:text-blue-500">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex items-start gap-4">
                    <div className="p-2 rounded-full flex-shrink-0 bg-blue-100 text-blue-600">
                      <Bot size={20} />
                    </div>
                    <div className="px-4 py-3 rounded-2xl bg-gray-50 text-gray-800 rounded-tl-none border border-gray-100 flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                      <span className="text-sm text-gray-500">Querying database...</span>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
            <div className="p-4 bg-white border-t border-gray-100">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="flex gap-3"
              >
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask a question or request a database update..."
                  className="flex-1 shadow-sm border-gray-200 focus-visible:ring-blue-500"
                  disabled={isLoading}
                />
                <Button 
                  type="submit" 
                  disabled={!input.trim() || isLoading}
                  className="bg-blue-600 hover:bg-blue-700 shadow-sm px-6"
                >
                  <Send className="h-4 w-4 mr-2" />
                  Send
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AgentChat;
