import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MapPin, Calendar, DollarSign, Plus, ChevronRight, Trash2, Play, RotateCcw, CheckCircle2, Compass, Sparkles, PencilLine, X, AlertCircle, Search, RefreshCw, LayoutTemplate } from "lucide-react";
import { ItineraryService, ItineraryDayService, TripProgressService } from "@/lib/db-services";
import type { Itinerary, ItineraryNode, TripProgress } from "@/types/database";
import { poiService } from "@/services";
import type { POIResult } from "@/services";
import { useAppStore } from "@/stores/appStore";
import { formatDateRange, formatCurrency } from "@/lib/utils";
import { SkyScape } from "@/components/brand/SkyScape";
import { NODE_TYPE_OPTIONS } from "@/lib/nodeTypeMaps";

const statusMap = {
  draft: { label: "草稿", variant: "secondary" as const },
  confirmed: { label: "已确认", variant: "default" as const },
  completed: { label: "已完成", variant: "outline" as const },
};

const executionStatusMap = {
  not_started: { label: "未开始", color: "bg-gray-500" },
  in_progress: { label: "进行中", color: "bg-green-500" },
  paused: { label: "已暂停", color: "bg-yellow-500" },
  completed: { label: "已完成", color: "bg-blue-500" },
};

type ManualDayPlan = {
  date: string;
  nodes: ItineraryNode[];
};

type ManualFormData = {
  title: string;
  destination: string;
  start_date: string;
  end_date: string;
  total_budget: string;
};

type ItineraryTemplate = {
  id: string;
  title: string;
  destination: string;
  duration: number;
  budget: number;
  category: string;
  audience: string;
  difficulty: "轻松" | "适中" | "紧凑";
  tags: string[];
  highlights: string[];
  description: string;
  days: Array<{
    title: string;
    nodes: ItineraryNode[];
  }>;
};

const TEMPLATE_CATEGORIES = ["全部", "文化历史", "城市漫游", "亲子休闲", "自然风景", "美食探索"];

const ITINERARY_TEMPLATES: ItineraryTemplate[] = [
  {
    id: "beijing-culture-3d",
    title: "北京 3 日文化游",
    destination: "北京",
    duration: 3,
    budget: 4200,
    category: "文化历史",
    audience: "第一次来北京、历史文化爱好者",
    difficulty: "适中",
    tags: ["文化", "历史", "经典"],
    highlights: ["故宫中轴线", "皇家园林", "胡同慢游"],
    description: "覆盖故宫、天坛、颐和园等经典文化地标，适合第一次来北京。",
    days: [
      {
        title: "中轴线与皇家建筑",
        nodes: [
          { type: "transport", name: "抵达北京", start_time: "08:30", end_time: "09:30", duration: 60, budget: 80, notes: "建议住在东城区或前门附近", location: { lat: 39.9042, lng: 116.4074 } },
          { type: "attraction", name: "天安门广场", start_time: "10:00", end_time: "11:00", duration: 60, budget: 0, notes: "需提前查看安检和预约要求", location: { lat: 39.9037, lng: 116.3975 } },
          { type: "attraction", name: "故宫博物院", start_time: "11:20", end_time: "16:00", duration: 280, budget: 60, notes: "建议提前预约门票", location: { lat: 39.9163, lng: 116.3972 } },
          { type: "dining", name: "前门大街晚餐", start_time: "17:30", end_time: "19:00", duration: 90, budget: 160, notes: "可选择北京烤鸭或老字号小吃", location: { lat: 39.8958, lng: 116.3976 } },
        ],
      },
      {
        title: "坛庙与胡同",
        nodes: [
          { type: "attraction", name: "天坛公园", start_time: "09:00", end_time: "11:30", duration: 150, budget: 34, notes: "祈年殿和回音壁适合慢慢看", location: { lat: 39.8822, lng: 116.4066 } },
          { type: "dining", name: "南锣鼓巷午餐", start_time: "12:30", end_time: "14:00", duration: 90, budget: 120, notes: "避开主街拥挤时段", location: { lat: 39.9370, lng: 116.4032 } },
          { type: "activity", name: "什刹海胡同散步", start_time: "14:30", end_time: "17:30", duration: 180, budget: 80, notes: "可安排人力车或咖啡休息", location: { lat: 39.9416, lng: 116.3857 } },
        ],
      },
      {
        title: "皇家园林",
        nodes: [
          { type: "attraction", name: "颐和园", start_time: "09:00", end_time: "13:00", duration: 240, budget: 60, notes: "建议从东宫门进入，昆明湖边慢行", location: { lat: 39.9999, lng: 116.2755 } },
          { type: "dining", name: "海淀午餐", start_time: "13:30", end_time: "14:30", duration: 60, budget: 120, notes: "可选择中关村或五道口附近", location: { lat: 39.9847, lng: 116.3059 } },
          { type: "attraction", name: "圆明园遗址公园", start_time: "15:00", end_time: "17:00", duration: 120, budget: 25, notes: "适合和颐和园同日安排", location: { lat: 40.0082, lng: 116.2983 } },
        ],
      },
    ],
  },
  {
    id: "shanghai-city-2d",
    title: "上海 2 日城市游",
    destination: "上海",
    duration: 2,
    budget: 3200,
    category: "城市漫游",
    audience: "周末短途、朋友出行",
    difficulty: "适中",
    tags: ["城市", "夜景", "亲友"],
    highlights: ["外滩夜景", "海派街区", "陆家嘴地标"],
    description: "串联外滩、陆家嘴、武康路和豫园，节奏轻快，适合周末短途。",
    days: [
      {
        title: "外滩与陆家嘴",
        nodes: [
          { type: "attraction", name: "外滩", start_time: "09:30", end_time: "11:30", duration: 120, budget: 0, notes: "早上人少，适合拍照", location: { lat: 31.2397, lng: 121.4998 } },
          { type: "dining", name: "南京东路午餐", start_time: "12:00", end_time: "13:30", duration: 90, budget: 160, notes: "步行街周边餐厅选择多", location: { lat: 31.2350, lng: 121.4756 } },
          { type: "attraction", name: "东方明珠广播电视塔", start_time: "14:30", end_time: "17:00", duration: 150, budget: 220, notes: "可根据天气决定是否登塔", location: { lat: 31.2396, lng: 121.4997 } },
          { type: "activity", name: "黄浦江夜景", start_time: "19:00", end_time: "20:30", duration: 90, budget: 150, notes: "可选择游船或外滩夜景散步", location: { lat: 31.2360, lng: 121.4900 } },
        ],
      },
      {
        title: "海派街区与园林",
        nodes: [
          { type: "activity", name: "武康路街区", start_time: "09:30", end_time: "11:30", duration: 120, budget: 60, notes: "适合咖啡、建筑和街拍", location: { lat: 31.2111, lng: 121.4387 } },
          { type: "dining", name: "新天地午餐", start_time: "12:00", end_time: "13:30", duration: 90, budget: 200, notes: "餐厅密集，适合休息", location: { lat: 31.2197, lng: 121.4752 } },
          { type: "attraction", name: "豫园", start_time: "14:30", end_time: "17:00", duration: 150, budget: 40, notes: "可顺路逛城隍庙商圈", location: { lat: 31.2272, lng: 121.4920 } },
        ],
      },
    ],
  },
  {
    id: "hangzhou-leisure-2d",
    title: "杭州 2 日休闲游",
    destination: "杭州",
    duration: 2,
    budget: 2600,
    category: "自然风景",
    audience: "情侣、亲友、慢节奏旅行",
    difficulty: "轻松",
    tags: ["休闲", "湖景", "自然"],
    highlights: ["西湖慢行", "灵隐祈福", "湿地放松"],
    description: "以西湖和灵隐为核心，节奏舒缓，适合周末放松。",
    days: [
      {
        title: "西湖慢行",
        nodes: [
          { type: "attraction", name: "西湖断桥", start_time: "09:00", end_time: "10:00", duration: 60, budget: 0, notes: "从断桥开始沿湖步行", location: { lat: 30.2590, lng: 120.1490 } },
          { type: "activity", name: "苏堤春晓", start_time: "10:30", end_time: "12:00", duration: 90, budget: 0, notes: "适合骑行或步行", location: { lat: 30.2447, lng: 120.1396 } },
          { type: "dining", name: "湖滨午餐", start_time: "12:30", end_time: "14:00", duration: 90, budget: 160, notes: "可选择杭帮菜", location: { lat: 30.2556, lng: 120.1614 } },
          { type: "attraction", name: "雷峰塔", start_time: "15:00", end_time: "17:00", duration: 120, budget: 40, notes: "傍晚视野更好", location: { lat: 30.2334, lng: 120.1486 } },
        ],
      },
      {
        title: "灵隐与湿地",
        nodes: [
          { type: "attraction", name: "灵隐寺", start_time: "09:00", end_time: "12:00", duration: 180, budget: 75, notes: "建议早到，避开拥挤", location: { lat: 30.2401, lng: 120.1022 } },
          { type: "dining", name: "法云安缦周边午餐", start_time: "12:30", end_time: "14:00", duration: 90, budget: 180, notes: "周边环境安静", location: { lat: 30.2422, lng: 120.0969 } },
          { type: "attraction", name: "西溪国家湿地公园", start_time: "15:00", end_time: "18:00", duration: 180, budget: 80, notes: "可选择电瓶船或步道", location: { lat: 30.2676, lng: 120.0647 } },
        ],
      },
    ],
  },
  {
    id: "chengdu-food-3d",
    title: "成都 3 日美食慢游",
    destination: "成都",
    duration: 3,
    budget: 3000,
    category: "美食探索",
    audience: "美食爱好者、朋友出行",
    difficulty: "轻松",
    tags: ["美食", "慢游", "街区"],
    highlights: ["宽窄巷子", "熊猫基地", "火锅串串"],
    description: "把城市街区、美食和熊猫基地串起来，节奏轻松，适合边吃边逛。",
    days: [
      {
        title: "老城街区与火锅",
        nodes: [
          { type: "activity", name: "宽窄巷子", start_time: "10:00", end_time: "12:00", duration: 120, budget: 40, notes: "适合拍照和小吃", location: { lat: 30.6695, lng: 104.0596 } },
          { type: "dining", name: "奎星楼街午餐", start_time: "12:30", end_time: "14:00", duration: 90, budget: 120, notes: "小吃和川菜选择多", location: { lat: 30.6710, lng: 104.0565 } },
          { type: "activity", name: "人民公园喝茶", start_time: "15:00", end_time: "17:00", duration: 120, budget: 60, notes: "体验成都慢生活", location: { lat: 30.6590, lng: 104.0633 } },
          { type: "dining", name: "成都火锅晚餐", start_time: "18:30", end_time: "20:30", duration: 120, budget: 180, notes: "提前排队或预约", location: { lat: 30.6570, lng: 104.0660 } },
        ],
      },
      {
        title: "熊猫与太古里",
        nodes: [
          { type: "attraction", name: "成都大熊猫繁育研究基地", start_time: "08:30", end_time: "12:00", duration: 210, budget: 55, notes: "建议早到看熊猫活动", location: { lat: 30.7333, lng: 104.1456 } },
          { type: "dining", name: "建设路小吃", start_time: "13:00", end_time: "14:30", duration: 90, budget: 90, notes: "小吃密集，适合拼吃", location: { lat: 30.6744, lng: 104.1089 } },
          { type: "activity", name: "太古里与春熙路", start_time: "15:30", end_time: "18:00", duration: 150, budget: 80, notes: "购物、咖啡、街拍", location: { lat: 30.6539, lng: 104.0817 } },
        ],
      },
      {
        title: "武侯祠与锦里",
        nodes: [
          { type: "attraction", name: "武侯祠", start_time: "09:30", end_time: "11:30", duration: 120, budget: 50, notes: "三国文化主题", location: { lat: 30.6421, lng: 104.0494 } },
          { type: "activity", name: "锦里古街", start_time: "11:40", end_time: "13:30", duration: 110, budget: 100, notes: "可安排午餐和伴手礼", location: { lat: 30.6424, lng: 104.0485 } },
          { type: "transport", name: "返程", start_time: "15:00", end_time: "16:00", duration: 60, budget: 80, notes: "预留前往机场或车站时间", location: { lat: 30.5728, lng: 104.0668 } },
        ],
      },
    ],
  },
  {
    id: "guangzhou-family-2d",
    title: "广州 2 日亲子城市游",
    destination: "广州",
    duration: 2,
    budget: 2800,
    category: "亲子休闲",
    audience: "亲子家庭、低强度出行",
    difficulty: "轻松",
    tags: ["亲子", "城市", "轻松"],
    highlights: ["动物园", "珠江夜游", "早茶"],
    description: "适合带孩子的低强度城市路线，兼顾动物园、夜景和广式早茶。",
    days: [
      {
        title: "动物园与珠江夜景",
        nodes: [
          { type: "attraction", name: "广州动物园", start_time: "09:30", end_time: "12:00", duration: 150, budget: 20, notes: "亲子友好，注意防晒", location: { lat: 23.1427, lng: 113.3076 } },
          { type: "dining", name: "天河午餐", start_time: "12:40", end_time: "14:00", duration: 80, budget: 160, notes: "选择商场餐厅更方便", location: { lat: 23.1322, lng: 113.3275 } },
          { type: "activity", name: "广东省博物馆", start_time: "15:00", end_time: "17:00", duration: 120, budget: 0, notes: "需提前预约", location: { lat: 23.1188, lng: 113.3268 } },
          { type: "activity", name: "珠江夜游", start_time: "19:30", end_time: "21:00", duration: 90, budget: 180, notes: "提前订票并确认码头", location: { lat: 23.1145, lng: 113.3210 } },
        ],
      },
      {
        title: "早茶与老城",
        nodes: [
          { type: "dining", name: "陶陶居早茶", start_time: "09:00", end_time: "10:30", duration: 90, budget: 180, notes: "热门时段建议提前取号", location: { lat: 23.1137, lng: 113.2576 } },
          { type: "activity", name: "永庆坊", start_time: "11:00", end_time: "13:00", duration: 120, budget: 60, notes: "街区轻松，适合拍照", location: { lat: 23.1142, lng: 113.2497 } },
          { type: "transport", name: "返程", start_time: "15:00", end_time: "16:00", duration: 60, budget: 80, notes: "预留交通时间", location: { lat: 23.1291, lng: 113.2644 } },
        ],
      },
    ],
  },
];

function formatInputDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function createEmptyNode(): ItineraryNode {
  return {
    type: "attraction",
    name: "",
    start_time: "09:00",
    end_time: "10:00",
    duration: 60,
    budget: 0,
    notes: "",
  };
}

function calculateDuration(startTime: string, endTime: string): number {
  const [startHour, startMinute] = startTime.split(":").map(Number);
  const [endHour, endMinute] = endTime.split(":").map(Number);

  if ([startHour, startMinute, endHour, endMinute].some((value) => Number.isNaN(value))) {
    return 0;
  }

  const start = startHour * 60 + startMinute;
  const end = endHour * 60 + endMinute;
  return Math.max(end - start, 0);
}

function buildManualDays(startDate: string, endDate: string, existingDays: ManualDayPlan[] = []): ManualDayPlan[] {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);

  if (!startDate || !endDate || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return [];
  }

  const existingByDate = new Map(existingDays.map((day) => [day.date, day]));
  const dayCount = Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;

  return Array.from({ length: dayCount }, (_, index) => {
    const date = formatInputDate(addDays(start, index));
    return existingByDate.get(date) || { date, nodes: [] };
  });
}

export default function ItinerariesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { itineraries, setItineraries, setCurrentItinerary } = useAppStore();
  const [isLoading, setIsLoading] = useState(true);
  const [tripProgresses, setTripProgresses] = useState<Map<number, TripProgress>>(new Map());
  const today = formatInputDate(new Date());
  const [createChoiceOpen, setCreateChoiceOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualSaving, setManualSaving] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualForm, setManualForm] = useState<ManualFormData>({
    title: "",
    destination: "",
    start_date: today,
    end_date: today,
    total_budget: "",
  });
  const [manualDays, setManualDays] = useState<ManualDayPlan[]>(() => buildManualDays(today, today));
  const [manualLocationOpen, setManualLocationOpen] = useState(false);
  const [manualLocationTarget, setManualLocationTarget] = useState<{ dayIndex: number; nodeIndex: number } | null>(null);
  const [manualLocationKeyword, setManualLocationKeyword] = useState("");
  const [manualLocationResults, setManualLocationResults] = useState<POIResult[]>([]);
  const [manualLocationLoading, setManualLocationLoading] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [templateSavingId, setTemplateSavingId] = useState<string | null>(null);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [templateCategory, setTemplateCategory] = useState("全部");

  useEffect(() => {
    loadItineraries();
  }, []);

  const loadItineraries = async () => {
    try {
      const data = await ItineraryService.getAll();
      setItineraries(data);

      const progressMap = new Map<number, TripProgress>();
      for (const itinerary of data) {
        const progress = await TripProgressService.getByItineraryId(itinerary.id);
        if (progress) {
          progressMap.set(itinerary.id, progress);
        }
      }
      setTripProgresses(progressMap);
    } catch (error) {
      console.error("Failed to load itineraries:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    console.log(`[ItinerariesPage] handleDelete called for id: ${id}`);
    try {
      await ItineraryService.delete(id);
      await loadItineraries();
      console.log(`[ItinerariesPage] Delete successful, current itinerary count: ${itineraries.length}`);
    } catch (error) {
      console.error("Failed to delete itinerary:", error);
    }
  };

  const handleView = (itinerary: Itinerary) => {
    setCurrentItinerary(itinerary);
    navigate(`/itineraries/${itinerary.id}`);
  };

  const handleExecute = (itinerary: Itinerary, e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentItinerary(itinerary);
    navigate(`/itineraries/${itinerary.id}/execute`);
  };

  const handleCreate = () => {
    setCreateChoiceOpen(true);
  };

  const openAIPlanner = () => {
    setCreateChoiceOpen(false);
    navigate("/chat");
  };

  const openManualPlanner = () => {
    const nextToday = formatInputDate(new Date());
    setManualForm({
      title: "",
      destination: "",
      start_date: nextToday,
      end_date: nextToday,
      total_budget: "",
    });
    setManualDays(buildManualDays(nextToday, nextToday));
    setManualError(null);
    setCreateChoiceOpen(false);
    setManualOpen(true);
  };

  const updateManualForm = (updates: Partial<ManualFormData>) => {
    const nextForm = { ...manualForm, ...updates };
    setManualForm(nextForm);

    if (updates.start_date !== undefined || updates.end_date !== undefined) {
      setManualDays((currentDays) => buildManualDays(nextForm.start_date, nextForm.end_date, currentDays));
    }
  };

  const addManualNode = (dayIndex: number) => {
    setManualDays((currentDays) =>
      currentDays.map((day, index) =>
        index === dayIndex
          ? { ...day, nodes: [...day.nodes, createEmptyNode()] }
          : day
      )
    );
  };

  const updateManualNode = (dayIndex: number, nodeIndex: number, updates: Partial<ItineraryNode>) => {
    setManualDays((currentDays) =>
      currentDays.map((day, currentDayIndex) => {
        if (currentDayIndex !== dayIndex) return day;

        return {
          ...day,
          nodes: day.nodes.map((node, currentNodeIndex) => {
            if (currentNodeIndex !== nodeIndex) return node;

            const nextNode = { ...node, ...updates };
            if (updates.start_time !== undefined || updates.end_time !== undefined) {
              nextNode.duration = calculateDuration(nextNode.start_time, nextNode.end_time);
            }
            return nextNode;
          }),
        };
      })
    );
  };

  const openManualLocationPicker = (dayIndex: number, nodeIndex: number) => {
    const node = manualDays[dayIndex]?.nodes[nodeIndex];
    setManualLocationTarget({ dayIndex, nodeIndex });
    setManualLocationKeyword(node?.name || manualForm.destination);
    setManualLocationResults([]);
    setManualLocationOpen(true);
  };

  const searchManualLocation = async () => {
    const keyword = manualLocationKeyword.trim();
    if (!keyword) {
      setManualLocationResults([]);
      return;
    }

    setManualLocationLoading(true);
    try {
      await poiService.init();
      const results = await poiService.searchByKeyword(keyword, manualForm.destination || undefined, 10);
      setManualLocationResults(results);
    } catch (error) {
      console.error("Manual location search failed:", error);
      setManualLocationResults([]);
    } finally {
      setManualLocationLoading(false);
    }
  };

  const selectManualLocation = (poi: POIResult) => {
    if (manualLocationTarget) {
      updateManualNode(manualLocationTarget.dayIndex, manualLocationTarget.nodeIndex, {
        name: poi.name,
        location: { lat: poi.location.lat, lng: poi.location.lng },
      });
    }

    setManualLocationOpen(false);
    setManualLocationTarget(null);
    setManualLocationKeyword("");
    setManualLocationResults([]);
  };

  const removeManualNode = (dayIndex: number, nodeIndex: number) => {
    setManualDays((currentDays) =>
      currentDays.map((day, currentDayIndex) =>
        currentDayIndex === dayIndex
          ? { ...day, nodes: day.nodes.filter((_, currentNodeIndex) => currentNodeIndex !== nodeIndex) }
          : day
      )
    );
  };

  const createItineraryFromDays = async (data: {
    title: string;
    destination: string;
    startDate: string;
    totalBudget: number;
    days: Array<{ date: string; nodes: ItineraryNode[] }>;
  }) => {
    const endDate = data.days[data.days.length - 1]?.date || data.startDate;
    const itineraryId = await ItineraryService.create({
      title: data.title,
      destination: data.destination,
      start_date: data.startDate,
      end_date: endDate,
      total_budget: data.totalBudget,
      actual_cost: 0,
      status: "draft",
    });

    for (const [dayIndex, day] of data.days.entries()) {
      const nodes = day.nodes
        .filter((node) => node.name.trim())
        .map((node) => ({
          ...node,
          name: node.name.trim(),
          notes: node.notes?.trim(),
          duration: calculateDuration(node.start_time, node.end_time),
        }));

      await ItineraryDayService.create({
        itinerary_id: itineraryId,
        day_number: dayIndex + 1,
        date: day.date,
        nodes: JSON.stringify(nodes),
        daily_budget: nodes.reduce((sum, node) => sum + (node.budget || 0), 0),
      });
    }

    const created = await ItineraryService.getById(itineraryId);
    if (created) {
      setCurrentItinerary(created);
    }
    await loadItineraries();
    navigate(`/itineraries/${itineraryId}`);
  };

  const saveManualItinerary = async () => {
    const title = manualForm.title.trim();
    const destination = manualForm.destination.trim();
    const start = new Date(`${manualForm.start_date}T00:00:00`);
    const end = new Date(`${manualForm.end_date}T00:00:00`);

    if (!title || !destination || !manualForm.start_date || !manualForm.end_date) {
      setManualError("请填写标题、目的地和日期。");
      return;
    }

    if (end < start) {
      setManualError("结束日期不能早于出发日期。");
      return;
    }

    setManualSaving(true);
    setManualError(null);

    try {
      await createItineraryFromDays({
        title,
        destination,
        startDate: manualForm.start_date,
        totalBudget: parseFloat(manualForm.total_budget) || 0,
        days: manualDays,
      });
      setManualOpen(false);
    } catch (error) {
      console.error("Failed to create manual itinerary:", error);
      setManualError("保存行程失败，请稍后重试。");
    } finally {
      setManualSaving(false);
    }
  };

  const openTemplatePicker = () => {
    setCreateChoiceOpen(false);
    setTemplateError(null);
    setTemplateOpen(true);
  };

  const createFromTemplate = async (template: ItineraryTemplate) => {
    const start = new Date(`${formatInputDate(new Date())}T00:00:00`);
    const days = template.days.map((day, index) => ({
      date: formatInputDate(addDays(start, index)),
      nodes: day.nodes,
    }));

    setTemplateSavingId(template.id);
    setTemplateError(null);
    try {
      await createItineraryFromDays({
        title: template.title,
        destination: template.destination,
        startDate: days[0].date,
        totalBudget: template.budget,
        days,
      });
      setTemplateOpen(false);
    } catch (error) {
      console.error("Failed to create itinerary from template:", error);
      setTemplateError("模板行程创建失败，请稍后重试。");
    } finally {
      setTemplateSavingId(null);
    }
  };

  const filteredTemplates = templateCategory === "全部"
    ? ITINERARY_TEMPLATES
    : ITINERARY_TEMPLATES.filter((template) => template.category === templateCategory);
  const statusFilter = searchParams.get("status");
  const visibleItineraries =
    statusFilter && statusFilter in statusMap
      ? itineraries.filter((itinerary) => itinerary.status === statusFilter)
      : itineraries;

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-5 w-72 mt-2" />
        </div>
        <div className="h-px bg-white/70" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="relative overflow-hidden rounded-[2rem] min-h-[220px] shadow-[0_24px_70px_-44px_rgba(32,104,176,.7)]">
        <SkyScape compact className="sky-scape-fill" />
        <div className="absolute inset-0 bg-gradient-to-r from-white/82 via-white/44 to-transparent" />
        <div className="relative z-10 flex h-full min-h-[220px] items-center justify-between gap-4 p-8">
          <div>
            <p className="text-sm font-semibold text-blue-700">My Journeys</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">我的行程</h1>
            <p className="mt-2 max-w-xl text-slate-600">
              管理所有旅行计划，并像查看地图路线一样追踪执行进度。
            </p>
          </div>
          <Button onClick={handleCreate} className="sky-button rounded-2xl">
            <Plus className="mr-2 h-4 w-4" />
            新建行程
          </Button>
        </div>
      </div>

      {itineraries.length === 0 ? (
        <Card className="sky-card rounded-[2rem] border-dashed">
          <CardContent className="relative flex flex-col items-center justify-center overflow-hidden px-6 py-14">
            <div className="pointer-events-none absolute -left-20 top-10 h-48 w-48 rounded-full bg-cyan-200/35 blur-3xl" />
            <div className="pointer-events-none absolute -right-16 bottom-4 h-44 w-44 rounded-full bg-emerald-200/30 blur-3xl" />
            <div className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-[1.5rem] bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow-[0_18px_42px_-24px_rgba(29,102,245,.8)]">
              <Compass className="h-9 w-9" />
            </div>
            <h3 className="relative mb-2 text-lg font-semibold">还没有行程</h3>
            <p className="relative mb-6 max-w-sm text-center text-muted-foreground">
              开始规划您的第一次旅行吧！可以让 AI 生成方案，也可以自己填写每日安排。
            </p>
            <Button onClick={handleCreate} className="sky-button relative rounded-2xl">
              <Plus className="mr-2 h-4 w-4" />
              开始规划
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {statusFilter && statusFilter in statusMap && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white/70 px-4 py-3 shadow-sm backdrop-blur">
              <div>
                <p className="font-medium">
                  正在查看：{statusMap[statusFilter as keyof typeof statusMap].label}行程
                </p>
                <p className="text-sm text-muted-foreground">
                  共 {visibleItineraries.length} 个结果
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setSearchParams({})}>
                查看全部
              </Button>
            </div>
          )}
          {visibleItineraries.length === 0 ? (
            <Card className="sky-card rounded-[2rem] border-dashed">
              <CardContent className="py-12 text-center text-muted-foreground">
                当前筛选下暂无行程。
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visibleItineraries.map((itinerary) => {
                const progress = tripProgresses.get(itinerary.id);
                const executionStatus = progress?.status || 'not_started';
                const execStatusConfig = executionStatusMap[executionStatus];

                return (
                  <Card
                    key={itinerary.id}
                    className="sky-card group cursor-pointer overflow-hidden rounded-[1.75rem] transition-all hover:-translate-y-1"
                    onClick={() => handleView(itinerary)}
                  >
                    <div className="relative h-28 overflow-hidden">
                      <SkyScape compact className="sky-scape-fill" />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/18 to-transparent" />
                      <Badge className={`${execStatusConfig.color} absolute right-4 top-4 rounded-full px-3 text-white text-xs`}>
                        {execStatusConfig.label}
                      </Badge>
                    </div>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-lg truncate pr-2">
                            {itinerary.title}
                          </CardTitle>
                          <CardDescription className="flex items-center gap-1 mt-1">
                            <MapPin className="h-3 w-3" />
                            {itinerary.destination}
                          </CardDescription>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <Badge variant={statusMap[itinerary.status].variant}>
                            {statusMap[itinerary.status].label}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          <span>
                            {formatDateRange(itinerary.start_date, itinerary.end_date)}
                          </span>
                        </div>
                        {itinerary.total_budget > 0 && (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <DollarSign className="h-4 w-4" />
                            <span>预算 {formatCurrency(itinerary.total_budget)}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-4 pt-4 border-t">
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground group-hover:text-primary"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleView(itinerary);
                            }}
                          >
                            查看详情
                            <ChevronRight className="ml-1 h-4 w-4" />
                          </Button>
                          {executionStatus === 'not_started' && (
                            <Button
                              size="sm"
                              className="rounded-xl bg-emerald-600 hover:bg-emerald-700"
                              onClick={(e) => handleExecute(itinerary, e)}
                            >
                              <Play className="h-3 w-3 mr-1" />
                              启动
                            </Button>
                          )}
                          {(executionStatus === 'in_progress' || executionStatus === 'paused') && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-green-500 text-green-600"
                              onClick={(e) => handleExecute(itinerary, e)}
                            >
                              {executionStatus === 'in_progress' ? (
                                <>
                                  <RotateCcw className="h-3 w-3 mr-1" />
                                  继续
                                </>
                              ) : (
                                <>
                                  <Play className="h-3 w-3 mr-1" />
                                  恢复
                                </>
                              )}
                            </Button>
                          )}
                          {executionStatus === 'completed' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-blue-500 text-blue-600"
                              onClick={(e) => handleExecute(itinerary, e)}
                            >
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              查看
                            </Button>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={(e) => handleDelete(itinerary.id, e)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
      <Dialog open={createChoiceOpen} onOpenChange={setCreateChoiceOpen}>
        <DialogHeader>
          <div>
            <DialogTitle>新建行程</DialogTitle>
            <DialogDescription className="mt-1">
              选择适合这次旅行的创建方式。
            </DialogDescription>
          </div>
          <DialogClose onClick={() => setCreateChoiceOpen(false)} />
        </DialogHeader>
        <DialogContent className="space-y-3">
          <button
            type="button"
            onClick={openTemplatePicker}
            className="flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-colors hover:bg-muted/50"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white">
              <LayoutTemplate className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-semibold">使用行程模板</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                从经典城市模板快速生成行程，包含每日安排和地点坐标。
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={openManualPlanner}
            className="flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-colors hover:bg-muted/50"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-500 text-white">
              <PencilLine className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-semibold">手动创建行程</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                自己填写目的地、日期、预算和每日安排，不需要使用 AI。
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={openAIPlanner}
            className="flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-colors hover:bg-muted/50"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-500 text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-semibold">AI 智能规划</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                和 AI 助手对话，让它根据需求生成完整行程。
              </span>
            </span>
          </button>
        </DialogContent>
      </Dialog>

      <Dialog open={templateOpen} onOpenChange={setTemplateOpen} className="max-w-4xl">
        <DialogHeader>
          <div>
            <DialogTitle>行程模板市场</DialogTitle>
            <DialogDescription className="mt-1">
              选择高质量模板一键创建草稿行程，之后可以继续手动修改每日安排。
            </DialogDescription>
          </div>
          <DialogClose onClick={() => setTemplateOpen(false)} />
        </DialogHeader>
        <DialogContent className="space-y-4">
          {templateError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{templateError}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-wrap gap-2">
            {TEMPLATE_CATEGORIES.map((category) => (
              <Button
                key={category}
                type="button"
                size="sm"
                variant={templateCategory === category ? "default" : "outline"}
                onClick={() => setTemplateCategory(category)}
              >
                {category}
              </Button>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {filteredTemplates.map((template) => (
              <div key={template.id} className="flex flex-col rounded-2xl border p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <Badge variant="secondary">{template.category}</Badge>
                  <span className="text-sm font-semibold text-primary">{formatCurrency(template.budget)}</span>
                </div>
                <h3 className="font-semibold">{template.title}</h3>
                <p className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  {template.destination} · {template.duration} 天 · {template.difficulty}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">适合：{template.audience}</p>
                <p className="mt-3 min-h-16 text-sm text-muted-foreground">{template.description}</p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {template.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="mt-3 rounded-xl bg-muted/35 p-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">路线亮点</p>
                  <div className="flex flex-wrap gap-1">
                    {template.highlights.map((highlight) => (
                      <span key={highlight} className="rounded-full bg-background px-2 py-0.5 text-xs">
                        {highlight}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-4 space-y-2 text-sm">
                  {template.days.map((day, index) => (
                    <div key={day.title} className="rounded-lg bg-muted/40 px-3 py-2">
                      <span className="font-medium">D{index + 1}</span>
                      <span className="ml-2 text-muted-foreground">{day.title}</span>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  className="mt-4"
                  onClick={() => createFromTemplate(template)}
                  disabled={templateSavingId !== null}
                >
                  {templateSavingId === template.id ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      创建中...
                    </>
                  ) : (
                    <>
                      <LayoutTemplate className="mr-2 h-4 w-4" />
                      使用模板
                    </>
                  )}
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={manualOpen} onOpenChange={setManualOpen} className="max-w-4xl">
        <DialogHeader>
          <div>
            <DialogTitle>手动创建行程</DialogTitle>
            <DialogDescription className="mt-1">
              填写基础信息，并按天安排交通、景点、餐饮和住宿。
            </DialogDescription>
          </div>
          <DialogClose onClick={() => setManualOpen(false)} />
        </DialogHeader>
        <DialogContent className="max-h-[72vh] space-y-6 overflow-y-auto">
          {manualError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{manualError}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Label htmlFor="manual-title">行程标题</Label>
              <Input
                id="manual-title"
                value={manualForm.title}
                onChange={(event) => updateManualForm({ title: event.target.value })}
                placeholder="例如：北京三日文化之旅"
              />
            </div>
            <div>
              <Label htmlFor="manual-destination">目的地</Label>
              <Input
                id="manual-destination"
                value={manualForm.destination}
                onChange={(event) => updateManualForm({ destination: event.target.value })}
                placeholder="例如：北京"
              />
            </div>
            <div>
              <Label htmlFor="manual-budget">总预算</Label>
              <Input
                id="manual-budget"
                type="number"
                min="0"
                value={manualForm.total_budget}
                onChange={(event) => updateManualForm({ total_budget: event.target.value })}
                placeholder="例如：5000"
              />
            </div>
            <div>
              <Label htmlFor="manual-start">出发日期</Label>
              <Input
                id="manual-start"
                type="date"
                value={manualForm.start_date}
                onChange={(event) => updateManualForm({ start_date: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="manual-end">结束日期</Label>
              <Input
                id="manual-end"
                type="date"
                value={manualForm.end_date}
                onChange={(event) => updateManualForm({ end_date: event.target.value })}
              />
            </div>
          </div>

          <div className="space-y-4">
            {manualDays.map((day, dayIndex) => (
              <div key={day.date} className="rounded-2xl border p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="font-semibold">第 {dayIndex + 1} 天</h4>
                    <p className="text-sm text-muted-foreground">{day.date}</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => addManualNode(dayIndex)}>
                    <Plus className="mr-1 h-3 w-3" />
                    添加安排
                  </Button>
                </div>

                {day.nodes.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
                    这一天还没有安排，可以先保存空行程，稍后在详情页继续编辑。
                  </p>
                ) : (
                  <div className="mt-4 space-y-4">
                    {day.nodes.map((node, nodeIndex) => (
                      <div key={`${day.date}-${nodeIndex}`} className="rounded-xl bg-muted/35 p-3">
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <span className="text-sm font-medium">安排 {nodeIndex + 1}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => removeManualNode(dayIndex, nodeIndex)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                          <div>
                            <Label htmlFor={`manual-node-name-${dayIndex}-${nodeIndex}`}>名称</Label>
                            <Input
                              id={`manual-node-name-${dayIndex}-${nodeIndex}`}
                              value={node.name}
                              onChange={(event) => updateManualNode(dayIndex, nodeIndex, { name: event.target.value })}
                              placeholder="例如：故宫博物院"
                            />
                          </div>
                          <div>
                            <Label htmlFor={`manual-node-type-${dayIndex}-${nodeIndex}`}>类型</Label>
                            <Select
                              id={`manual-node-type-${dayIndex}-${nodeIndex}`}
                              value={node.type}
                              onChange={(event) => updateManualNode(dayIndex, nodeIndex, { type: event.target.value as ItineraryNode["type"] })}
                            >
                              {NODE_TYPE_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <div>
                            <Label htmlFor={`manual-node-start-${dayIndex}-${nodeIndex}`}>开始时间</Label>
                            <Input
                              id={`manual-node-start-${dayIndex}-${nodeIndex}`}
                              type="time"
                              value={node.start_time}
                              onChange={(event) => updateManualNode(dayIndex, nodeIndex, { start_time: event.target.value })}
                            />
                          </div>
                          <div>
                            <Label htmlFor={`manual-node-end-${dayIndex}-${nodeIndex}`}>结束时间</Label>
                            <Input
                              id={`manual-node-end-${dayIndex}-${nodeIndex}`}
                              type="time"
                              value={node.end_time}
                              onChange={(event) => updateManualNode(dayIndex, nodeIndex, { end_time: event.target.value })}
                            />
                          </div>
                          <div>
                            <Label htmlFor={`manual-node-budget-${dayIndex}-${nodeIndex}`}>预算</Label>
                            <Input
                              id={`manual-node-budget-${dayIndex}-${nodeIndex}`}
                              type="number"
                              min="0"
                              value={node.budget}
                              onChange={(event) => updateManualNode(dayIndex, nodeIndex, { budget: parseFloat(event.target.value) || 0 })}
                            />
                          </div>
                          <div className="md:col-span-2">
                            <Label>地点</Label>
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <div className="flex min-h-9 flex-1 items-center rounded-md border border-input px-3 text-sm text-muted-foreground">
                                {node.location ? (
                                  <span className="flex items-center gap-1">
                                    <MapPin className="h-3 w-3" />
                                    已选择地点：{node.location.lat.toFixed(5)}, {node.location.lng.toFixed(5)}
                                  </span>
                                ) : (
                                  "还未选择地点"
                                )}
                              </div>
                              <Button type="button" variant="outline" onClick={() => openManualLocationPicker(dayIndex, nodeIndex)}>
                                <MapPin className="mr-1 h-4 w-4" />
                                搜索地点
                              </Button>
                            </div>
                          </div>
                          <div className="md:col-span-2">
                            <Label htmlFor={`manual-node-notes-${dayIndex}-${nodeIndex}`}>备注</Label>
                            <Textarea
                              id={`manual-node-notes-${dayIndex}-${nodeIndex}`}
                              value={node.notes || ""}
                              onChange={(event) => updateManualNode(dayIndex, nodeIndex, { notes: event.target.value })}
                              rows={2}
                              placeholder="门票、交通、预约信息等"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setManualOpen(false)} disabled={manualSaving}>
            取消
          </Button>
          <Button type="button" onClick={saveManualItinerary} disabled={manualSaving}>
            {manualSaving ? "保存中..." : "保存行程"}
          </Button>
        </DialogFooter>
      </Dialog>

      <Dialog open={manualLocationOpen} onOpenChange={(open) => !open && setManualLocationOpen(false)} className="max-w-2xl">
        <DialogHeader>
          <div>
            <DialogTitle>选择地点</DialogTitle>
            <DialogDescription className="mt-1">
              搜索景点、餐厅、酒店或交通站点，保存后会记录经纬度。
            </DialogDescription>
          </div>
          <DialogClose onClick={() => setManualLocationOpen(false)} />
        </DialogHeader>
        <DialogContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={manualLocationKeyword}
              onChange={(event) => setManualLocationKeyword(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && searchManualLocation()}
              placeholder="输入地点名称，例如：故宫博物院"
              className="pl-9 pr-20"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="absolute right-1 top-1/2 -translate-y-1/2"
              onClick={searchManualLocation}
              disabled={manualLocationLoading}
            >
              {manualLocationLoading ? "搜索中" : "搜索"}
            </Button>
          </div>

          <div className="max-h-[44vh] space-y-2 overflow-y-auto">
            {manualLocationLoading ? (
              <div className="flex justify-center py-8">
                <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : manualLocationResults.length > 0 ? (
              manualLocationResults.map((poi) => (
                <button
                  key={poi.id}
                  type="button"
                  className="flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50"
                  onClick={() => selectManualLocation(poi)}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <MapPin className="h-4 w-4 text-primary" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{poi.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">{poi.address || poi.type}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
              ))
            ) : (
              <div className="py-8 text-center text-muted-foreground">
                <MapPin className="mx-auto mb-2 h-10 w-10 opacity-50" />
                <p>输入关键词后搜索地点</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
