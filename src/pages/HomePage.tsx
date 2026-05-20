import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Sparkles,
  Map,
  MessageSquare,
  Settings,
  ArrowRight,
  MapPin,
  Calendar,
  Compass,
} from "lucide-react";
import { useAppStore } from "@/stores/appStore";
import { useAPIConfig } from "@/hooks/usePreferences";

export default function HomePage() {
  const navigate = useNavigate();
  const { itineraries } = useAppStore();
  const { config: llmConfig, loading: configLoading } = useAPIConfig();
  const isConfigured = !!llmConfig?.apiKey;

  const features = [
    {
      icon: <MessageSquare className="h-6 w-6" />,
      title: "AI 智能规划",
      description: "通过自然语言对话，让 AI 为你生成个性化行程",
      action: () => navigate("/chat"),
      actionLabel: "开始对话",
      primary: true,
    },
    {
      icon: <Map className="h-6 w-6" />,
      title: "行程管理",
      description: "查看、编辑和管理你的所有旅行计划",
      action: () => navigate("/itineraries"),
      actionLabel: "查看行程",
      primary: false,
    },
    {
      icon: <Settings className="h-6 w-6" />,
      title: "偏好设置",
      description: "设置你的旅行偏好，获得更精准的推荐",
      action: () => navigate("/preferences"),
      actionLabel: "设置偏好",
      primary: false,
    },
  ];

  if (configLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Hero Section */}
      <div className="text-center space-y-4 py-8">
        <div className="inline-flex items-center justify-center p-3 bg-primary/10 rounded-full mb-4">
          <Compass className="h-8 w-8 text-primary" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight">
          智游规划
        </h1>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          你的个人智能旅游规划助手
          <br />
          <span className="text-base">
            通过 AI 对话，快速生成个性化的旅行方案
          </span>
        </p>
        <div className="flex items-center justify-center gap-4 pt-4">
          <Button
            size="lg"
            onClick={() => navigate("/chat")}
            disabled={!isConfigured}
          >
            <Sparkles className="mr-2 h-5 w-5" />
            {isConfigured ? "开始规划旅程" : "请先配置 API Key"}
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => navigate("/itineraries")}
          >
            <Map className="mr-2 h-5 w-5" />
            查看我的行程
          </Button>
        </div>
        {!isConfigured && (
          <p className="text-sm text-muted-foreground">
            首次使用？请先前往
            <Button
              variant="link"
              className="h-auto p-0"
              onClick={() => navigate("/settings")}
            >
              系统设置
            </Button>
            配置 API Key
          </p>
        )}
      </div>

      <Separator />

      {/* Quick Stats */}
      {itineraries.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-primary/10 rounded-lg">
                  <Map className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">已有行程</p>
                  <p className="text-2xl font-bold">{itineraries.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-green-500/10 rounded-lg">
                  <Calendar className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">即将出发</p>
                  <p className="text-2xl font-bold">
                    {
                      itineraries.filter((i) => i.status === "confirmed")
                        .length
                    }
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-500/10 rounded-lg">
                  <MapPin className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">探索城市</p>
                  <p className="text-2xl font-bold">
                    {new Set(itineraries.map((i) => i.destination)).size}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Features */}
      <div className="grid gap-6 md:grid-cols-3">
        {features.map((feature, index) => (
          <Card
            key={index}
            className={feature.primary ? "border-primary/50" : ""}
          >
            <CardHeader>
              <div className="flex items-center gap-3">
                <div
                  className={`p-2 rounded-lg ${feature.primary ? "bg-primary text-primary-foreground" : "bg-muted"
                    }`}
                >
                  {feature.icon}
                </div>
                <CardTitle className="text-lg">{feature.title}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <CardDescription className="text-base">
                {feature.description}
              </CardDescription>
              <Button
                variant={feature.primary ? "default" : "outline"}
                className="w-full"
                onClick={feature.action}
              >
                {feature.actionLabel}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* How It Works */}
      <Card className="bg-muted/50">
        <CardHeader>
          <CardTitle>如何使用</CardTitle>
          <CardDescription>简单三步，开启智能旅行规划</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">1</Badge>
                <span className="font-medium">配置 API</span>
              </div>
              <p className="text-sm text-muted-foreground">
                在系统设置中配置您的 Kimi API Key
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">2</Badge>
                <span className="font-medium">设置偏好</span>
              </div>
              <p className="text-sm text-muted-foreground">
                设置您的旅行偏好，帮助 AI 了解你的需求
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">3</Badge>
                <span className="font-medium">开始对话</span>
              </div>
              <p className="text-sm text-muted-foreground">
                与 AI 助手对话，获取个性化的行程规划
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tips */}
      <div className="text-center text-sm text-muted-foreground">
        <p>💡 提示：你可以随时在「偏好设置」中更新你的旅行偏好</p>
      </div>
    </div>
  );
}
