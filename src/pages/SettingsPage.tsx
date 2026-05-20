import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Check, Key, Server, Brain, AlertCircle, Monitor } from "lucide-react";
import { useAPIConfig, useMapConfig } from "@/hooks/usePreferences";

export default function SettingsPage() {
  const { config: savedConfig, loading: configLoading, updateConfig } = useAPIConfig();
  const { config: savedMapConfig, updateConfig: updateMapConfig } = useMapConfig();
  
  console.log('[SettingsPage] savedConfig:', savedConfig, 'loading:', configLoading);
  
  const [formData, setFormData] = useState({
    apiKey: "",
    model: "moonshot-v1-8k",
    baseUrl: "https://api.moonshot.cn",
  });
  
  const [mapFormData, setMapFormData] = useState({
    amapKey: "",
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showMapKey, setShowMapKey] = useState(false);

  // 加载已保存的LLM配置
  useEffect(() => {
    if (savedConfig) {
      setFormData(savedConfig);
    }
  }, [savedConfig]);

  // 加载已保存的地图配置
  useEffect(() => {
    if (savedMapConfig) {
      setMapFormData(savedMapConfig);
    }
  }, [savedMapConfig]);

  const handleMapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      await updateMapConfig(mapFormData);
      setMessage({ type: "success", text: "地图配置已保存成功！" });
    } catch (error) {
      console.error("Failed to save map config:", error);
      setMessage({ type: "error", text: "保存失败，请重试" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);
    
    console.log('[SettingsPage] Saving config:', formData);

    try {
      await updateConfig(formData);
      console.log('[SettingsPage] Config saved successfully');
      setMessage({ type: "success", text: "设置已保存成功！" });
    } catch (error) {
      console.error('[SettingsPage] Failed to save config:', error);
      setMessage({ type: "error", text: "保存失败: " + (error instanceof Error ? error.message : '未知错误') });
    } finally {
      setIsLoading(false);
    }
  };

  const isConfigured = !!formData.apiKey;

  if (configLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">系统设置</h1>
        <p className="text-muted-foreground mt-1">
          配置 AI 服务和其他系统参数
        </p>
      </div>

      <Separator />

      {/* API Status Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5" />
                AI 服务状态
              </CardTitle>
              <CardDescription>检查您的 AI 服务配置状态</CardDescription>
            </div>
            <Badge variant={isConfigured ? "default" : "destructive"}>
              {isConfigured ? "已配置" : "未配置"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className={`h-2 w-2 rounded-full ${isConfigured ? "bg-green-500" : "bg-red-500"}`} />
              <span className="text-sm">
                {isConfigured
                  ? "API Key 已配置，可以正常使用 AI 功能"
                  : "API Key 未配置，请先配置 API Key"}
              </span>
            </div>
            {isConfigured && (
              <div className="text-sm text-muted-foreground">
                当前模型: <code className="bg-muted px-1 py-0.5 rounded">{formData.model}</code>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* LLM Configuration Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            大模型 API 配置
          </CardTitle>
          <CardDescription>
            配置 Kimi (Moonshot AI) 或其他兼容 OpenAI 格式的 API
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {message && (
              <Alert variant={message.type === "success" ? "default" : "destructive"}>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{message.text}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="apiKey">
                API Key
                <span className="text-destructive ml-1">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="apiKey"
                  type={showApiKey ? "text" : "password"}
                  value={formData.apiKey}
                  onChange={(e) =>
                    setFormData({ ...formData, apiKey: e.target.value })
                  }
                  placeholder="从 Moonshot AI 开放平台获取"
                  className="pr-20"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
                >
                  {showApiKey ? "隐藏" : "显示"}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                您的 API Key 将安全地存储在本地数据库中
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="baseUrl">API Base URL</Label>
              <div className="relative">
                <Server className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="baseUrl"
                  value={formData.baseUrl}
                  onChange={(e) =>
                    setFormData({ ...formData, baseUrl: e.target.value })
                  }
                  placeholder="https://api.moonshot.cn"
                  className="pl-10"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                默认使用 Kimi (Moonshot) API，也可配置其他兼容 OpenAI 格式的服务
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="model">模型名称</Label>
              <Input
                id="model"
                value={formData.model}
                onChange={(e) =>
                  setFormData({ ...formData, model: e.target.value })
                }
                placeholder="moonshot-v1-8k"
              />
              <p className="text-xs text-muted-foreground">
                可选: moonshot-v1-8k / moonshot-v1-32k / moonshot-v1-128k
              </p>
            </div>

            <div className="flex items-center gap-4">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? (
                  "保存中..."
                ) : (
                  <>
                    <Check className="mr-2 h-4 w-4" />
                    保存设置
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Map Configuration Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Monitor className="h-5 w-5" />
            地图服务配置
          </CardTitle>
          <CardDescription>
            配置高德地图 API Key
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleMapSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="amapKey">
                高德地图 Key
                <span className="text-muted-foreground ml-1">(可选)</span>
              </Label>
              <div className="relative">
                <Input
                  id="amapKey"
                  type={showMapKey ? "text" : "password"}
                  value={mapFormData.amapKey}
                  onChange={(e) =>
                    setMapFormData({ ...mapFormData, amapKey: e.target.value })
                  }
                  placeholder="从高德地图开放平台获取"
                  className="pr-20"
                />
                <button
                  type="button"
                  onClick={() => setShowMapKey(!showMapKey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
                >
                  {showMapKey ? "隐藏" : "显示"}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? (
                  "保存中..."
                ) : (
                  <>
                    <Check className="mr-2 h-4 w-4" />
                    保存地图配置
                  </>
                )}
              </Button>
              {mapFormData.amapKey && (
                <Badge variant="outline" className="text-green-600 border-green-600">
                  已配置
                </Badge>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* About Card */}
      <Card>
        <CardHeader>
          <CardTitle>关于</CardTitle>
          <CardDescription>智游规划 - 个人智能旅游规划系统</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>版本: 0.1.0</p>
            <p>技术栈: Tauri 2.0 + React 18 + TypeScript</p>
            <p>数据库: SQLite</p>
            <p>AI 引擎: Kimi (Moonshot AI)</p>
            <div className="flex items-center gap-2 pt-2 border-t">
              <Monitor className="h-4 w-4 text-green-500" />
              <span className="text-green-600">数据持久化到 SQLite 数据库</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
