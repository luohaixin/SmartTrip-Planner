import { getMapConfig } from '../lib/tauriStore';
import { httpFetch } from '../lib/httpClient';

export interface GeocodeResult {
  address: string;
  location: {
    lat: number;
    lng: number;
  };
  formatted_address: string;
  province: string;
  city: string;
  district: string;
  street: string;
  street_number: string;
  adcode: string;
  level: string;
}

export interface ReverseGeocodeResult {
  address: string;
  formatted_address: string;
  address_component: {
    province: string;
    city: string;
    district: string;
    street: string;
    street_number: string;
    township: string;
    building: string;
    adcode: string;
  };
  pois: Array<{
    name: string;
    type: string;
    address: string;
    location: {
      lat: number;
      lng: number;
    };
    distance: number;
  }>;
}

export interface RoutePoint {
  name: string;
  location: {
    lat: number;
    lng: number;
  };
}

export interface RouteStep {
  instruction: string;
  distance: number;
  duration: number;
  path: string;
  action: string;
  assistant_action: string;
  start_location: {
    lat: number;
    lng: number;
  };
  end_location: {
    lat: number;
    lng: number;
  };
}

export interface RoutePath {
  distance: number;
  duration: number;
  strategy: string;
  tolls: number;
  toll_distance: number;
  steps: RouteStep[];
  polyline: Array<{ lat: number; lng: number }>;
}

export interface RouteResult {
  origin: RoutePoint;
  destination: RoutePoint;
  paths: RoutePath[];
}

export interface DistanceResult {
  origin_id: string;
  dest_id: string;
  distance: number;
  duration: number;
}

export interface DistrictInfo {
  adcode: string;
  name: string;
  level: string;
  center: {
    lat: number;
    lng: number;
  };
  districts: DistrictInfo[];
}

export interface MapBounds {
  northeast: {
    lat: number;
    lng: number;
  };
  southwest: {
    lat: number;
    lng: number;
  };
}

export interface LocationResult {
  lat: number;
  lng: number;
  accuracy: number;
  altitude?: number;
  altitudeAccuracy?: number;
  heading?: number;
  speed?: number;
  timestamp: number;
}

export interface LocationInfo extends LocationResult {
  address: string;
  formatted_address: string;
  province: string;
  city: string;
  district: string;
  street: string;
  street_number: string;
  isMock?: boolean;
  errorMessage?: string;
}

export type LocationAccuracy = 'high' | 'medium' | 'low';

export interface LocationOptions {
  accuracy?: LocationAccuracy;
  timeout?: number;
  maximumAge?: number;
  enableHighAccuracy?: boolean;
}

export type RouteStrategy =
  | 'fastest'      // 速度最快
  | 'shortest'     // 距离最短
  | 'avoid_highway' // 避免高速
  | 'avoid_toll'   // 避免收费
  | 'avoid_congestion' // 避免拥堵
  | 'highway_first';   // 高速优先

const STRATEGY_MAP: Record<RouteStrategy, number> = {
  fastest: 0,
  shortest: 2,
  avoid_highway: 3,
  avoid_toll: 4,
  avoid_congestion: 5,
  highway_first: 6,
};

const MOCK_CITIES: Record<string, { name: string; adcode: string; center: { lat: number; lng: number }; districts: { name: string; adcode: string; center: { lat: number; lng: number } }[] }[]> = {
  '北京': [
    {
      name: '北京市',
      adcode: '110000',
      center: { lat: 39.9042, lng: 116.4074 },
      districts: [
        { name: '东城区', adcode: '110101', center: { lat: 39.9289, lng: 116.4109 } },
        { name: '西城区', adcode: '110102', center: { lat: 39.9138, lng: 116.3679 } },
        { name: '朝阳区', adcode: '110105', center: { lat: 39.9219, lng: 116.4431 } },
        { name: '海淀区', adcode: '110108', center: { lat: 39.9962, lng: 116.2993 } },
        { name: '丰台区', adcode: '110106', center: { lat: 39.8586, lng: 116.2867 } },
        { name: '石景山区', adcode: '110107', center: { lat: 39.9142, lng: 116.1826 } },
        { name: '通州区', adcode: '110112', center: { lat: 39.9087, lng: 116.6543 } },
        { name: '顺义区', adcode: '110113', center: { lat: 40.1329, lng: 116.6543 } },
      ]
    }
  ],
  '上海': [
    {
      name: '上海市',
      adcode: '310000',
      center: { lat: 31.2304, lng: 121.4737 },
      districts: [
        { name: '黄浦区', adcode: '310101', center: { lat: 31.2322, lng: 121.4991 } },
        { name: '徐汇区', adcode: '310104', center: { lat: 31.1954, lng: 121.4369 } },
        { name: '浦东新区', adcode: '310115', center: { lat: 31.2397, lng: 121.5293 } },
        { name: '静安区', adcode: '310106', center: { lat: 31.2397, lng: 121.4692 } },
        { name: '长宁区', adcode: '310105', center: { lat: 31.2106, lng: 121.3965 } },
        { name: '普陀区', adcode: '310107', center: { lat: 31.2333, lng: 121.3704 } },
        { name: '虹口区', adcode: '310109', center: { lat: 31.2642, lng: 121.5186 } },
        { name: '杨浦区', adcode: '310110', center: { lat: 31.2798, lng: 121.5346 } },
      ]
    }
  ],
  '广州': [
    {
      name: '广州市',
      adcode: '440100',
      center: { lat: 23.1291, lng: 113.2644 },
      districts: [
        { name: '天河区', adcode: '440106', center: { lat: 23.1376, lng: 113.3298 } },
        { name: '越秀区', adcode: '440104', center: { lat: 23.1288, lng: 113.2643 } },
        { name: '海珠区', adcode: '440105', center: { lat: 23.0889, lng: 113.3038 } },
        { name: '白云区', adcode: '440111', center: { lat: 23.2004, lng: 113.2148 } },
        { name: '番禺区', adcode: '440113', center: { lat: 22.9967, lng: 113.3941 } },
        { name: '黄埔区', adcode: '440112', center: { lat: 23.1144, lng: 113.4458 } },
      ]
    }
  ],
  '深圳': [
    {
      name: '深圳市',
      adcode: '440300',
      center: { lat: 22.5431, lng: 114.0579 },
      districts: [
        { name: '福田区', adcode: '440304', center: { lat: 22.5431, lng: 114.0579 } },
        { name: '罗湖区', adcode: '440303', center: { lat: 22.5525, lng: 114.1178 } },
        { name: '南山区', adcode: '440305', center: { lat: 22.5355, lng: 113.9192 } },
        { name: '宝安区', adcode: '440306', center: { lat: 22.5645, lng: 113.8808 } },
        { name: '龙岗区', adcode: '440307', center: { lat: 22.7196, lng: 114.2063 } },
        { name: '龙华区', adcode: '440309', center: { lat: 22.6427, lng: 114.0182 } },
      ]
    }
  ],
  '杭州': [
    {
      name: '杭州市',
      adcode: '330100',
      center: { lat: 30.2741, lng: 120.1552 },
      districts: [
        { name: '上城区', adcode: '330102', center: { lat: 30.2684, lng: 120.1582 } },
        { name: '下城区', adcode: '330103', center: { lat: 30.2938, lng: 120.1564 } },
        { name: '西湖区', adcode: '330106', center: { lat: 30.2700, lng: 120.1233 } },
        { name: '江干区', adcode: '330104', center: { lat: 30.2741, lng: 120.1989 } },
        { name: '拱墅区', adcode: '330105', center: { lat: 30.3104, lng: 120.1382 } },
        { name: '滨江区', adcode: '330108', center: { lat: 30.2167, lng: 120.1682 } },
      ]
    }
  ],
  '成都': [
    {
      name: '成都市',
      adcode: '510100',
      center: { lat: 30.5728, lng: 104.0668 },
      districts: [
        { name: '锦江区', adcode: '510104', center: { lat: 30.5667, lng: 104.0721 } },
        { name: '青羊区', adcode: '510105', center: { lat: 30.6616, lng: 104.0357 } },
        { name: '金牛区', adcode: '510106', center: { lat: 30.6821, lng: 104.0078 } },
        { name: '武侯区', adcode: '510107', center: { lat: 30.5409, lng: 104.0158 } },
        { name: '成华区', adcode: '510108', center: { lat: 30.6068, lng: 104.0886 } },
        { name: '高新区', adcode: '510109', center: { lat: 30.5536, lng: 104.0023 } },
      ]
    }
  ],
  '南京': [
    {
      name: '南京市',
      adcode: '320100',
      center: { lat: 32.0603, lng: 118.7969 },
      districts: [
        { name: '玄武区', adcode: '320102', center: { lat: 32.0668, lng: 118.8079 } },
        { name: '秦淮区', adcode: '320104', center: { lat: 32.0391, lng: 118.7943 } },
        { name: '鼓楼区', adcode: '320106', center: { lat: 32.0698, lng: 118.7514 } },
        { name: '建邺区', adcode: '320105', center: { lat: 32.0196, lng: 118.7395 } },
        { name: '栖霞区', adcode: '320113', center: { lat: 32.1128, lng: 118.9272 } },
        { name: '雨花台区', adcode: '320114', center: { lat: 31.9886, lng: 118.7817 } },
      ]
    }
  ],
  '武汉': [
    {
      name: '武汉市',
      adcode: '420100',
      center: { lat: 30.5928, lng: 114.3055 },
      districts: [
        { name: '江岸区', adcode: '420102', center: { lat: 30.6077, lng: 114.3238 } },
        { name: '江汉区', adcode: '420103', center: { lat: 30.5868, lng: 114.2828 } },
        { name: '硚口区', adcode: '420104', center: { lat: 30.5798, lng: 114.2524 } },
        { name: '汉阳区', adcode: '420105', center: { lat: 30.5568, lng: 114.2082 } },
        { name: '武昌区', adcode: '420106', center: { lat: 30.5998, lng: 114.3398 } },
        { name: '洪山区', adcode: '420111', center: { lat: 30.5288, lng: 114.3898 } },
      ]
    }
  ],
  '重庆': [
    {
      name: '重庆市',
      adcode: '500000',
      center: { lat: 29.4316, lng: 106.9123 },
      districts: [
        { name: '渝中区', adcode: '500103', center: { lat: 29.4316, lng: 106.5880 } },
        { name: '江北区', adcode: '500105', center: { lat: 29.4764, lng: 106.5641 } },
        { name: '南岸区', adcode: '500108', center: { lat: 29.4264, lng: 106.6488 } },
        { name: '九龙坡区', adcode: '500107', center: { lat: 29.4100, lng: 106.4588 } },
        { name: '沙坪坝区', adcode: '500106', center: { lat: 29.4988, lng: 106.3088 } },
        { name: '大渡口区', adcode: '500104', center: { lat: 29.3900, lng: 106.4888 } },
      ]
    }
  ],
  '西安': [
    {
      name: '西安市',
      adcode: '610100',
      center: { lat: 34.2619, lng: 108.9463 },
      districts: [
        { name: '新城区', adcode: '610102', center: { lat: 34.2700, lng: 108.9563 } },
        { name: '碑林区', adcode: '610103', center: { lat: 34.2388, lng: 108.9463 } },
        { name: '莲湖区', adcode: '610104', center: { lat: 34.2588, lng: 108.9163 } },
        { name: '雁塔区', adcode: '610113', center: { lat: 34.2100, lng: 108.9363 } },
        { name: '未央区', adcode: '610112', center: { lat: 34.2988, lng: 108.9263 } },
        { name: '灞桥区', adcode: '610111', center: { lat: 34.2788, lng: 109.0463 } },
      ]
    }
  ],
};

const PROVINCES: { name: string; adcode: string; center: { lat: number; lng: number } }[] = [
  { name: '北京市', adcode: '110000', center: { lat: 39.9042, lng: 116.4074 } },
  { name: '天津市', adcode: '120000', center: { lat: 39.1302, lng: 117.2015 } },
  { name: '河北省', adcode: '130000', center: { lat: 38.0458, lng: 114.5149 } },
  { name: '山西省', adcode: '140000', center: { lat: 37.8706, lng: 112.5492 } },
  { name: '内蒙古自治区', adcode: '150000', center: { lat: 40.8173, lng: 111.6558 } },
  { name: '辽宁省', adcode: '210000', center: { lat: 41.8047, lng: 123.4294 } },
  { name: '吉林省', adcode: '220000', center: { lat: 43.8826, lng: 125.3245 } },
  { name: '黑龙江省', adcode: '230000', center: { lat: 45.8038, lng: 126.5349 } },
  { name: '上海市', adcode: '310000', center: { lat: 31.2304, lng: 121.4737 } },
  { name: '江苏省', adcode: '320000', center: { lat: 32.0603, lng: 118.7969 } },
  { name: '浙江省', adcode: '330000', center: { lat: 30.2741, lng: 120.1552 } },
  { name: '安徽省', adcode: '340000', center: { lat: 31.8652, lng: 117.2264 } },
  { name: '福建省', adcode: '350000', center: { lat: 26.0799, lng: 119.2965 } },
  { name: '江西省', adcode: '360000', center: { lat: 28.6823, lng: 115.8965 } },
  { name: '山东省', adcode: '370000', center: { lat: 36.6801, lng: 116.9850 } },
  { name: '河南省', adcode: '410000', center: { lat: 34.7466, lng: 113.6253 } },
  { name: '湖北省', adcode: '420000', center: { lat: 30.5928, lng: 114.3055 } },
  { name: '湖南省', adcode: '430000', center: { lat: 28.2281, lng: 112.9388 } },
  { name: '广东省', adcode: '440000', center: { lat: 23.1291, lng: 113.2644 } },
  { name: '广西壮族自治区', adcode: '450000', center: { lat: 22.8241, lng: 108.3200 } },
  { name: '海南省', adcode: '460000', center: { lat: 20.0443, lng: 110.3468 } },
  { name: '重庆市', adcode: '500000', center: { lat: 29.4316, lng: 106.9123 } },
  { name: '四川省', adcode: '510000', center: { lat: 30.5728, lng: 104.0668 } },
  { name: '贵州省', adcode: '520000', center: { lat: 26.5707, lng: 106.7135 } },
  { name: '云南省', adcode: '530000', center: { lat: 24.8820, lng: 102.8329 } },
  { name: '西藏自治区', adcode: '540000', center: { lat: 29.6546, lng: 91.1262 } },
  { name: '陕西省', adcode: '610000', center: { lat: 34.2619, lng: 108.9463 } },
  { name: '甘肃省', adcode: '620000', center: { lat: 36.0611, lng: 103.8343 } },
  { name: '青海省', adcode: '630000', center: { lat: 36.6231, lng: 101.7798 } },
  { name: '宁夏回族自治区', adcode: '640000', center: { lat: 38.4663, lng: 106.2756 } },
  { name: '新疆维吾尔自治区', adcode: '650000', center: { lat: 43.7928, lng: 87.6174 } },
];

export class MapService {
  private amapKey: string = '';
  private baseUrl: string = 'https://restapi.amap.com/v3';
  private locationWatchId: number | null = null;
  private locationCallback: ((location: LocationResult) => void) | null = null;
  private initialized: boolean = false;
  // 默认使用空字符串，实际API Key应从环境变量或用户配置中获取
  // 如需使用高德地图服务，请在设置中配置您自己的API Key
  private readonly DEFAULT_AMAP_KEY = '';

  async init(forceReload: boolean = false): Promise<void> {
    if (this.initialized && !forceReload) return;

    try {
      const config = await getMapConfig();
      if (config && config.amapKey) {
        this.amapKey = config.amapKey;
        console.log('[MapService] API Key loaded successfully from Tauri Store:', this.amapKey ? `Key loaded (length: ${this.amapKey.length})` : 'empty');
      } else {
        this.amapKey = this.DEFAULT_AMAP_KEY;
        console.log('[MapService] No key in Tauri Store, using default API Key');
      }
      this.initialized = true;
    } catch (error) {
      console.error('[MapService] Failed to initialize:', error);
      this.amapKey = this.DEFAULT_AMAP_KEY;
      this.initialized = true;
    }
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  hasApiKey(): boolean {
    return this.amapKey !== '';
  }

  private async checkLocationPermission(): Promise<PermissionState> {
    if (typeof navigator !== 'undefined' && navigator.permissions) {
      try {
        const result = await navigator.permissions.query({ name: 'geolocation' });
        return result.state;
      } catch {
        return 'prompt';
      }
    }
    return 'prompt';
  }

  async getCurrentLocation(options?: LocationOptions): Promise<{ location: LocationResult; isMock: boolean; errorMessage?: string }> {
    const timeoutMs = options?.timeout || 15000;

    return new Promise((resolve) => {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const handleTimeout = () => {
        console.warn('[MapService] 获取位置超时');
        this.tryIPLocation().then((ipResult) => {
          if (ipResult) {
            resolve({ location: ipResult, isMock: true, errorMessage: 'GPS定位超时，已切换到IP定位' });
          } else {
            resolve({ location: this.getDefaultLocation(), isMock: true, errorMessage: 'GPS定位超时，IP定位也失败，使用默认位置' });
          }
        }).catch(() => {
          resolve({ location: this.getDefaultLocation(), isMock: true, errorMessage: '获取位置超时' });
        });
      };

      timeoutId = setTimeout(handleTimeout, timeoutMs);

      if (!navigator.geolocation) {
        if (timeoutId) clearTimeout(timeoutId);
        console.warn('[MapService] 浏览器不支持地理定位，尝试IP定位');
        this.tryIPLocation().then((ipResult) => {
          if (ipResult) {
            console.log('[MapService] IP定位成功');
            resolve({ location: ipResult, isMock: true, errorMessage: '使用IP定位' });
          } else {
            console.warn('[MapService] IP定位也失败，使用默认位置');
            resolve({ location: this.getDefaultLocation(), isMock: true, errorMessage: '浏览器不支持地理定位，IP定位也失败' });
          }
        }).catch(() => {
          resolve({ location: this.getDefaultLocation(), isMock: true, errorMessage: '浏览器不支持地理定位' });
        });
        return;
      }

      const attemptLocation = (accuracyMode: 'high' | 'low') => {
        const geoOptions: PositionOptions = {
          enableHighAccuracy: accuracyMode === 'high',
          timeout: Math.min(timeoutMs, options?.timeout || 10000),
          maximumAge: options?.maximumAge || 0,
        };

        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (timeoutId) {
              clearTimeout(timeoutId);
              timeoutId = null;
            }
            console.log(`[MapService] 定位成功，精度模式: ${accuracyMode}`);
            resolve({ location: this.transformPosition(position), isMock: false });
          },
          (error) => {
            if (accuracyMode === 'high' && error.code !== 1) {
              console.warn(`[MapService] 高精度定位失败，尝试低功耗模式: ${error.message}`);
              attemptLocation('low');
            } else {
              if (timeoutId) {
                clearTimeout(timeoutId);
                timeoutId = null;
              }
              const errorMsg = this.getGeolocationErrorMessage(error.code);
              console.error('获取位置失败:', errorMsg);
              console.warn('[MapService] 尝试IP定位');
              this.tryIPLocation().then((ipResult) => {
                if (ipResult) {
                  console.log('[MapService] IP定位成功');
                  resolve({ location: ipResult, isMock: true, errorMessage: `GPS定位失败，已切换到IP定位: ${errorMsg}` });
                } else {
                  console.warn('[MapService] IP定位也失败，使用默认位置');
                  resolve({ location: this.getDefaultLocation(), isMock: true, errorMessage: `${errorMsg}，IP定位也失败` });
                }
              }).catch(() => {
                resolve({ location: this.getDefaultLocation(), isMock: true, errorMessage: errorMsg });
              });
            }
          },
          geoOptions
        );
      };

      const requestedAccuracy = options?.accuracy === 'high' || options?.enableHighAccuracy;
      attemptLocation(requestedAccuracy ? 'high' : 'low');
    });
  }

  async checkLocationPermissionStatus(): Promise<{ granted: boolean; state: PermissionState }> {
    const state = await this.checkLocationPermission();
    return {
      granted: state === 'granted',
      state,
    };
  }

  async requestLocationPermission(): Promise<boolean> {
    if (!navigator.geolocation) {
      return false;
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        () => resolve(true),
        () => resolve(false),
        { timeout: 100, maximumAge: 0 }
      );
    });
  }

  private async fetchWithTimeout(url: string, timeout: number = 5000): Promise<Response | null> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await httpFetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      return null;
    }
  }

  private async tryIPLocation(): Promise<LocationResult | null> {
    const services = [
      { url: 'https://ipapi.co/json/', extract: (data: any) => ({ lat: data.latitude, lng: data.longitude, accuracy: 5000 }) },
      {
        url: 'https://ipinfo.io/json', extract: (data: any) => {
          if (data.loc) {
            const [lat, lng] = data.loc.split(',').map(parseFloat);
            return { lat, lng, accuracy: 2000 };
          }
          return null;
        }
      },
      { url: 'https://freegeoip.app/json/', extract: (data: any) => ({ lat: data.latitude, lng: data.longitude, accuracy: 3000 }) },
      { url: 'https://api.ipgeolocation.io/ipgeo', extract: (data: any) => ({ lat: data.latitude, lng: data.longitude, accuracy: 1000 }) },
      { url: 'https://geolocation-db.com/json/', extract: (data: any) => ({ lat: data.latitude, lng: data.longitude, accuracy: 5000 }) },
    ];

    for (const service of services) {
      try {
        const response = await this.fetchWithTimeout(service.url, 5000);
        if (!response) {
          console.warn(`[MapService] IP定位服务 ${service.url} 超时`);
          continue;
        }

        if (!response.ok) {
          console.warn(`[MapService] IP定位服务 ${service.url} 返回错误: ${response.status}`);
          continue;
        }

        const data = await response.json();

        if (service.extract) {
          const result = service.extract(data);
          if (result && result.lat && result.lng && !isNaN(result.lat) && !isNaN(result.lng)) {
            console.log(`[MapService] IP定位成功，精度: ${result.accuracy}m`);
            return {
              lat: result.lat,
              lng: result.lng,
              accuracy: result.accuracy,
              timestamp: Date.now(),
            };
          }
        }
      } catch (error) {
        console.warn(`[MapService] IP定位服务 ${service.url} 请求失败:`, error);
      }
    }

    console.warn('[MapService] 所有IP定位服务均失败');
    return null;
  }

  private getDefaultLocation(): LocationResult {
    return {
      lat: 39.9042,
      lng: 116.4074,
      accuracy: 100,
      timestamp: Date.now(),
    };
  }

  async getCurrentLocationWithAddress(options?: LocationOptions): Promise<LocationInfo> {
    const { location, isMock, errorMessage } = await this.getCurrentLocation(options);

    let reverseResult: ReverseGeocodeResult | null = null;

    if (this.amapKey) {
      reverseResult = await this.reverseGeocode(location.lat, location.lng);
    }

    if (!reverseResult || !reverseResult.formatted_address) {
      console.log('[MapService] 使用备用逆地理编码服务');
      const fallbackResult = await this.tryFallbackReverseGeocode(location.lat, location.lng);
      if (fallbackResult && fallbackResult.formatted_address) {
        reverseResult = fallbackResult;
      }
    }

    if (!reverseResult || !reverseResult.formatted_address) {
      console.log('[MapService] 使用mock逆地理编码');
      reverseResult = this.mockReverseGeocode(location.lat, location.lng);
    }

    const fallbackAddress = isMock
      ? (reverseResult?.formatted_address || '')
      : `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`;

    return {
      ...location,
      address: reverseResult?.address || fallbackAddress,
      formatted_address: reverseResult?.formatted_address || fallbackAddress,
      province: reverseResult?.address_component.province || '',
      city: reverseResult?.address_component.city || '',
      district: reverseResult?.address_component.district || '',
      street: reverseResult?.address_component.street || '',
      street_number: reverseResult?.address_component.street_number || '',
      isMock,
      errorMessage,
    };
  }

  private async tryFallbackReverseGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult | null> {
    const results = await Promise.all([
      this.tryBrowserGeocode(lat, lng),
      this.tryOpenStreetMapReverse(lat, lng),
      this.tryNominatimReverse(lat, lng),
    ]);

    return results.find(r => r !== null && r.formatted_address) || null;
  }

  private async tryOpenStreetMapReverse(lat: number, lng: number): Promise<ReverseGeocodeResult | null> {
    try {
      const response = await httpFetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=zh-CN`);
      const data = await response.json();

      if (data.display_name) {
        const addr = data.address || {};
        return {
          address: data.display_name || '',
          formatted_address: data.display_name || '',
          address_component: {
            province: addr.state || addr.region || '',
            city: addr.city || addr.town || addr.village || '',
            district: addr.suburb || addr.neighbourhood || '',
            street: addr.road || addr.street || '',
            street_number: addr.house_number || '',
            township: '',
            building: addr.building || '',
            adcode: '',
          },
          pois: [],
        };
      }
    } catch {
      console.warn('[MapService] OpenStreetMap reverse geocode failed');
    }
    return null;
  }

  private async tryNominatimReverse(lat: number, lng: number): Promise<ReverseGeocodeResult | null> {
    try {
      const response = await fetch(`https://geocode.maps.co/reverse?lat=${lat}&lon=${lng}`);
      const data = await response.json();

      if (data.display_name) {
        const addr = data.address || {};
        return {
          address: data.display_name || '',
          formatted_address: data.display_name || '',
          address_component: {
            province: addr.state || addr.region || '',
            city: addr.city || addr.town || '',
            district: addr.suburb || '',
            street: addr.road || '',
            street_number: addr.house_number || '',
            township: '',
            building: '',
            adcode: '',
          },
          pois: [],
        };
      }
    } catch {
      console.warn('[MapService] Geocode.maps.co reverse geocode failed');
    }
    return null;
  }

  private async tryBrowserGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult | null> {
    if (typeof window === 'undefined') {
      return null;
    }

    const win = window as Window & { google?: { maps?: { Geocoder?: any } } };
    if (!win.google?.maps?.Geocoder) {
      return null;
    }

    try {
      const geocoder = new win.google.maps.Geocoder();
      return new Promise((resolve) => {
        geocoder.geocode({ location: { lat, lng } }, (results: any[], status: string) => {
          if (status === 'OK' && results.length > 0) {
            const result = results[0];
            const addressComponents = result.address_components || [];

            const getComponent = (types: string[]) => {
              const component = addressComponents.find((ac: any) => types.some((t: string) => ac.types.includes(t)));
              return component?.long_name || '';
            };

            resolve({
              address: result.formatted_address || '',
              formatted_address: result.formatted_address || '',
              address_component: {
                province: getComponent(['administrative_area_level_1', 'country']) || '',
                city: getComponent(['administrative_area_level_2', 'locality']) || '',
                district: getComponent(['administrative_area_level_3', 'sublocality']) || '',
                street: getComponent(['route', 'street']) || '',
                street_number: getComponent(['street_number']) || '',
                township: '',
                building: '',
                adcode: '',
              },
              pois: [],
            });
          } else {
            resolve(null);
          }
        });
      });
    } catch {
      return null;
    }
  }

  watchLocation(callback: (location: LocationResult) => void, options?: LocationOptions): number {
    if (!navigator.geolocation) {
      console.warn('[MapService] 浏览器不支持地理定位，使用默认位置');
      setTimeout(() => {
        callback(this.getDefaultLocation());
      }, 0);
      return -1;
    }

    if (this.locationWatchId !== null) {
      this.stopWatchingLocation();
    }

    this.locationCallback = callback;

    const geoOptions: PositionOptions = {
      enableHighAccuracy: options?.accuracy === 'high' || options?.enableHighAccuracy || false,
      timeout: options?.timeout || 10000,
      maximumAge: options?.maximumAge || 0,
    };

    this.locationWatchId = navigator.geolocation.watchPosition(
      (position) => {
        const location = this.transformPosition(position);
        if (this.locationCallback) {
          this.locationCallback(location);
        }
      },
      (error) => {
        console.error('位置监听失败:', error);
        console.warn('[MapService] 使用默认位置');
        if (this.locationCallback) {
          this.locationCallback(this.getDefaultLocation());
        }
      },
      geoOptions
    );

    return this.locationWatchId;
  }

  stopWatchingLocation(): void {
    if (this.locationWatchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.locationWatchId);
      this.locationWatchId = null;
      this.locationCallback = null;
    }
  }

  isLocationAvailable(): boolean {
    return typeof navigator !== 'undefined' && navigator.geolocation !== undefined;
  }

  async getFallbackLocation(): Promise<LocationInfo | null> {
    const defaultLocation = this.getDefaultLocation();
    const reverseResult = await this.mockReverseGeocode(defaultLocation.lat, defaultLocation.lng);

    return {
      ...defaultLocation,
      address: reverseResult?.address || '',
      formatted_address: reverseResult?.formatted_address || '',
      province: reverseResult?.address_component.province || '',
      city: reverseResult?.address_component.city || '',
      district: reverseResult?.address_component.district || '',
      street: reverseResult?.address_component.street || '',
      street_number: reverseResult?.address_component.street_number || '',
    };
  }

  private transformPosition(position: GeolocationPosition): LocationResult {
    return {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracy: position.coords.accuracy,
      altitude: position.coords.altitude ?? undefined,
      altitudeAccuracy: position.coords.altitudeAccuracy ?? undefined,
      heading: position.coords.heading ?? undefined,
      speed: position.coords.speed ?? undefined,
      timestamp: position.timestamp,
    };
  }

  setApiKey(key: string): void {
    this.amapKey = key;
  }

  private getGeolocationErrorMessage(code: number): string {
    switch (code) {
      case 1:
        return '用户拒绝了位置权限请求，请在浏览器设置中允许位置访问';
      case 2:
        return '无法获取位置信息，可能原因：设备定位功能未开启、当前环境无法获取GPS信号（如虚拟机环境）或网络问题';
      case 3:
        return '获取位置超时，当前环境可能无法获取GPS信号，建议使用手动输入位置功能';
      default:
        return '获取位置失败，当前环境可能不支持GPS定位，请使用手动输入位置功能';
    }
  }

  async geocode(address: string, city?: string): Promise<GeocodeResult[]> {
    if (!this.amapKey) {
      console.log('[MapService] geocode: Using mock data');
      return this.mockGeocode(address, city);
    }

    try {
      const params = new URLSearchParams({
        key: this.amapKey,
        address: address,
      });

      if (city) {
        params.append('city', city);
      }

      const response = await fetch(`${this.baseUrl}/geocode/geo?${params}`);

      if (!response.ok) {
        console.error(`[MapService] geocode API 请求失败: ${response.status} ${response.statusText}`);
        if (response.status === 401 || response.status === 403) {
          console.error('[MapService] 高德地图API Key无效或权限不足，请检查Key配置');
        }
        return this.mockGeocode(address, city);
      }

      const data = await response.json();

      if (data.status !== '1' || !data.geocodes) {
        console.warn(`[MapService] geocode API 返回错误: status=${data.status}, info=${data.info}`);
        return this.mockGeocode(address, city);
      }

      return data.geocodes.map((item: any) => this.transformGeocodeResult(item));
    } catch (error) {
      console.error('地理编码失败:', error);
      return this.mockGeocode(address, city);
    }
  }

  async reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult | null> {
    if (!this.amapKey) {
      console.log('[MapService] reverseGeocode: Using mock data');
      return this.mockReverseGeocode(lat, lng);
    }

    try {
      const params = new URLSearchParams({
        key: this.amapKey,
        location: `${lng},${lat}`,
        extensions: 'all',
      });

      const response = await fetch(`${this.baseUrl}/geocode/regeo?${params}`);

      if (!response.ok) {
        console.error(`[MapService] reverseGeocode API 请求失败: ${response.status} ${response.statusText}`);
        if (response.status === 401 || response.status === 403) {
          console.error('[MapService] 高德地图API Key无效或权限不足，请检查Key配置');
        }
        return this.mockReverseGeocode(lat, lng);
      }

      const data = await response.json();

      if (data.status !== '1' || !data.regeocode) {
        console.warn(`[MapService] reverseGeocode API 返回错误: status=${data.status}, info=${data.info}`);
        return this.mockReverseGeocode(lat, lng);
      }

      return this.transformReverseGeocodeResult(data.regeocode);
    } catch (error) {
      console.error('逆地理编码失败:', error);
      return this.mockReverseGeocode(lat, lng);
    }
  }

  async getDrivingRoute(
    origin: { lat: number; lng: number },
    destination: { lat: number; lng: number },
    strategy: RouteStrategy = 'fastest',
    waypoints?: Array<{ lat: number; lng: number }>
  ): Promise<RouteResult | null> {
    if (!this.amapKey) {
      console.log('[MapService] getDrivingRoute: Using mock data');
      return this.mockDrivingRoute(origin, destination, waypoints);
    }

    try {
      const params = new URLSearchParams({
        key: this.amapKey,
        origin: `${origin.lng},${origin.lat}`,
        destination: `${destination.lng},${destination.lat}`,
        strategy: String(STRATEGY_MAP[strategy]),
        extensions: 'all',
      });

      if (waypoints && waypoints.length > 0) {
        const waypointsStr = waypoints.map(p => `${p.lng},${p.lat}`).join(';');
        params.append('waypoints', waypointsStr);
      }

      const response = await httpFetch(`${this.baseUrl}/direction/driving?${params}`);
      const data = await response.json();

      if (data.status !== '1' || !data.route) {
        console.warn('[MapService] getDrivingRoute API returned empty result, falling back to mock');
        return this.mockDrivingRoute(origin, destination, waypoints);
      }

      return this.transformRouteResult(data.route, origin, destination);
    } catch (error) {
      console.error('驾车路线规划失败:', error);
      return this.mockDrivingRoute(origin, destination, waypoints);
    }
  }

  async getWalkingRoute(
    origin: { lat: number; lng: number },
    destination: { lat: number; lng: number }
  ): Promise<RouteResult | null> {
    if (!this.amapKey) {
      console.log('[MapService] getWalkingRoute: Using mock data');
      return this.mockWalkingRoute(origin, destination);
    }

    try {
      const params = new URLSearchParams({
        key: this.amapKey,
        origin: `${origin.lng},${origin.lat}`,
        destination: `${destination.lng},${destination.lat}`,
      });

      const response = await httpFetch(`${this.baseUrl}/direction/walking?${params}`);
      const data = await response.json();

      if (data.status !== '1' || !data.route) {
        console.warn('[MapService] getWalkingRoute API returned empty result, falling back to mock');
        return this.mockWalkingRoute(origin, destination);
      }

      return this.transformRouteResult(data.route, origin, destination);
    } catch (error) {
      console.error('步行路线规划失败:', error);
      return this.mockWalkingRoute(origin, destination);
    }
  }

  async getTransitRoute(
    origin: { lat: number; lng: number },
    destination: { lat: number; lng: number },
    city: string,
    strategy: RouteStrategy = 'fastest'
  ): Promise<RouteResult | null> {
    if (!this.amapKey) {
      console.log('[MapService] getTransitRoute: Using mock data');
      return this.mockTransitRoute(origin, destination);
    }

    try {
      const params = new URLSearchParams({
        key: this.amapKey,
        origin: `${origin.lng},${origin.lat}`,
        destination: `${destination.lng},${destination.lat}`,
        city: city,
        strategy: String(STRATEGY_MAP[strategy]),
        extensions: 'all',
      });

      const response = await httpFetch(`${this.baseUrl}/direction/transit/integrated?${params}`);
      const data = await response.json();

      if (data.status !== '1' || !data.route) {
        console.warn('[MapService] getTransitRoute API returned empty result, falling back to mock');
        return this.mockTransitRoute(origin, destination);
      }

      return this.transformRouteResult(data.route, origin, destination);
    } catch (error) {
      console.error('公交路线规划失败:', error);
      return this.mockTransitRoute(origin, destination);
    }
  }

  async getDistance(
    origins: Array<{ lat: number; lng: number }>,
    destinations: Array<{ lat: number; lng: number }>,
    type: 'driving' | 'walking' | 'transit' = 'driving'
  ): Promise<DistanceResult[]> {
    if (!this.amapKey) {
      return this.mockDistance(origins, destinations);
    }

    try {
      const originsStr = origins.map(o => `${o.lng},${o.lat}`).join('|');
      const destinationsStr = destinations.map(d => `${d.lng},${d.lat}`).join('|');

      const params = new URLSearchParams({
        key: this.amapKey,
        origins: originsStr,
        destinations: destinationsStr,
        type: type === 'driving' ? '1' : type === 'transit' ? '2' : '3',
      });

      const response = await httpFetch(`${this.baseUrl}/distance?${params}`);
      const data = await response.json();

      if (data.status !== '1' || !data.results) {
        return [];
      }

      return data.results.map((item: any) => ({
        origin_id: item.origin_id,
        dest_id: item.dest_id,
        distance: parseInt(item.distance),
        duration: parseInt(item.duration),
      }));
    } catch (error) {
      console.error('距离计算失败:', error);
      return this.mockDistance(origins, destinations);
    }
  }

  async getDistricts(keywords?: string, subdistrict?: number): Promise<DistrictInfo[]> {
    if (!this.amapKey) {
      console.log('[MapService] getDistricts: Using mock data');
      return this.mockDistricts(keywords, subdistrict);
    }

    try {
      const params = new URLSearchParams({
        key: this.amapKey,
        subdistrict: String(subdistrict ?? 1),
        extensions: 'base',
      });

      if (keywords) {
        params.append('keywords', keywords);
      }

      const response = await fetch(`${this.baseUrl}/config/district?${params}`);
      const data = await response.json();

      if (data.status !== '1' || !data.districts) {
        console.warn('[MapService] getDistricts API returned empty result, falling back to mock');
        return this.mockDistricts(keywords, subdistrict);
      }

      return data.districts.map((item: any) => this.transformDistrictInfo(item));
    } catch (error) {
      console.error('获取行政区失败:', error);
      return this.mockDistricts(keywords, subdistrict);
    }
  }

  async searchLocation(keyword: string, city?: string): Promise<GeocodeResult[]> {
    return this.geocode(keyword, city);
  }

  decodePolyline(encoded: string): Array<{ lat: number; lng: number }> {
    const points: Array<{ lat: number; lng: number }> = [];
    let index = 0;
    let lat = 0;
    let lng = 0;

    while (index < encoded.length) {
      let b;
      let shift = 0;
      let result = 0;

      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);

      const dlat = (result & 1) ? ~(result >> 1) : result >> 1;
      lat += dlat;

      shift = 0;
      result = 0;

      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);

      const dlng = (result & 1) ? ~(result >> 1) : result >> 1;
      lng += dlng;

      points.push({
        lat: lat / 1e6,
        lng: lng / 1e6,
      });
    }

    return points;
  }

  calculateDistance(point1: { lat: number; lng: number }, point2: { lat: number; lng: number }): number {
    const R = 6371000;
    const lat1Rad = (point1.lat * Math.PI) / 180;
    const lat2Rad = (point2.lat * Math.PI) / 180;
    const deltaLat = ((point2.lat - point1.lat) * Math.PI) / 180;
    const deltaLng = ((point2.lng - point1.lng) * Math.PI) / 180;

    const a =
      Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  private transformGeocodeResult(item: any): GeocodeResult {
    const location = item.location?.split(',');
    const lng = location ? parseFloat(location[0]) : 0;
    const lat = location ? parseFloat(location[1]) : 0;

    return {
      address: item.formatted_address || '',
      location: { lat, lng },
      formatted_address: item.formatted_address || '',
      province: item.province || '',
      city: item.city || '',
      district: item.district || '',
      street: item.street || '',
      street_number: item.number || '',
      adcode: item.adcode || '',
      level: item.level || '',
    };
  }

  private transformReverseGeocodeResult(data: any): ReverseGeocodeResult {
    const addressComponent = data.addressComponent || {};

    return {
      address: data.formatted_address || '',
      formatted_address: data.formatted_address || '',
      address_component: {
        province: addressComponent.province || '',
        city: addressComponent.city || '',
        district: addressComponent.district || '',
        street: addressComponent.street || '',
        street_number: addressComponent.streetNumber || '',
        township: addressComponent.township || '',
        building: addressComponent.building || '',
        adcode: addressComponent.adcode || '',
      },
      pois: (data.pois || []).map((poi: any) => ({
        name: poi.name || '',
        type: poi.type || '',
        address: poi.address || '',
        location: {
          lat: parseFloat(poi.location?.split(',')[1]) || 0,
          lng: parseFloat(poi.location?.split(',')[0]) || 0,
        },
        distance: parseInt(poi.distance) || 0,
      })),
    };
  }

  private transformRouteResult(route: any, origin: { lat: number; lng: number }, destination: { lat: number; lng: number }): RouteResult {
    const paths = (route.paths || []).map((path: any) => ({
      distance: parseInt(path.distance) || 0,
      duration: parseInt(path.duration) || 0,
      strategy: path.strategy || '',
      tolls: parseInt(path.tolls) || 0,
      toll_distance: parseInt(path.toll_distance) || 0,
      steps: (path.steps || []).map((step: any) => ({
        instruction: step.instruction || '',
        distance: parseInt(step.distance) || 0,
        duration: parseInt(step.duration) || 0,
        path: step.polyline || '',
        action: step.action || '',
        assistant_action: step.assistant_action || '',
        start_location: {
          lat: parseFloat(step.start_location?.split(',')[1]) || 0,
          lng: parseFloat(step.start_location?.split(',')[0]) || 0,
        },
        end_location: {
          lat: parseFloat(step.end_location?.split(',')[1]) || 0,
          lng: parseFloat(step.end_location?.split(',')[0]) || 0,
        },
      })),
      polyline: this.decodePolyline(path.polyline || ''),
    }));

    return {
      origin: {
        name: route.origin || '',
        location: origin,
      },
      destination: {
        name: route.destination || '',
        location: destination,
      },
      paths,
    };
  }

  private transformDistrictInfo(item: any): DistrictInfo {
    const center = item.center?.split(',');
    const lng = center ? parseFloat(center[0]) : 0;
    const lat = center ? parseFloat(center[1]) : 0;

    return {
      adcode: item.adcode || '',
      name: item.name || '',
      level: item.level || '',
      center: { lat, lng },
      districts: (item.districts || []).map((d: any) => this.transformDistrictInfo(d)),
    };
  }

  private mockGeocode(address: string, city?: string): GeocodeResult[] {
    const cityData: Record<string, { lat: number; lng: number; province: string; city: string }> = {
      '北京': { lat: 39.9042, lng: 116.4074, province: '北京市', city: '北京市' },
      '上海': { lat: 31.2304, lng: 121.4737, province: '上海市', city: '上海市' },
      '广州': { lat: 23.1291, lng: 113.2644, province: '广东省', city: '广州市' },
      '深圳': { lat: 22.5431, lng: 114.0579, province: '广东省', city: '深圳市' },
      '杭州': { lat: 30.2741, lng: 120.1552, province: '浙江省', city: '杭州市' },
      '成都': { lat: 30.5728, lng: 104.0668, province: '四川省', city: '成都市' },
      '南京': { lat: 32.0603, lng: 118.7969, province: '江苏省', city: '南京市' },
      '武汉': { lat: 30.5928, lng: 114.3055, province: '湖北省', city: '武汉市' },
      '重庆': { lat: 29.4316, lng: 106.9123, province: '重庆市', city: '重庆市' },
      '西安': { lat: 34.2619, lng: 108.9463, province: '陕西省', city: '西安市' },
    };

    const targetCity = cityData[city || '北京'] || cityData['北京'];

    return [
      {
        address: address,
        location: { lat: targetCity.lat, lng: targetCity.lng },
        formatted_address: `${targetCity.city}${address}`,
        province: targetCity.province,
        city: targetCity.city,
        district: '朝阳区',
        street: '示例街道',
        street_number: '1号',
        adcode: '110105',
        level: '门址',
      },
    ];
  }

  private mockReverseGeocode(lat: number, lng: number): ReverseGeocodeResult {
    const nearbyCity = this.findNearbyCity(lat, lng);

    return {
      address: `${nearbyCity.province}${nearbyCity.name}市`,
      formatted_address: `${nearbyCity.province}${nearbyCity.name}市`,
      address_component: {
        province: nearbyCity.province,
        city: nearbyCity.name + '市',
        district: '',
        street: '',
        street_number: '',
        township: '',
        building: '',
        adcode: nearbyCity.adcode,
      },
      pois: [],
    };
  }

  private findNearbyCity(lat: number, lng: number): { name: string; province: string; adcode: string } {
    const cities = [
      { name: '北京', province: '北京市', adcode: '110000', lat: 39.9042, lng: 116.4074 },
      { name: '上海', province: '上海市', adcode: '310000', lat: 31.2304, lng: 121.4737 },
      { name: '广州', province: '广东省', adcode: '440100', lat: 23.1291, lng: 113.2644 },
      { name: '深圳', province: '广东省', adcode: '440300', lat: 22.5431, lng: 114.0579 },
      { name: '杭州', province: '浙江省', adcode: '330100', lat: 30.2741, lng: 120.1552 },
      { name: '成都', province: '四川省', adcode: '510100', lat: 30.5728, lng: 104.0668 },
      { name: '南京', province: '江苏省', adcode: '320100', lat: 32.0603, lng: 118.7969 },
      { name: '武汉', province: '湖北省', adcode: '420100', lat: 30.5928, lng: 114.3055 },
      { name: '重庆', province: '重庆市', adcode: '500000', lat: 29.4316, lng: 106.9123 },
      { name: '西安', province: '陕西省', adcode: '610100', lat: 34.2619, lng: 108.9463 },
    ];

    let nearest = cities[0];
    let minDist = Infinity;

    for (const city of cities) {
      const dist = this.calculateDistance({ lat, lng }, { lat: city.lat, lng: city.lng });
      if (dist < minDist) {
        minDist = dist;
        nearest = city;
      }
    }

    return { name: nearest.name, province: nearest.province, adcode: nearest.adcode };
  }

  private mockDrivingRoute(
    origin: { lat: number; lng: number },
    destination: { lat: number; lng: number },
    _waypoints?: Array<{ lat: number; lng: number }>
  ): RouteResult {
    const totalDistance = this.calculateDistance(origin, destination);
    const duration = Math.floor(totalDistance / 15);

    return {
      origin: { name: '起点', location: origin },
      destination: { name: '终点', location: destination },
      paths: [
        {
          distance: Math.floor(totalDistance),
          duration: duration,
          strategy: '速度最快',
          tolls: 0,
          toll_distance: 0,
          steps: [
            {
              instruction: '从起点出发，向前行驶',
              distance: 100,
              duration: 10,
              path: '',
              action: '出发',
              assistant_action: '',
              start_location: origin,
              end_location: { lat: origin.lat + 0.001, lng: origin.lng + 0.001 },
            },
            {
              instruction: '沿主路直行，经过多个路口',
              distance: Math.floor(totalDistance) - 200,
              duration: duration - 20,
              path: '',
              action: '直行',
              assistant_action: '保持直行，注意交通信号灯',
              start_location: { lat: origin.lat + 0.001, lng: origin.lng + 0.001 },
              end_location: { lat: destination.lat - 0.001, lng: destination.lng - 0.001 },
            },
            {
              instruction: '到达目的地附近，减速慢行',
              distance: 100,
              duration: 10,
              path: '',
              action: '到达',
              assistant_action: '',
              start_location: { lat: destination.lat - 0.001, lng: destination.lng - 0.001 },
              end_location: destination,
            },
          ],
          polyline: [origin, { lat: (origin.lat + destination.lat) / 2, lng: (origin.lng + destination.lng) / 2 }, destination],
        },
      ],
    };
  }

  private mockWalkingRoute(
    origin: { lat: number; lng: number },
    destination: { lat: number; lng: number }
  ): RouteResult {
    const totalDistance = this.calculateDistance(origin, destination);
    const duration = Math.floor(totalDistance / 1.2);

    return {
      origin: { name: '起点', location: origin },
      destination: { name: '终点', location: destination },
      paths: [
        {
          distance: Math.floor(totalDistance),
          duration: duration,
          strategy: '步行推荐',
          tolls: 0,
          toll_distance: 0,
          steps: [
            {
              instruction: `步行前往目的地，全程约${Math.floor(totalDistance)}米`,
              distance: Math.floor(totalDistance),
              duration: duration,
              path: '',
              action: '步行',
              assistant_action: '建议步行前往，沿途风景优美',
              start_location: origin,
              end_location: destination,
            },
          ],
          polyline: [origin, destination],
        },
      ],
    };
  }

  private mockTransitRoute(
    origin: { lat: number; lng: number },
    destination: { lat: number; lng: number }
  ): RouteResult {
    const totalDistance = this.calculateDistance(origin, destination);
    const duration = Math.floor(totalDistance / 10) + 600;

    return {
      origin: { name: '起点', location: origin },
      destination: { name: '终点', location: destination },
      paths: [
        {
          distance: Math.floor(totalDistance),
          duration: duration,
          strategy: '公交优先',
          tolls: 4,
          toll_distance: 0,
          steps: [
            {
              instruction: '步行至附近公交站，约300米',
              distance: 300,
              duration: 300,
              path: '',
              action: '步行',
              assistant_action: '请前往最近的公交站点',
              start_location: origin,
              end_location: { lat: origin.lat + 0.001, lng: origin.lng + 0.001 },
            },
            {
              instruction: '乘坐公交车，约4站',
              distance: Math.floor(totalDistance) - 600,
              duration: duration - 600,
              path: '',
              action: '乘车',
              assistant_action: '在目标站点下车',
              start_location: { lat: origin.lat + 0.001, lng: origin.lng + 0.001 },
              end_location: { lat: destination.lat - 0.001, lng: destination.lng - 0.001 },
            },
            {
              instruction: '步行至目的地，约300米',
              distance: 300,
              duration: 300,
              path: '',
              action: '步行',
              assistant_action: '',
              start_location: { lat: destination.lat - 0.001, lng: destination.lng - 0.001 },
              end_location: destination,
            },
          ],
          polyline: [origin, destination],
        },
      ],
    };
  }

  private mockDistance(
    origins: Array<{ lat: number; lng: number }>,
    destinations: Array<{ lat: number; lng: number }>
  ): DistanceResult[] {
    const results: DistanceResult[] = [];

    origins.forEach((origin, i) => {
      destinations.forEach((dest, j) => {
        const distance = this.calculateDistance(origin, dest);
        results.push({
          origin_id: String(i),
          dest_id: String(j),
          distance: Math.floor(distance),
          duration: Math.floor(distance / 15),
        });
      });
    });

    return results;
  }

  private mockDistricts(keywords?: string, subdistrict?: number): DistrictInfo[] {
    if (!keywords) {
      return PROVINCES.map(province => ({
        adcode: province.adcode,
        name: province.name,
        level: 'province',
        center: province.center,
        districts: [],
      }));
    }

    const keywordLower = keywords.toLowerCase();

    const matchedCities = Object.keys(MOCK_CITIES).filter(city =>
      city.toLowerCase().includes(keywordLower) ||
      city.includes(keywords)
    );

    if (matchedCities.length > 0) {
      return matchedCities.map(cityName => {
        const cityData = MOCK_CITIES[cityName][0];
        const districts = subdistrict && subdistrict > 0
          ? cityData.districts.map(district => ({
            adcode: district.adcode,
            name: district.name,
            level: 'district',
            center: district.center,
            districts: [],
          }))
          : [];

        return {
          adcode: cityData.adcode,
          name: cityData.name,
          level: 'city',
          center: cityData.center,
          districts,
        };
      });
    }

    const matchedProvinces = PROVINCES.filter(province =>
      province.name.toLowerCase().includes(keywordLower) ||
      province.name.includes(keywords)
    );

    if (matchedProvinces.length > 0) {
      return matchedProvinces.map(province => {
        const provinceCityKey = province.name.replace('省', '').replace('自治区', '').replace('市', '');
        const hasCityData = Object.keys(MOCK_CITIES).some(key =>
          key.startsWith(provinceCityKey) || key.includes(provinceCityKey)
        );

        let districts: DistrictInfo[] = [];
        if (hasCityData && subdistrict && subdistrict > 0) {
          const cityEntry = Object.entries(MOCK_CITIES).find(([key]) =>
            key.startsWith(provinceCityKey) || key.includes(provinceCityKey)
          );
          if (cityEntry) {
            districts = cityEntry[1][0].districts.map(district => ({
              adcode: district.adcode,
              name: district.name,
              level: 'district',
              center: district.center,
              districts: [],
            }));
          }
        }

        return {
          adcode: province.adcode,
          name: province.name,
          level: 'province',
          center: province.center,
          districts,
        };
      });
    }

    return [
      {
        adcode: 'UNKNOWN',
        name: `未找到与"${keywords}"匹配的行政区`,
        level: 'unknown',
        center: { lat: 39.9042, lng: 116.4074 },
        districts: [],
      },
    ];
  }
}

export function createMapService(): MapService {
  return new MapService();
}

export const mapService = createMapService();
