import { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Check, Key, Server, Brain, AlertCircle, Monitor, Download, Upload, Database, RefreshCw } from "lucide-react";
import { useAPIConfig, useMapConfig } from "@/hooks/usePreferences";
import { logger } from "@/lib/logger";
import { httpFetch } from "@/lib/httpClient";
import { backupService, type RestoreResult } from "@/services/backupService";
import { createLLMService, normalizeApiKey, normalizeBaseUrl, normalizeModelName } from "@/services/llm";

const console = logger;

export default function SettingsPage() {
  const { config: savedConfig, loading: configLoading, updateConfig } = useAPIConfig();
  const { config: savedMapConfig, updateConfig: updateMapConfig } = useMapConfig();
  
  console.log('[SettingsPage] savedConfig:', savedConfig, 'loading:', configLoading);
  
  const [formData, setFormData] = useState({
    apiKey: "",
    model: "deepseek-v4-flash",
    baseUrl: "https://api.deepseek.com",
  });
  
  const [mapFormData, setMapFormData] = useState({
    amapKey: "",
    amapJsKey: "",
    amapSecurityJsCode: "",
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [aiTestLoading, setAiTestLoading] = useState(false);
  const [mapTestLoading, setMapTestLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showMapKey, setShowMapKey] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [restoreResult, setRestoreResult] = useState<RestoreResult | null>(null);
  const [backupSummary, setBackupSummary] = useState<{
    totalItineraries: number;
    totalDays: number;
    totalChatSessions: number;
    hasPreferences: boolean;
    dataSize: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    loadBackupSummary();
  }, []);

  const loadBackupSummary = async () => {
    try {
      const summary = await backupService.exportDataSummary();
      setBackupSummary(summary);
    } catch (error) {
      console.warn("[SettingsPage] Failed to load backup summary:", error);
    }
  };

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

  const formatAmapConfigError = (data: any, status?: number) => {
    const info = data?.info || "未知错误";
    const infocode = data?.infocode ? `，错误码：${data.infocode}` : "";

    if (data?.infocode === "10009" || info === "USERKEY_PLAT_NOMATCH") {
      return "高德 Key 平台类型不匹配。POI 搜索和景点图片使用的是高德 Web 服务接口，请在高德开放平台创建「Web服务」类型 Key 后填写。";
    }

    if (data?.infocode === "10001" || info === "INVALID_USER_KEY") {
      return "高德 Key 无效，请确认 Key 已复制完整且未填入多余空格。";
    }

    if (data?.infocode === "10003") {
      return "高德 Key 访问量已超限，请检查配额或更换可用 Key。";
    }

    return `高德地图配置测试失败${status ? `，HTTP ${status}` : ""}：${info}${infocode}`;
  };

  const handleTestMapConfig = async () => {
    const amapKey = mapFormData.amapKey.trim();

    if (!amapKey) {
      setMessage({ type: "error", text: "请先填写高德地图 Key" });
      return;
    }

    setMapTestLoading(true);
    setMessage(null);

    try {
      const params = new URLSearchParams({
        key: amapKey,
        keywords: "北京景点",
        city: "北京",
        citylimit: "true",
        offset: "1",
        page: "1",
        extensions: "base",
        output: "json",
      });

      const response = await httpFetch(`https://restapi.amap.com/v3/place/text?${params}`);
      const data = await response.json().catch(() => null);

      if (!response.ok || !data || data.status !== "1") {
        setMessage({ type: "error", text: formatAmapConfigError(data, response.status) });
        return;
      }

      setMapFormData((prev) => ({ ...prev, amapKey }));
      setMessage({ type: "success", text: "高德地图配置测试成功，POI 搜索和景点图片可调用 Web 服务接口。" });
    } catch (error) {
      console.error("Failed to test map config:", error);
      setMessage({
        type: "error",
        text: error instanceof Error ? `高德地图配置测试失败：${error.message}` : "高德地图配置测试失败",
      });
    } finally {
      setMapTestLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);
    
    console.log('[SettingsPage] Saving config:', formData);

    try {
      const normalizedConfig = {
        apiKey: normalizeApiKey(formData.apiKey),
        model: normalizeModelName(formData.model),
        baseUrl: normalizeBaseUrl(formData.baseUrl),
      };
      await updateConfig(normalizedConfig);
      setFormData(normalizedConfig);
      console.log('[SettingsPage] Config saved successfully');
      setMessage({ type: "success", text: "设置已保存成功！" });
    } catch (error) {
      console.error('[SettingsPage] Failed to save config:', error);
      setMessage({ type: "error", text: "保存失败: " + (error instanceof Error ? error.message : '未知错误') });
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestAIConfig = async () => {
    const normalizedConfig = {
      apiKey: normalizeApiKey(formData.apiKey),
      model: normalizeModelName(formData.model),
      baseUrl: normalizeBaseUrl(formData.baseUrl),
    };

    if (!normalizedConfig.apiKey) {
      setMessage({ type: "error", text: "请先填写 DeepSeek API Key" });
      return;
    }

    setAiTestLoading(true);
    setMessage(null);

    try {
      const llm = createLLMService(normalizedConfig);
      await llm.chat(
        [
          { role: "system", content: "你只需要回复 OK。" },
          { role: "user", content: "请回复 OK" },
        ],
        0,
        8
      );
      setFormData(normalizedConfig);
      setMessage({ type: "success", text: "AI 配置测试成功，可以使用 AI 助手。" });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "AI 配置测试失败",
      });
    } finally {
      setAiTestLoading(false);
    }
  };

  const handleDownloadBackup = async () => {
    setBackupLoading(true);
    setMessage(null);

    try {
      const result = await backupService.downloadBackup({
        includePreferences: true,
        includeItineraries: true,
        includeChatHistory: true,
        includeAppConfig: true,
      });
      setMessage({ type: "success", text: `备份已导出：${result.filename}` });
      await loadBackupSummary();
    } catch (error) {
      console.error("[SettingsPage] Failed to download backup:", error);
      setMessage({ type: "error", text: "备份导出失败，请重试" });
    } finally {
      setBackupLoading(false);
    }
  };

  const handleRestoreClick = () => {
    fileInputRef.current?.click();
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setRestoreLoading(true);
    setRestoreResult(null);
    setMessage(null);

    try {
      const validation = await backupService.validateBackupFile(file);
      if (!validation.valid) {
        setMessage({ type: "error", text: validation.message || "备份文件无效" });
        return;
      }

      const confirmed = window.confirm(
        "恢复备份会把备份中的行程、偏好和聊天记录添加到当前数据中。确定继续吗？"
      );
      if (!confirmed) return;

      const result = await backupService.restoreFromFile(file);
      setRestoreResult(result);
      setMessage({
        type: result.success ? "success" : "error",
        text: result.message,
      });
      await loadBackupSummary();
    } catch (error) {
      console.error("[SettingsPage] Failed to restore backup:", error);
      setMessage({ type: "error", text: "恢复失败，请重试" });
    } finally {
      setRestoreLoading(false);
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
            配置 DeepSeek 或其他兼容 OpenAI 格式的 API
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
                  placeholder="从 DeepSeek 开放平台获取"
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
                  placeholder="https://api.deepseek.com"
                  className="pl-10"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                默认使用 DeepSeek API，也可配置其他兼容 OpenAI 格式的服务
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
                placeholder="deepseek-v4-flash"
              />
              <p className="text-xs text-muted-foreground">
                默认: deepseek-v4-flash，也可填写 deepseek-chat 或其他兼容模型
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
              <Button
                type="button"
                variant="outline"
                onClick={handleTestAIConfig}
                disabled={aiTestLoading || isLoading}
              >
                {aiTestLoading ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    测试中...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    测试 AI 配置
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
            配置高德地图 Web 服务 Key 和真实地图底图需要的 Web端 JS API Key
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
                  placeholder="请填写高德开放平台「Web服务」类型 Key"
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
              <p className="text-sm text-muted-foreground">
                POI 搜索、路线规划和景点图片调用高德 Web 服务接口；请勿填写 Android 或 iOS 类型 Key。
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="amapJsKey">
                高德 Web端 JS API Key
                <span className="text-muted-foreground ml-1">(可选)</span>
              </Label>
              <Input
                id="amapJsKey"
                type={showMapKey ? "text" : "password"}
                value={mapFormData.amapJsKey}
                onChange={(e) =>
                  setMapFormData({ ...mapFormData, amapJsKey: e.target.value })
                }
                placeholder="用于路线地图真实底图；不填时会尝试复用上方 Key"
              />
              <p className="text-sm text-muted-foreground">
                真实地图底图需要高德开放平台「Web端(JS API)」Key。如果路线地图提示平台不匹配，请在这里填写 JS API Key。
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="amapSecurityJsCode">
                高德安全密钥 Security JS Code
                <span className="text-muted-foreground ml-1">(可选)</span>
              </Label>
              <Input
                id="amapSecurityJsCode"
                type={showMapKey ? "text" : "password"}
                value={mapFormData.amapSecurityJsCode}
                onChange={(e) =>
                  setMapFormData({ ...mapFormData, amapSecurityJsCode: e.target.value })
                }
                placeholder="如果你的 JS API Key 开启安全密钥校验，请填写"
              />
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
              <Button
                type="button"
                variant="outline"
                disabled={mapTestLoading || isLoading}
                onClick={handleTestMapConfig}
              >
                {mapTestLoading ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    测试中...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    测试地图配置
                  </>
                )}
              </Button>
              {(mapFormData.amapKey || mapFormData.amapJsKey) && (
                <Badge variant="outline" className="text-green-600 border-green-600">
                  已配置
                </Badge>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Backup and Restore */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            数据备份与恢复
          </CardTitle>
          <CardDescription>
            导出本地数据备份，或从 SmartTrip 备份文件恢复行程和偏好
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">行程</p>
              <p className="text-xl font-semibold">{backupSummary?.totalItineraries ?? "-"}</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">日程天数</p>
              <p className="text-xl font-semibold">{backupSummary?.totalDays ?? "-"}</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">聊天记录</p>
              <p className="text-xl font-semibold">{backupSummary?.totalChatSessions ?? "-"}</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">估算大小</p>
              <p className="text-xl font-semibold">{backupSummary?.dataSize ?? "-"}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={handleDownloadBackup} disabled={backupLoading || restoreLoading}>
              {backupLoading ? (
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              导出备份
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleRestoreClick}
              disabled={backupLoading || restoreLoading}
            >
              {restoreLoading ? (
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              恢复备份
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleRestoreFile}
            />
          </div>

          <p className="text-xs text-muted-foreground">
            备份文件不包含 API Key 等敏感密钥。恢复会新增备份中的行程，不会清空当前数据。
          </p>

          {restoreResult && (
            <Alert variant={restoreResult.success ? "default" : "destructive"}>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {restoreResult.message}；行程 {restoreResult.restored.itineraries} 个，日程 {restoreResult.restored.days} 天，聊天记录 {restoreResult.restored.chatSessions} 条。
              </AlertDescription>
            </Alert>
          )}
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
            <p>AI 引擎: DeepSeek</p>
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
