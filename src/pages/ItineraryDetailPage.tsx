import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogHeader, DialogTitle, DialogClose, DialogContent, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import {
  MapPin,
  Calendar,
  DollarSign,
  ArrowLeft,
  AlertCircle,
  Cloud,
  Droplets,
  Wind,
  Search,
  RefreshCw,
  Edit2,
  Trash2,
  Save,
  X,
  Plus,
  Delete,
  Image,
  ChevronRight,
  Play,
  RotateCcw,
  CheckCircle2,
  Clock,
  Navigation,
  Car,
  Footprints,
  Bus,
  Sparkles,
  Wallet,
  AlertTriangle,
  Route,
  Timer,
  TrendingUp,
  Heart,
  ClipboardCheck,
  PackageCheck,
  Star,
  ReceiptText,
  CreditCard,
  Download,
  Database,
  Camera,
  MapPinned,
  Layers,
  Brain,
} from "lucide-react";
import { ExpenseService, FavoritePOIService, ItineraryService, ItineraryDayService, OfflineItineraryCacheService, PackingItemService, TripProgressService, UserPreferencesService } from "@/lib/db-services";
import type { Expense, FavoritePOI, Itinerary, ItineraryDay, ItineraryNode, ItinerarySegment, OfflineItinerarySnapshot, PackingItem, TripProgress } from "@/types/database";
import { useAppStore } from "@/stores/appStore";
import { cn, formatDate, formatCurrency, getDaysDiff } from "@/lib/utils";
import { NODE_TYPE_ICONS, NODE_TYPE_LABELS } from "@/lib/nodeTypeMaps";
import { weatherService, poiService, mapService } from "@/services";
import type { WeatherData, DailyWeather, POIResult, POIDetail, RouteResult } from "@/services";
import { Toast, useToast } from "@/components/ui/toast";
import { ImageGallery } from "@/components/ImageGallery";
import { NodeEditForm } from "@/components/NodeEditForm";
import { POIDetailDialog } from "@/components/POIDetailDialog";
import { RouteMapVisualizer } from "@/components/RouteMapVisualizer";
import { handleImageError, getAttractionImage } from "@/services/imageService";
import { exportService, type ExportFormat } from "@/services/exportService";
import { pdfExportService } from "@/services/pdfExportService";
import { useAPIConfig } from "@/hooks/usePreferences";
import { createLLMService } from "@/services/llm";
import { formatServiceError } from "@/lib/serviceErrors";
import {
  buildOfflineItinerarySnapshot,
  parseItinerarySegments,
  parseOfflineItinerarySnapshot,
} from "@/services/offlineItineraryService";

const statusMap = {
  draft: { label: "草稿", variant: "secondary" as const },
  confirmed: { label: "已确认", variant: "default" as const },
  completed: { label: "已完成", variant: "outline" as const },
};

const nodeTypeIcons = NODE_TYPE_ICONS;
const nodeTypeLabels = NODE_TYPE_LABELS;

type DailyRouteMode = "driving" | "walking" | "transit";

type DailyRouteSegment = {
  from: ItineraryNode;
  to: ItineraryNode;
  result: RouteResult;
};

type DailyRouteState = {
  mode: DailyRouteMode;
  loading: boolean;
  error: string | null;
  segments: DailyRouteSegment[];
};

type AIEditTarget =
  | { type: "day"; dayId: number }
  | { type: "node"; dayId: number; nodeIndex: number };

type ItineraryIssueSeverity = "error" | "warning" | "info";

type ItineraryIssue = {
  id: string;
  severity: ItineraryIssueSeverity;
  title: string;
  description: string;
  dayId?: number;
};

type BudgetCategory = {
  type: ItineraryNode["type"];
  label: string;
  amount: number;
};

const expenseCategories = ["交通", "餐饮", "住宿", "门票", "购物", "娱乐", "其他"];
const paymentMethods = ["未记录", "现金", "微信", "支付宝", "银行卡", "信用卡"];

const routeModeOptions: Array<{ value: DailyRouteMode; label: string; icon: typeof Car }> = [
  { value: "driving", label: "驾车", icon: Car },
  { value: "walking", label: "步行", icon: Footprints },
  { value: "transit", label: "公交", icon: Bus },
];

const nodeTypeOrder: ItineraryNode["type"][] = [
  "transport",
  "attraction",
  "dining",
  "hotel",
  "activity",
  "free_time",
];

function timeToMinutes(time?: string): number | null {
  if (!time || !/^\d{1,2}:\d{2}$/.test(time)) return null;
  const [hours, minutes] = time.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

function formatMinutesLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function calculateDistanceKm(from: ItineraryNode["location"], to: ItineraryNode["location"]): number | null {
  if (!from || !to) return null;

  const earthRadiusKm = 6371;
  const dLat = ((to.lat - from.lat) * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const lat1 = (from.lat * Math.PI) / 180;
  const lat2 = (to.lat * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

function getDayBudgetTotal(nodes: ItineraryNode[]): number {
  return nodes.reduce((sum, node) => sum + (node.budget || 0), 0);
}

function getTripPlannedCost(days: ItineraryDay[], parseNodes: (nodesJson: string) => ItineraryNode[]): number {
  return days.reduce((sum, day) => sum + getDayBudgetTotal(parseNodes(day.nodes)), 0);
}

function getBudgetCategories(days: ItineraryDay[], parseNodes: (nodesJson: string) => ItineraryNode[]): BudgetCategory[] {
  return nodeTypeOrder
    .map((type) => ({
      type,
      label: nodeTypeLabels[type],
      amount: days.reduce((sum, day) => {
        const nodes = parseNodes(day.nodes);
        return sum + nodes
          .filter((node) => node.type === type)
          .reduce((nodeSum, node) => nodeSum + (node.budget || 0), 0);
      }, 0),
    }))
    .filter((category) => category.amount > 0);
}

function getExpenseTotal(expenses: Expense[]): number {
  return expenses.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
}

function getExpenseCategoryTotals(expenses: Expense[]): Array<{ category: string; amount: number }> {
  return expenseCategories
    .map((category) => ({
      category,
      amount: expenses
        .filter((expense) => (expense.category || "其他") === category)
        .reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0),
    }))
    .filter((entry) => entry.amount > 0);
}

function getExpenseCategoryForNodeType(type: ItineraryNode["type"]): string {
  const map: Record<ItineraryNode["type"], string> = {
    transport: "交通",
    attraction: "门票",
    dining: "餐饮",
    hotel: "住宿",
    activity: "娱乐",
    free_time: "其他",
  };
  return map[type];
}

function getNodeExpenseTotal(expenses: Expense[], dayId: number, nodeIndex: number): number {
  return expenses
    .filter((expense) => expense.day_id === dayId && expense.node_index === nodeIndex)
    .reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
}

function analyzeItineraryIssues(
  itinerary: Itinerary,
  days: ItineraryDay[],
  parseNodes: (nodesJson: string) => ItineraryNode[]
): ItineraryIssue[] {
  const issues: ItineraryIssue[] = [];
  const plannedCost = getTripPlannedCost(days, parseNodes);

  if (itinerary.total_budget > 0 && plannedCost > itinerary.total_budget) {
    issues.push({
      id: "trip-budget-over",
      severity: "error",
      title: "总预算超出",
      description: `预计花费 ${formatCurrency(plannedCost)}，已超过总预算 ${formatCurrency(itinerary.total_budget)}。`,
    });
  }

  days.forEach((day) => {
    const nodes = parseNodes(day.nodes)
      .map((node, index) => ({
        node,
        index,
        start: timeToMinutes(node.start_time),
        end: timeToMinutes(node.end_time),
      }))
      .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
    const dayCost = getDayBudgetTotal(nodes.map((item) => item.node));
    const activityCount = nodes.filter((item) => item.node.type !== "transport" && item.node.type !== "free_time").length;
    const locatedCount = nodes.filter((item) => item.node.location).length;

    if (day.daily_budget > 0 && dayCost > day.daily_budget) {
      issues.push({
        id: `day-${day.id}-budget-over`,
        severity: "warning",
        title: `第 ${day.day_number} 天预算偏高`,
        description: `当天预计 ${formatCurrency(dayCost)}，超过日预算 ${formatCurrency(day.daily_budget)}。`,
        dayId: day.id,
      });
    }

    if (activityCount >= 6) {
      issues.push({
        id: `day-${day.id}-dense`,
        severity: "warning",
        title: `第 ${day.day_number} 天安排较密集`,
        description: `当天有 ${activityCount} 个主要安排，建议减少节点或增加休息时间。`,
        dayId: day.id,
      });
    }

    if (nodes.length >= 2 && locatedCount < 2) {
      issues.push({
        id: `day-${day.id}-missing-location`,
        severity: "info",
        title: `第 ${day.day_number} 天地点信息不足`,
        description: "至少为两个节点选择 POI 后，才能更准确地生成路线和交通建议。",
        dayId: day.id,
      });
    }

    nodes.forEach((item, index) => {
      if (item.start !== null && item.end !== null && item.end <= item.start) {
        issues.push({
          id: `day-${day.id}-invalid-time-${index}`,
          severity: "error",
          title: `第 ${day.day_number} 天时间设置异常`,
          description: `「${item.node.name}」的结束时间早于或等于开始时间。`,
          dayId: day.id,
        });
      }

      const next = nodes[index + 1];
      if (!next || item.end === null || next.start === null) return;

      const gap = next.start - item.end;
      if (gap < 0) {
        issues.push({
          id: `day-${day.id}-overlap-${index}`,
          severity: "error",
          title: `第 ${day.day_number} 天时间冲突`,
          description: `「${item.node.name}」和「${next.node.name}」时间重叠。`,
          dayId: day.id,
        });
        return;
      }

      const distance = calculateDistanceKm(item.node.location, next.node.location);
      if (distance !== null && distance >= 8 && gap < 45) {
        issues.push({
          id: `day-${day.id}-route-tight-${index}`,
          severity: "warning",
          title: `第 ${day.day_number} 天交通时间偏紧`,
          description: `「${item.node.name}」到「${next.node.name}」直线距离约 ${distance.toFixed(1)} km，但只预留 ${gap} 分钟。`,
          dayId: day.id,
        });
      }
    });
  });

  return issues;
}

function formatRouteDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${meters} m`;
}

function formatRouteDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}小时${minutes}分钟`;
  }
  return `${Math.max(minutes, 1)}分钟`;
}

function getWeatherForDate(weatherData: WeatherData | null, date: string): DailyWeather | null {
  if (!weatherData) return null;
  return weatherData.daily.find((item) => item.date === date) || null;
}

function isOutdoorNode(node: ItineraryNode): boolean {
  return ["attraction", "activity", "transport", "free_time"].includes(node.type);
}

function buildWeatherTripTips(day: ItineraryDay, nodes: ItineraryNode[], weatherData: WeatherData | null): string[] {
  const weather = getWeatherForDate(weatherData, day.date);
  if (!weather) return [];

  const tips: string[] = [];
  const outdoorCount = nodes.filter(isOutdoorNode).length;
  const description = weather.weather_description || "";
  const rainLike = /雨|雪|雷|阵雨|降水/.test(description);
  const precipitation = weather.precipitation_probability || 0;
  const tempGap = weather.high_temp - weather.low_temp;

  if ((precipitation >= 60 || rainLike) && outdoorCount > 0) {
    tips.push(`当天${description}，降水概率 ${precipitation}%，户外安排较多，建议准备雨具并预留室内备选。`);
  }

  if (weather.high_temp >= 32) {
    tips.push(`最高温约 ${weather.high_temp}°C，建议避开正午户外排队，补水并安排午间休息。`);
  }

  if (weather.low_temp <= 5) {
    tips.push(`最低温约 ${weather.low_temp}°C，早晚出行建议增加保暖衣物。`);
  }

  if (tempGap >= 10) {
    tips.push(`昼夜温差约 ${tempGap}°C，建议分层穿搭，晚间活动多带一件外套。`);
  }

  if ((weather.wind_speed || 0) >= 20) {
    tips.push(`风速约 ${weather.wind_speed} km/h，湖边、山顶或开阔区域注意防风。`);
  }

  return tips;
}

function getPOINodeType(type?: string): ItineraryNode["type"] {
  const normalized = (type || "").toLowerCase();
  if (/餐|食|restaurant|food|dining/.test(normalized)) return "dining";
  if (/酒店|住宿|hotel|lodging/.test(normalized)) return "hotel";
  if (/交通|车站|机场|transport|station|airport/.test(normalized)) return "transport";
  if (/景点|风景|attraction|scenic|museum|park/.test(normalized)) return "attraction";
  return "activity";
}

function addMinutesToTime(startTime: string, duration: number): string {
  const start = timeToMinutes(startTime) ?? 9 * 60;
  return formatMinutesLabel(Math.min(23 * 60 + 59, start + duration));
}

function buildPOINode(poi: POIResult | POIDetail, startTime: string, duration: number): ItineraryNode {
  return {
    type: getPOINodeType(poi.type),
    name: poi.name || "未命名地点",
    start_time: startTime,
    end_time: addMinutesToTime(startTime, duration),
    duration,
    budget: Number(poi.price) || 0,
    location: poi.location ? { lat: poi.location.lat, lng: poi.location.lng } : undefined,
    notes: poi.address || "",
  };
}

function buildAutoPackingItems(
  itinerary: Itinerary,
  days: ItineraryDay[],
  parseNodes: (nodesJson: string) => ItineraryNode[],
  weatherData: WeatherData | null
): Array<{ text: string; category: string; source: PackingItem["source"] }> {
  const allNodes = days.flatMap((day) => parseNodes(day.nodes));
  const hasOutdoor = allNodes.some(isOutdoorNode);
  const hasHotel = allNodes.some((node) => node.type === "hotel");
  const hasDining = allNodes.some((node) => node.type === "dining");
  const rainyDay = days.some((day) => {
    const weather = getWeatherForDate(weatherData, day.date);
    if (!weather) return false;
    return /雨|雪|雷|阵雨|降水/.test(weather.weather_description || "") || (weather.precipitation_probability || 0) >= 60;
  });

  const items = [
    { text: "身份证件 / 护照 / 学生证等证件", category: "证件", source: "auto" as const },
    { text: "手机、充电器、移动电源", category: "电子", source: "auto" as const },
    { text: "常用药品和创可贴", category: "健康", source: "auto" as const },
    { text: `${itinerary.title} 的预订凭证和行程单`, category: "预订", source: "auto" as const },
    { text: "舒适步行鞋", category: "衣物", source: "auto" as const },
  ];

  if (rainyDay) items.push({ text: "雨伞或轻便雨衣", category: "天气", source: "auto" });
  if (hasOutdoor) items.push({ text: "防晒用品、帽子和水杯", category: "天气", source: "auto" });
  if (hasHotel) items.push({ text: "洗漱用品和换洗衣物", category: "衣物", source: "auto" });
  if (hasDining) items.push({ text: "餐厅预约记录或排队截图", category: "预订", source: "auto" });

  return items;
}

export default function ItineraryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { config: llmConfig } = useAPIConfig();
  const { currentItinerary, setCurrentItinerary, userPreferences, setUserPreferences } = useAppStore();
  const [itinerary, setItinerary] = useState<Itinerary | null>(currentItinerary);
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<Partial<Itinerary>>({});
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [tripProgress, setTripProgress] = useState<TripProgress | null>(null);

  const [editingDayId, setEditingDayId] = useState<number | null>(null);
  const [editingNodeIndex, setEditingNodeIndex] = useState<number | null>(null);
  const [editNodeData, setEditNodeData] = useState<ItineraryNode | null>(null);

  const { showToast, currentToasts, removeToast } = useToast();

  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [poiData, setPoiData] = useState<POIResult[]>([]);
  const [poiLoading, setPoiLoading] = useState(false);
  const [poiError, setPoiError] = useState<string | null>(null);

  const [selectedPOI, setSelectedPOI] = useState<POIDetail | null>(null);
  const [poiDetailLoading, setPoiDetailLoading] = useState(false);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);

  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [locationSearchKeyword, setLocationSearchKeyword] = useState("");
  const [locationSearchResults, setLocationSearchResults] = useState<POIResult[]>([]);
  const [locationSearchLoading, setLocationSearchLoading] = useState(false);
  const [dailyRoutes, setDailyRoutes] = useState<Record<number, DailyRouteState>>({});
  const [aiEditOpen, setAiEditOpen] = useState(false);
  const [aiEditTarget, setAiEditTarget] = useState<AIEditTarget | null>(null);
  const [aiEditInstruction, setAiEditInstruction] = useState("");
  const [aiEditLoading, setAiEditLoading] = useState(false);
  const [actualCostDraft, setActualCostDraft] = useState("");
  const [favoritePois, setFavoritePois] = useState<FavoritePOI[]>([]);
  const [poiToAdd, setPoiToAdd] = useState<POIDetail | null>(null);
  const [targetDayId, setTargetDayId] = useState<number | null>(null);
  const [targetStartTime, setTargetStartTime] = useState("09:00");
  const [targetDuration, setTargetDuration] = useState(120);
  const [packingItems, setPackingItems] = useState<PackingItem[]>([]);
  const [newPackingText, setNewPackingText] = useState("");
  const [newPackingCategory, setNewPackingCategory] = useState("其他");
  const [aiCheckLoading, setAiCheckLoading] = useState(false);
  const [aiCheckResult, setAiCheckResult] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [offlineSnapshot, setOfflineSnapshot] = useState<OfflineItinerarySnapshot | null>(null);
  const [offlineCacheUpdatedAt, setOfflineCacheUpdatedAt] = useState<string | null>(null);
  const [offlineCacheLoading, setOfflineCacheLoading] = useState(false);
  const [expenseDraft, setExpenseDraft] = useState({
    dayId: "",
    nodeIndex: "",
    category: "餐饮",
    amount: "",
    note: "",
    paymentMethod: "未记录",
    spentAt: new Date().toISOString().slice(0, 10),
  });

  useEffect(() => {
    if (id) {
      loadItinerary(parseInt(id));
    }
  }, [id]);

  useEffect(() => {
    loadFavorites();
  }, []);

  useEffect(() => {
    if (itinerary && itinerary.destination) {
      loadWeather(itinerary.destination);
      loadPOI(itinerary.destination);
    }
  }, [itinerary]);

  useEffect(() => {
    if (itinerary) {
      setEditData({
        title: itinerary.title,
        destination: itinerary.destination,
        start_date: itinerary.start_date,
        end_date: itinerary.end_date,
        total_budget: itinerary.total_budget,
        actual_cost: itinerary.actual_cost,
        status: itinerary.status,
      });
      setActualCostDraft(String(itinerary.actual_cost || 0));
    }
  }, [itinerary]);

  const loadWeather = async (city: string) => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      await weatherService.init();
      const data = await weatherService.getWeather({ location: city, city, days: 7 });
      setWeatherData(data);
    } catch (err) {
      setWeatherError(formatServiceError("天气服务", err));
      console.error("Weather fetch error:", err);
    } finally {
      setWeatherLoading(false);
    }
  };

  const loadPOI = async (city: string) => {
    setPoiLoading(true);
    setPoiError(null);
    try {
      await poiService.init();
      const pois = await poiService.searchByKeyword("景点", city, 6, "attraction");
      const poisWithImages = await poiService.enrichPOIsWithDetailPhotos(pois, 3);
      setPoiData(poisWithImages);
    } catch (err) {
      setPoiError(formatServiceError("景点服务", err));
      console.error("POI fetch error:", err);
    } finally {
      setPoiLoading(false);
    }
  };

  const handlePOIClick = async (poi: POIResult) => {
    setSelectedPOI(poi as POIDetail);
    setPoiDetailLoading(true);
    try {
      await poiService.init();
      const detail = await poiService.getPOIDetail(poi.id);
      if (detail) {
        const [detailWithImages] = await poiService.enrichPOIsWithDetailPhotos([
          {
            ...detail,
            photos: detail.photos && detail.photos.length > 0 ? detail.photos : poi.photos,
          },
        ], 3);
        setSelectedPOI(detailWithImages as POIDetail);
      }
    } catch (err) {
      console.error("POI detail fetch error:", err);
      showToast(`${formatServiceError("景点详情", err)} 已显示基础信息。`, "error");
    } finally {
      setPoiDetailLoading(false);
    }
  };

  const loadFavorites = async () => {
    try {
      const rows = await FavoritePOIService.getAll();
      setFavoritePois(rows);
    } catch (err) {
      console.error("Favorite POI load error:", err);
    }
  };

  const loadPackingItems = async (
    targetItinerary: Itinerary,
    targetDays: ItineraryDay[],
    targetWeatherData: WeatherData | null = weatherData
  ) => {
    try {
      let rows = await PackingItemService.getByItineraryId(targetItinerary.id);
      if (rows.length === 0) {
        await PackingItemService.createMany(
          targetItinerary.id,
          buildAutoPackingItems(targetItinerary, targetDays, parseNodes, targetWeatherData)
        );
        rows = await PackingItemService.getByItineraryId(targetItinerary.id);
      }
      setPackingItems(rows);
    } catch (err) {
      console.error("Packing items load error:", err);
    }
  };

  const loadExpenses = async (itineraryId: number) => {
    try {
      const rows = await ExpenseService.getByItineraryId(itineraryId);
      setExpenses(rows);
    } catch (err) {
      console.error("Expense load error:", err);
    }
  };

  const loadOfflineCache = async (itineraryId: number) => {
    try {
      const row = await OfflineItineraryCacheService.getByItineraryId(itineraryId);
      const snapshot = row ? parseOfflineItinerarySnapshot(row.snapshot) : null;
      setOfflineSnapshot(snapshot);
      setOfflineCacheUpdatedAt(row?.updated_at || null);
    } catch (err) {
      console.error("Offline cache load error:", err);
    }
  };

  const loadItinerary = async (itineraryId: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await ItineraryService.getById(itineraryId);
      if (!data) {
        setError("行程不存在");
        return;
      }
      setItinerary(data);
      setCurrentItinerary(data);

      const daysData = await ItineraryDayService.getByItineraryId(itineraryId);
      setDays(daysData);
      await loadPackingItems(data, daysData);
      await loadExpenses(itineraryId);
      await loadOfflineCache(itineraryId);

      const progress = await TripProgressService.getByItineraryId(itineraryId);
      setTripProgress(progress);
    } catch (err) {
      setError("加载行程失败");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecute = () => {
    if (itinerary) {
      navigate(`/itineraries/${itinerary.id}/execute`);
    }
  };

  const handleSave = async () => {
    if (!itinerary || !id) return;

    try {
      await ItineraryService.update(parseInt(id), editData as Partial<Omit<Itinerary, "id" | "created_at">>);
      const updated = await ItineraryService.getById(parseInt(id));
      if (updated) {
        setItinerary(updated);
        setCurrentItinerary(updated);
        showToast("行程保存成功", "success");
      }
    } catch (err) {
      showToast("保存失败，请重试", "error");
      console.error("Save error:", err);
    } finally {
      setIsEditing(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;

    setDeletingId(parseInt(id));
    try {
      await ItineraryService.delete(parseInt(id));
      showToast("行程已删除", "success");
      setTimeout(() => navigate("/itineraries"), 1500);
    } catch (err) {
      showToast("删除失败，请重试", "error");
      console.error("Delete error:", err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleExport = async (format: ExportFormat | 'pdf') => {
    if (!itinerary) return;

    try {
      if (format === 'pdf') {
        await pdfExportService.downloadPDF(itinerary, days);
        showToast("PDF 导出成功", "success");
        return;
      }

      const data = exportService.exportItinerary(itinerary, days, { format });
      await exportService.downloadFile(data);
      showToast(`${format.toUpperCase()} 导出成功`, "success");
    } catch (err) {
      showToast(formatServiceError("导出服务", err), "error");
      console.error("Export error:", err);
    }
  };

  const handleShareSummary = async () => {
    if (!itinerary) return;

    try {
      const data = exportService.exportShareText(itinerary, days);
      const result = await exportService.shareOrCopy(data);
      showToast(result === "shared" ? "已打开系统分享" : "分享摘要已复制", "success");
    } catch (err) {
      showToast("分享失败，请重试", "error");
      console.error("Share itinerary error:", err);
    }
  };

  const handleOfflinePackage = async () => {
    if (!itinerary) return;

    try {
      const data = exportService.exportOfflinePackage(itinerary, days, {
        packingItems,
        aiCheckResult,
      });
      await exportService.downloadFile(data);
      showToast("离线行程包已导出", "success");
    } catch (err) {
      showToast("导出离线包失败，请重试", "error");
      console.error("Offline package export error:", err);
    }
  };

  const runAIItineraryCheck = async () => {
    if (!itinerary) return;

    if (!llmConfig?.apiKey) {
      showToast("请先在系统设置中配置 AI API Key", "error");
      return;
    }

    setAiCheckLoading(true);
    try {
      const llm = createLLMService(llmConfig);
      const deterministicIssues = analyzeItineraryIssues(itinerary, days, parseNodes);
      const prompt = `你是资深旅行行程质检顾问。请对下面行程做一次可执行性体检，用中文输出，保持简洁但具体。

请按以下结构输出：
1. 总体评分：0-100 分，并说明原因
2. 主要风险：时间、路线、天气、预算、定位、体力节奏
3. 优先修改建议：按影响排序给出 3-6 条
4. 每日微调建议：只列有必要调整的日期
5. 出发前确认事项

行程信息：
${JSON.stringify({
        itinerary,
        days: days.map((day) => ({
          day_number: day.day_number,
          date: day.date,
          daily_budget: day.daily_budget,
          nodes: parseNodes(day.nodes),
        })),
        deterministicIssues,
        packingItems,
        weather: weatherData,
      }, null, 2)}`;

      const response = await llm.chat([
        { role: "system", content: "你是旅行行程体检助手，只输出可执行建议，不要泛泛而谈。" },
        { role: "user", content: prompt },
      ], 0.3, 4096);

      setAiCheckResult(response.content);
      showToast("AI 行程体检已完成", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "AI 行程体检失败，请重试", "error");
      console.error("AI itinerary check error:", err);
    } finally {
      setAiCheckLoading(false);
    }
  };

  const handleSaveActualCost = async () => {
    if (!itinerary || !id) return;

    const actualCost = Math.max(Number(actualCostDraft) || 0, 0);
    try {
      await ItineraryService.update(parseInt(id), { actual_cost: actualCost });
      const updated = await ItineraryService.getById(parseInt(id));
      if (updated) {
        setItinerary(updated);
        setCurrentItinerary(updated);
      }
      showToast("实际花费已更新", "success");
    } catch (err) {
      showToast("保存实际花费失败，请重试", "error");
      console.error("Save actual cost error:", err);
    }
  };

  const parseNodes = (nodesJson: string): ItineraryNode[] => {
    try {
      return JSON.parse(nodesJson);
    } catch {
      return [];
    }
  };

  const getRoutableNodes = (nodes: ItineraryNode[]) =>
    nodes.filter((node) => node.location && node.location.lat && node.location.lng);

  const planDailyRoute = async (day: ItineraryDay, mode: DailyRouteMode = dailyRoutes[day.id]?.mode || "driving") => {
    const nodes = parseNodes(day.nodes);
    const routableNodes = getRoutableNodes(nodes);

    if (routableNodes.length < 2) {
      setDailyRoutes((prev) => ({
        ...prev,
        [day.id]: {
          mode,
          loading: false,
          error: "至少需要两个已选择地点的日程，才能生成今日路线。",
          segments: [],
        },
      }));
      return;
    }

    setDailyRoutes((prev) => ({
      ...prev,
      [day.id]: {
        mode,
        loading: true,
        error: null,
        segments: prev[day.id]?.segments || [],
      },
    }));

    try {
      await mapService.init();
      const segments: DailyRouteSegment[] = [];

      for (let index = 0; index < routableNodes.length - 1; index += 1) {
        const from = routableNodes[index];
        const to = routableNodes[index + 1];
        const origin = from.location!;
        const destination = to.location!;

        let result: RouteResult | null = null;
        if (mode === "walking") {
          result = await mapService.getWalkingRoute(origin, destination);
        } else if (mode === "transit") {
          result = await mapService.getTransitRoute(origin, destination, itinerary?.destination || "北京");
        } else {
          result = await mapService.getDrivingRoute(origin, destination, "fastest");
        }

        if (result) {
          segments.push({ from, to, result });
        }
      }

      setDailyRoutes((prev) => ({
        ...prev,
        [day.id]: {
          mode,
          loading: false,
          error: segments.length > 0 ? null : "未能生成路线，请检查地点坐标或地图 Key。",
          segments,
        },
      }));
    } catch (err) {
      console.error("Daily route planning error:", err);
      setDailyRoutes((prev) => ({
        ...prev,
        [day.id]: {
          mode,
          loading: false,
          error: formatServiceError("今日路线", err),
          segments: [],
        },
      }));
    }
  };

  const startEditNode = (dayId: number, nodeIndex: number, node: ItineraryNode) => {
    setEditingDayId(dayId);
    setEditingNodeIndex(nodeIndex);
    setEditNodeData({ ...node });
  };

  const cancelEditNode = () => {
    setEditingDayId(null);
    setEditingNodeIndex(null);
    setEditNodeData(null);
  };

  const saveNode = async (dayId: number, nodeIndex: number, nodeData: ItineraryNode) => {
    try {
      const day = days.find((d) => d.id === dayId);
      if (!day) return;

      const nodes = parseNodes(day.nodes);
      nodes[nodeIndex] = nodeData;

      await ItineraryDayService.updateNodes(day.id, nodes);

      setDays((prev) =>
        prev.map((d) =>
          d.id === dayId ? { ...d, nodes: JSON.stringify(nodes) } : d
        )
      );

      showToast("日程更新成功", "success");
      cancelEditNode();
    } catch (err) {
      showToast("保存失败，请重试", "error");
      console.error("Save node error:", err);
    }
  };

  const handleLocationSearch = async (keyword: string) => {
    if (!keyword.trim()) {
      setLocationSearchResults([]);
      return;
    }

    setLocationSearchLoading(true);
    try {
      const results = await poiService.searchByKeyword(keyword, itinerary?.destination);
      setLocationSearchResults(results);
    } catch (error) {
      console.error("Location search error:", error);
      showToast(formatServiceError("地点搜索", error), "error");
      setLocationSearchResults([]);
    } finally {
      setLocationSearchLoading(false);
    }
  };

  const selectLocation = (poi: POIResult) => {
    if (editNodeData) {
      setEditNodeData({
        ...editNodeData,
        name: poi.name,
        location: { lat: poi.location.lat, lng: poi.location.lng },
      });
    }
    setShowLocationPicker(false);
    setLocationSearchKeyword("");
    setLocationSearchResults([]);
  };

  const openAIEdit = (target: AIEditTarget, instruction: string) => {
    setAiEditTarget(target);
    setAiEditInstruction(instruction);
    setAiEditOpen(true);
  };

  const parseAINodesResponse = (content: string): ItineraryNode[] | null => {
    try {
      const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const parsed = JSON.parse(cleaned);
      const nodes = Array.isArray(parsed) ? parsed : parsed.nodes;

      if (!Array.isArray(nodes)) return null;

      return nodes
        .filter((node: any) => node && typeof node.name === "string")
        .map((node: any) => ({
          type: node.type || "activity",
          name: node.name || "",
          start_time: node.start_time || "09:00",
          end_time: node.end_time || "10:00",
          duration: Number(node.duration) || 60,
          budget: Number(node.budget) || 0,
          location: node.location,
          notes: node.notes || "",
          booking_url: node.booking_url,
          completed: false,
        }));
    } catch (error) {
      console.error("AI edit response parse failed:", error, content);
      return null;
    }
  };

  const applyAIEdit = async () => {
    if (!aiEditTarget || !itinerary) return;

    if (!llmConfig?.apiKey) {
      showToast("请先在系统设置中配置 AI API Key", "error");
      return;
    }

    const day = days.find((item) => item.id === aiEditTarget.dayId);
    if (!day) return;

    const nodes = parseNodes(day.nodes);
    const targetNode = aiEditTarget.type === "node" ? nodes[aiEditTarget.nodeIndex] : null;

    if (aiEditTarget.type === "node" && !targetNode) {
      showToast("未找到要调整的日程节点", "error");
      return;
    }

    setAiEditLoading(true);

    try {
      const llm = createLLMService(llmConfig);
      const prompt = `你是旅行行程编辑助手。请根据用户要求局部调整行程，只返回 JSON，不要解释。

返回格式必须为：
{"nodes":[{"type":"transport|attraction|dining|hotel|activity|free_time","name":"名称","start_time":"HH:mm","end_time":"HH:mm","duration":分钟数,"budget":数字,"location":{"lat":数字,"lng":数字},"notes":"备注"}]}

要求：
- 如果是调整整天，请返回这一天完整的新 nodes 数组。
- 如果是替换单个安排，请返回只包含 1 个节点的 nodes 数组。
- 尽量保留合理时间顺序、预算和已有地点坐标；不知道坐标时可以省略 location。
- 节点 type 只能使用 transport、attraction、dining、hotel、activity、free_time。

行程：${itinerary.title}
目的地：${itinerary.destination}
日期：第 ${day.day_number} 天 ${day.date}
当前当天安排：
${JSON.stringify(nodes, null, 2)}
${targetNode ? `需要替换的节点：${JSON.stringify(targetNode, null, 2)}` : ""}

用户要求：${aiEditInstruction}`;

      const response = await llm.chat([
        { role: "system", content: "你只返回严格 JSON，不要使用 Markdown。" },
        { role: "user", content: prompt },
      ], 0.4, 4096);

      const aiNodes = parseAINodesResponse(response.content);
      if (!aiNodes || aiNodes.length === 0) {
        showToast("AI 返回结果无法解析，请换个要求再试", "error");
        return;
      }

      const nextNodes = aiEditTarget.type === "node"
        ? nodes.map((node, index) => index === aiEditTarget.nodeIndex ? aiNodes[0] : node)
        : aiNodes;

      await ItineraryDayService.updateNodes(day.id, nextNodes);
      setDays((prev) =>
        prev.map((item) =>
          item.id === day.id ? { ...item, nodes: JSON.stringify(nextNodes) } : item
        )
      );
      setDailyRoutes((prev) => {
        const next = { ...prev };
        delete next[day.id];
        return next;
      });
      setAiEditOpen(false);
      setAiEditTarget(null);
      setAiEditInstruction("");
      showToast("AI 已更新局部行程", "success");
    } catch (error) {
      console.error("AI edit failed:", error);
      showToast(error instanceof Error ? error.message : "AI 调整失败，请重试", "error");
    } finally {
      setAiEditLoading(false);
    }
  };

  const deleteNode = async (dayId: number, nodeIndex: number) => {
    try {
      const day = days.find((d) => d.id === dayId);
      if (!day) return;

      const nodes = parseNodes(day.nodes);
      nodes.splice(nodeIndex, 1);

      await ItineraryDayService.updateNodes(day.id, nodes);

      setDays((prev) =>
        prev.map((d) =>
          d.id === dayId ? { ...d, nodes: JSON.stringify(nodes) } : d
        )
      );

      showToast("日程已删除", "success");
    } catch (err) {
      showToast("删除失败，请重试", "error");
      console.error("Delete node error:", err);
    }
  };

  const addNode = async (dayId: number) => {
    try {
      const day = days.find((d) => d.id === dayId);
      if (!day) return;

      const nodes = parseNodes(day.nodes);
      const newNode: ItineraryNode = {
        type: "activity",
        name: "新活动",
        start_time: "09:00",
        end_time: "10:00",
        duration: 60,
        budget: 0,
      };

      nodes.push(newNode);

      await ItineraryDayService.updateNodes(day.id, nodes);

      setDays((prev) =>
        prev.map((d) =>
          d.id === dayId ? { ...d, nodes: JSON.stringify(nodes) } : d
        )
      );

      showToast("已添加新日程", "success");
    } catch (err) {
      showToast("添加失败，请重试", "error");
      console.error("Add node error:", err);
    }
  };

  const toggleFavoritePOI = async (poi: POIResult | POIDetail) => {
    try {
      const exists = favoritePois.some((favorite) => favorite.poi_id === poi.id);
      if (exists) {
        await FavoritePOIService.deleteByPoiId(poi.id);
        showToast("已取消收藏", "success");
      } else {
        await FavoritePOIService.upsertFromPOI(poi);
        showToast("已加入想去清单", "success");
      }
      await loadFavorites();
    } catch (err) {
      showToast("收藏操作失败，请重试", "error");
      console.error("Favorite toggle error:", err);
    }
  };

  const openAddPOIToItinerary = (poi: POIResult | POIDetail) => {
    if (days.length === 0) {
      showToast("当前行程还没有日期，无法添加地点", "error");
      return;
    }

    setPoiToAdd(poi as POIDetail);
    setTargetDayId(days[0].id);
    setTargetStartTime("09:00");
    setTargetDuration(getPOINodeType(poi.type) === "dining" ? 90 : 120);
  };

  const addPOIToDay = async () => {
    if (!poiToAdd || !targetDayId) return;

    const day = days.find((item) => item.id === targetDayId);
    if (!day) return;

    try {
      const nodes = parseNodes(day.nodes);
      const nextNode = buildPOINode(poiToAdd, targetStartTime, Math.max(Number(targetDuration) || 60, 15));
      const nextNodes = [...nodes, nextNode].sort(
        (a, b) => (timeToMinutes(a.start_time) ?? 0) - (timeToMinutes(b.start_time) ?? 0)
      );

      await ItineraryDayService.updateNodes(day.id, nextNodes);
      setDays((prev) =>
        prev.map((item) =>
          item.id === day.id ? { ...item, nodes: JSON.stringify(nextNodes) } : item
        )
      );
      setDailyRoutes((prev) => {
        const next = { ...prev };
        delete next[day.id];
        return next;
      });
      setPoiToAdd(null);
      showToast(`已将「${poiToAdd.name}」加入第 ${day.day_number} 天`, "success");
    } catch (err) {
      showToast("加入行程失败，请重试", "error");
      console.error("Add POI to itinerary error:", err);
    }
  };

  const addPackingItem = async () => {
    if (!itinerary || !newPackingText.trim()) return;

    try {
      await PackingItemService.create(itinerary.id, newPackingText, newPackingCategory, "manual");
      setNewPackingText("");
      await loadPackingItems(itinerary, days);
      showToast("已添加行前事项", "success");
    } catch (err) {
      showToast("添加清单失败，请重试", "error");
      console.error("Add packing item error:", err);
    }
  };

  const togglePackingItem = async (item: PackingItem, checked: boolean) => {
    try {
      await PackingItemService.setChecked(item.id, checked);
      setPackingItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, checked: checked ? 1 : 0 } : entry
        )
      );
    } catch (err) {
      showToast("更新清单失败，请重试", "error");
      console.error("Toggle packing item error:", err);
    }
  };

  const deletePackingItem = async (itemId: number) => {
    try {
      await PackingItemService.delete(itemId);
      setPackingItems((prev) => prev.filter((item) => item.id !== itemId));
      showToast("已删除行前事项", "success");
    } catch (err) {
      showToast("删除清单失败，请重试", "error");
      console.error("Delete packing item error:", err);
    }
  };

  const syncActualCostFromExpenses = async (nextExpenses: Expense[]) => {
    if (!itinerary) return;

    const total = getExpenseTotal(nextExpenses);
    await ItineraryService.update(itinerary.id, { actual_cost: total });
    const updated = await ItineraryService.getById(itinerary.id);
    if (updated) {
      setItinerary(updated);
      setCurrentItinerary(updated);
      setActualCostDraft(String(updated.actual_cost || 0));
    }
  };

  const addExpense = async () => {
    if (!itinerary) return;

    const amount = Number(expenseDraft.amount);
    if (!amount || amount <= 0) {
      showToast("请输入有效的费用金额", "error");
      return;
    }

    const selectedDayId = expenseDraft.dayId ? Number(expenseDraft.dayId) : null;
    const selectedNodeIndex = expenseDraft.nodeIndex !== "" ? Number(expenseDraft.nodeIndex) : null;

    try {
      await ExpenseService.create({
        itinerary_id: itinerary.id,
        day_id: selectedDayId,
        node_index: selectedNodeIndex,
        category: expenseDraft.category,
        amount,
        note: expenseDraft.note,
        payment_method: expenseDraft.paymentMethod,
        spent_at: expenseDraft.spentAt,
      });
      const rows = await ExpenseService.getByItineraryId(itinerary.id);
      setExpenses(rows);
      await syncActualCostFromExpenses(rows);
      setExpenseDraft((prev) => ({
        ...prev,
        amount: "",
        note: "",
        nodeIndex: "",
      }));
      showToast("费用已记录", "success");
    } catch (err) {
      showToast("记录费用失败，请重试", "error");
      console.error("Add expense error:", err);
    }
  };

  const deleteExpense = async (expenseId: number) => {
    if (!itinerary) return;

    try {
      await ExpenseService.delete(expenseId);
      const rows = await ExpenseService.getByItineraryId(itinerary.id);
      setExpenses(rows);
      await syncActualCostFromExpenses(rows);
      showToast("费用记录已删除", "success");
    } catch (err) {
      showToast("删除费用失败，请重试", "error");
      console.error("Delete expense error:", err);
    }
  };

  const generateOfflineCache = async () => {
    if (!itinerary) return;

    setOfflineCacheLoading(true);
    try {
      const snapshot = buildOfflineItinerarySnapshot(itinerary, days);
      await OfflineItineraryCacheService.upsert(itinerary.id, JSON.stringify(snapshot));
      setOfflineSnapshot(snapshot);
      setOfflineCacheUpdatedAt(new Date().toISOString());
      showToast("离线行程缓存已更新", "success");
    } catch (err) {
      showToast("生成离线缓存失败，请重试", "error");
      console.error("Generate offline cache error:", err);
    } finally {
      setOfflineCacheLoading(false);
    }
  };

  const updateNodeReview = async (
    dayId: number,
    nodeIndex: number,
    updates: NonNullable<ItineraryNode["review"]>
  ) => {
    const day = days.find((item) => item.id === dayId);
    if (!day) return;

    try {
      const nodes = parseNodes(day.nodes);
      const currentNode = nodes[nodeIndex];
      if (!currentNode) return;
      nodes[nodeIndex] = {
        ...currentNode,
        review: {
          ...currentNode.review,
          ...updates,
        },
      };
      await ItineraryDayService.updateNodes(day.id, nodes);
      setDays((prev) =>
        prev.map((item) =>
          item.id === dayId ? { ...item, nodes: JSON.stringify(nodes) } : item
        )
      );
    } catch (err) {
      showToast("保存回顾失败，请重试", "error");
      console.error("Update review error:", err);
    }
  };

  const saveItineraryPreferences = async () => {
    if (!itinerary) return;

    const allNodes = days.flatMap((day) => parseNodes(day.nodes));
    const attractionCount = allNodes.filter((node) => node.type === "attraction").length;
    const diningCount = allNodes.filter((node) => node.type === "dining").length;
    const hotelNames = allNodes.filter((node) => node.type === "hotel").map((node) => node.name).filter(Boolean);
    const dailyActivityAverage = days.length > 0 ? allNodes.length / days.length : 0;
    const nextTravelTypes = new Set<string>();
    if (attractionCount > 0) nextTravelTypes.add("文化景点");
    if (diningCount > 0) nextTravelTypes.add("美食探索");
    if (allNodes.some((node) => node.type === "activity")) nextTravelTypes.add("城市漫游");
    const budgetPerDay = days.length > 0 ? Math.round((itinerary.total_budget || 0) / days.length) : 0;
    const nextPrefs = {
      travel_types: JSON.stringify(Array.from(nextTravelTypes)),
      budget_min: userPreferences?.budget_min || Math.max(0, budgetPerDay - 300),
      budget_max: Math.max(userPreferences?.budget_max || 0, budgetPerDay + 500),
      pace_preference: dailyActivityAverage <= 4 ? "slow" : dailyActivityAverage >= 7 ? "fast" : "moderate",
      accommodation_types: hotelNames.length > 0 ? JSON.stringify(hotelNames.slice(0, 3)) : userPreferences?.accommodation_types,
    };

    try {
      await UserPreferencesService.update(nextPrefs);
      const updated = await UserPreferencesService.get();
      setUserPreferences(updated);
      showToast("已将当前行程特征保存到偏好记忆", "success");
    } catch (err) {
      showToast("保存偏好失败，请重试", "error");
      console.error("Save preferences error:", err);
    }
  };

  const openNodeExpenseDraft = (day: ItineraryDay, nodeIndex: number, node: ItineraryNode) => {
    setExpenseDraft((prev) => ({
      ...prev,
      dayId: String(day.id),
      nodeIndex: String(nodeIndex),
      category: getExpenseCategoryForNodeType(node.type),
      amount: node.budget > 0 ? String(node.budget) : "",
      note: node.name,
      spentAt: new Date().toISOString().slice(0, 10),
    }));
    setActiveTab("budget");
    showToast(`已为「${node.name}」预填记账信息`, "success");
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (error || !itinerary) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Button variant="outline" onClick={() => navigate("/itineraries")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回列表
        </Button>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error || "行程不存在"}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const tripDays = getDaysDiff(itinerary.start_date, itinerary.end_date);
  const plannedCost = getTripPlannedCost(days, parseNodes);
  const budgetUsagePercent = itinerary.total_budget > 0
    ? Math.min(100, Math.round((plannedCost / itinerary.total_budget) * 100))
    : 0;
  const actualUsagePercent = itinerary.total_budget > 0
    ? Math.min(100, Math.round((itinerary.actual_cost / itinerary.total_budget) * 100))
    : 0;
  const budgetLeft = Math.max((itinerary.total_budget || 0) - plannedCost, 0);
  const issues = analyzeItineraryIssues(itinerary, days, parseNodes);
  const blockingIssues = issues.filter((issue) => issue.severity === "error").length;
  const warningIssues = issues.filter((issue) => issue.severity === "warning").length;
  const budgetCategories = getBudgetCategories(days, parseNodes);
  const expenseTotal = getExpenseTotal(expenses);
  const expenseUsagePercent = itinerary.total_budget > 0
    ? Math.min(100, Math.round((expenseTotal / itinerary.total_budget) * 100))
    : 0;
  const expenseCategoryTotals = getExpenseCategoryTotals(expenses);
  const expenseLeft = Math.max((itinerary.total_budget || 0) - expenseTotal, 0);
  const selectedExpenseDay = days.find((day) => String(day.id) === expenseDraft.dayId);
  const selectedExpenseDayNodes = selectedExpenseDay ? parseNodes(selectedExpenseDay.nodes) : [];
  const favoriteIds = new Set(favoritePois.map((favorite) => favorite.poi_id));
  const checkedPackingCount = packingItems.filter((item) => Boolean(item.checked)).length;
  const packingProgress = packingItems.length > 0
    ? Math.round((checkedPackingCount / packingItems.length) * 100)
    : 0;
  const packingGroups = packingItems.reduce<Record<string, PackingItem[]>>((groups, item) => {
    const category = item.category || "其他";
    groups[category] = groups[category] || [];
    groups[category].push(item);
    return groups;
  }, {});
  const itinerarySegments: ItinerarySegment[] = parseItinerarySegments(itinerary, days);
  const allReviewNodes = days.flatMap((day) =>
    parseNodes(day.nodes).map((node, index) => ({ day, node, index }))
  );
  const completedReviewCount = allReviewNodes.filter((item) => item.node.review?.completed || item.node.completed).length;
  const pendingReviewCount = Math.max(allReviewNodes.length - completedReviewCount, 0);
  const reviewBudgetDelta = expenseTotal - plannedCost;

  return (
    <div className="space-y-6 animate-fade-in">
      {currentToasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => removeToast(toast.id)}
        />
      ))}

      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="outline" onClick={() => navigate("/itineraries")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回列表
        </Button>
        {!isEditing ? (
          <>
            <Button onClick={() => setIsEditing(true)}>
              <Edit2 className="mr-2 h-4 w-4" />
              编辑行程
            </Button>
            {(() => {
              const executionStatus = tripProgress?.status || 'not_started';
              if (executionStatus === 'not_started') {
                return (
                  <Button onClick={handleExecute} className="bg-green-600 hover:bg-green-700">
                    <Play className="mr-2 h-4 w-4" />
                    启动行程
                  </Button>
                );
              } else if (executionStatus === 'in_progress') {
                return (
                  <Button onClick={handleExecute} variant="outline" className="border-green-500 text-green-600">
                    <RotateCcw className="mr-2 h-4 w-4" />
                    继续行程
                  </Button>
                );
              } else if (executionStatus === 'paused') {
                return (
                  <Button onClick={handleExecute} className="bg-green-600 hover:bg-green-700">
                    <Play className="mr-2 h-4 w-4" />
                    恢复行程
                  </Button>
                );
              } else {
                return (
                  <Button onClick={handleExecute} variant="outline" className="border-blue-500 text-blue-600">
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    查看行程
                  </Button>
                );
              }
            })()}
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deletingId !== null}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {deletingId !== null ? "删除中..." : "删除行程"}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={handleSave}>
              <Save className="mr-2 h-4 w-4" />
              保存
            </Button>
            <Button variant="outline" onClick={() => setIsEditing(false)}>
              <X className="mr-2 h-4 w-4" />
              取消
            </Button>
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              {isEditing ? (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="edit-title">标题</Label>
                    <Input
                      id="edit-title"
                      value={editData.title || ""}
                      onChange={(e) => setEditData({ ...editData, title: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="edit-destination">目的地</Label>
                      <Input
                        id="edit-destination"
                        value={editData.destination || ""}
                        onChange={(e) => setEditData({ ...editData, destination: e.target.value })}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-status">状态</Label>
                      <select
                        id="edit-status"
                        value={editData.status || "draft"}
                        onChange={(e) => setEditData({ ...editData, status: e.target.value as Itinerary["status"] })}
                        className="flex h-9 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-1 pr-8 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                      >
                        <option value="draft">草稿</option>
                        <option value="confirmed">已确认</option>
                        <option value="completed">已完成</option>
                      </select>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <CardTitle className="text-2xl">{itinerary.title}</CardTitle>
                    <Badge variant={statusMap[itinerary.status].variant}>
                      {statusMap[itinerary.status].label}
                    </Badge>
                  </div>
                  <CardDescription className="flex items-center gap-1 text-base">
                    <MapPin className="h-4 w-4" />
                    {itinerary.destination}
                  </CardDescription>
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-muted rounded-lg">
                <Calendar className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">旅行日期</p>
                {isEditing ? (
                  <div className="flex gap-2 mt-1">
                    <Input
                      type="date"
                      value={editData.start_date || ""}
                      onChange={(e) => setEditData({ ...editData, start_date: e.target.value })}
                      className="w-36"
                    />
                    <span className="self-center">至</span>
                    <Input
                      type="date"
                      value={editData.end_date || ""}
                      onChange={(e) => setEditData({ ...editData, end_date: e.target.value })}
                      className="w-36"
                    />
                  </div>
                ) : (
                  <p className="font-medium">
                    {formatDate(itinerary.start_date)} - {formatDate(itinerary.end_date)}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">{tripDays} 天</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-muted rounded-lg">
                <DollarSign className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">预算</p>
                {isEditing ? (
                  <Input
                    type="number"
                    value={editData.total_budget || ""}
                    onChange={(e) => setEditData({ ...editData, total_budget: parseFloat(e.target.value) || 0 })}
                    className="mt-1 w-32"
                    placeholder="0"
                  />
                ) : (
                  <p className="font-medium">{formatCurrency(itinerary.total_budget)}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-muted rounded-lg">
                <MapPin className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">实际花费</p>
                {isEditing ? (
                  <Input
                    type="number"
                    value={editData.actual_cost || ""}
                    onChange={(e) => setEditData({ ...editData, actual_cost: parseFloat(e.target.value) || 0 })}
                    className="mt-1 w-32"
                    placeholder="0"
                  />
                ) : (
                  <p className="font-medium">
                    {itinerary.actual_cost > 0
                      ? formatCurrency(itinerary.actual_cost)
                      : "未记录"}
                  </p>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Separator />

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Cloud className="h-5 w-5" />
              目的地天气
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => loadWeather(itinerary.destination)}
              disabled={weatherLoading}
            >
              <RefreshCw className={`h-3 w-3 ${weatherLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <CardDescription>
            {itinerary.destination} 的天气预报
          </CardDescription>
        </CardHeader>
        <CardContent>
          {weatherLoading ? (
            <div className="flex justify-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : weatherData ? (
            <div className="space-y-4">
              <div className="flex items-center gap-6 p-4 rounded-lg bg-muted/50">
                <div className="text-6xl">{weatherData.current.icon}</div>
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">当前天气</p>
                  <p className="text-3xl font-bold">
                    {weatherData.current.temperature}°C
                  </p>
                  <p className="text-muted-foreground">
                    {weatherData.current.weather_description}
                  </p>
                </div>
                <div className="text-right space-y-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Droplets className="h-4 w-4" />
                    <span>{weatherData.current.humidity}%</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Wind className="h-4 w-4" />
                    <span>{weatherData.current.wind_speed} km/h</span>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <div className="flex gap-2 pb-2 min-w-max">
                  {weatherData.hourly.map((hour, index) => (
                    <div
                      key={index}
                      className="text-center p-2 rounded-lg border min-w-[70px] hover:bg-muted/50 transition-colors"
                    >
                      <p className="text-xs text-muted-foreground mb-1">
                        {hour.time}
                      </p>
                      <p className="text-xl mb-1">{hour.icon}</p>
                      <p className="text-sm font-medium">
                        {hour.temperature}°
                      </p>
                      {hour.precipitation_probability > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {hour.precipitation_probability}%
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              {weatherError || "无法获取天气信息"}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              当地热门景点
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => loadPOI(itinerary.destination)}
              disabled={poiLoading}
            >
              <RefreshCw className={`h-3 w-3 ${poiLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <CardDescription>
            {itinerary.destination} 的推荐景点
          </CardDescription>
        </CardHeader>
        <CardContent>
          {poiLoading ? (
            <div className="flex justify-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : poiData.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {poiData.map((poi) => (
                    <div
                      key={poi.id}
                      className="group p-4 rounded-lg border hover:bg-muted/50 hover:shadow-md transition-all cursor-pointer"
                      onClick={() => handlePOIClick(poi)}
                    >
                      {poi.photos && poi.photos.length > 0 && (
                        <div className="relative mb-3 aspect-video rounded-lg overflow-hidden bg-muted">
                          <img
                            src={poi.photos[0]}
                            alt={poi.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => handleImageError(e, getAttractionImage(poi.name, poi.type))}
                          />
                          <div className="absolute bottom-2 right-2">
                            <Badge variant="secondary" className="bg-black/60 text-white border-none">
                              <Image className="h-3 w-3 mr-1" />
                              {poi.photos.length}
                            </Badge>
                          </div>
                        </div>
                      )}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h4 className="font-medium text-base group-hover:text-primary transition-colors">
                          {poi.name}
                        </h4>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleFavoritePOI(poi);
                            }}
                            title={favoriteIds.has(poi.id) ? "取消收藏" : "收藏"}
                          >
                            <Heart className={cn("h-4 w-4", favoriteIds.has(poi.id) && "fill-current text-red-500")} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={(event) => {
                              event.stopPropagation();
                              openAddPOIToItinerary(poi);
                            }}
                            title="加入行程"
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                          {poi.rating && !isNaN(poi.rating) && (
                            <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-200 border-amber-200">
                              <span className="mr-1">⭐</span>
                              <span>{poi.rating}</span>
                            </Badge>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                        {poi.address}
                      </p>
                      <div className="flex items-center justify-between">
                        <div className="flex flex-wrap gap-1">
                          {poi.tags && poi.tags.length > 0 && (
                            poi.tags.slice(0, 3).map((tag, tagIdx) => (
                              <span
                                key={tagIdx}
                                className="text-xs px-2 py-0.5 bg-muted rounded-full text-muted-foreground"
                              >
                                {tag}
                              </span>
                            ))
                          )}
                        </div>
                        {poi.price !== undefined && !isNaN(poi.price) && (
                          <span className="text-sm font-semibold text-primary">
                            {poi.price > 0 ? `¥${poi.price}` : '免费'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              {poiError || "无法获取景点信息"}
            </div>
          )}
        </CardContent>
      </Card>

      <Separator />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="overview">概览</TabsTrigger>
          <TabsTrigger value="timeline">时间轴</TabsTrigger>
          <TabsTrigger value="daily">每日行程</TabsTrigger>
          <TabsTrigger value="route-map">路线地图</TabsTrigger>
          <TabsTrigger value="wishlist">想去</TabsTrigger>
          <TabsTrigger value="packing">行前清单</TabsTrigger>
          <TabsTrigger value="checks">行程体检</TabsTrigger>
          <TabsTrigger value="offline">离线缓存</TabsTrigger>
          <TabsTrigger value="review">旅行回顾</TabsTrigger>
          <TabsTrigger value="segments">多城市</TabsTrigger>
          <TabsTrigger value="budget">预算</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>行程概览</CardTitle>
              <CardDescription>共 {days.length} 天行程安排</CardDescription>
            </CardHeader>
            <CardContent>
              {days.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  暂无详细日程安排
                </p>
              ) : (
                <div className="space-y-4">
                  {days.map((day) => {
                    const nodes = parseNodes(day.nodes);
                    return (
                      <div
                        key={day.id}
                        className="flex items-start gap-4 p-4 rounded-lg border hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex-shrink-0 w-16 text-center">
                          <p className="text-2xl font-bold text-primary">
                            {day.day_number}
                          </p>
                          <p className="text-xs text-muted-foreground">Day</p>
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">{formatDate(day.date)}</p>
                          <div className="flex flex-wrap gap-2 mt-2">
                            {nodes.map((node, idx) => {
                              const Icon = nodeTypeIcons[node.type];
                              return (
                                <Badge
                                  key={idx}
                                  variant="secondary"
                                  className="flex items-center gap-1 cursor-pointer hover:bg-secondary/80"
                                  onClick={() => startEditNode(day.id, idx, node)}
                                >
                                  <Icon className="h-3 w-3" />
                                  {node.name}
                                </Badge>
                              );
                            })}
                          </div>
                          {nodes.length === 0 && (
                            <p className="text-sm text-muted-foreground">
                              暂无安排
                            </p>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="mt-2 h-7"
                            onClick={() => addNode(day.id)}
                          >
                            <Plus className="h-3 w-3 mr-1" />
                            添加日程
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline" className="mt-6 space-y-6">
          {days.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <p className="text-muted-foreground">暂无可展示的时间轴</p>
              </CardContent>
            </Card>
          ) : (
            days.map((day) => {
              const nodes = parseNodes(day.nodes)
                .slice()
                .sort((a, b) => (timeToMinutes(a.start_time) ?? 0) - (timeToMinutes(b.start_time) ?? 0));
              const dayCost = getDayBudgetTotal(nodes);

              return (
                <Card key={`timeline-${day.id}`}>
                  <CardHeader>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <CardTitle>第 {day.day_number} 天时间轴</CardTitle>
                        <CardDescription>{formatDate(day.date)}</CardDescription>
                      </div>
                      <Badge variant="secondary">{formatCurrency(dayCost)}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {nodes.length === 0 ? (
                      <p className="text-muted-foreground">暂无安排</p>
                    ) : (
                      <div className="relative space-y-4 pl-6 before:absolute before:left-2 before:top-2 before:h-[calc(100%-1rem)] before:w-px before:bg-border">
                        {nodes.map((node, index) => {
                          const Icon = nodeTypeIcons[node.type];
                          const start = timeToMinutes(node.start_time);
                          const end = timeToMinutes(node.end_time);
                          const previous = nodes[index - 1];
                          const previousEnd = previous ? timeToMinutes(previous.end_time) : null;
                          const gap = previousEnd !== null && start !== null ? start - previousEnd : null;

                          return (
                            <div key={`${node.name}-${index}`} className="relative">
                              <div className="absolute -left-[1.35rem] top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary ring-4 ring-background" />
                              {gap !== null && gap > 0 && index > 0 && (
                                <div className="mb-2 text-xs text-muted-foreground">
                                  间隔 {gap} 分钟
                                </div>
                              )}
                              <div className="rounded-lg border bg-background p-4">
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <Icon className="h-4 w-4 text-primary" />
                                      <span className="font-medium">{node.name}</span>
                                      <Badge variant="outline" className="text-xs">
                                        {nodeTypeLabels[node.type]}
                                      </Badge>
                                    </div>
                                    <div className="mt-2 flex flex-wrap gap-3 text-sm text-muted-foreground">
                                      <span className="flex items-center gap-1">
                                        <Clock className="h-3 w-3" />
                                        {start !== null ? formatMinutesLabel(start) : node.start_time} - {end !== null ? formatMinutesLabel(end) : node.end_time}
                                      </span>
                                      <span className="flex items-center gap-1">
                                        <Timer className="h-3 w-3" />
                                        {node.duration} 分钟
                                      </span>
                                      {node.location && (
                                        <span className="flex items-center gap-1">
                                          <MapPin className="h-3 w-3" />
                                          已定位
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  {node.budget > 0 && (
                                    <span className="text-sm font-semibold text-primary">
                                      {formatCurrency(node.budget)}
                                    </span>
                                  )}
                                </div>
                                {node.notes && (
                                  <p className="mt-2 text-sm text-muted-foreground">{node.notes}</p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="daily" className="mt-6 space-y-6">
          {days.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <p className="text-muted-foreground">暂无详细日程安排</p>
              </CardContent>
            </Card>
          ) : (
            days.map((day) => {
              const nodes = parseNodes(day.nodes);
              const weatherTips = buildWeatherTripTips(day, nodes, weatherData);
              return (
                <Card key={day.id}>
                  <CardHeader>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold">
                        {day.day_number}
                      </div>
                      <div>
                        <CardTitle>第 {day.day_number} 天</CardTitle>
                        <CardDescription>{formatDate(day.date)}</CardDescription>
                      </div>
                      <div className="flex flex-wrap gap-2 sm:ml-auto">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openAIEdit({ type: "day", dayId: day.id }, "重新生成这一天的安排，保留目的地和日期，整体更顺畅。")}
                        >
                          <Sparkles className="h-4 w-4 mr-1" />
                          重新生成
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openAIEdit({ type: "day", dayId: day.id }, "把这一天调整为更轻松的节奏，减少赶路和密集景点。")}
                        >
                          <Sparkles className="h-4 w-4 mr-1" />
                          放慢节奏
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openAIEdit({ type: "day", dayId: day.id }, "在尽量保留体验的前提下，降低这一天的预算。")}
                        >
                          <Sparkles className="h-4 w-4 mr-1" />
                          控制预算
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => addNode(day.id)}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          添加日程
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {weatherTips.length > 0 && (
                      <Alert className="mb-4 border-amber-200 bg-amber-50 text-amber-950">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          <div className="space-y-1">
                            {weatherTips.map((tip, tipIndex) => (
                              <p key={tipIndex}>{tip}</p>
                            ))}
                          </div>
                        </AlertDescription>
                      </Alert>
                    )}

                    {nodes.length === 0 ? (
                      <p className="text-muted-foreground">暂无安排</p>
                    ) : (
                      <div className="space-y-4">
                        {nodes.map((node, idx) => {
                          const Icon = nodeTypeIcons[node.type];
                          const isEditingNode = editingDayId === day.id && editingNodeIndex === idx;
                          const nodeActualSpend = getNodeExpenseTotal(expenses, day.id, idx);
                          const reservation = node.reservation;
                          const hasReservation = Boolean(
                            reservation?.order_no ||
                            reservation?.reserved_at ||
                            reservation?.qr_image ||
                            reservation?.notes
                          );

                          if (isEditingNode && editNodeData) {
                            return (
                              <NodeEditForm
                                key={idx}
                                node={editNodeData}
                                dayId={day.id}
                                nodeIndex={idx}
                                onSave={saveNode}
                                onCancel={cancelEditNode}
                                onOpenLocationPicker={() => setShowLocationPicker(true)}
                              />
                            );
                          }

                          return (
                            <div
                              key={idx}
                              className="flex items-start gap-4 p-4 rounded-lg border"
                            >
                              <div className="p-2 bg-muted rounded-lg">
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{node.name}</span>
                                  <Badge variant="outline" className="text-xs">
                                    {nodeTypeLabels[node.type]}
                                  </Badge>
                                </div>
                                <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {node.start_time} - {node.end_time}
                                  </span>
                                  <span>预算 {formatCurrency(node.budget || 0)}</span>
                                  <span className={nodeActualSpend > node.budget && node.budget > 0 ? "text-amber-600" : ""}>
                                    已花 {formatCurrency(nodeActualSpend)}
                                  </span>
                                </div>
                                {node.notes && (
                                  <p className="text-sm text-muted-foreground mt-2">
                                    {node.notes}
                                  </p>
                                )}
                                {node.location && (
                                  <div className="flex items-center gap-1 mt-2 text-sm text-muted-foreground">
                                    <MapPin className="h-3 w-3" />
                                    <span>已定位</span>
                                  </div>
                                )}
                                {hasReservation && (
                                  <div className="mt-3 rounded-lg border bg-muted/30 p-3 text-sm">
                                    <div className="mb-2 flex items-center gap-2 font-medium">
                                      <ClipboardCheck className="h-4 w-4 text-primary" />
                                      预订信息
                                    </div>
                                    <div className="grid gap-2 text-muted-foreground sm:grid-cols-2">
                                      {reservation?.order_no && <span>订单号：{reservation.order_no}</span>}
                                      {reservation?.reserved_at && <span>预约：{reservation.reserved_at.replace("T", " ")}</span>}
                                      {reservation?.qr_image && (
                                        <span className="truncate">
                                          凭证：
                                          <a
                                            href={reservation.qr_image}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-primary hover:underline"
                                          >
                                            查看
                                          </a>
                                        </span>
                                      )}
                                      {reservation?.notes && <span className="sm:col-span-2">备注：{reservation.notes}</span>}
                                    </div>
                                  </div>
                                )}
                              </div>
                              <div className="flex flex-col gap-1 sm:flex-row">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openNodeExpenseDraft(day, idx, node)}
                                >
                                  <ReceiptText className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openAIEdit({ type: "node", dayId: day.id, nodeIndex: idx }, `替换「${node.name}」这个安排，找一个更适合当前行程的选择。`)}
                                >
                                  <Sparkles className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => startEditNode(day.id, idx, node)}
                                >
                                  <Edit2 className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                  onClick={() => deleteNode(day.id, idx)}
                                >
                                  <Delete className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {nodes.length > 0 && (
                      <div className="mt-6 rounded-lg border bg-muted/20 p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <h4 className="flex items-center gap-2 font-medium">
                              <Navigation className="h-4 w-4" />
                              今日路线
                            </h4>
                            <p className="mt-1 text-sm text-muted-foreground">
                              已定位 {getRoutableNodes(nodes).length} 个地点，可按日程顺序串联路线。
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {routeModeOptions.map((option) => {
                              const Icon = option.icon;
                              const routeState = dailyRoutes[day.id];
                              const active = (routeState?.mode || "driving") === option.value;

                              return (
                                <Button
                                  key={option.value}
                                  type="button"
                                  size="sm"
                                  variant={active ? "default" : "outline"}
                                  onClick={() => planDailyRoute(day, option.value)}
                                  disabled={routeState?.loading}
                                >
                                  <Icon className="h-3 w-3 mr-1" />
                                  {option.label}
                                </Button>
                              );
                            })}
                          </div>
                        </div>

                        {dailyRoutes[day.id]?.loading && (
                          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                            <RefreshCw className="h-4 w-4 animate-spin" />
                            正在生成今日路线...
                          </div>
                        )}

                        {dailyRoutes[day.id]?.error && (
                          <p className="mt-4 text-sm text-destructive">
                            {dailyRoutes[day.id]?.error}
                          </p>
                        )}

                        {dailyRoutes[day.id]?.segments.length > 0 && (
                          <div className="mt-4 space-y-3">
                            {dailyRoutes[day.id].segments.map((segment, segmentIndex) => {
                              const path = segment.result.paths[0];
                              return (
                                <div key={`${segment.from.name}-${segment.to.name}-${segmentIndex}`} className="rounded-lg bg-background p-3">
                                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex min-w-0 items-center gap-2">
                                      <span className="truncate font-medium">{segment.from.name}</span>
                                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                                      <span className="truncate font-medium">{segment.to.name}</span>
                                    </div>
                                    <div className="flex shrink-0 gap-3 text-sm text-muted-foreground">
                                      <span>{formatRouteDistance(path?.distance || 0)}</span>
                                      <span>{formatRouteDuration(path?.duration || 0)}</span>
                                    </div>
                                  </div>
                                  {path?.steps?.[0]?.instruction && (
                                    <p className="mt-2 text-sm text-muted-foreground">
                                      {path.steps[0].instruction}
                                      {path.steps.length > 1 ? `，共 ${path.steps.length} 步` : ""}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="route-map" className="mt-6 space-y-6">
          {days.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                暂无可展示的路线地图
              </CardContent>
            </Card>
          ) : (
            days.map((day) => {
              const nodes = parseNodes(day.nodes);
              const locatedCount = nodes.filter((node) => node.location?.lat && node.location?.lng).length;

              return (
                <Card key={`route-map-${day.id}`}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Route className="h-5 w-5" />
                      第 {day.day_number} 天路线可视化
                    </CardTitle>
                    <CardDescription>
                      已保存 {locatedCount} 个坐标点，路线会按日程时间顺序绘制。
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <RouteMapVisualizer day={day} nodes={nodes} city={itinerary.destination} />
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="wishlist" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Heart className="h-5 w-5 text-red-500" />
                    想去清单
                  </CardTitle>
                  <CardDescription>
                    已收藏 {favoritePois.length} 个地点，可直接加入当前行程。
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={() => loadPOI(itinerary.destination)}>
                  <Search className="mr-2 h-4 w-4" />
                  发现更多
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {favoritePois.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
                  在热门景点详情里点击收藏后，这里会集中显示你的候选地点。
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {favoritePois.map((favorite) => {
                    const poi = FavoritePOIService.parseData<POIDetail>(favorite);
                    const imageUrl = poi.photos?.[0] || getAttractionImage(poi.name, poi.type);

                    return (
                      <div key={favorite.poi_id} className="overflow-hidden rounded-lg border bg-background">
                        <button
                          type="button"
                          className="block w-full text-left"
                          onClick={() => setSelectedPOI(poi)}
                        >
                          <img
                            src={imageUrl}
                            alt={poi.name}
                            className="h-36 w-full object-cover"
                            onError={(event) => handleImageError(event, getAttractionImage(poi.name, poi.type))}
                          />
                          <div className="space-y-2 p-4">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-medium">{favorite.name}</h4>
                              {poi.rating && !isNaN(poi.rating) && (
                                <Badge className="bg-amber-100 text-amber-700 border-amber-200">
                                  <Star className="mr-1 h-3 w-3" />
                                  {poi.rating}
                                </Badge>
                              )}
                            </div>
                            <p className="line-clamp-2 text-sm text-muted-foreground">
                              {favorite.address || "暂无地址"}
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {poi.type && <Badge variant="outline">{poi.type}</Badge>}
                              {poi.price !== undefined && !isNaN(poi.price) && (
                                <Badge variant="secondary">
                                  {poi.price > 0 ? formatCurrency(poi.price) : "免费"}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </button>
                        <div className="flex gap-2 border-t p-3">
                          <Button className="flex-1" size="sm" onClick={() => openAddPOIToItinerary(poi)}>
                            <Plus className="mr-2 h-4 w-4" />
                            加入行程
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => toggleFavoritePOI(poi)}>
                            <Heart className="mr-2 h-4 w-4 fill-current text-red-500" />
                            取消
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="packing" className="mt-6 space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <PackageCheck className="h-4 w-4 text-primary" />
                  准备进度
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{packingProgress}%</p>
                <p className="text-sm text-muted-foreground">
                  已完成 {checkedPackingCount} / {packingItems.length} 项
                </p>
                <Progress value={packingProgress} className="mt-3" />
              </CardContent>
            </Card>
            <Card className="md:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">新增行前事项</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2 sm:grid-cols-[150px_1fr_auto]">
                  <select
                    value={newPackingCategory}
                    onChange={(event) => setNewPackingCategory(event.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {["证件", "电子", "衣物", "健康", "天气", "预订", "其他"].map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                  <Input
                    value={newPackingText}
                    onChange={(event) => setNewPackingText(event.target.value)}
                    onKeyDown={(event) => event.key === "Enter" && addPackingItem()}
                    placeholder="例如：相机备用电池"
                  />
                  <Button onClick={addPackingItem} disabled={!newPackingText.trim()}>
                    <Plus className="mr-2 h-4 w-4" />
                    添加
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5" />
                行前清单
              </CardTitle>
              <CardDescription>自动清单会根据行程节点生成，也可以手动补充。</CardDescription>
            </CardHeader>
            <CardContent>
              {packingItems.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
                  暂无清单事项，可以先添加一项准备内容。
                </div>
              ) : (
                <div className="space-y-5">
                  {Object.entries(packingGroups).map(([category, items]) => (
                    <div key={category}>
                      <div className="mb-2 flex items-center gap-2">
                        <Badge variant="secondary">{category}</Badge>
                        <span className="text-sm text-muted-foreground">{items.length} 项</span>
                      </div>
                      <div className="space-y-2">
                        {items.map((item) => (
                          <div
                            key={item.id}
                            className={cn(
                              "flex items-center justify-between gap-3 rounded-lg border p-3",
                              Boolean(item.checked) && "bg-muted/50 text-muted-foreground"
                            )}
                          >
                            <Checkbox
                              checked={Boolean(item.checked)}
                              onCheckedChange={(checked) => togglePackingItem(item, checked)}
                              label={item.text}
                            />
                            <div className="flex shrink-0 items-center gap-2">
                              <Badge variant="outline" className="hidden sm:inline-flex">
                                {item.source === "auto" ? "自动" : "手动"}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => deletePackingItem(item.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="checks" className="mt-6 space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  严重问题
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{blockingIssues}</p>
                <p className="text-sm text-muted-foreground">需要优先修复</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Timer className="h-4 w-4 text-amber-600" />
                  风险提醒
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{warningIssues}</p>
                <p className="text-sm text-muted-foreground">建议调整优化</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Route className="h-4 w-4 text-primary" />
                  可执行度
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">
                  {issues.length === 0 ? "优秀" : blockingIssues > 0 ? "需修复" : "可优化"}
                </p>
                <p className="text-sm text-muted-foreground">基于时间、地点、预算检查</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" />
                    AI 深度体检
                  </CardTitle>
                  <CardDescription>结合时间、路线、预算、天气和行前准备给出可执行建议</CardDescription>
                </div>
                <Button onClick={runAIItineraryCheck} disabled={aiCheckLoading}>
                  {aiCheckLoading ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      体检中...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-4 w-4" />
                      开始 AI 体检
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {aiCheckResult ? (
                <div className="rounded-lg border bg-muted/30 p-4">
                  <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7">
                    {aiCheckResult}
                  </pre>
                </div>
              ) : (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    先点击“开始 AI 体检”，AI 会给出整体评分、风险排序、每日微调和出发前确认事项。
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>行程体检结果</CardTitle>
              <CardDescription>检查时间冲突、预算超支、路线过紧和定位缺失</CardDescription>
            </CardHeader>
            <CardContent>
              {issues.length === 0 ? (
                <Alert className="border-green-200 bg-green-50 text-green-900">
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertDescription>
                    当前行程没有发现明显冲突，可以继续执行。建议出发前再确认门票、营业时间和交通状态。
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="space-y-3">
                  {issues.map((issue) => (
                    <div
                      key={issue.id}
                      className={cn(
                        "rounded-lg border p-4",
                        issue.severity === "error" && "border-red-200 bg-red-50",
                        issue.severity === "warning" && "border-amber-200 bg-amber-50",
                        issue.severity === "info" && "border-blue-200 bg-blue-50"
                      )}
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <AlertTriangle className={cn(
                              "h-4 w-4",
                              issue.severity === "error" && "text-red-600",
                              issue.severity === "warning" && "text-amber-600",
                              issue.severity === "info" && "text-blue-600"
                            )} />
                            <h4 className="font-medium">{issue.title}</h4>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">{issue.description}</p>
                        </div>
                        {issue.dayId && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setActiveTab("daily")}
                          >
                            去调整
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="offline" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Database className="h-5 w-5 text-primary" />
                    离线行程缓存
                  </CardTitle>
                  <CardDescription>缓存关键地点、坐标、地址和每日路线文字，网络不好时也能查看。</CardDescription>
                </div>
                <Button onClick={generateOfflineCache} disabled={offlineCacheLoading}>
                  {offlineCacheLoading ? (
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="mr-2 h-4 w-4" />
                  )}
                  生成缓存
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  当前版本缓存的是离线文字包，不缓存高德地图瓦片。可离线查看地点顺序、坐标、地址和路线摘要。
                </AlertDescription>
              </Alert>
              {offlineSnapshot ? (
                <div className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-lg border p-3">
                      <p className="text-sm text-muted-foreground">缓存时间</p>
                      <p className="font-medium">{formatDate(offlineCacheUpdatedAt || offlineSnapshot.cachedAt)}</p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-sm text-muted-foreground">缓存天数</p>
                      <p className="font-medium">{offlineSnapshot.days.length} 天</p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-sm text-muted-foreground">关键地点</p>
                      <p className="font-medium">
                        {offlineSnapshot.days.reduce((sum, day) => sum + day.places.length, 0)} 个
                      </p>
                    </div>
                  </div>
                  {offlineSnapshot.days.map((day) => (
                    <div key={`offline-${day.day_number}`} className="rounded-lg border p-4">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <h4 className="font-medium">第 {day.day_number} 天 · {formatDate(day.date)}</h4>
                        <Badge variant="secondary">{day.places.length} 个地点</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{day.route_text}</p>
                      <div className="mt-3 grid gap-2 md:grid-cols-2">
                        {day.places.map((place, index) => (
                          <div key={`${place.name}-${index}`} className="rounded-md bg-muted/40 p-3 text-sm">
                            <p className="font-medium">{index + 1}. {place.name}</p>
                            <p className="text-muted-foreground">{place.time}</p>
                            {place.location && (
                              <p className="text-muted-foreground">
                                坐标：{place.location.lat.toFixed(5)}, {place.location.lng.toFixed(5)}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
                  还没有离线缓存，点击“生成缓存”创建一份本地行程快照。
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="review" className="mt-6 space-y-6">
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">完成节点</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{completedReviewCount}</p>
                <p className="text-sm text-muted-foreground">已完成体验</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">未完成节点</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{pendingReviewCount}</p>
                <p className="text-sm text-muted-foreground">可记录原因</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">实际花费</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatCurrency(expenseTotal)}</p>
                <p className="text-sm text-muted-foreground">来自记账记录</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">预算差额</CardTitle>
              </CardHeader>
              <CardContent>
                <p className={cn("text-2xl font-bold", reviewBudgetDelta > 0 && "text-amber-600")}>
                  {formatCurrency(reviewBudgetDelta)}
                </p>
                <p className="text-sm text-muted-foreground">实际 - 预计</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Camera className="h-5 w-5 text-primary" />
                    旅行回顾
                  </CardTitle>
                  <CardDescription>记录完成情况、照片占位和心得。内容保存在对应行程节点中。</CardDescription>
                </div>
                <Button variant="outline" onClick={saveItineraryPreferences}>
                  <Brain className="mr-2 h-4 w-4" />
                  保存为偏好
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {days.map((day) => {
                const nodes = parseNodes(day.nodes);
                return (
                  <div key={`review-${day.id}`} className="rounded-lg border p-4">
                    <h4 className="mb-3 font-medium">第 {day.day_number} 天 · {formatDate(day.date)}</h4>
                    <div className="space-y-3">
                      {nodes.length === 0 ? (
                        <p className="text-sm text-muted-foreground">这一天暂无节点。</p>
                      ) : (
                        nodes.map((node, index) => (
                          <div key={`review-node-${day.id}-${index}`} className="rounded-lg bg-muted/35 p-3">
                            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <p className="font-medium">{node.name}</p>
                                <p className="text-sm text-muted-foreground">{node.start_time} - {node.end_time}</p>
                              </div>
                              <Checkbox
                                checked={Boolean(node.review?.completed || node.completed)}
                                onCheckedChange={(checked) =>
                                  updateNodeReview(day.id, index, { completed: Boolean(checked) })
                                }
                                label="已完成"
                              />
                            </div>
                            <div className="grid gap-3 md:grid-cols-2">
                              <Textarea
                                value={node.review?.notes || ""}
                                onChange={(event) =>
                                  updateNodeReview(day.id, index, { notes: event.target.value })
                                }
                                placeholder="记录心得、排队情况、是否值得推荐..."
                                rows={2}
                              />
                              <Input
                                value={(node.review?.photo_placeholders || []).join(", ")}
                                onChange={(event) =>
                                  updateNodeReview(day.id, index, {
                                    photo_placeholders: event.target.value
                                      .split(",")
                                      .map((item) => item.trim())
                                      .filter(Boolean),
                                  })
                                }
                                placeholder="照片占位链接，用逗号分隔"
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="segments" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-primary" />
                多城市路线
              </CardTitle>
              <CardDescription>支持北京 → 西安 → 成都这类多段路线。旧行程会自动显示为单城市段落。</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {itinerarySegments.map((segment, index) => {
                const segmentDays = days.filter((day) => segment.day_numbers.includes(day.day_number));
                return (
                  <div key={`${segment.city}-${index}`} className="rounded-lg border p-4">
                    <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h4 className="flex items-center gap-2 font-semibold">
                          <MapPinned className="h-4 w-4 text-primary" />
                          第 {index + 1} 段 · {segment.city}
                        </h4>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(segment.start_date)} - {formatDate(segment.end_date)}
                        </p>
                      </div>
                      <Badge variant="secondary">{segmentDays.length} 天</Badge>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-md bg-muted/35 p-3">
                        <p className="text-sm text-muted-foreground">段间交通</p>
                        <p className="font-medium">{segment.transport || "未填写"}</p>
                      </div>
                      <div className="rounded-md bg-muted/35 p-3">
                        <p className="text-sm text-muted-foreground">住宿</p>
                        <p className="font-medium">{segment.hotel || "未填写"}</p>
                      </div>
                    </div>
                    {segment.notes && <p className="mt-3 text-sm text-muted-foreground">{segment.notes}</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {segmentDays.map((day) => (
                        <Badge key={day.id} variant="outline">
                          D{day.day_number} · {parseNodes(day.nodes).length} 个节点
                        </Badge>
                      ))}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="budget" className="mt-6 space-y-6">
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wallet className="h-4 w-4 text-primary" />
                  总预算
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatCurrency(itinerary.total_budget || 0)}</p>
                <p className="text-sm text-muted-foreground">行程预算上限</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  预计花费
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatCurrency(plannedCost)}</p>
                <p className="text-sm text-muted-foreground">来自每日节点预算</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">预算余额</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatCurrency(budgetLeft)}</p>
                <p className="text-sm text-muted-foreground">
                  {plannedCost > itinerary.total_budget && itinerary.total_budget > 0 ? "已超出预算" : "预计剩余"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">实际花费</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatCurrency(expenseTotal || itinerary.actual_cost || 0)}</p>
                <p className="text-sm text-muted-foreground">{expenses.length} 笔记账</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>预算使用情况</CardTitle>
              <CardDescription>对比总预算、预计花费和实际花费</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span>预计预算使用</span>
                  <span>{budgetUsagePercent}%</span>
                </div>
                <Progress value={budgetUsagePercent} />
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span>记账支出使用</span>
                  <span>{expenseUsagePercent || actualUsagePercent}%</span>
                </div>
                <Progress value={expenseUsagePercent || actualUsagePercent} />
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <Input
                  type="number"
                  min="0"
                  value={actualCostDraft}
                  onChange={(event) => setActualCostDraft(event.target.value)}
                  placeholder="输入当前实际花费"
                />
                <Button onClick={handleSaveActualCost}>
                  <Save className="mr-2 h-4 w-4" />
                  保存实际花费
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ReceiptText className="h-5 w-5" />
                快速记账
              </CardTitle>
              <CardDescription>把门票、餐饮、交通等实际花费记录到当前行程</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-4">
                <div className="space-y-2">
                  <Label>日期</Label>
                  <select
                    value={expenseDraft.dayId}
                    onChange={(event) => setExpenseDraft((prev) => ({ ...prev, dayId: event.target.value, nodeIndex: "" }))}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <option value="">不关联日期</option>
                    {days.map((day) => (
                      <option key={day.id} value={day.id}>
                        第 {day.day_number} 天 · {formatDate(day.date)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>关联节点</Label>
                  <select
                    value={expenseDraft.nodeIndex}
                    onChange={(event) => setExpenseDraft((prev) => ({ ...prev, nodeIndex: event.target.value }))}
                    disabled={!expenseDraft.dayId}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
                  >
                    <option value="">不关联节点</option>
                    {selectedExpenseDayNodes.map((node, index) => (
                      <option key={`${node.name}-${index}`} value={index}>
                        {node.start_time} · {node.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>分类</Label>
                  <select
                    value={expenseDraft.category}
                    onChange={(event) => setExpenseDraft((prev) => ({ ...prev, category: event.target.value }))}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {expenseCategories.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>金额</Label>
                  <Input
                    type="number"
                    min="0"
                    value={expenseDraft.amount}
                    onChange={(event) => setExpenseDraft((prev) => ({ ...prev, amount: event.target.value }))}
                    placeholder="例如：128"
                  />
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-[160px_160px_1fr_auto]">
                <div className="space-y-2">
                  <Label>支付方式</Label>
                  <select
                    value={expenseDraft.paymentMethod}
                    onChange={(event) => setExpenseDraft((prev) => ({ ...prev, paymentMethod: event.target.value }))}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {paymentMethods.map((method) => (
                      <option key={method} value={method}>{method}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>日期</Label>
                  <Input
                    type="date"
                    value={expenseDraft.spentAt}
                    onChange={(event) => setExpenseDraft((prev) => ({ ...prev, spentAt: event.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>备注</Label>
                  <Input
                    value={expenseDraft.note}
                    onChange={(event) => setExpenseDraft((prev) => ({ ...prev, note: event.target.value }))}
                    placeholder="例如：故宫门票 / 午餐"
                  />
                </div>
                <div className="flex items-end">
                  <Button onClick={addExpense} className="w-full">
                    <Plus className="mr-2 h-4 w-4" />
                    记一笔
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5" />
                  记账概览
                </CardTitle>
                <CardDescription>实际支出、预算剩余和分类统计</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border p-3">
                    <p className="text-sm text-muted-foreground">已记账</p>
                    <p className="text-xl font-bold">{formatCurrency(expenseTotal)}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-sm text-muted-foreground">预算剩余</p>
                    <p className="text-xl font-bold">{formatCurrency(expenseLeft)}</p>
                  </div>
                </div>
                {expenseCategoryTotals.length === 0 ? (
                  <p className="text-sm text-muted-foreground">暂无费用分类数据</p>
                ) : (
                  expenseCategoryTotals.map((entry) => (
                    <div key={entry.category} className="rounded-lg border p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-medium">{entry.category}</span>
                        <span>{formatCurrency(entry.amount)}</span>
                      </div>
                      <Progress value={expenseTotal > 0 ? Math.round((entry.amount / expenseTotal) * 100) : 0} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>最近费用</CardTitle>
                <CardDescription>查看和删除已记录的实际花费</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {expenses.length === 0 ? (
                  <p className="text-sm text-muted-foreground">暂无记账记录</p>
                ) : (
                  expenses.slice(0, 8).map((expense) => {
                    const day = expense.day_id ? days.find((item) => item.id === expense.day_id) : null;
                    const node = day && expense.node_index !== null
                      ? parseNodes(day.nodes)[expense.node_index]
                      : null;

                    return (
                      <div key={expense.id} className="flex items-start justify-between gap-3 rounded-lg border p-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{formatCurrency(expense.amount)}</span>
                            <Badge variant="secondary">{expense.category}</Badge>
                            <Badge variant="outline">{expense.payment_method}</Badge>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {expense.note || node?.name || "未填写备注"}
                            {day ? ` · 第 ${day.day_number} 天` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground">{formatDate(expense.spent_at)}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => deleteExpense(expense.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>按天预算</CardTitle>
                <CardDescription>查看每天预计支出是否均衡</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {days.map((day) => {
                  const nodes = parseNodes(day.nodes);
                  const dayCost = getDayBudgetTotal(nodes);
                  const percent = plannedCost > 0 ? Math.round((dayCost / plannedCost) * 100) : 0;

                  return (
                    <div key={`budget-day-${day.id}`} className="rounded-lg border p-3">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-medium">第 {day.day_number} 天</p>
                          <p className="text-xs text-muted-foreground">{formatDate(day.date)}</p>
                        </div>
                        <span className="font-semibold">{formatCurrency(dayCost)}</span>
                      </div>
                      <Progress value={percent} />
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>按类型预算</CardTitle>
                <CardDescription>交通、景点、餐饮、住宿等分类占比</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {budgetCategories.length === 0 ? (
                  <p className="text-sm text-muted-foreground">暂无预算分类数据</p>
                ) : (
                  budgetCategories.map((category) => {
                    const percent = plannedCost > 0 ? Math.round((category.amount / plannedCost) * 100) : 0;
                    return (
                      <div key={category.type} className="rounded-lg border p-3">
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <span className="font-medium">{category.label}</span>
                          <span className="font-semibold">{formatCurrency(category.amount)}</span>
                        </div>
                        <Progress value={percent} />
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Separator />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">导出行程</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => handleExport('json')}>
              JSON
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('markdown')}>
              Markdown
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('ical')}>
              iCal
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('pdf')}>
              PDF
            </Button>
            <Button variant="outline" size="sm" onClick={handleShareSummary}>
              分享摘要
            </Button>
            <Button variant="outline" size="sm" onClick={handleOfflinePackage}>
              离线包
            </Button>
          </div>
        </CardContent>
      </Card>

      <POIDetailDialog
        poi={selectedPOI}
        loading={poiDetailLoading}
        onClose={() => setSelectedPOI(null)}
        onViewGallery={(images) => setGalleryImages(images)}
        favorite={selectedPOI ? favoriteIds.has(selectedPOI.id) : false}
        onToggleFavorite={toggleFavoritePOI}
        onAddToItinerary={openAddPOIToItinerary}
      />

      <Dialog open={!!poiToAdd} onOpenChange={(open) => !open && setPoiToAdd(null)}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            加入行程
          </DialogTitle>
          <DialogDescription>
            将「{poiToAdd?.name}」添加到某一天，并保存地点坐标用于路线规划。
          </DialogDescription>
          <DialogClose onClick={() => setPoiToAdd(null)} />
        </DialogHeader>
        <DialogContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>选择日期</Label>
              <select
                value={targetDayId || ""}
                onChange={(event) => setTargetDayId(Number(event.target.value))}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {days.map((day) => (
                  <option key={day.id} value={day.id}>
                    第 {day.day_number} 天 · {formatDate(day.date)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>开始时间</Label>
              <Input
                type="time"
                value={targetStartTime}
                onChange={(event) => setTargetStartTime(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>预计时长（分钟）</Label>
              <Input
                type="number"
                min="15"
                step="15"
                value={targetDuration}
                onChange={(event) => setTargetDuration(Number(event.target.value) || 60)}
              />
            </div>
          </div>
          {poiToAdd && (
            <div className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">{poiToAdd.name}</p>
              <p>{poiToAdd.address || "暂无地址"}</p>
              {poiToAdd.location && (
                <p className="mt-1">已保存坐标：{poiToAdd.location.lat.toFixed(5)}, {poiToAdd.location.lng.toFixed(5)}</p>
              )}
            </div>
          )}
        </DialogContent>
        <DialogFooter>
          <Button variant="outline" onClick={() => setPoiToAdd(null)}>取消</Button>
          <Button onClick={addPOIToDay} disabled={!targetDayId}>
            保存到行程
          </Button>
        </DialogFooter>
      </Dialog>

      <Dialog open={showLocationPicker} onOpenChange={(open) => !open && setShowLocationPicker(false)}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            选择地址
          </DialogTitle>
          <DialogClose onClick={() => setShowLocationPicker(false)} />
        </DialogHeader>
        <DialogContent className="space-y-4 max-h-[60vh] overflow-hidden flex flex-col">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索地址或景点..."
              value={locationSearchKeyword}
              onChange={(e) => setLocationSearchKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLocationSearch(locationSearchKeyword)}
              className="pl-9"
            />
            <Button
              variant="outline"
              size="sm"
              className="absolute right-1 top-1/2 -translate-y-1/2"
              onClick={() => handleLocationSearch(locationSearchKeyword)}
            >
              搜索
            </Button>
          </div>

          {locationSearchLoading ? (
            <div className="flex justify-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : locationSearchResults.length > 0 ? (
            <div className="flex-1 overflow-y-auto space-y-2">
              {locationSearchResults.map((poi) => (
                <div
                  key={poi.id}
                  className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => selectLocation(poi)}
                >
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <MapPin className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{poi.name}</p>
                    <p className="text-sm text-muted-foreground truncate">{poi.address}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <MapPin className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>请输入关键词搜索地址</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={aiEditOpen} onOpenChange={(open) => !open && !aiEditLoading && setAiEditOpen(false)} className="max-w-2xl">
        <DialogHeader>
          <div>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5" />
              AI 局部调整
            </DialogTitle>
            <DialogDescription className="mt-1">
              只会更新当前选择的天或单个安排，不会重新规划整段行程。
            </DialogDescription>
          </div>
          <DialogClose onClick={() => setAiEditOpen(false)} />
        </DialogHeader>
        <DialogContent className="space-y-4">
          <div>
            <Label htmlFor="ai-edit-instruction">调整要求</Label>
            <Textarea
              id="ai-edit-instruction"
              value={aiEditInstruction}
              onChange={(event) => setAiEditInstruction(event.target.value)}
              rows={5}
              placeholder="例如：把这一天改得更适合亲子，不要太赶，预算控制在 800 元以内"
            />
          </div>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              AI 会直接替换对应日程内容；如果结果不满意，可以再次使用 AI 调整或手动编辑。
            </AlertDescription>
          </Alert>
        </DialogContent>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setAiEditOpen(false)} disabled={aiEditLoading}>
            取消
          </Button>
          <Button type="button" onClick={applyAIEdit} disabled={aiEditLoading || !aiEditInstruction.trim()}>
            {aiEditLoading ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                调整中...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                应用调整
              </>
            )}
          </Button>
        </DialogFooter>
      </Dialog>

      {galleryImages.length > 0 && (
        <ImageGallery
          images={galleryImages}
          title={selectedPOI?.name}
          onClose={() => setGalleryImages([])}
        />
      )}
    </div>
  );
}
