import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { SkyScape } from "@/components/brand/SkyScape";

export default function HomePage() {
  const navigate = useNavigate();
  const { itineraries } = useAppStore();
  const { config: llmConfig, loading: configLoading } = useAPIConfig();
  const isConfigured = !!llmConfig?.apiKey;
  const confirmedItineraryCount = itineraries.filter((i) => i.status === "confirmed").length;
  const exploredCityCount = new Set(itineraries.map((i) => i.destination).filter(Boolean)).size;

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

  const quickStats = [
    {
      icon: <Map className="h-6 w-6 text-primary" />,
      label: "已有行程",
      value: itineraries.length,
      helper: "查看和管理全部计划",
      iconClassName: "bg-blue-500/10",
      action: () => navigate("/itineraries"),
    },
    {
      icon: <Calendar className="h-6 w-6 text-green-600" />,
      label: "即将出发",
      value: confirmedItineraryCount,
      helper: "查看已确认行程",
      iconClassName: "bg-emerald-500/10",
      action: () => navigate("/itineraries?status=confirmed"),
    },
    {
      icon: <MapPin className="h-6 w-6 text-blue-600" />,
      label: "探索城市",
      value: exploredCityCount,
      helper: "打开地图探索地点",
      iconClassName: "bg-cyan-500/10",
      action: () => navigate("/map?mode=explore"),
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
      <div className="relative overflow-hidden rounded-[2rem] min-h-[360px] shadow-[0_28px_80px_-42px_rgba(32,104,176,.65)]">
        <SkyScape className="sky-scape-fill" />
        <div className="absolute inset-0 bg-gradient-to-r from-white/86 via-white/36 to-white/5" />
        <div className="relative z-10 max-w-3xl px-8 py-10 lg:px-12 lg:py-14">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-2 text-sm font-semibold text-blue-700 shadow-sm backdrop-blur">
            <Compass className="h-4 w-4" />
            蓝天山湖旅行规划
          </div>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-950 lg:text-5xl">
            把灵感变成可执行的旅行计划
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-slate-600">
            像在地图上画一条路线一样，用 AI 串联目的地、天气、预算、交通和每日任务。
          </p>
          <div className="mt-7 flex flex-col gap-3 rounded-3xl bg-white/75 p-3 shadow-[0_18px_50px_-28px_rgba(32,104,176,.72)] backdrop-blur-xl sm:flex-row sm:items-center">
            <div className="flex-1 px-4 py-3 text-left font-semibold text-slate-800">
              帮我规划一次 3 天的北京文化之旅，预算 5000 元
            </div>
            <Button
              size="lg"
              onClick={() => navigate("/chat")}
              disabled={!isConfigured}
              className="sky-button rounded-2xl"
            >
              <Sparkles className="mr-2 h-5 w-5" />
              {isConfigured ? "生成智能行程" : "请先配置 API Key"}
            </Button>
          </div>
          {!isConfigured && (
            <p className="mt-3 text-sm text-slate-600">
              首次使用？请先前往
              <Button
                variant="link"
                className="h-auto p-0 text-blue-700"
                onClick={() => navigate("/settings")}
              >
                系统设置
              </Button>
              配置 API Key
            </p>
          )}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        {quickStats.map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={stat.action}
            className="group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 rounded-3xl"
            aria-label={`${stat.label}：${stat.value}，${stat.helper}`}
          >
            <Card className="sky-card h-full rounded-3xl transition-all duration-200 group-hover:-translate-y-1 group-hover:border-blue-300/80 group-hover:shadow-[0_20px_54px_-34px_rgba(29,102,245,.8)]">
              <CardContent className="p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-2xl ${stat.iconClassName}`}>
                      {stat.icon}
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">{stat.label}</p>
                      <p className="text-2xl font-bold">{stat.value}</p>
                      <p className="mt-1 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                        {stat.helper}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground opacity-0 transition-all group-hover:translate-x-1 group-hover:opacity-100" />
                </div>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>

      {/* Features */}
      <div className="grid gap-6 md:grid-cols-3">
        {features.map((feature, index) => (
          <Card
            key={index}
            className={`sky-card rounded-3xl transition-transform hover:-translate-y-1 ${feature.primary ? "border-blue-300/70" : ""}`}
          >
            <CardHeader>
              <div className="flex items-center gap-3">
                <div
                  className={`p-3 rounded-2xl ${feature.primary ? "bg-gradient-to-br from-blue-600 to-cyan-500 text-white" : "bg-white/70 text-blue-700"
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
                className={`w-full rounded-2xl ${feature.primary ? "sky-button" : "bg-white/60"}`}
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
      <Card className="sky-card rounded-3xl">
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
                在系统设置中配置您的 DeepSeek API Key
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
