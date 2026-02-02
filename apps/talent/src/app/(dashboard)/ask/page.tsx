"use client";

import { useChat } from "@ai-sdk/react";
import type { UIMessage, TextUIPart, ReasoningUIPart } from "ai";
import { DefaultChatTransport } from "ai";
import { Bot, Sparkles, User, Wrench, ChevronDown, Loader2, Plus } from "lucide-react";
import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@repo/ui/components/ui/collapsible";
import { Button } from "@repo/ui/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@repo/ui/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@repo/ui/components/ai-elements/message";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  type PromptInputMessage,
} from "@repo/ui/components/ai-elements/prompt-input";
import { SpeechInput } from "@repo/ui/components/ai-elements/speech-input";
import { Suggestion, Suggestions } from "@repo/ui/components/ai-elements/suggestion";

const suggestions = [
  "Find candidates with React experience",
  "Show open engineering positions",
  "Who would be a good fit for the DevOps role?",
  "What's the pipeline status?",
];

type ToolPart = {
  type: string;
  toolCallId: string;
  state: string;
  input?: unknown;
  output?: unknown;
};

const transport = new DefaultChatTransport({
  api: "/ta/api/ai/command",
});

function getMessageText(message: UIMessage): string {
  if (!message.parts) return "";
  return message.parts
    .filter((part): part is TextUIPart => part.type === "text")
    .map((part) => part.text)
    .join("");
}

function getToolParts(message: UIMessage): ToolPart[] {
  if (!message.parts) return [];
  return message.parts
    .filter((part) => part.type.startsWith("tool-"))
    .map((part) => part as unknown as ToolPart);
}

function getToolNameFromType(type: string): string {
  return type.replace(/^tool-/, "");
}

function formatToolName(name: string): string {
  return name.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
}

function ToolCard({ tool }: { tool: ToolPart }) {
  const [isOpen, setIsOpen] = useState(false);
  const toolName = formatToolName(getToolNameFromType(tool.type));
  const isComplete = tool.state === "output-available";

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors group">
        <Wrench className={`h-3 w-3 ${
          isComplete ? "text-muted-foreground" : "text-amber-500 animate-pulse"
        }`} />
        <span>{toolName}{!isComplete && "..."}</span>
        <ChevronDown className={`h-3 w-3 opacity-0 group-hover:opacity-100 transition-all ${
          isOpen ? "rotate-180" : ""
        }`} />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2 ml-4 pl-2 border-l border-muted text-xs space-y-2">
          {tool.input !== undefined && (
            <div>
              <p className="text-muted-foreground mb-0.5">Input</p>
              <pre className="text-muted-foreground/80 overflow-x-auto">
                {JSON.stringify(tool.input, null, 2)}
              </pre>
            </div>
          )}
          {tool.output !== undefined && (
            <div>
              <p className="text-muted-foreground mb-0.5">Output</p>
              <div className="max-h-32 overflow-y-auto">
                <pre className="text-muted-foreground/80 overflow-x-auto whitespace-pre-wrap break-words">
                  {JSON.stringify(tool.output, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function AskPageContent() {
  const [input, setInput] = useState("");
  const [chatId, setChatId] = useState(() => crypto.randomUUID());
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQueryHandled = useRef(false);

  const { messages, setMessages, sendMessage, status, stop } = useChat({
    id: chatId,
    transport,
  });

  // Handle query parameter from command palette
  useEffect(() => {
    const query = searchParams.get("q");
    if (query && !initialQueryHandled.current && messages.length === 0) {
      initialQueryHandled.current = true;
      // Clear the URL parameter
      router.replace("/ask", { scroll: false });
      // Send the message
      sendMessage({ text: query });
    }
  }, [searchParams, messages.length, sendMessage, router]);

  const handleNewConversation = () => {
    setMessages([]);
    setInput("");
    setChatId(crypto.randomUUID());
    initialQueryHandled.current = false;
  };

  const handleSubmit = (message: PromptInputMessage) => {
    if (!message.text?.trim()) return;
    sendMessage({ text: message.text });
    setInput("");
  };

  const handleSuggestionClick = (suggestion: string) => {
    sendMessage({ text: suggestion });
  };

  const handleTranscription = (text: string) => {
    setInput((prev) => (prev ? `${prev} ${text}` : text));
  };

  const isStreaming = status === "streaming";
  const lastMessage = messages[messages.length - 1];
  const isLastMessageFromAssistant =
    messages.length > 0 && lastMessage?.role === "assistant";

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" />
          <h1 className="text-base font-semibold">Ask AI</h1>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleNewConversation}
          className="h-9"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          New Chat
        </Button>
      </div>

      <Conversation>
        <ConversationContent className="gap-3 p-3">
          {messages.length === 0 ? (
            <ConversationEmptyState
              icon={
                <div className="h-16 w-16 rounded-2xl gradient-teal-blue flex items-center justify-center mx-auto">
                  <Sparkles className="h-8 w-8 text-white" />
                </div>
              }
              title="What would you like to know?"
              description="Ask about candidates, jobs, hiring metrics, or get help with recruiting tasks"
            />
          ) : (
            messages.map((message, index) => {
              const isLast = index === messages.length - 1;
              const toolParts = getToolParts(message);
              const textContent = getMessageText(message);

              return (
                <div key={message.id} className="flex gap-3">
                  <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                    {message.role === "user" ? (
                      <User className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Bot className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2 pt-1">
                    {message.role === "user" ? (
                      <p className="text-sm">{textContent}</p>
                    ) : (
                      <>
                        {toolParts.map((tool) => (
                          <ToolCard key={tool.toolCallId} tool={tool} />
                        ))}

                        {textContent && (
                          <MessageResponse className="text-sm">{textContent}</MessageResponse>
                        )}

                        {isLast && isStreaming && !textContent && toolParts.length === 0 && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span className="text-sm">Thinking...</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {isStreaming && !isLastMessageFromAssistant && (
            <div className="flex gap-3">
              <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                <Bot className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="flex items-center gap-2 text-muted-foreground pt-1">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm">Thinking...</span>
              </div>
            </div>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="border-t shrink-0">
        <div className="p-3 space-y-3">
          <Suggestions>
            {suggestions.map((suggestion) => (
              <Suggestion
                key={suggestion}
                onClick={() => handleSuggestionClick(suggestion)}
                suggestion={suggestion}
              />
            ))}
          </Suggestions>

          <PromptInput onSubmit={handleSubmit}>
            <PromptInputBody>
              <PromptInputTextarea
                onChange={(e) => setInput(e.target.value)}
                value={input}
                placeholder="Ask about candidates, jobs, or hiring..."
              />
            </PromptInputBody>
            <PromptInputFooter>
              <PromptInputTools>
                <SpeechInput
                  size="icon"
                  variant="ghost"
                  onTranscriptionChange={handleTranscription}
                />
              </PromptInputTools>
              <PromptInputSubmit
                disabled={!input.trim()}
                status={status}
                onStop={stop}
              />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </div>
    </div>
  );
}

export default function AskPage() {
  return (
    <Suspense fallback={<div className="flex h-full items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}>
      <AskPageContent />
    </Suspense>
  );
}
