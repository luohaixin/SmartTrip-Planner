import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { MapPin, Calendar, DollarSign, Plus, ChevronRight, Trash2, Play, RotateCcw, CheckCircle2 } from "lucide-react";
import { ItineraryService, TripProgressService } from "@/lib/db-services";
import type { Itinerary, TripProgress } from "@/types/database";
import { useAppStore } from "@/stores/appStore";
import { formatDateRange, formatCurrency } from "@/lib/utils";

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

export default function ItinerariesPage() {
  const navigate = useNavigate();
  const { itineraries, setItineraries, setCurrentItinerary } = useAppStore();
  const [isLoading, setIsLoading] = useState(true);
  const [tripProgresses, setTripProgresses] = useState<Map<number, TripProgress>>(new Map());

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
    navigate("/");
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-5 w-72 mt-2" />
        </div>
        <Separator />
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">我的行程</h1>
          <p className="text-muted-foreground mt-1">
            管理您的所有旅行计划
          </p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          新建行程
        </Button>
      </div>

      <Separator />

      {itineraries.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="rounded-full bg-muted p-4 mb-4">
              <MapPin className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">还没有行程</h3>
            <p className="text-muted-foreground text-center max-w-sm mb-6">
              开始规划您的第一次旅行吧！与 AI 助手对话，让它为您生成个性化的行程方案。
            </p>
            <Button onClick={handleCreate}>
              <Plus className="mr-2 h-4 w-4" />
              开始规划
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {itineraries.map((itinerary) => {
            const progress = tripProgresses.get(itinerary.id);
            const executionStatus = progress?.status || 'not_started';
            const execStatusConfig = executionStatusMap[executionStatus];

            return (
              <Card
                key={itinerary.id}
                className="cursor-pointer hover:shadow-md transition-shadow group"
                onClick={() => handleView(itinerary)}
              >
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
                      <Badge className={`${execStatusConfig.color} text-white text-xs`}>
                        {execStatusConfig.label}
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
                          className="bg-green-600 hover:bg-green-700"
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
    </div>
  );
}
