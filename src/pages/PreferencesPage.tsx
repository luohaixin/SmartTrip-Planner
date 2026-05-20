import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Check, User, AlertCircle } from "lucide-react";
import { UserPreferencesService } from "@/lib/db-services";
import type { UserPreferences } from "@/types/database";
import { useAppStore } from "@/stores/appStore";

const TRAVEL_TYPES = [
  { value: "cultural", label: "文化历史" },
  { value: "nature", label: "自然风光" },
  { value: "food", label: "美食探索" },
  { value: "adventure", label: "户外探险" },
  { value: "relaxation", label: "休闲度假" },
  { value: "shopping", label: "购物娱乐" },
  { value: "photography", label: "摄影打卡" },
];

const TRANSPORT_TYPES = [
  { value: "flight", label: "飞机" },
  { value: "train", label: "高铁/火车" },
  { value: "car", label: "自驾" },
  { value: "bus", label: "大巴" },
];

const COMPANIONS = [
  { value: "solo", label: "独自出行" },
  { value: "couple", label: "情侣/夫妻" },
  { value: "family", label: "家庭出游" },
  { value: "friends", label: "朋友结伴" },
  { value: "group", label: "团队旅行" },
];

const DIETARY_RESTRICTIONS = [
  { value: "vegetarian", label: "素食" },
  { value: "halal", label: "清真" },
  { value: "no_spicy", label: "不吃辣" },
  { value: "no_seafood", label: "不吃海鲜" },
  { value: "gluten_free", label: "无麸质" },
];

const ACCOMMODATION_TYPES = [
  { value: "hotel", label: "酒店" },
  { value: "hostel", label: "青年旅舍" },
  { value: "airbnb", label: "民宿" },
  { value: "resort", label: "度假村" },
  { value: "camping", label: "露营" },
];

const PACE_PREFERENCES = [
  { value: "relaxed", label: "休闲慢游" },
  { value: "moderate", label: "适中节奏" },
  { value: "intensive", label: "紧凑高效" },
];

export default function PreferencesPage() {
  const { setUserPreferences } = useAppStore();
  const [formData, setFormData] = useState<Partial<UserPreferences>>({
    travel_types: "[]",
    budget_min: 0,
    budget_max: 0,
    transport_types: "[]",
    companions: "[]",
    dietary_restrictions: "[]",
    accommodation_types: "[]",
    pace_preference: "moderate",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      const prefs = await UserPreferencesService.get();
      if (prefs) {
        setFormData(prefs);
        setUserPreferences(prefs);
      }
    } catch (error) {
      console.error("Failed to load preferences:", error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      await UserPreferencesService.update({
        travel_types: formData.travel_types,
        budget_min: formData.budget_min,
        budget_max: formData.budget_max,
        transport_types: formData.transport_types,
        companions: formData.companions,
        dietary_restrictions: formData.dietary_restrictions,
        accommodation_types: formData.accommodation_types,
        pace_preference: formData.pace_preference,
      });
      
      const updated = await UserPreferencesService.get();
      if (updated) {
        setUserPreferences(updated);
      }
      
      setMessage({ type: "success", text: "偏好设置已保存成功！" });
    } catch (error) {
      setMessage({ type: "error", text: "保存失败，请重试。" });
    } finally {
      setIsLoading(false);
    }
  };

  const parseArray = (value: string | undefined): string[] => {
    if (!value) return [];
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  };

  const toggleArrayItem = (field: keyof UserPreferences, value: string) => {
    const current = parseArray(formData[field] as string);
    const updated = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    setFormData({ ...formData, [field]: JSON.stringify(updated) });
  };

  const isChecked = (field: keyof UserPreferences, value: string): boolean => {
    return parseArray(formData[field] as string).includes(value);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">偏好设置</h1>
        <p className="text-muted-foreground mt-1">
          设置您的旅行偏好，帮助 AI 为您生成更个性化的行程
        </p>
      </div>

      <Separator />

      <form onSubmit={handleSubmit} className="space-y-6">
        {message && (
          <Alert variant={message.type === "success" ? "default" : "destructive"}>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        {/* Travel Types */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              旅行类型偏好
            </CardTitle>
            <CardDescription>选择您感兴趣的旅行类型（可多选）</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {TRAVEL_TYPES.map((type) => (
                <Checkbox
                  key={type.value}
                  label={type.label}
                  checked={isChecked("travel_types", type.value)}
                  onChange={() => toggleArrayItem("travel_types", type.value)}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Budget Range */}
        <Card>
          <CardHeader>
            <CardTitle>预算范围</CardTitle>
            <CardDescription>设置您的旅行预算区间（元/人/天）</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1 space-y-2">
                <Label htmlFor="budget_min">最低预算</Label>
                <Input
                  id="budget_min"
                  type="number"
                  value={formData.budget_min || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, budget_min: parseInt(e.target.value) || 0 })
                  }
                  placeholder="500"
                />
              </div>
              <div className="pt-6 text-muted-foreground">-</div>
              <div className="flex-1 space-y-2">
                <Label htmlFor="budget_max">最高预算</Label>
                <Input
                  id="budget_max"
                  type="number"
                  value={formData.budget_max || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, budget_max: parseInt(e.target.value) || 0 })
                  }
                  placeholder="2000"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Transport Types */}
        <Card>
          <CardHeader>
            <CardTitle>交通方式偏好</CardTitle>
            <CardDescription>选择您偏好的交通方式（可多选）</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              {TRANSPORT_TYPES.map((type) => (
                <Checkbox
                  key={type.value}
                  label={type.label}
                  checked={isChecked("transport_types", type.value)}
                  onChange={() => toggleArrayItem("transport_types", type.value)}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Companions */}
        <Card>
          <CardHeader>
            <CardTitle>出行人员</CardTitle>
            <CardDescription>选择您的常用出行方式（可多选）</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              {COMPANIONS.map((type) => (
                <Checkbox
                  key={type.value}
                  label={type.label}
                  checked={isChecked("companions", type.value)}
                  onChange={() => toggleArrayItem("companions", type.value)}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Dietary Restrictions */}
        <Card>
          <CardHeader>
            <CardTitle>饮食限制</CardTitle>
            <CardDescription>选择您的饮食限制（可多选）</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              {DIETARY_RESTRICTIONS.map((type) => (
                <Checkbox
                  key={type.value}
                  label={type.label}
                  checked={isChecked("dietary_restrictions", type.value)}
                  onChange={() => toggleArrayItem("dietary_restrictions", type.value)}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Accommodation Types */}
        <Card>
          <CardHeader>
            <CardTitle>住宿偏好</CardTitle>
            <CardDescription>选择您偏好的住宿类型（可多选）</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              {ACCOMMODATION_TYPES.map((type) => (
                <Checkbox
                  key={type.value}
                  label={type.label}
                  checked={isChecked("accommodation_types", type.value)}
                  onChange={() => toggleArrayItem("accommodation_types", type.value)}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Pace Preference */}
        <Card>
          <CardHeader>
            <CardTitle>行程节奏</CardTitle>
            <CardDescription>选择您偏好的旅行节奏</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={formData.pace_preference || "moderate"}
              onChange={(e) =>
                setFormData({ ...formData, pace_preference: e.target.value })
              }
            >
              {PACE_PREFERENCES.map((pace) => (
                <option key={pace.value} value={pace.value}>
                  {pace.label}
                </option>
              ))}
            </Select>
          </CardContent>
        </Card>

        <div className="flex items-center gap-4">
          <Button type="submit" disabled={isLoading} size="lg">
            {isLoading ? (
              "保存中..."
            ) : (
              <>
                <Check className="mr-2 h-4 w-4" />
                保存偏好设置
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
