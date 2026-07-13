import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Send,
  Bot,
  User,
  Sparkles,
  AlertCircle,
  Lightbulb,
  Save,
  MapPin,
  History,
  Trash2,
  RotateCcw,
  MessageSquarePlus,
  Mic,
  MicOff,
} from "lucide-react";
import { useAppStore } from "@/stores/appStore";
import { useAPIConfig } from "@/hooks/usePreferences";
import { cn, formatDate } from "@/lib/utils";
import { createAIAgent } from "@/services/agent";
import { ChatSessionService, ItineraryService } from "@/lib/db-services";
import type { ChatSession, ItineraryPlan } from "@/types/database";
import { Toast, useToast } from "@/components/ui/toast";
import { SkyScape } from "@/components/brand/SkyScape";
import { useKeyboard, useMobile } from "@/lib/mobile";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
  plan?: ItineraryPlan;
  savedItineraryId?: number;
}

interface StoredMessage extends Omit<Message, "timestamp"> {
  timestamp: string;
}

interface ChatSessionMetadata {
  title: string;
  updatedAt: string;
  messageCount: number;
  planCount: number;
  unsavedPlanCount: number;
  savedItineraryIds: number[];
}

interface ChatHistoryItem {
  session: ChatSession;
  metadata: ChatSessionMetadata;
}

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const quickPrompts = [
  "帮我规划一次3天的北京之旅",
  "推荐适合亲子游的目的地",
  "预算5000元，想去海边度假",
  "帮我优化已有的行程",
];

const MAX_INPUT_LENGTH = 2000;
const CHAT_SESSION_TYPE = "ai_assistant";

const welcomeMessage = (): Message => ({
  id: "welcome",
  role: "assistant",
  content:
    "你好！我是你的 AI 旅行助手。告诉我你想去哪里、什么时候出发、预算多少，我会为你生成个性化的行程规划。",
  timestamp: new Date(),
});

function serializeMessages(messages: Message[]): string {
  const storedMessages: StoredMessage[] = messages.map((message) => ({
    ...message,
    isStreaming: false,
    timestamp: message.timestamp.toISOString(),
  }));
  return JSON.stringify(storedMessages);
}

function parseStoredMessages(content: string): Message[] {
  try {
    const parsed = JSON.parse(content) as StoredMessage[];
    if (!Array.isArray(parsed)) return [welcomeMessage()];

    return parsed.map((message) => ({
      ...message,
      timestamp: new Date(message.timestamp),
      isStreaming: false,
    }));
  } catch {
    return [welcomeMessage()];
  }
}

function buildSessionMetadata(messages: Message[]): ChatSessionMetadata {
  const userMessages = messages.filter((message) => message.role === "user");
  const planMessages = messages.filter((message) => message.plan);
  const savedItineraryIds = messages
    .map((message) => message.savedItineraryId)
    .filter((id): id is number => typeof id === "number");

  return {
    title: userMessages[0]?.content.slice(0, 40) || "新的 AI 对话",
    updatedAt: new Date().toISOString(),
    messageCount: messages.filter((message) => message.id !== "welcome").length,
    planCount: planMessages.length,
    unsavedPlanCount: planMessages.filter((message) => !message.savedItineraryId).length,
    savedItineraryIds,
  };
}

function parseSessionMetadata(session: ChatSession): ChatSessionMetadata {
  try {
    return {
      ...buildSessionMetadata(parseStoredMessages(session.content)),
      ...JSON.parse(session.metadata || "{}"),
    };
  } catch {
    return buildSessionMetadata(parseStoredMessages(session.content));
  }
}

export default function ChatPage() {
  const { userPreferences, setItineraries } = useAppStore();
  const { config: llmConfig, loading: configLoading } = useAPIConfig();
  const { showToast, currentToasts, removeToast } = useToast();
  const [messages, setMessages] = useState<Message[]>([welcomeMessage()]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechBaseInputRef = useRef("");
  const { isMobile, isTouch } = useMobile();
  const { keyboardOpen, keyboardHeight, viewportHeight } = useKeyboard();

  const isConfigured = !!llmConfig?.apiKey;
  const mobileKeyboardLayout = isMobile && isTouch;
  const compactMobileChat = mobileKeyboardLayout && (keyboardOpen || inputFocused);
  const viewportBaseHeight =
    typeof window === "undefined"
      ? viewportHeight
      : viewportHeight || window.innerHeight;
  const fallbackKeyboardHeight =
    typeof window === "undefined" ? 0 : Math.round(window.innerHeight * 0.45);
  const effectiveKeyboardHeight = mobileKeyboardLayout
    ? keyboardHeight > 150
      ? keyboardHeight
      : inputFocused
        ? fallbackKeyboardHeight
        : 0
    : 0;
  const mobileChatStyle = compactMobileChat && effectiveKeyboardHeight > 0
    ? ({
        height: `${Math.max(viewportBaseHeight - effectiveKeyboardHeight - 8, 320)}px`,
      } as React.CSSProperties)
    : undefined;
  const mobileInputStyle = compactMobileChat
    ? ({
        bottom: `${Math.max(effectiveKeyboardHeight, 0)}px`,
      } as React.CSSProperties)
    : undefined;

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingContent]);

  useEffect(() => {
    loadChatHistory();
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    };
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const loadChatHistory = async () => {
    setHistoryLoading(true);
    try {
      const sessions = await ChatSessionService.getBySessionType(CHAT_SESSION_TYPE, 30);
      setChatHistory(
        sessions.map((session) => ({
          session,
          metadata: parseSessionMetadata(session),
        }))
      );
    } catch (error) {
      console.error("加载对话历史失败:", error);
    } finally {
      setHistoryLoading(false);
    }
  };

  const persistSession = async (nextMessages: Message[], sessionId = currentSessionId) => {
    const content = serializeMessages(nextMessages);
    const metadata = JSON.stringify(buildSessionMetadata(nextMessages));

    if (sessionId) {
      await ChatSessionService.update(sessionId, {
        session_type: CHAT_SESSION_TYPE,
        content,
        metadata,
      });
      await loadChatHistory();
      return sessionId;
    }

    const newSessionId = await ChatSessionService.create({
      session_type: CHAT_SESSION_TYPE,
      content,
      metadata,
    });
    setCurrentSessionId(newSessionId);
    await loadChatHistory();
    return newSessionId;
  };

  const buildMessageHistory = (sourceMessages: Message[]) =>
    sourceMessages
      .filter((message) => message.id !== "welcome" && !message.isStreaming)
      .slice(-8)
      .map((message) => ({
        role: message.role,
        content: message.content,
      }));

  const startNewChat = () => {
    if (isLoading) return;
    setMessages([welcomeMessage()]);
    setCurrentSessionId(null);
    setStreamingContent("");
    setInput("");
    setHistoryOpen(false);
  };

  const restoreSession = (historyItem: ChatHistoryItem) => {
    if (isLoading) return;
    setMessages(parseStoredMessages(historyItem.session.content));
    setCurrentSessionId(historyItem.session.id);
    setStreamingContent("");
    setHistoryOpen(false);
    showToast("已恢复历史对话", "success");
  };

  const deleteSession = async (sessionId: number) => {
    try {
      await ChatSessionService.delete(sessionId);
      if (currentSessionId === sessionId) {
        startNewChat();
      }
      await loadChatHistory();
      showToast("对话历史已删除", "success");
    } catch (error) {
      console.error("删除对话历史失败:", error);
      showToast("删除对话历史失败，请重试", "error");
    }
  };

  const clearAssistantHistory = async () => {
    try {
      await ChatSessionService.clearBySessionType(CHAT_SESSION_TYPE);
      startNewChat();
      await loadChatHistory();
      showToast("AI 助手历史已清空", "success");
    } catch (error) {
      console.error("清空对话历史失败:", error);
      showToast("清空对话历史失败，请重试", "error");
    }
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
    const baseMessages = [...messages, userMessage];

    setInput("");
    setIsLoading(true);
    setStreamingContent("");

    // 创建 AI Agent
    const agent = createAIAgent(llmConfig);

    // 构建上下文（不包含历史消息）
    const context = {
      llmConfig,
      userPreferences,
      messageHistory: buildMessageHistory(messages),
    };

    try {
      // 添加一个临时的AI消息用于显示流式内容
      const assistantMessageId = (Date.now() + 1).toString();
      setMessages([
        ...baseMessages,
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

      const assistantMessage: Message = {
        id: assistantMessageId,
        role: "assistant",
        content: result.message,
        timestamp: new Date(),
        isStreaming: false,
        plan: result.data?.plan,
      };
      const finalMessages = [...baseMessages, assistantMessage];
      setMessages(finalMessages);
      await persistSession(finalMessages);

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

      const finalMessages = [...baseMessages, errorMessage];
      setMessages(finalMessages);
      await persistSession(finalMessages);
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

  const handleInputFocus = () => {
    setInputFocused(true);
    if (!mobileKeyboardLayout) return;

    window.setTimeout(() => {
      textareaRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 80);
  };

  const toggleSpeechInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      showToast("当前环境不支持语音输入，请使用文字输入", "error");
      return;
    }

    try {
      const recognition = new Recognition();
      recognition.lang = "zh-CN";
      recognition.interimResults = true;
      recognition.continuous = false;
      speechBaseInputRef.current = input.trim() ? `${input.trim()} ` : "";

      recognition.onresult = (event: any) => {
        let transcript = "";
        for (let index = event.resultIndex || 0; index < event.results.length; index += 1) {
          transcript += event.results[index][0].transcript;
        }
        setInput(`${speechBaseInputRef.current}${transcript}`.slice(0, MAX_INPUT_LENGTH));
      };

      recognition.onerror = () => {
        setIsListening(false);
        showToast("语音识别失败，请重试或改用文字输入", "error");
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
      textareaRef.current?.focus();
    } catch (error) {
      console.error("Speech recognition start failed:", error);
      setIsListening(false);
      showToast("无法启动语音输入，请检查麦克风权限", "error");
    }
  };

  const saveItinerary = async (plan: ItineraryPlan, messageId: string) => {
    try {
      const itineraryId = await ItineraryService.savePlan(plan);

      // 更新行程列表
      const itineraries = await ItineraryService.getAll();
      setItineraries(itineraries);
      const nextMessages = messages.map((message) =>
        message.id === messageId
          ? { ...message, savedItineraryId: itineraryId }
          : message
      );
      setMessages(nextMessages);
      await persistSession(nextMessages);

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
    <div
      className={cn(
        "animate-fade-in flex min-h-0 flex-col gap-3 lg:gap-5",
        "h-[calc(100dvh-7rem)] lg:h-[calc(100dvh-8rem)]",
        compactMobileChat && "gap-2"
      )}
      style={mobileChatStyle}
    >
      {currentToasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => removeToast(toast.id)}
        />
      ))}
      <div
        className={cn(
          "relative overflow-hidden rounded-[1.5rem] shadow-[0_24px_70px_-44px_rgba(32,104,176,.7)] transition-all lg:rounded-[2rem]",
          compactMobileChat
            ? "min-h-[64px] lg:min-h-[180px]"
            : "min-h-[116px] lg:min-h-[180px]"
        )}
      >
        <SkyScape compact className="sky-scape-fill" />
        <div className="absolute inset-0 bg-gradient-to-r from-white/80 via-white/40 to-transparent" />
        <div
          className={cn(
            "relative z-10 flex items-start justify-between gap-3 p-4 lg:gap-4 lg:p-7",
            compactMobileChat && "items-center py-3"
          )}
        >
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 text-xs font-semibold text-blue-700 backdrop-blur lg:text-sm">
              <Bot className="h-4 w-4" />
              AI 云端规划
            </div>
            <h1
              className={cn(
                "font-bold tracking-tight text-slate-950",
                compactMobileChat ? "mt-1 text-xl" : "mt-3 text-2xl lg:mt-4 lg:text-3xl"
              )}
            >
              AI 旅行助手
            </h1>
            <p className={cn("mt-2 max-w-xl text-slate-600", compactMobileChat && "hidden lg:block")}>
              在蓝天路线图上整理灵感，生成每日节点、交通建议和可保存行程。
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Badge className={isConfigured ? "hidden rounded-full bg-white/75 px-4 py-2 text-blue-700 shadow-sm sm:inline-flex" : ""} variant={isConfigured ? "secondary" : "destructive"}>
              {isConfigured ? "AI 已就绪" : "未配置 API"}
            </Badge>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="rounded-full bg-white/75 px-3 text-blue-700 shadow-sm"
                onClick={() => {
                  setHistoryOpen(true);
                  loadChatHistory();
                }}
              >
                <History className="mr-1 h-4 w-4" />
                <span className="hidden sm:inline">历史记录</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full bg-white/75 px-3"
                onClick={startNewChat}
                disabled={isLoading}
              >
                <MessageSquarePlus className="mr-1 h-4 w-4" />
                <span className="hidden sm:inline">新对话</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {!isConfigured && (
        <Alert variant="warning" className="rounded-3xl bg-white/70 backdrop-blur">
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
      <div
        className={cn(
          "glass-panel min-h-0 flex-1 overflow-y-auto space-y-3 rounded-[1.5rem] p-3 pr-2 overscroll-contain lg:space-y-4 lg:rounded-[2rem] lg:p-5 lg:pr-3",
          compactMobileChat && "pb-24 lg:pb-5"
        )}
      >
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "flex gap-3",
              message.role === "user" ? "justify-end" : "justify-start"
            )}
          >
            {message.role === "assistant" && (
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-400 flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-500/20">
                <Bot className="h-4 w-4 text-white" />
              </div>
            )}
            <div className="flex max-w-[86%] flex-col gap-2 sm:max-w-[80%]">
              <Card
                className={cn(
                  "rounded-3xl border-white/70 shadow-none",
                  message.role === "user"
                    ? "bg-gradient-to-br from-blue-600 to-cyan-500 text-white"
                    : "bg-white/78 backdrop-blur"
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
                    onClick={() => saveItinerary(message.plan!, message.id)}
                    disabled={!!message.savedItineraryId}
                    className="w-fit"
                  >
                    <Save className="h-4 w-4 mr-1" />
                    {message.savedItineraryId ? "已保存" : "保存行程"}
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
              <div className="w-9 h-9 rounded-2xl bg-white/80 flex items-center justify-center flex-shrink-0 shadow-sm">
                <User className="h-4 w-4 text-blue-700" />
              </div>
            )}
          </div>
        ))}

        {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="flex gap-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-400 flex items-center justify-center flex-shrink-0">
              <Bot className="h-4 w-4 text-white" />
            </div>
            <Card className="rounded-3xl bg-white/80">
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
      {messages.length <= 1 && !isLoading && !compactMobileChat && (
        <div className="space-y-2 rounded-2xl bg-white/55 p-3 backdrop-blur lg:rounded-3xl lg:p-4">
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
                className="rounded-full bg-white/70"
              >
                <Sparkles className="h-3 w-3 mr-1" />
                {prompt}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className={cn(
          "glass-panel flex shrink-0 gap-2 rounded-[1.35rem] p-2 lg:rounded-[1.75rem] lg:p-3",
          compactMobileChat &&
            "fixed left-0 right-0 z-[80] mx-auto max-w-7xl rounded-none border-x-0 border-b-0 bg-white/95 px-3 py-2 shadow-[0_-8px_28px_-20px_rgba(15,23,42,.55)] backdrop-blur-xl lg:static lg:left-auto lg:right-auto lg:bottom-auto lg:z-auto lg:rounded-[1.75rem] lg:border lg:bg-white/68 lg:p-3"
        )}
        style={mobileInputStyle}
      >
        <Textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={handleInputFocus}
          onBlur={() => setInputFocused(false)}
          placeholder={
            isConfigured
              ? "输入你的旅行需求，按 Enter 发送..."
              : "请先配置 API Key"
          }
          disabled={!isConfigured || isLoading}
          className={cn(
            "max-h-28 min-h-[48px] resize-none rounded-2xl border-white/70 bg-white/70 lg:min-h-[60px]",
            compactMobileChat && "rounded-xl border-slate-200 bg-white"
          )}
          rows={1}
          maxLength={MAX_INPUT_LENGTH}
        />
        <Button
          type="button"
          variant={isListening ? "default" : "outline"}
          disabled={!isConfigured || isLoading}
          className={cn(
            "rounded-2xl px-3",
            isListening && "bg-red-500 text-white hover:bg-red-600"
          )}
          title={isListening ? "停止语音输入" : "语音输入"}
          aria-label={isListening ? "停止语音输入" : "语音输入"}
          onClick={toggleSpeechInput}
        >
          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </Button>
        <Button
          type="submit"
          disabled={!isConfigured || !input.trim() || isLoading}
          className="sky-button rounded-2xl px-4"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen} className="max-w-3xl">
        <DialogHeader>
          <div>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              AI 对话历史
            </DialogTitle>
            <DialogDescription className="mt-1">
              查看和恢复还没有保存成行程的 AI 规划草稿。
            </DialogDescription>
          </div>
          <DialogClose onClick={() => setHistoryOpen(false)} />
        </DialogHeader>
        <DialogContent className="max-h-[65vh] space-y-3 overflow-y-auto">
          {historyLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              正在加载历史记录...
            </div>
          ) : chatHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
              暂无 AI 对话历史
            </div>
          ) : (
            chatHistory.map((item) => {
              const isCurrent = currentSessionId === item.session.id;
              return (
                <div
                  key={item.session.id}
                  className={cn(
                    "rounded-2xl border bg-white/70 p-4 transition-colors",
                    isCurrent && "border-blue-300 bg-blue-50/70"
                  )}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-semibold">
                          {item.metadata.title}
                        </h3>
                        {item.metadata.unsavedPlanCount > 0 && (
                          <Badge variant="secondary" className="bg-amber-100 text-amber-800">
                            {item.metadata.unsavedPlanCount} 个未保存行程
                          </Badge>
                        )}
                        {isCurrent && (
                          <Badge variant="outline">当前对话</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {formatDate(item.metadata.updatedAt)} · {item.metadata.messageCount} 条消息
                        {item.metadata.planCount > 0 ? ` · ${item.metadata.planCount} 个规划结果` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => restoreSession(item)}
                        disabled={isLoading}
                      >
                        <RotateCcw className="mr-1 h-4 w-4" />
                        恢复
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => deleteSession(item.session.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </DialogContent>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setHistoryOpen(false)}>
            关闭
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={clearAssistantHistory}
            disabled={chatHistory.length === 0}
          >
            清空历史
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
