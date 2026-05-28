import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogHeader, DialogTitle, DialogClose, DialogContent } from "@/components/ui/dialog";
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
} from "lucide-react";
import { ItineraryService, ItineraryDayService, TripProgressService } from "@/lib/db-services";
import type { Itinerary, ItineraryDay, ItineraryNode, TripProgress } from "@/types/database";
import { useAppStore } from "@/stores/appStore";
import { formatDate, formatCurrency, getDaysDiff } from "@/lib/utils";
import { NODE_TYPE_ICONS, NODE_TYPE_LABELS } from "@/lib/nodeTypeMaps";
import { weatherService, poiService } from "@/services";
import type { WeatherData, POIResult, POIDetail } from "@/services";
import { Toast, useToast } from "@/components/ui/toast";
import { ImageGallery } from "@/components/ImageGallery";
import { NodeEditForm } from "@/components/NodeEditForm";
import { POIDetailDialog } from "@/components/POIDetailDialog";
import { handleImageError, getAttractionImage } from "@/services/imageService";
import { exportService, type ExportFormat } from "@/services/exportService";
import { pdfExportService } from "@/services/pdfExportService";

const statusMap = {
  draft: { label: "草稿", variant: "secondary" as const },
  confirmed: { label: "已确认", variant: "default" as const },
  completed: { label: "已完成", variant: "outline" as const },
};

const nodeTypeIcons = NODE_TYPE_ICONS;
const nodeTypeLabels = NODE_TYPE_LABELS;

export default function ItineraryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentItinerary, setCurrentItinerary } = useAppStore();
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

  useEffect(() => {
    if (id) {
      loadItinerary(parseInt(id));
    }
  }, [id]);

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
      setWeatherError("获取天气失败，使用模拟数据");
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
      const pois = await poiService.searchByKeyword("景点", city, 6);
      setPoiData(pois);
    } catch (err) {
      setPoiError("获取景点失败，使用模拟数据");
      console.error("POI fetch error:", err);
    } finally {
      setPoiLoading(false);
    }
  };

  const handlePOIClick = async (poi: POIResult) => {
    setPoiDetailLoading(true);
    try {
      await poiService.init();
      const detail = await poiService.getPOIDetail(poi.id);
      if (detail) {
        setSelectedPOI(detail);
      }
    } catch (err) {
      console.error("POI detail fetch error:", err);
    } finally {
      setPoiDetailLoading(false);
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
      showToast("导出失败，请重试", "error");
      console.error("Export error:", err);
    }
  };

  const parseNodes = (nodesJson: string): ItineraryNode[] => {
    try {
      return JSON.parse(nodesJson);
    } catch {
      return [];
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
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-medium text-base group-hover:text-primary transition-colors">
                          {poi.name}
                        </h4>
                        {poi.rating && !isNaN(poi.rating) && (
                          <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-200 border-amber-200">
                            <span className="mr-1">⭐</span>
                            <span>{poi.rating}</span>
                          </Badge>
                        )}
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
        <TabsList>
          <TabsTrigger value="overview">概览</TabsTrigger>
          <TabsTrigger value="daily">每日行程</TabsTrigger>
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
              return (
                <Card key={day.id}>
                  <CardHeader>
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold">
                        {day.day_number}
                      </div>
                      <div>
                        <CardTitle>第 {day.day_number} 天</CardTitle>
                        <CardDescription>{formatDate(day.date)}</CardDescription>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => addNode(day.id)}
                        className="ml-auto"
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        添加日程
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {nodes.length === 0 ? (
                      <p className="text-muted-foreground">暂无安排</p>
                    ) : (
                      <div className="space-y-4">
                        {nodes.map((node, idx) => {
                          const Icon = nodeTypeIcons[node.type];
                          const isEditingNode = editingDayId === day.id && editingNodeIndex === idx;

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
                                  {node.budget > 0 && (
                                    <span>{formatCurrency(node.budget)}</span>
                                  )}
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
                              </div>
                              <div className="flex gap-1">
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
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>
      </Tabs>

      <POIDetailDialog
        poi={selectedPOI}
        loading={poiDetailLoading}
        onClose={() => setSelectedPOI(null)}
        onViewGallery={(images) => setGalleryImages(images)}
      />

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
