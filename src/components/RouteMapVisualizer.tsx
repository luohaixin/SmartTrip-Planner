import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RefreshCw, Route, MapPin, AlertCircle, Car, Footprints, Bus, Map } from "lucide-react";
import { mapService, type RouteResult } from "@/services";
import { loadAmapJs } from "@/services/amapJsService";
import type { ItineraryDay, ItineraryNode } from "@/types/database";
import { formatDate } from "@/lib/utils";

type RouteMode = "driving" | "walking" | "transit";

type RouteSegment = {
  from: ItineraryNode;
  to: ItineraryNode;
  result: RouteResult;
};

interface RouteMapVisualizerProps {
  day: ItineraryDay;
  nodes: ItineraryNode[];
  city: string;
}

const routeModeOptions: Array<{ value: RouteMode; label: string; icon: typeof Car }> = [
  { value: "driving", label: "驾车", icon: Car },
  { value: "walking", label: "步行", icon: Footprints },
  { value: "transit", label: "公交", icon: Bus },
];

function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
}

function formatDuration(seconds: number): string {
  const minutes = Math.max(Math.round(seconds / 60), 1);
  if (minutes >= 60) return `${Math.floor(minutes / 60)}小时${minutes % 60}分钟`;
  return `${minutes}分钟`;
}

function projectPoints(points: Array<{ lat: number; lng: number }>) {
  const width = 720;
  const height = 340;
  const padding = 34;
  const lats = points.map((point) => point.lat);
  const lngs = points.map((point) => point.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = Math.max(maxLat - minLat, 0.0001);
  const lngSpan = Math.max(maxLng - minLng, 0.0001);

  return points.map((point) => ({
    x: padding + ((point.lng - minLng) / lngSpan) * (width - padding * 2),
    y: height - padding - ((point.lat - minLat) / latSpan) * (height - padding * 2),
  }));
}

function getRouteColor(mode: RouteMode): string {
  if (mode === "walking") return "#16a34a";
  if (mode === "transit") return "#f97316";
  return "#2563eb";
}

function buildMarkerContent(index: number): string {
  return `
    <div style="
      width: 30px;
      height: 30px;
      border-radius: 999px;
      background: linear-gradient(135deg, #2563eb, #06b6d4);
      color: white;
      border: 3px solid white;
      box-shadow: 0 8px 20px rgba(37, 99, 235, .35);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 14px;
    ">${index + 1}</div>
  `;
}

function FallbackRouteMap({
  dayId,
  locatedNodes,
  routePoints,
}: {
  dayId: number;
  locatedNodes: ItineraryNode[];
  routePoints: Array<{ lat: number; lng: number }>;
}) {
  const projectedRoute = routePoints.length > 0 ? projectPoints(routePoints) : [];
  const projectedNodes = locatedNodes.length > 0 ? projectPoints(locatedNodes.map((node) => node.location!)) : [];
  const routePath = projectedRoute.map((point) => `${point.x},${point.y}`).join(" ");

  return (
    <svg viewBox="0 0 720 340" className="h-[260px] w-full sm:h-[340px]" role="img" aria-label="路线示意图">
      <defs>
        <linearGradient id={`route-gradient-${dayId}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <rect width="720" height="340" fill="#f0f9ff" />
      <g opacity="0.45">
        <path d="M0 270 C120 220 190 300 310 245 C430 190 520 240 720 180" fill="none" stroke="#bae6fd" strokeWidth="38" />
        <path d="M0 95 C130 55 240 120 360 78 C500 30 600 76 720 42" fill="none" stroke="#dbeafe" strokeWidth="24" />
      </g>
      {routePath && (
        <polyline
          points={routePath}
          fill="none"
          stroke={`url(#route-gradient-${dayId})`}
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {projectedNodes.map((point, index) => (
        <g key={`${locatedNodes[index].name}-${index}`}>
          <circle cx={point.x} cy={point.y} r="13" fill="#2563eb" stroke="white" strokeWidth="4" />
          <text x={point.x} y={point.y + 5} textAnchor="middle" fill="white" fontSize="13" fontWeight="700">
            {index + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function RouteMapVisualizer({ day, nodes, city }: RouteMapVisualizerProps) {
  const [mode, setMode] = useState<RouteMode>("driving");
  const [segments, setSegments] = useState<RouteSegment[]>([]);
  const [loading, setLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [realMapReady, setRealMapReady] = useState(false);
  const [mapStatus, setMapStatus] = useState("正在准备真实地图...");
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const overlaysRef = useRef<any[]>([]);
  const mapReadyTimerRef = useRef<number | null>(null);
  const mapLoadedRef = useRef(false);

  const locatedNodes = useMemo(
    () => nodes.filter((node) => node.location?.lat && node.location?.lng),
    [nodes]
  );

  const routePoints = useMemo(() => {
    const polylinePoints = segments.flatMap((segment) => segment.result.paths[0]?.polyline || []);
    return polylinePoints.length > 0
      ? polylinePoints
      : locatedNodes.map((node) => node.location!);
  }, [segments, locatedNodes]);

  const totalDistance = segments.reduce((sum, segment) => sum + (segment.result.paths[0]?.distance || 0), 0);
  const totalDuration = segments.reduce((sum, segment) => sum + (segment.result.paths[0]?.duration || 0), 0);

  const clearMapOverlays = () => {
    if (mapRef.current && overlaysRef.current.length > 0) {
      mapRef.current.remove(overlaysRef.current);
    }
    overlaysRef.current = [];
  };

  const renderRealMap = async () => {
    if (!mapContainerRef.current || locatedNodes.length === 0) return;

    try {
      setMapStatus("正在加载高德 JS API...");
      const AMap = await loadAmapJs();
      setMapError(null);

      if (!mapRef.current) {
        setMapStatus("正在初始化高德地图容器...");
        const centerNode = locatedNodes[0].location!;
        mapRef.current = new AMap.Map(mapContainerRef.current, {
          zoom: 13,
          center: [centerNode.lng, centerNode.lat],
          viewMode: "2D",
          mapStyle: "amap://styles/normal",
          features: ["bg", "road", "building", "point"],
          resizeEnable: true,
        });

        mapRef.current.addControl(new AMap.Scale());
        mapRef.current.addControl(new AMap.ToolBar({ position: { right: "16px", top: "16px" } }));
        mapRef.current.on("complete", () => {
          window.setTimeout(() => {
            const container = mapRef.current?.getContainer?.() as HTMLElement | undefined;
            const layerCount = container?.querySelectorAll("canvas, .amap-layer, .amap-markers, .amap-labels").length || 0;
            const hasSize = Boolean(container && container.clientWidth > 20 && container.clientHeight > 20);
            const hasVisualLayer = hasSize && layerCount > 0;
            if (hasVisualLayer) {
              mapLoadedRef.current = true;
              if (mapReadyTimerRef.current) {
                window.clearTimeout(mapReadyTimerRef.current);
                mapReadyTimerRef.current = null;
              }
              setRealMapReady(true);
              setMapError(null);
              setMapStatus("高德真实地图已加载");
              mapRef.current?.resize?.();
            } else {
              setRealMapReady(false);
              setMapError(`高德地图 API 已响应，但地图图层没有绘制出来。容器 ${container?.clientWidth || 0}x${container?.clientHeight || 0}，图层 ${layerCount}。请检查 JS API Key 的域名白名单、安全密钥和网络访问。`);
              setMapStatus(`真实地图图层未绘制：${container?.clientWidth || 0}x${container?.clientHeight || 0} / ${layerCount} 层`);
            }
          }, 120);
        });
        mapRef.current.on("error", (event: any) => {
          console.error("Amap map error:", event);
          setRealMapReady(false);
          setMapError("高德地图底图加载错误，请检查 Web端 JS API Key、安全密钥或域名白名单。");
          setMapStatus("真实地图加载错误");
        });
      }

      clearMapOverlays();
      if (mapReadyTimerRef.current) {
        window.clearTimeout(mapReadyTimerRef.current);
      }
      if (mapLoadedRef.current) {
        setRealMapReady(true);
      } else {
        setRealMapReady(false);
        mapReadyTimerRef.current = window.setTimeout(() => {
          setRealMapReady(false);
          setMapError("高德地图底图加载超时，可能是 Web端 JS API Key、Security JS Code 或网络/CSP 配置问题。");
        }, 8000);
      }

      const nextOverlays: any[] = [];
      const lineColor = getRouteColor(mode);
      setMapStatus("正在绘制路线和节点...");

      segments.forEach((segment) => {
        const path = segment.result.paths[0]?.polyline || [];
        if (path.length < 2) return;
        const polyline = new AMap.Polyline({
          path: path.map((point) => [point.lng, point.lat]),
          strokeColor: lineColor,
          strokeWeight: 7,
          strokeOpacity: 0.92,
          lineJoin: "round",
          lineCap: "round",
          showDir: true,
        });
        mapRef.current.add(polyline);
        nextOverlays.push(polyline);
      });

      if (segments.length === 0 && locatedNodes.length > 1) {
        const fallbackLine = new AMap.Polyline({
          path: locatedNodes.map((node) => [node.location!.lng, node.location!.lat]),
          strokeColor: lineColor,
          strokeWeight: 5,
          strokeOpacity: 0.75,
          lineJoin: "round",
          lineCap: "round",
          strokeStyle: "dashed",
        });
        mapRef.current.add(fallbackLine);
        nextOverlays.push(fallbackLine);
      }

      const infoWindow = new AMap.InfoWindow({ offset: new AMap.Pixel(0, -32) });
      locatedNodes.forEach((node, index) => {
        const marker = new AMap.Marker({
          position: [node.location!.lng, node.location!.lat],
          content: buildMarkerContent(index),
          anchor: "center",
          title: node.name,
          zIndex: 100 + index,
        });
        marker.on("click", () => {
          infoWindow.setContent(`
            <div style="min-width: 180px; line-height: 1.7;">
              <div style="font-weight: 700; margin-bottom: 4px;">${index + 1}. ${node.name}</div>
              <div style="color: #475569;">${node.start_time || "--:--"} - ${node.end_time || "--:--"}</div>
              ${node.address ? `<div style="color: #475569;">${node.address}</div>` : ""}
              ${node.notes ? `<div style="margin-top: 4px; color: #64748b;">${node.notes}</div>` : ""}
            </div>
          `);
          infoWindow.open(mapRef.current, [node.location!.lng, node.location!.lat]);
        });
        mapRef.current.add(marker);
        nextOverlays.push(marker);
      });

      overlaysRef.current = nextOverlays;
      if (nextOverlays.length > 0) {
        mapRef.current.setFitView(nextOverlays, false, [56, 56, 56, 56], 16);
      }
      window.setTimeout(() => {
        mapRef.current?.resize?.();
        if (mapLoadedRef.current) {
          setRealMapReady(true);
          setMapStatus("高德真实地图已加载");
        }
      }, 80);
    } catch (err) {
      console.error("Amap JS render failed:", err);
      if (mapReadyTimerRef.current) {
        window.clearTimeout(mapReadyTimerRef.current);
        mapReadyTimerRef.current = null;
      }
      setRealMapReady(false);
      setMapError(err instanceof Error ? err.message : "真实地图加载失败，已切换为路线示意图。");
      setMapStatus("真实地图加载失败");
    }
  };

  const planRoute = async (nextMode: RouteMode = mode) => {
    if (locatedNodes.length < 2) {
      setSegments([]);
      setRouteError("至少需要两个已保存坐标的节点才能生成路线图。");
      return;
    }

    setLoading(true);
    setRouteError(null);

    try {
      await mapService.init();
      const nextSegments: RouteSegment[] = [];

      for (let index = 0; index < locatedNodes.length - 1; index += 1) {
        const from = locatedNodes[index];
        const to = locatedNodes[index + 1];
        const origin = from.location!;
        const destination = to.location!;
        let result: RouteResult | null = null;

        if (nextMode === "walking") {
          result = await mapService.getWalkingRoute(origin, destination);
        } else if (nextMode === "transit") {
          result = await mapService.getTransitRoute(origin, destination, city || "北京");
        } else {
          result = await mapService.getDrivingRoute(origin, destination);
        }

        if (result) nextSegments.push({ from, to, result });
      }

      setSegments(nextSegments);
      if (nextSegments.length === 0) {
        setRouteError("未能生成路线，将仅显示节点连线。");
      }
    } catch (err) {
      console.error("Route visual planning failed:", err);
      setSegments([]);
      setRouteError(err instanceof Error ? err.message : "路线生成失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    planRoute(mode);
  }, [day.id, mode, locatedNodes.length]);

  useEffect(() => {
    renderRealMap();
  }, [day.id, mode, segments, locatedNodes.length]);

  useEffect(() => {
    return () => {
      if (mapReadyTimerRef.current) {
        window.clearTimeout(mapReadyTimerRef.current);
      }
      clearMapOverlays();
      mapRef.current?.destroy?.();
      mapRef.current = null;
      mapLoadedRef.current = false;
    };
  }, []);

  return (
    <div className="space-y-4 rounded-lg border bg-background p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 font-semibold">
            <Route className="h-4 w-4 text-primary" />
            第 {day.day_number} 天路线图
          </h3>
          <p className="text-sm text-muted-foreground">{formatDate(day.date)} · 已定位 {locatedNodes.length} 个节点</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {routeModeOptions.map((option) => {
            const Icon = option.icon;
            return (
              <Button
                key={option.value}
                size="sm"
                variant={mode === option.value ? "default" : "outline"}
                onClick={() => setMode(option.value)}
                disabled={loading}
              >
                <Icon className="mr-1 h-3 w-3" />
                {option.label}
              </Button>
            );
          })}
          <Button size="sm" variant="outline" onClick={() => planRoute(mode)} disabled={loading}>
            <RefreshCw className={`mr-1 h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            刷新
          </Button>
        </div>
      </div>

      {(routeError || mapError) && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {routeError || mapError}
            {mapError && " 可在系统设置中单独填写高德 Web端 JS API Key。"}
          </AlertDescription>
        </Alert>
      )}

      <div className="overflow-hidden rounded-lg border bg-sky-50">
        <div className="relative h-[300px] w-full sm:h-[420px]">
          <div ref={mapContainerRef} className="route-real-map absolute inset-0 z-0" />
          {!realMapReady && (
            <div className="absolute inset-0 z-10">
              <FallbackRouteMap dayId={day.id} locatedNodes={locatedNodes} routePoints={routePoints} />
              {!mapError && (
                <Badge className="absolute left-3 top-3 bg-white/90 text-slate-700 shadow" variant="secondary">
                  {mapStatus}
                </Badge>
              )}
            </div>
          )}
          {realMapReady && (
            <Badge className="absolute bottom-3 left-3 z-20 gap-1 bg-white/90 text-slate-700 shadow" variant="secondary">
              <Map className="h-3 w-3" />
              高德真实地图
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {locatedNodes.map((node, index) => (
          <Badge key={`${node.name}-${index}`} variant="secondary" className="gap-1">
            <MapPin className="h-3 w-3" />
            {index + 1}. {node.name}
          </Badge>
        ))}
      </div>

      {segments.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-sm text-muted-foreground">总距离</p>
            <p className="font-semibold">{formatDistance(totalDistance)}</p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-sm text-muted-foreground">预计用时</p>
            <p className="font-semibold">{formatDuration(totalDuration)}</p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-sm text-muted-foreground">路线段数</p>
            <p className="font-semibold">{segments.length} 段</p>
          </div>
        </div>
      )}
    </div>
  );
}
