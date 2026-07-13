import { useState, useEffect, useCallback } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  MapPin,
  Navigation,
  Search,
  Locate,
  Clock,
  Car,
  Footprints,
  Bus,
  RefreshCw,
  ChevronRight,
  Plus,
  X,
  Target,
  Globe,
  AlertCircle,
  CheckCircle2,
  Phone,
  Calendar,
  Star,
  DollarSign,
  Tag,
  Info,
  Heart
} from "lucide-react";
import { mapService, poiService } from "@/services";
import { FavoritePOIService } from "@/lib/db-services";
import type {
  LocationInfo,
  RouteResult,
  POIResult,
  GeocodeResult,
  RouteStrategy
} from "@/services";

const POI_TYPE_OPTIONS = [
  { value: "attraction", label: "景点", icon: MapPin },
  { value: "hotel", label: "酒店", icon: Navigation },
  { value: "restaurant", label: "餐厅", icon: Footprints },
  { value: "shopping", label: "购物", icon: Plus },
  { value: "transport", label: "交通", icon: Bus },
  { value: "entertainment", label: "娱乐", icon: Target },
];

const ROUTE_TYPE_OPTIONS = [
  { value: "driving", label: "驾车", icon: Car },
  { value: "walking", label: "步行", icon: Footprints },
  { value: "transit", label: "公交", icon: Bus },
];

const STRATEGY_OPTIONS: { value: RouteStrategy; label: string }[] = [
  { value: "fastest", label: "最快路线" },
  { value: "shortest", label: "最短路线" },
  { value: "avoid_highway", label: "避开高速" },
  { value: "avoid_toll", label: "避开收费" },
  { value: "avoid_congestion", label: "避开拥堵" },
  { value: "highway_first", label: "高速优先" },
];

export default function MapPage() {
  const [currentLocation, setCurrentLocation] = useState<LocationInfo | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);



  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchResults, setSearchResults] = useState<POIResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedPoiType, setSelectedPoiType] = useState("attraction");



  const [originAddress, setOriginAddress] = useState("天安门广场");
  const [destAddress, setDestAddress] = useState("故宫博物院");
  const [routeType, setRouteType] = useState("driving");
  const [routeStrategy, setRouteStrategy] = useState<RouteStrategy>("fastest");
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [originSearchResults, setOriginSearchResults] = useState<GeocodeResult[]>([]);
  const [destSearchResults, setDestSearchResults] = useState<GeocodeResult[]>([]);
  const [originSearchLoading, setOriginSearchLoading] = useState(false);
  const [destSearchLoading, setDestSearchLoading] = useState(false);
  const [showOriginDropdown, setShowOriginDropdown] = useState(false);
  const [showDestDropdown, setShowDestDropdown] = useState(false);

  const [watchLocation, setWatchLocation] = useState(false);
  const [watchLocations, setWatchLocations] = useState<LocationInfo[]>([]);
  const [watchId, setWatchId] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState("location");

  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [poiDetail, setPoiDetail] = useState<POIResult | null>(null);
  const [nearbyPois, setNearbyPois] = useState<POIResult[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [favoritePoiIds, setFavoritePoiIds] = useState<Set<string>>(new Set());

  const [serviceStatus, setServiceStatus] = useState({
    mapInitialized: false,
    mapHasApiKey: false,
    poiInitialized: false,
  });

  const initServices = useCallback(async () => {
    try {
      await mapService.init();
      await poiService.init();

      setServiceStatus({
        mapInitialized: mapService.isInitialized(),
        mapHasApiKey: mapService.hasApiKey(),
        poiInitialized: true,
      });
    } catch (error) {
      console.error("Service initialization error:", error);
    }
  }, []);

  useEffect(() => {
    initServices();
    loadFavoritePoiIds();
  }, [initServices]);

  const loadFavoritePoiIds = async () => {
    const rows = await FavoritePOIService.getAll();
    setFavoritePoiIds(new Set(rows.map((row) => row.poi_id)));
  };

  const toggleFavoritePOI = async (poi: POIResult) => {
    if (favoritePoiIds.has(poi.id)) {
      await FavoritePOIService.deleteByPoiId(poi.id);
    } else {
      await FavoritePOIService.upsertFromPOI(poi);
    }
    await loadFavoritePoiIds();
  };

  useEffect(() => {
    if (watchLocation) {
      const id = mapService.watchLocation(async (location) => {
        try {
          const reverseResult = await mapService.reverseGeocode(location.lat, location.lng);
          const locationInfo: LocationInfo = {
            ...location,
            address: reverseResult?.address || '',
            formatted_address: reverseResult?.formatted_address || '',
            province: reverseResult?.address_component?.province || '',
            city: reverseResult?.address_component?.city || '',
            district: reverseResult?.address_component?.district || '',
            street: reverseResult?.address_component?.street || '',
            street_number: reverseResult?.address_component?.street_number || '',
          };
          setWatchLocations((prev) => [...prev.slice(-9), locationInfo]);
        } catch (error) {
          console.error("Reverse geocode error:", error);
          const locationInfo: LocationInfo = {
            ...location,
            address: '',
            formatted_address: '',
            province: '',
            city: '',
            district: '',
            street: '',
            street_number: '',
          };
          setWatchLocations((prev) => [...prev.slice(-9), locationInfo]);
        }
      }, { accuracy: 'high' });
      setWatchId(id);
    } else {
      if (watchId !== null) {
        mapService.stopWatchingLocation();
        setWatchId(null);
      }
    }

    return () => {
      if (watchId !== null) {
        mapService.stopWatchingLocation();
      }
    };
  }, [watchLocation]);

  const handleGetCurrentLocation = async () => {
    setLocationLoading(true);
    try {
      const permissionStatus = await mapService.checkLocationPermissionStatus();
      if (permissionStatus.state === 'denied') {
        setCurrentLocation({
          ...(await mapService.getFallbackLocation())!,
          isMock: true,
          errorMessage: '位置权限已被拒绝，请在系统设置中开启定位权限'
        });
        return;
      }

      if (permissionStatus.state === 'prompt') {
        console.log('[MapPage] 请求位置权限');
      }

      const info = await mapService.getCurrentLocationWithAddress({ accuracy: 'high' });
      setCurrentLocation(info);
    } catch (error) {
      console.error("Get location error:", error);
      const fallbackInfo = await mapService.getFallbackLocation();
      if (fallbackInfo) {
        setCurrentLocation({ ...fallbackInfo, isMock: true, errorMessage: '定位失败，使用默认位置' });
      }
    } finally {
      setLocationLoading(false);
    }
  };

  const handleSearchPOI = async () => {
    setSearchLoading(true);
    try {
      let results: POIResult[];

      if (searchKeyword.trim()) {
        results = await poiService.searchByKeyword(searchKeyword, "北京", 10, selectedPoiType);
      } else {
        results = await poiService.searchByType(selectedPoiType as any, "北京", 10);
      }

      setSearchResults(results);
    } catch (error) {
      console.error("POI search error:", error);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleOriginSearch = async (keyword: string) => {
    if (!keyword.trim()) {
      setOriginSearchResults([]);
      setShowOriginDropdown(false);
      return;
    }

    setOriginSearchLoading(true);
    try {
      const results = await mapService.geocode(keyword);
      setOriginSearchResults(results);
      setShowOriginDropdown(results.length > 0);
    } catch (error) {
      console.error("Origin search error:", error);
      setOriginSearchResults([]);
    } finally {
      setOriginSearchLoading(false);
    }
  };

  const handleDestSearch = async (keyword: string) => {
    if (!keyword.trim()) {
      setDestSearchResults([]);
      setShowDestDropdown(false);
      return;
    }

    setDestSearchLoading(true);
    try {
      const results = await mapService.geocode(keyword);
      setDestSearchResults(results);
      setShowDestDropdown(results.length > 0);
    } catch (error) {
      console.error("Destination search error:", error);
      setDestSearchResults([]);
    } finally {
      setDestSearchLoading(false);
    }
  };

  const selectOrigin = (result: GeocodeResult) => {
    setOriginAddress(result.formatted_address);
    setShowOriginDropdown(false);
  };

  const selectDest = (result: GeocodeResult) => {
    setDestAddress(result.formatted_address);
    setShowDestDropdown(false);
  };

  const handleRoutePlanning = async () => {
    if (!originAddress.trim() || !destAddress.trim()) {
      setRouteError("请输入起点和终点");
      return;
    }

    setRouteLoading(true);
    setRouteError(null);
    try {
      const originResults = await mapService.geocode(originAddress);
      const destResults = await mapService.geocode(destAddress);

      if (originResults.length === 0) {
        setRouteError("无法获取起点坐标");
        return;
      }
      if (destResults.length === 0) {
        setRouteError("无法获取终点坐标");
        return;
      }

      const origin = originResults[0].location;
      const destination = destResults[0].location;

      let result: RouteResult | null = null;

      switch (routeType) {
        case "driving":
          result = await mapService.getDrivingRoute(origin, destination, routeStrategy);
          break;
        case "walking":
          result = await mapService.getWalkingRoute(origin, destination);
          break;
        case "transit":
          result = await mapService.getTransitRoute(origin, destination, "北京", routeStrategy);
          break;
      }

      if (result) {
        setRouteResult(result);
      } else {
        setRouteError("无法规划路线");
      }
    } catch (error) {
      setRouteError("路线规划失败，请重试");
      console.error("Route planning error:", error);
    } finally {
      setRouteLoading(false);
    }
  };

  const handlePoiClick = async (poi: POIResult) => {
    setShowDetailDialog(true);
    setDetailLoading(true);
    setPoiDetail(null);
    setNearbyPois([]);

    try {
      const detail = await poiService.getPOIDetail(poi.id || "");
      setPoiDetail(detail || poi);

      if (poi.location) {
        const nearbyResponse = await poiService.searchNearby({
          location: poi.location,
          radius: 2000,
          keywords: "",
        });
        setNearbyPois(nearbyResponse.pois.slice(0, 5));
      }
    } catch (error) {
      console.error("Get POI detail error:", error);
      setPoiDetail(poi);
    } finally {
      setDetailLoading(false);
    }
  };

  const formatDistance = (meters: number): string => {
    if (meters >= 1000) {
      return `${(meters / 1000).toFixed(1)} km`;
    }
    return `${meters} m`;
  };

  const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) {
      return `${hours}小时${minutes}分钟`;
    }
    return `${minutes}分钟`;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            地图服务功能展示
          </CardTitle>
          <CardDescription>体验路线规划、POI搜索等地图服务功能</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-4 mb-6 p-4 bg-muted/30 rounded-lg">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              <span className="text-sm">地图服务:</span>
              {serviceStatus.mapInitialized ? (
                <Badge variant="secondary" className="bg-green-100 text-green-700">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  已初始化
                </Badge>
              ) : (
                <Badge variant="secondary" className="bg-yellow-100 text-yellow-700">
                  初始化中...
                </Badge>
              )}
              {serviceStatus.mapHasApiKey ? (
                <Badge variant="secondary" className="bg-blue-100 text-blue-700">
                  已配置API Key
                </Badge>
              ) : (
                <Badge variant="secondary" className="bg-gray-100 text-gray-600">
                  <AlertCircle className="h-3 w-3 mr-1" />
                  使用模拟数据
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              <span className="text-sm">POI服务:</span>
              {serviceStatus.poiInitialized ? (
                <Badge variant="secondary" className="bg-green-100 text-green-700">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  已初始化
                </Badge>
              ) : (
                <Badge variant="secondary" className="bg-yellow-100 text-yellow-700">
                  初始化中...
                </Badge>
              )}
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="location">实时定位</TabsTrigger>
              <TabsTrigger value="route">路线规划</TabsTrigger>
              <TabsTrigger value="poi">POI搜索</TabsTrigger>
            </TabsList>

            <TabsContent value="location" className="space-y-6 mt-6">
              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Target className="h-4 w-4" />
                      获取当前位置
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Button
                      onClick={handleGetCurrentLocation}
                      disabled={locationLoading}
                      className="w-full mb-4"
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${locationLoading ? "animate-spin" : ""}`} />
                      {locationLoading ? "获取中..." : "获取当前位置"}
                    </Button>

                    {currentLocation?.isMock && currentLocation.errorMessage && (
                      <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm">
                        <AlertCircle className="h-4 w-4 inline mr-2 text-yellow-600" />
                        <span className="text-yellow-700">{currentLocation.errorMessage}</span>
                      </div>
                    )}

                    {currentLocation?.isMock && !currentLocation.errorMessage && (
                      <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm">
                        <Info className="h-4 w-4 inline mr-2 text-blue-600" />
                        <span className="text-blue-700">当前使用模拟位置，未获取到真实定位</span>
                      </div>
                    )}

                    {currentLocation && (
                      <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
                        <div className="flex items-center gap-2">
                          <MapPin className={`h-4 w-4 ${currentLocation.isMock ? 'text-yellow-500' : 'text-primary'}`} />
                          <span className="font-medium">{currentLocation.formatted_address}</span>
                          {!currentLocation.isMock && (
                            <Badge variant="secondary" className="bg-green-100 text-green-700 text-xs">
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              真实定位
                            </Badge>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <p className="text-muted-foreground">纬度</p>
                            <p className="font-mono">{currentLocation.lat.toFixed(6)}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">经度</p>
                            <p className="font-mono">{currentLocation.lng.toFixed(6)}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">精度</p>
                            <p>{currentLocation.accuracy}m</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">省/市/区</p>
                            <p>{currentLocation.province} / {currentLocation.city} / {currentLocation.district}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Navigation className="h-4 w-4" />
                      位置监听
                    </CardTitle>
                    <CardDescription>实时追踪位置变化</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      onClick={() => setWatchLocation(!watchLocation)}
                      variant={watchLocation ? "destructive" : "default"}
                      className="w-full mb-4"
                    >
                      {watchLocation ? (
                        <>
                          <X className="h-4 w-4 mr-2" />
                          停止监听
                        </>
                      ) : (
                        <>
                          <Locate className="h-4 w-4 mr-2" />
                          开始监听
                        </>
                      )}
                    </Button>

                    {watchLocation && (
                      <p className="text-sm text-muted-foreground mb-3">正在监听位置变化...</p>
                    )}

                    {watchLocations.length > 0 && (
                      <div className="space-y-2 max-h-[200px] overflow-y-auto">
                        {watchLocations.map((loc, idx) => {
                          const addressText = loc.formatted_address || 
                            `${loc.province}${loc.city}${loc.district}${loc.street}${loc.street_number}` ||
                            `未知位置 (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)})`;
                          return (
                            <div
                              key={idx}
                              className="flex items-start justify-between p-2 bg-muted/50 rounded text-sm"
                            >
                              <span className="flex-1 truncate" title={addressText}>
                                {addressText}
                              </span>
                              <span className="text-muted-foreground text-xs ml-2 flex-shrink-0">
                                {new Date(loc.timestamp).toLocaleTimeString()}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="route" className="space-y-6 mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Navigation className="h-4 w-4" />
                    路线规划
                  </CardTitle>
                  <CardDescription>计算两点之间的最优路线</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="relative">
                        <Label htmlFor="route-origin">起点</Label>
                        <div className="relative mt-1">
                          <Input 
                            id="route-origin"
                            placeholder="搜索地址..."
                            value={originAddress}
                            onChange={(e) => {
                              setOriginAddress(e.target.value);
                              handleOriginSearch(e.target.value);
                            }}
                            onFocus={() => originAddress && handleOriginSearch(originAddress)}
                          />
                          {originSearchLoading && (
                            <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin" />
                          )}
                        </div>
                        {showOriginDropdown && (
                          <div className="absolute z-50 w-full mt-1 max-h-[200px] overflow-y-auto bg-background border border-input rounded-lg shadow-lg">
                            {originSearchResults.map((result, idx) => (
                              <div
                                key={idx}
                                className="px-3 py-2 hover:bg-muted cursor-pointer text-sm"
                                onClick={() => selectOrigin(result)}
                              >
                                <p className="font-medium">{result.formatted_address}</p>
                                <p className="text-xs text-muted-foreground">
                                  {result.province} {result.city} {result.district}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="relative">
                        <Label htmlFor="route-dest">终点</Label>
                        <div className="relative mt-1">
                          <Input 
                            id="route-dest"
                            placeholder="搜索地址..."
                            value={destAddress}
                            onChange={(e) => {
                              setDestAddress(e.target.value);
                              handleDestSearch(e.target.value);
                            }}
                            onFocus={() => destAddress && handleDestSearch(destAddress)}
                          />
                          {destSearchLoading && (
                            <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin" />
                          )}
                        </div>
                        {showDestDropdown && (
                          <div className="absolute z-50 w-full mt-1 max-h-[200px] overflow-y-auto bg-background border border-input rounded-lg shadow-lg">
                            {destSearchResults.map((result, idx) => (
                              <div
                                key={idx}
                                className="px-3 py-2 hover:bg-muted cursor-pointer text-sm"
                                onClick={() => selectDest(result)}
                              >
                                <p className="font-medium">{result.formatted_address}</p>
                                <p className="text-xs text-muted-foreground">
                                  {result.province} {result.city} {result.district}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="grid md:grid-cols-3 gap-4">
                      <div>
                        <Label>出行方式</Label>
                        <div className="flex gap-2 mt-2">
                          {ROUTE_TYPE_OPTIONS.map((option) => {
                            const Icon = option.icon;
                            return (
                              <Button
                                key={option.value}
                                variant={routeType === option.value ? "default" : "outline"}
                                size="sm"
                                onClick={() => setRouteType(option.value)}
                              >
                                <Icon className="h-4 w-4 mr-1" />
                                {option.label}
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                      
                      {(routeType === "driving" || routeType === "transit") && (
                        <div>
                          <Label>策略选择</Label>
                          <select
                            value={routeStrategy}
                            onChange={(e) => setRouteStrategy(e.target.value as RouteStrategy)}
                            className="flex h-9 w-full mt-2 appearance-none rounded-md border border-input bg-transparent px-3 py-1 pr-8 text-sm shadow-sm"
                          >
                            {STRATEGY_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      
                      <div className="flex items-end">
                        <Button onClick={handleRoutePlanning} disabled={routeLoading} className="w-full">
                          <Navigation className={`h-4 w-4 mr-2 ${routeLoading ? "animate-spin" : ""}`} />
                          {routeLoading ? "规划中..." : "规划路线"}
                        </Button>
                      </div>
                    </div>
                    
                    {routeError && (
                      <p className="text-sm text-destructive flex items-center gap-2">
                        <AlertCircle className="h-4 w-4" />
                        {routeError}
                      </p>
                    )}
                    
                    {routeResult && (
                      <div className="space-y-4 mt-6">
                        <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                          <div className="flex items-center gap-4">
                            <span className="font-medium">{routeResult.origin.name}</span>
                            <ChevronRight className="h-4 w-4" />
                            <span className="font-medium">{routeResult.destination.name}</span>
                          </div>
                          <div className="flex items-center gap-6 text-sm">
                            <span className="flex items-center gap-1">
                              <Navigation className="h-4 w-4" />
                              {formatDistance(routeResult.paths[0]?.distance || 0)}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              {formatDuration(routeResult.paths[0]?.duration || 0)}
                            </span>
                            {routeResult.paths[0]?.tolls && routeResult.paths[0].tolls > 0 && (
                              <span>费用: ¥{routeResult.paths[0].tolls}</span>
                            )}
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          {routeResult.paths[0]?.steps.slice(0, 5).map((step, idx) => (
                            <div key={idx} className="flex items-start gap-3 p-3 border rounded-lg">
                              <span className="flex-shrink-0 w-6 h-6 bg-primary/10 text-primary rounded-full flex items-center justify-center text-sm font-medium">
                                {idx + 1}
                              </span>
                              <div>
                                <p className="font-medium">{step.instruction}</p>
                                <p className="text-sm text-muted-foreground">
                                  {formatDistance(step.distance)} · {formatDuration(step.duration)}
                                </p>
                              </div>
                            </div>
                          ))}
                          {routeResult.paths[0]?.steps.length && routeResult.paths[0].steps.length > 5 && (
                            <p className="text-center text-sm text-muted-foreground">
                              还有 {routeResult.paths[0].steps.length - 5} 步...
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

            </TabsContent>

            <TabsContent value="poi" className="space-y-6 mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Search className="h-4 w-4" />
                    POI搜索
                  </CardTitle>
                  <CardDescription>搜索景点、酒店、餐厅等兴趣点</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-3 mb-4">
                    <Input 
                      placeholder="输入景点名称"
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearchPOI()}
                      className="flex-1"
                    />
                    <Button onClick={handleSearchPOI} disabled={searchLoading}>
                      <Search className="h-4 w-4 mr-2" />
                      {searchLoading ? "搜索中..." : "搜索"}
                    </Button>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 mb-6">
                    <span className="text-sm text-muted-foreground mr-2 flex items-center gap-1">
                      <Tag className="h-4 w-4" />
                      类型筛选:
                    </span>
                    {POI_TYPE_OPTIONS.map((option) => {
                      const Icon = option.icon;
                      return (
                        <Button
                          key={option.value}
                          variant={selectedPoiType === option.value ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedPoiType(option.value)}
                        >
                          <Icon className="h-4 w-4 mr-1" />
                          {option.label}
                        </Button>
                      );
                    })}
                  </div>
                  
                  {searchResults.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {searchResults.map((poi, idx) => (
                        <div 
                          key={idx} 
                          className="p-4 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                          onClick={() => handlePoiClick(poi)}
                        >
                          {poi.photos && poi.photos.length > 0 && (
                            <img 
                              src={poi.photos[0]} 
                              alt={poi.name}
                              className="w-full aspect-video object-cover rounded mb-3"
                            />
                          )}
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-medium">{poi.name}</h4>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 shrink-0 p-0"
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleFavoritePOI(poi);
                              }}
                              title={favoritePoiIds.has(poi.id) ? "取消收藏" : "收藏"}
                            >
                              <Heart className={`h-4 w-4 ${favoritePoiIds.has(poi.id) ? "fill-current text-red-500" : ""}`} />
                            </Button>
                          </div>
                          <p 
                            className="text-sm text-muted-foreground mt-1 flex items-center gap-1 cursor-pointer hover:text-primary transition-colors"
                            onClick={() => poi.location && window.open(`https://maps.google.com/maps?q=${poi.location.lat},${poi.location.lng}`, '_blank')}
                          >
                            <MapPin className="h-3 w-3" />
                            {poi.address}
                            <ExternalLink className="h-3 w-3" />
                          </p>
                          <div className="flex items-center gap-3 mt-2">
                            {poi.rating !== undefined && !isNaN(poi.rating) && (
                              <Badge variant="secondary">
                                <Star className="h-3 w-3 mr-1" />
                                {poi.rating}
                              </Badge>
                            )}
                            {poi.price !== undefined && !isNaN(poi.price) && (
                              <Badge variant="outline">
                                <DollarSign className="h-3 w-3 mr-1" />
                                {poi.price > 0 ? `¥${poi.price}` : '免费'}
                              </Badge>
                            )}
                          </div>
                          {poi.tags && poi.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {poi.tags.slice(0, 3).map((tag, tidx) => (
                                <span key={tidx} className="text-xs px-2 py-0.5 bg-muted rounded-full">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="mt-3 flex items-center text-primary text-sm">
                            <Info className="h-4 w-4 mr-1" />
                            点击查看详情
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-center py-8">输入关键词进行搜索</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          {detailLoading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-8 w-8 animate-spin" />
              <span className="ml-3">加载中...</span>
            </div>
          ) : poiDetail ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">{poiDetail.name}</DialogTitle>
                <p 
                  className="text-sm text-muted-foreground flex items-center gap-1 cursor-pointer hover:text-primary transition-colors"
                  onClick={() => poiDetail.location && window.open(`https://maps.google.com/maps?q=${poiDetail.location.lat},${poiDetail.location.lng}`, '_blank')}
                >
                  <MapPin className="h-3 w-3" />
                  {poiDetail.address}
                  <ExternalLink className="h-3 w-3" />
                </p>
              </DialogHeader>
              <div className="space-y-6 mt-4">
                <div className="grid md:grid-cols-2 gap-4">
                  {poiDetail.photos && poiDetail.photos.length > 0 && (
                    <div className="space-y-2">
                      <img
                        src={poiDetail.photos[0]}
                        alt={poiDetail.name}
                        className="w-full aspect-video object-cover rounded-lg"
                      />
                      {poiDetail.photos.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto">
                          {poiDetail.photos.slice(1).map((photo, idx) => (
                            <img
                              key={idx}
                              src={photo}
                              alt={`${poiDetail.name} ${idx + 1}`}
                              className="w-20 h-20 object-cover rounded"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      {poiDetail.rating !== undefined && !isNaN(poiDetail.rating) && (
                        <Badge className="bg-yellow-100 text-yellow-700">
                          <Star className="h-4 w-4 mr-1" />
                          {poiDetail.rating}
                        </Badge>
                      )}
                      {poiDetail.price !== undefined && !isNaN(poiDetail.price) && (
                        <Badge className="bg-blue-100 text-blue-700">
                          <DollarSign className="h-4 w-4 mr-1" />
                          {poiDetail.price > 0 ? `¥${poiDetail.price}` : '免费'}
                        </Badge>
                      )}
                      {poiDetail.type && (
                        <Badge variant="outline">{poiDetail.type}</Badge>
                      )}
                    </div>
                    {poiDetail.tel && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Phone className="h-4 w-4" />
                        <span>{poiDetail.tel}</span>
                      </div>
                    )}
                    {poiDetail.opening_hours && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          <span>{poiDetail.opening_hours}</span>
                        </div>
                      )}
                    {poiDetail.tags && poiDetail.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {poiDetail.tags.map((tag, idx) => (
                          <Badge key={idx} variant="secondary">{tag}</Badge>
                        ))}
                      </div>
                    )}
                    {poiDetail.description && (
                      <div className="text-muted-foreground">
                        <p className="font-medium mb-2">简介</p>
                        <p className="text-sm">{poiDetail.description}</p>
                      </div>
                    )}
                  </div>
                </div>

                {nearbyPois.length > 0 && (
                  <div className="border-t pt-6">
                    <h4 className="font-medium mb-4 flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      周边推荐（2公里内）
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {nearbyPois.map((nearby, idx) => (
                        <div
                          key={idx}
                          className="p-3 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                          onClick={() => handlePoiClick(nearby)}
                        >
                          {nearby.photos && nearby.photos.length > 0 && (
                            <img
                              src={nearby.photos[0]}
                              alt={nearby.name}
                              className="w-full aspect-video object-cover rounded mb-2"
                            />
                          )}
                          <h5 className="font-medium text-sm">{nearby.name}</h5>
                          <p 
                            className="text-xs text-muted-foreground mt-1 flex items-center gap-1 cursor-pointer hover:text-primary transition-colors"
                            onClick={() => nearby.location && window.open(`https://maps.google.com/maps?q=${nearby.location.lat},${nearby.location.lng}`, '_blank')}
                          >
                            <MapPin className="h-2.5 w-2.5" />
                            {nearby.address}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            {nearby.rating !== undefined && !isNaN(nearby.rating) && (
                              <span className="text-xs">⭐ {nearby.rating}</span>
                            )}
                            {nearby.price !== undefined && !isNaN(nearby.price) && (
                              <span className="text-xs">
                                {nearby.price > 0 ? `¥${nearby.price}` : '免费'}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button onClick={() => setShowDetailDialog(false)}>关闭</Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
