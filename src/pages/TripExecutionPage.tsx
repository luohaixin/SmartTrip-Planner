import { useMemo, useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogHeader, DialogTitle, DialogContent, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import {
  MapPin,
  Calendar,
  ArrowLeft,
  AlertCircle,
  Clock,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Flag,
  Target,
  Bell,
  Timer,
  Navigation,
} from "lucide-react";
import { ItineraryService } from "@/lib/db-services";
import type { Itinerary, ItineraryNode, TripExecutionStatus } from "@/types/database";
import { NODE_TYPE_ICONS, NODE_TYPE_LABELS } from "@/lib/nodeTypeMaps";
import { useTripExecution } from "@/hooks/useTripExecution";
import { Toast, useToast } from "@/components/ui/toast";
import { formatDate, formatCurrency } from "@/lib/utils";

const nodeTypeIcons = NODE_TYPE_ICONS;
const nodeTypeLabels = NODE_TYPE_LABELS;

const statusConfig: Record<TripExecutionStatus, { label: string; color: string; icon: React.ElementType }> = {
  not_started: { label: "未开始", color: "bg-gray-500", icon: Flag },
  in_progress: { label: "进行中", color: "bg-green-500", icon: Play },
  paused: { label: "已暂停", color: "bg-yellow-500", icon: Pause },
  completed: { label: "已完成", color: "bg-blue-500", icon: CheckCircle2 },
};

function timeToMinutes(time?: string): number | null {
  if (!time || !/^\d{1,2}:\d{2}$/.test(time)) return null;
  const [hours, minutes] = time.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

function getNowMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function buildExecutionReminders(
  status: TripExecutionStatus,
  currentNode: ItineraryNode | null,
  nextNode: ItineraryNode | null
) {
  if (status !== "in_progress" || !currentNode) return [];

  const now = getNowMinutes();
  const start = timeToMinutes(currentNode.start_time);
  const end = timeToMinutes(currentNode.end_time);
  const reminders: Array<{ id: string; title: string; description: string; tone: "info" | "warning" | "success" }> = [];

  if (start !== null && now < start && start - now <= 30) {
    reminders.push({
      id: `start-soon-${currentNode.name}`,
      title: "当前任务即将开始",
      description: `「${currentNode.name}」将在 ${start - now} 分钟后开始，可以提前准备出发。`,
      tone: "info",
    });
  }

  if (start !== null && end !== null && now >= start && now <= end) {
    const left = Math.max(end - now, 0);
    reminders.push({
      id: `active-${currentNode.name}`,
      title: "当前任务进行中",
      description: left > 0 ? `距离计划结束还有约 ${left} 分钟。` : "当前任务已到计划结束时间。",
      tone: "success",
    });
  }

  if (end !== null && now > end) {
    reminders.push({
      id: `overdue-${currentNode.name}`,
      title: "当前任务已超时",
      description: `「${currentNode.name}」已超过计划结束时间 ${now - end} 分钟，建议完成后尽快前往下一站或调整后续安排。`,
      tone: "warning",
    });
  }

  if (nextNode) {
    const nextStart = timeToMinutes(nextNode.start_time);
    if (nextStart !== null) {
      const minutesToNext = nextStart - now;
      if (minutesToNext <= 45 && minutesToNext >= 0) {
        reminders.push({
          id: `next-${nextNode.name}`,
          title: "下一站提醒",
          description: `下一站「${nextNode.name}」将在 ${minutesToNext} 分钟后开始，建议确认路线和交通方式。`,
          tone: "info",
        });
      }
    }
  }

  if (reminders.length === 0 && nextNode) {
    reminders.push({
      id: `next-normal-${nextNode.name}`,
      title: "下一站",
      description: `完成当前任务后，下一站是「${nextNode.name}」。`,
      tone: "info",
    });
  }

  return reminders;
}

export default function TripExecutionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const itineraryId = id ? parseInt(id) : null;

  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [isLoadingItinerary, setIsLoadingItinerary] = useState(true);
  const [activeTab, setActiveTab] = useState("current");
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [lastReminderKey, setLastReminderKey] = useState("");

  const { showToast, currentToasts, removeToast } = useToast();

  const {
    progress,
    days,
    isLoading,
    error,
    startTrip,
    pauseTrip,
    resumeTrip,
    completeTrip,
    resetTrip,
    toggleNodeCompletion,
    getCurrentPosition,
    getOverallProgress,
  } = useTripExecution(itineraryId);

  useEffect(() => {
    if (itineraryId) {
      loadItinerary(itineraryId);
    }
  }, [itineraryId]);

  const loadItinerary = async (id: number) => {
    setIsLoadingItinerary(true);
    try {
      const data = await ItineraryService.getById(id);
      setItinerary(data);
    } catch (err) {
      showToast("加载行程信息失败", "error");
    } finally {
      setIsLoadingItinerary(false);
    }
  };

  const handleStart = async () => {
    await startTrip();
    showToast("行程已启动", "success");
  };

  const handlePause = async () => {
    await pauseTrip();
    showToast("行程已暂停", "info");
  };

  const handleResume = async () => {
    await resumeTrip();
    showToast("行程已继续", "success");
  };

  const handleComplete = async () => {
    await completeTrip();
    setShowCompleteDialog(false);
    showToast("行程已完成", "success");
  };

  const handleReset = async () => {
    await resetTrip();
    setShowResetDialog(false);
    showToast("行程已重置", "info");
  };

  const handleToggleNode = async (dayId: number, nodeIndex: number) => {
    await toggleNodeCompletion(dayId, nodeIndex);
  };

  const currentPosition = getCurrentPosition();
  const overallProgress = getOverallProgress();
  const status = progress?.status || 'not_started';
  const nextNode = currentPosition
    ? currentPosition.dayProgress.nodes[currentPosition.nodeIndex + 1] || null
    : null;
  const executionReminders = useMemo(
    () => buildExecutionReminders(status, currentPosition?.node || null, nextNode),
    [status, currentPosition?.node?.name, currentPosition?.node?.start_time, currentPosition?.node?.end_time, nextNode?.name, nextNode?.start_time]
  );

  useEffect(() => {
    const firstWarning = executionReminders.find((reminder) => reminder.tone === "warning");
    if (!firstWarning || firstWarning.id === lastReminderKey) return;
    setLastReminderKey(firstWarning.id);
    showToast(firstWarning.description, "warning");
  }, [executionReminders, lastReminderKey, showToast]);

  if (isLoadingItinerary || isLoading) {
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

  const StatusIcon = statusConfig[status].icon;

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
        <Button variant="outline" onClick={() => navigate(`/itineraries/${itineraryId}`)}>
          查看详情
        </Button>
        <div className="flex-1" />
        {status === 'not_started' && (
          <Button onClick={handleStart} className="bg-green-600 hover:bg-green-700">
            <Play className="mr-2 h-4 w-4" />
            启动行程
          </Button>
        )}
        {status === 'in_progress' && (
          <Button onClick={handlePause} variant="outline" className="border-yellow-500 text-yellow-600">
            <Pause className="mr-2 h-4 w-4" />
            暂停行程
          </Button>
        )}
        {status === 'paused' && (
          <Button onClick={handleResume} className="bg-green-600 hover:bg-green-700">
            <Play className="mr-2 h-4 w-4" />
            继续行程
          </Button>
        )}
        {status !== 'not_started' && status !== 'completed' && (
          <Button onClick={() => setShowCompleteDialog(true)} variant="outline" className="border-blue-500 text-blue-600">
            <CheckCircle2 className="mr-2 h-4 w-4" />
            完成行程
          </Button>
        )}
        {status !== 'not_started' && (
          <Button onClick={() => setShowResetDialog(true)} variant="outline" className="border-red-500 text-red-600">
            <RotateCcw className="mr-2 h-4 w-4" />
            重置
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <CardTitle className="text-2xl">{itinerary.title}</CardTitle>
                <Badge className={`${statusConfig[status].color} text-white`}>
                  <StatusIcon className="h-3 w-3 mr-1" />
                  {statusConfig[status].label}
                </Badge>
              </div>
              <CardDescription className="flex items-center gap-1 text-base">
                <MapPin className="h-4 w-4" />
                {itinerary.destination}
              </CardDescription>
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                {formatDate(itinerary.start_date)} - {formatDate(itinerary.end_date)}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">总体进度</span>
              <span className="text-sm text-muted-foreground">
                {overallProgress.completed} / {overallProgress.total} 任务 ({overallProgress.percentage}%)
              </span>
            </div>
            <Progress value={overallProgress.percentage} className="h-3" />
          </div>
        </CardContent>
      </Card>

      {executionReminders.length > 0 && (
        <Card className="border-blue-200 bg-blue-50/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-800">
              <Bell className="h-5 w-5" />
              实时提醒
            </CardTitle>
            <CardDescription>根据当前时间和行程进度给出下一步建议</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {executionReminders.map((reminder) => (
              <div
                key={reminder.id}
                className={`rounded-lg border p-3 ${
                  reminder.tone === "warning"
                    ? "border-amber-200 bg-amber-50"
                    : reminder.tone === "success"
                    ? "border-green-200 bg-green-50"
                    : "border-blue-200 bg-white/70"
                }`}
              >
                <div className="flex items-start gap-3">
                  {reminder.tone === "warning" ? (
                    <Timer className="mt-0.5 h-4 w-4 text-amber-600" />
                  ) : (
                    <Navigation className="mt-0.5 h-4 w-4 text-blue-600" />
                  )}
                  <div>
                    <p className="font-medium">{reminder.title}</p>
                    <p className="text-sm text-muted-foreground">{reminder.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {currentPosition && status !== 'not_started' && (
        <Card className="border-green-500 border-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-700">
              <Target className="h-5 w-5" />
              当前任务
            </CardTitle>
            <CardDescription>
              第 {currentPosition.day.day_number} 天 · {formatDate(currentPosition.day.date)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-4">
              <div className={`p-3 rounded-lg ${status === 'in_progress' ? 'bg-green-100' : 'bg-yellow-100'}`}>
                {(() => {
                  const Icon = nodeTypeIcons[currentPosition.node.type];
                  return <Icon className="h-6 w-6 text-green-700" />;
                })()}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-semibold">{currentPosition.node.name}</h3>
                  <Badge variant="outline">{nodeTypeLabels[currentPosition.node.type]}</Badge>
                </div>
                <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {currentPosition.node.start_time} - {currentPosition.node.end_time}
                  </span>
                  {currentPosition.node.budget > 0 && (
                    <span>{formatCurrency(currentPosition.node.budget)}</span>
                  )}
                </div>
                {currentPosition.node.notes && (
                  <p className="mt-2 text-sm text-muted-foreground">{currentPosition.node.notes}</p>
                )}
              </div>
              <Button
                onClick={() => handleToggleNode(currentPosition.day.id, currentPosition.nodeIndex)}
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle2 className="h-4 w-4 mr-1" />
                完成
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="current">今日任务</TabsTrigger>
          <TabsTrigger value="all">全部日程</TabsTrigger>
        </TabsList>

        <TabsContent value="current" className="mt-6 space-y-4">
          {currentPosition ? (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold">
                    {currentPosition.day.day_number}
                  </div>
                  <div>
                    <CardTitle>第 {currentPosition.day.day_number} 天</CardTitle>
                    <CardDescription>{formatDate(currentPosition.day.date)}</CardDescription>
                  </div>
                  <div className="ml-auto text-right">
                    <div className="text-sm font-medium">{currentPosition.dayProgress.stats.percentage}%</div>
                    <div className="text-xs text-muted-foreground">
                      {currentPosition.dayProgress.stats.completed} / {currentPosition.dayProgress.stats.total}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {currentPosition.dayProgress.nodes.map((node, idx) => {
                    const Icon = nodeTypeIcons[node.type];
                    const isCurrent = idx === currentPosition.nodeIndex && status === 'in_progress';

                    return (
                      <div
                        key={idx}
                        className={`flex items-start gap-3 p-4 rounded-lg border transition-all ${
                          node.completed
                            ? 'bg-green-50 border-green-200'
                            : isCurrent
                            ? 'border-green-500 border-2 bg-green-50/50'
                            : 'hover:bg-muted/50'
                        }`}
                      >
                        <Checkbox
                          checked={node.completed}
                          onCheckedChange={() => { handleToggleNode(currentPosition.day.id, idx); }}
                          className="mt-1"
                        />
                        <div className={`p-2 rounded-lg ${node.completed ? 'bg-green-100' : 'bg-muted'}`}>
                          <Icon className={`h-4 w-4 ${node.completed ? 'text-green-600' : ''}`} />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className={`font-medium ${node.completed ? 'line-through text-muted-foreground' : ''}`}>
                              {node.name}
                            </span>
                            <Badge variant="outline" className="text-xs">{nodeTypeLabels[node.type]}</Badge>
                            {isCurrent && (
                              <Badge className="bg-green-500 text-white text-xs">进行中</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {node.start_time} - {node.end_time}
                            </span>
                            {node.budget > 0 && <span>{formatCurrency(node.budget)}</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="text-center py-12">
                <Flag className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">暂无进行中的任务</p>
                {status === 'not_started' && (
                  <Button onClick={handleStart} className="mt-4 bg-green-600 hover:bg-green-700">
                    <Play className="mr-2 h-4 w-4" />
                    启动行程
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="all" className="mt-6 space-y-6">
          {days.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <p className="text-muted-foreground">暂无日程安排</p>
              </CardContent>
            </Card>
          ) : (
            days.map((dayProgress) => (
              <Card key={dayProgress.day.id}>
                <CardHeader>
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold">
                      {dayProgress.day.day_number}
                    </div>
                    <div>
                      <CardTitle>第 {dayProgress.day.day_number} 天</CardTitle>
                      <CardDescription>{formatDate(dayProgress.day.date)}</CardDescription>
                    </div>
                    <div className="ml-auto text-right">
                      <div className="text-sm font-medium">{dayProgress.stats.percentage}%</div>
                      <div className="text-xs text-muted-foreground">
                        {dayProgress.stats.completed} / {dayProgress.stats.total}
                      </div>
                    </div>
                  </div>
                  <Progress value={dayProgress.stats.percentage} className="h-2 mt-2" />
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {dayProgress.nodes.map((node, idx) => {
                      const Icon = nodeTypeIcons[node.type];
                      const isCurrent =
                        currentPosition?.
                        day.id === dayProgress.day.id &&
                        currentPosition?.nodeIndex === idx &&
                        status === 'in_progress';

                      return (
                        <div
                          key={idx}
                          className={`flex items-start gap-3 p-4 rounded-lg border transition-all ${
                            node.completed
                              ? 'bg-green-50 border-green-200'
                              : isCurrent
                              ? 'border-green-500 border-2 bg-green-50/50'
                              : 'hover:bg-muted/50'
                          }`}
                        >
                          <Checkbox
                            checked={node.completed}
                            onCheckedChange={() => { handleToggleNode(dayProgress.day.id, idx); }}
                            className="mt-1"
                          />
                          <div className={`p-2 rounded-lg ${node.completed ? 'bg-green-100' : 'bg-muted'}`}>
                            <Icon className={`h-4 w-4 ${node.completed ? 'text-green-600' : ''}`} />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className={`font-medium ${node.completed ? 'line-through text-muted-foreground' : ''}`}>
                                {node.name}
                              </span>
                              <Badge variant="outline" className="text-xs">{nodeTypeLabels[node.type]}</Badge>
                              {isCurrent && (
                                <Badge className="bg-green-500 text-white text-xs">进行中</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {node.start_time} - {node.end_time}
                              </span>
                              {node.budget > 0 && <span>{formatCurrency(node.budget)}</span>}
                            </div>
                            {node.notes && (
                              <p className="mt-2 text-sm text-muted-foreground">{node.notes}</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>重置行程</DialogTitle>
            <DialogDescription>
              确定要重置行程吗？这将清除所有任务完成状态，且无法恢复。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResetDialog(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleReset}>
              确认重置
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCompleteDialog} onOpenChange={setShowCompleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>完成行程</DialogTitle>
            <DialogDescription>
              确定要完成行程吗？完成后将无法继续执行任务。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCompleteDialog(false)}>
              取消
            </Button>
            <Button onClick={handleComplete} className="bg-blue-600 hover:bg-blue-700">
              确认完成
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
