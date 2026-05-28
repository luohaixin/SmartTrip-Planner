import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  Send,
  Bot,
  User,
  Sparkles,
  AlertCircle,
  Lightbulb,
  Save,
  MapPin,
} from "lucide-react";
import { useAppStore } from "@/stores/appStore";
import { useAPIConfig } from "@/hooks/usePreferences";
import { cn } from "@/lib/utils";
import { createAIAgent } from "@/services/agent";
import { ItineraryService } from "@/lib/db-services";
import type { ItineraryPlan } from "@/types/database";
import { Toast, useToast } from "@/components/ui/toast";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
  plan?: ItineraryPlan;
}

const quickPrompts = [
  "帮我规划一次3天的北京之旅",
  "推荐适合亲子游的目的地",
  "预算5000元，想去海边度假",
  "帮我优化已有的行程",
];

const MAX_INPUT_LENGTH = 2000;

export default function ChatPage() {
  const { userPreferences, setItineraries } = useAppStore();
  const { config: llmConfig, loading: configLoading } = useAPIConfig();
  const { showToast, currentToasts, removeToast } = useToast();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "你好！我是你的 AI 旅行助手。告诉我你想去哪里、什么时候出发、预算多少，我会为你生成个性化的行程规划。",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isConfigured = !!llmConfig?.apiKey;

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingContent]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading || !isConfigured || !llmConfig) return;

    if (input.trim().length > MAX_INPUT_LENGTH) {
      showToast(`输入内容过长，请限制在 ${MAX_INPUT_LENGTH} 字以内`, "error");
      return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);
    setStreamingContent("");

    // 创建 AI Agent
    const agent = createAIAgent(llmConfig);

    // 构建上下文（不包含历史消息）
    const context = {
      llmConfig,
      userPreferences,
      messageHistory: [],
    };

    try {
      // 添加一个临时的AI消息用于显示流式内容
      const assistantMessageId = (Date.now() + 1).toString();
      setMessages((prev) => [
        ...prev,
        {
          id: assistantMessageId,
          role: "assistant",
          content: "",
          timestamp: new Date(),
          isStreaming: true,
        },
      ]);

      // 使用流式处理
      let fullContent = "";
      const result = await agent.processStream(
        userMessage.content,
        context,
        (chunk, isThinking) => {
          if (!isThinking) {
            fullContent += chunk;
            setStreamingContent(fullContent);
          }
        }
      );

      // 更新消息状态
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMessageId
            ? {
                ...m,
                content: result.message,
                isStreaming: false,
                plan: result.data?.plan,
              }
            : m
        )
      );

      setStreamingContent("");
    } catch (error) {
      console.error("AI 处理失败:", error);

      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content:
          error instanceof Error
            ? `抱歉，处理失败: ${error.message}`
            : "抱歉，处理失败，请重试",
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleQuickPrompt = (prompt: string) => {
    setInput(prompt);
    textareaRef.current?.focus();
  };

  const saveItinerary = async (plan: ItineraryPlan) => {
    try {
      await ItineraryService.savePlan(plan);

      // 更新行程列表
      const itineraries = await ItineraryService.getAll();
      setItineraries(itineraries);

      showToast(`行程已保存！`, "success");
    } catch (error) {
      console.error("保存行程失败:", error);
      showToast("保存行程失败，请重试", "error");
    }
  };

  if (configLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in h-[calc(100vh-8rem)] flex flex-col">
      {currentToasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => removeToast(toast.id)}
        />
      ))}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Bot className="h-8 w-8" />
            AI 旅行助手
          </h1>
          <p className="text-muted-foreground mt-1">
            与 AI 对话，获取个性化的行程规划建议
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={isConfigured ? "default" : "destructive"}>
            {isConfigured ? "AI 已就绪" : "未配置 API"}
          </Badge>
        </div>
      </div>

      <Separator />

      {!isConfigured && (
        <Alert variant="warning">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            请先前往
            <Button
              variant="link"
              className="h-auto p-0 ml-1"
              onClick={() => (window.location.href = "#/settings")}
            >
              系统设置
            </Button>
            配置 API Key，才能使用 AI 功能
          </AlertDescription>
        </Alert>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-2">
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "flex gap-3",
              message.role === "user" ? "justify-end" : "justify-start"
            )}
          >
            {message.role === "assistant" && (
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                <Bot className="h-4 w-4 text-primary-foreground" />
              </div>
            )}
            <div className="flex flex-col gap-2 max-w-[80%]">
              <Card
                className={cn(
                  message.role === "user" ? "bg-primary text-primary-foreground" : ""
                )}
              >
                <CardContent className="p-3">
                  <div className="whitespace-pre-wrap">
                    {message.isStreaming
                      ? streamingContent || "思考中..."
                      : message.content}
                  </div>
                </CardContent>
              </Card>

              {/* 显示保存行程按钮 */}
              {message.plan && !message.isStreaming && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => saveItinerary(message.plan!)}
                    className="w-fit"
                  >
                    <Save className="h-4 w-4 mr-1" />
                    保存行程
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      (window.location.href = "#/itineraries")
                    }
                    className="w-fit"
                  >
                    <MapPin className="h-4 w-4 mr-1" />
                    查看行程
                  </Button>
                </div>
              )}
            </div>
            {message.role === "user" && (
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                <User className="h-4 w-4" />
              </div>
            )}
          </div>
        ))}

        {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
              <Bot className="h-4 w-4 text-primary-foreground" />
            </div>
            <Card>
              <CardContent className="p-3">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-primary animate-bounce" />
                  <div
                    className="w-2 h-2 rounded-full bg-primary animate-bounce"
                    style={{ animationDelay: "0.1s" }}
                  />
                  <div
                    className="w-2 h-2 rounded-full bg-primary animate-bounce"
                    style={{ animationDelay: "0.2s" }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts */}
      {messages.length <= 1 && !isLoading && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground flex items-center gap-1">
            <Lightbulb className="h-4 w-4" />
            试试这些示例：
          </p>
          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((prompt) => (
              <Button
                key={prompt}
                variant="outline"
                size="sm"
                onClick={() => handleQuickPrompt(prompt)}
              >
                <Sparkles className="h-3 w-3 mr-1" />
                {prompt}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <Textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            isConfigured
              ? "输入你的旅行需求，按 Enter 发送..."
              : "请先配置 API Key"
          }
          disabled={!isConfigured || isLoading}
          className="min-h-[60px] resize-none"
          rows={1}
          maxLength={MAX_INPUT_LENGTH}
        />
        <Button
          type="submit"
          disabled={!isConfigured || !input.trim() || isLoading}
          className="px-4"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
