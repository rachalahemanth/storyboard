import { Bot } from "lucide-react";

export default function AgentsPage() {
  return (
    <div className="flex-1 flex items-center justify-center text-muted-foreground">
      <div className="text-center">
        <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p className="text-sm">Select an agent to view details</p>
      </div>
    </div>
  );
}
