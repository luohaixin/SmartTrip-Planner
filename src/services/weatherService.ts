import { AppConfigService } from '../lib/db-services';
import { offlineService } from './offlineService';
import { mapService } from './mapService';
import { httpFetch } from '../lib/httpClient';

export interface WeatherQueryParams {
  location: string;
  city?: string;
  days?: number;
}

export interface CurrentWeather {
  temperature: number;
  feels_like: number;
  humidity: number;
  pressure: number;
  wind_speed: number;
  wind_direction: string;
  weather_code: string;
  weather_description: string;
  visibility: number;
  uv_index: number;
  icon: string;
}

export interface DailyWeather {
  date: string;
  day_of_week: string;
  high_temp: number;
  low_temp: number;
  weather_code: string;
  weather_description: string;
  humidity: number;
  wind_speed: number;
  wind_direction: string;
  precipitation_probability: number;
  sunrise: string;
  sunset: string;
  icon: string;
}

export interface HourlyWeather {
  time: string;
  temperature: number;
  weather_code: string;
  weather_description: string;
  precipitation_probability: number;
  icon: string;
}

export interface WeatherAlert {
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'severe';
  start_time: string;
  end_time: string;
}

export interface WeatherData {
  location: {
    name: string;
    country: string;
    latitude: number;
    longitude: number;
    timezone: string;
  };
  current: CurrentWeather;
  daily: DailyWeather[];
  hourly: HourlyWeather[];
  alerts: WeatherAlert[];
  updated_at: string;
}

export interface AirQuality {
  aqi: number;
  pm25: number;
  pm10: number;
  o3: number;
  no2: number;
  so2: number;
  co: number;
  level: string;
  description: string;
  advice: string;
}

export type WeatherProvider = 'openmeteo' | 'seniverse' | 'openweathermap';

const WEATHER_CODE_MAP: Record<string, { description: string; icon: string }> = {
  '0': { description: '晴', icon: '☀️' },
  '1': { description: '多云', icon: '🌤️' },
  '2': { description: '多云', icon: '⛅' },
  '3': { description: '阴', icon: '☁️' },
  '45': { description: '雾', icon: '🌫️' },
  '48': { description: '雾凇', icon: '🌫️' },
  '51': { description: '毛毛雨', icon: '🌦️' },
  '53': { description: '小雨', icon: '🌦️' },
  '55': { description: '中雨', icon: '🌧️' },
  '56': { description: '冻雨', icon: '🌧️' },
  '57': { description: '冻雨', icon: '🌧️' },
  '61': { description: '小雨', icon: '🌦️' },
  '63': { description: '中雨', icon: '🌧️' },
  '65': { description: '大雨', icon: '🌧️' },
  '66': { description: '冻雨', icon: '🌧️' },
  '67': { description: '冻雨', icon: '🌧️' },
  '71': { description: '小雪', icon: '🌨️' },
  '73': { description: '中雪', icon: '🌨️' },
  '75': { description: '大雪', icon: '❄️' },
  '77': { description: '雪粒', icon: '🌨️' },
  '80': { description: '阵雨', icon: '🌦️' },
  '81': { description: '阵雨', icon: '🌧️' },
  '82': { description: '暴雨', icon: '⛈️' },
  '85': { description: '阵雪', icon: '🌨️' },
  '86': { description: '阵雪', icon: '🌨️' },
  '95': { description: '雷雨', icon: '⛈️' },
  '96': { description: '雷阵雨', icon: '⛈️' },
  '99': { description: '雷暴', icon: '⛈️' },
};

// 城市坐标映射表 - 用于备用坐标获取
const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  '北京': { lat: 39.9042, lng: 116.4074 },
  '上海': { lat: 31.2304, lng: 121.4737 },
  '广州': { lat: 23.1291, lng: 113.2644 },
  '深圳': { lat: 22.5431, lng: 114.0579 },
  '杭州': { lat: 30.2741, lng: 120.1552 },
  '成都': { lat: 30.5728, lng: 104.0668 },
  '南京': { lat: 32.0603, lng: 118.7969 },
  '武汉': { lat: 30.5928, lng: 114.3055 },
  '重庆': { lat: 29.4316, lng: 106.9123 },
  '西安': { lat: 34.2619, lng: 108.9463 },
  '苏州': { lat: 31.2989, lng: 120.5853 },
  '天津': { lat: 39.1252, lng: 117.1904 },
  '青岛': { lat: 36.0671, lng: 120.3826 },
  '厦门': { lat: 24.4798, lng: 118.0894 },
  '大连': { lat: 38.9140, lng: 121.6147 },
  '宁波': { lat: 29.8683, lng: 121.5440 },
  '长沙': { lat: 28.2280, lng: 112.9388 },
  '郑州': { lat: 34.7466, lng: 113.6253 },
  '济南': { lat: 36.6512, lng: 117.1201 },
  '哈尔滨': { lat: 45.8038, lng: 126.5350 },
  '沈阳': { lat: 41.8057, lng: 123.4315 },
  '昆明': { lat: 25.0389, lng: 102.7183 },
  '贵阳': { lat: 26.6470, lng: 106.6302 },
  '南宁': { lat: 22.8170, lng: 108.3665 },
  '福州': { lat: 26.0745, lng: 119.2965 },
  '合肥': { lat: 31.8206, lng: 117.2272 },
  '南昌': { lat: 28.6820, lng: 115.8579 },
  '石家庄': { lat: 38.0428, lng: 114.5149 },
  '太原': { lat: 37.8706, lng: 112.5489 },
  '兰州': { lat: 36.0611, lng: 103.8343 },
  '海口': { lat: 20.0440, lng: 110.1999 },
  '乌鲁木齐': { lat: 43.8256, lng: 87.6168 },
  '拉萨': { lat: 29.6500, lng: 91.1000 },
  '银川': { lat: 38.4664, lng: 106.2782 },
  '西宁': { lat: 36.6171, lng: 101.7782 },
  '呼和浩特': { lat: 40.8414, lng: 111.7519 },
};

function getWeatherDescription(code: string): { description: string; icon: string } {
  return WEATHER_CODE_MAP[code] || { description: '未知', icon: '❓' };
}

function formatError(err: unknown): string {
  if (err instanceof Error) {
    return `${err.name}: ${err.message}`;
  }
  if (typeof err === 'object' && err !== null) {
    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

function isValidOpenMeteoResponse(data: Record<string, unknown>): boolean {
  return !!(
    data &&
    data.current &&
    typeof data.current === 'object' &&
    data.daily &&
    typeof data.daily === 'object' &&
    data.hourly &&
    typeof data.hourly === 'object'
  );
}

export class WeatherService {
  private provider: WeatherProvider = 'openmeteo';
  private apiKey: string = '';
  private cache: Map<string, { data: WeatherData; timestamp: number }> = new Map();
  private readonly CACHE_DURATION = 30 * 60 * 1000; // 30分钟缓存

  async init(): Promise<void> {
    const provider = await AppConfigService.get('weather_provider');
    if (provider) {
      this.provider = provider as WeatherProvider;
    }

    const apiKey = await AppConfigService.get('weather_api_key');
    if (apiKey) {
      this.apiKey = apiKey;
    }
  }

  setProvider(provider: WeatherProvider): void {
    this.provider = provider;
  }

  setApiKey(key: string): void {
    this.apiKey = key;
  }

  private getCacheKey(location: string): string {
    return `${this.provider}_${location}`;
  }

  private getCachedData(location: string): WeatherData | null {
    const key = this.getCacheKey(location);
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.CACHE_DURATION) {
      return cached.data;
    }
    return null;
  }

  private setCachedData(location: string, data: WeatherData): void {
    const key = this.getCacheKey(location);
    this.cache.set(key, { data, timestamp: Date.now() });
  }

  private async getFallbackCoordinates(location: string, city?: string): Promise<{ lat: number; lng: number } | null> {
    const searchCity = city || location;

    if (CITY_COORDINATES[searchCity]) {
      console.log('[WeatherService] Found coordinates in city map for:', searchCity);
      return CITY_COORDINATES[searchCity];
    }

    const cityWithoutSuffix = searchCity.replace(/市$/, '');
    if (CITY_COORDINATES[cityWithoutSuffix]) {
      console.log('[WeatherService] Found coordinates in city map (without suffix) for:', cityWithoutSuffix);
      return CITY_COORDINATES[cityWithoutSuffix];
    }

    for (const [cityName, coords] of Object.entries(CITY_COORDINATES)) {
      if (searchCity.includes(cityName) || cityName.includes(searchCity.replace(/市$/, ''))) {
        console.log('[WeatherService] Found coordinates by partial match:', cityName);
        return coords;
      }
    }

    try {
      console.log('[WeatherService] Trying Nominatim geocoding for:', searchCity);
      const response = await httpFetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchCity)}&limit=1`);
      const data = await response.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lng = parseFloat(data[0].lon);
        console.log('[WeatherService] Got coordinates from Nominatim:', { lat, lng });
        return { lat, lng };
      }
    } catch (error) {
      console.warn('[WeatherService] Nominatim geocoding failed:', error);
    }

    console.warn('[WeatherService] Could not find coordinates for:', searchCity);
    return null;
  }

  async getWeather(params: WeatherQueryParams): Promise<WeatherData> {
    const cacheKey = `weather_${this.provider}_${params.location}`;

    if (!offlineService.isOnline) {
      const offlineCached = offlineService.getCachedData<WeatherData>(cacheKey);
      if (offlineCached) {
        console.log('[WeatherService] Using offline cached data');
        return offlineCached;
      }
      return this.getMockWeather(params);
    }

    const cached = this.getCachedData(params.location);
    if (cached) {
      return cached;
    }

    switch (this.provider) {
      case 'openmeteo':
        return this.getOpenMeteoWeather(params);
      case 'seniverse':
        return this.getSeniverseWeather(params);
      case 'openweathermap':
        return this.getOpenWeatherMapWeather(params);
      default:
        return this.getMockWeather(params);
    }
  }

  private async getOpenMeteoWeather(params: WeatherQueryParams): Promise<WeatherData> {
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), 10000);

    try {
      const days = params.days || 7;
      let lat = 39.9042;
      let lng = 116.4074;
      let coordsFound = false;

      try {
        await mapService.init();
        const geocodeResults = await mapService.geocode(params.location);
        if (geocodeResults && geocodeResults.length > 0) {
          lat = geocodeResults[0].location.lat;
          lng = geocodeResults[0].location.lng;
          console.log('[WeatherService] Got coordinates from mapService:', { lat, lng });
          coordsFound = true;
        }
      } catch (geoError) {
        console.warn('[WeatherService] mapService geocode failed, trying fallback:', formatError(geoError));
      }

      if (!coordsFound) {
        const fallbackCoords = await this.getFallbackCoordinates(params.location, params.city);
        if (fallbackCoords) {
          lat = fallbackCoords.lat;
          lng = fallbackCoords.lng;
          console.log('[WeatherService] Got coordinates from fallback:', { lat, lng });
          coordsFound = true;
        }
      }

      if (!coordsFound || lat === undefined || lng === undefined) {
        throw new Error('无法获取坐标: ' + (params.city || params.location));
      }

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,pressure_msl,wind_speed_10m,wind_direction_10m,weather_code&hourly=temperature_2m,weather_code,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=${days}`;

      console.log('[WeatherService] Fetching Open-Meteo:', url.substring(0, 120) + '...');

      const response = await httpFetch(url, { signal: abortController.signal });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '无法读取响应');
        throw new Error(`HTTP ${response.status}: ${response.statusText} — ${errorText.substring(0, 200)}`);
      }

      const data = await response.json();

      if (!isValidOpenMeteoResponse(data)) {
        console.error('[WeatherService] 响应数据不完整:', JSON.stringify(data).substring(0, 500));
        throw new Error('Open-Meteo 响应数据结构异常，缺少 current/daily/hourly 字段');
      }

      if (data.error) {
        throw new Error(data.reason || '获取天气失败');
      }

      const currentWeather = getWeatherDescription(String(data.current.weather_code));
      const weatherData: WeatherData = {
        location: {
          name: params.city || params.location || '未知地点',
          country: '',
          latitude: data.latitude ?? lat,
          longitude: data.longitude ?? lng,
          timezone: data.timezone ?? 'Asia/Shanghai',
        },
        current: {
          temperature: data.current.temperature_2m ?? 0,
          feels_like: data.current.apparent_temperature ?? 0,
          humidity: data.current.relative_humidity_2m ?? 0,
          pressure: data.current.pressure_msl ?? 0,
          wind_speed: data.current.wind_speed_10m ?? 0,
          wind_direction: this.getWindDirection(data.current.wind_direction_10m ?? 0),
          weather_code: String(data.current.weather_code ?? '0'),
          weather_description: currentWeather.description,
          visibility: 10,
          uv_index: 0,
          icon: currentWeather.icon,
        },
        daily: data.daily.time.map((date: string, index: number) => {
          const dailyWeather = getWeatherDescription(String(data.daily.weather_code[index]));
          return {
            date,
            day_of_week: this.getDayOfWeek(date),
            high_temp: data.daily.temperature_2m_max[index] ?? 0,
            low_temp: data.daily.temperature_2m_min[index] ?? 0,
            weather_code: String(data.daily.weather_code[index] ?? '0'),
            weather_description: dailyWeather.description,
            humidity: 0,
            wind_speed: data.daily.wind_speed_10m_max[index] ?? 0,
            wind_direction: '',
            precipitation_probability: data.daily.precipitation_probability_max[index] ?? 0,
            sunrise: data.daily.sunrise[index]?.split('T')[1] || '06:00',
            sunset: data.daily.sunset[index]?.split('T')[1] || '18:00',
            icon: dailyWeather.icon,
          };
        }),
        hourly: data.hourly.time.slice(0, 24).map((time: string, index: number) => {
          const hourlyWeather = getWeatherDescription(String(data.hourly.weather_code[index]));
          return {
            time: time.split('T')[1],
            temperature: data.hourly.temperature_2m[index] ?? 0,
            weather_code: String(data.hourly.weather_code[index] ?? '0'),
            weather_description: hourlyWeather.description,
            precipitation_probability: data.hourly.precipitation_probability[index] ?? 0,
            icon: hourlyWeather.icon,
          };
        }),
        alerts: [],
        updated_at: new Date().toISOString(),
      };

      this.setCachedData(params.location, weatherData);
      offlineService.cacheData(`weather_${this.provider}_${params.location}`, 'weather', weatherData, 30);
      return weatherData;
    } catch (error) {
      const errorDetail = formatError(error);
      console.error('[WeatherService] Open-Meteo 天气获取失败:', errorDetail, error);

      if (error instanceof DOMException && error.name === 'AbortError') {
        console.error('[WeatherService] 请求超时（30秒）');
      }

      const cacheKey = `weather_${this.provider}_${params.location}`;
      const offlineCached = offlineService.getCachedData<WeatherData>(cacheKey);
      if (offlineCached) {
        console.log('[WeatherService] 使用离线缓存数据');
        return offlineCached;
      }
      return this.getMockWeather(params);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async getSeniverseWeather(params: WeatherQueryParams): Promise<WeatherData> {
    if (!this.apiKey) {
      console.warn('[WeatherService] 心知天气 API Key 未配置，使用 Mock 数据');
      return this.getMockWeather(params);
    }

    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), 15000);

    try {
      const url = `https://api.seniverse.com/v3/weather/daily.json?key=${this.apiKey}&location=${encodeURIComponent(params.location)}&language=zh-Hans&unit=c&start=0&days=${params.days || 7}`;

      console.log('[WeatherService] Fetching Seniverse...');

      const response = await httpFetch(url, { signal: abortController.signal });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '无法读取响应');
        throw new Error(`HTTP ${response.status}: ${errorText.substring(0, 200)}`);
      }
      const data = await response.json();

      if (data.status !== 'OK') {
        throw new Error(data.status || '获取天气失败');
      }

      const location = data.results[0].location;
      const daily = data.results[0].daily;
      const now = data.results[0].now;

      const weatherData: WeatherData = {
        location: {
          name: location.name,
          country: location.country,
          latitude: parseFloat(location.latitude),
          longitude: parseFloat(location.longitude),
          timezone: location.timezone,
        },
        current: {
          temperature: parseFloat(now.temperature),
          feels_like: parseFloat(now.feels_like),
          humidity: 0,
          pressure: 0,
          wind_speed: 0,
          wind_direction: '',
          weather_code: now.code,
          weather_description: now.text,
          visibility: 0,
          uv_index: 0,
          icon: this.getSeniverseIcon(now.code),
        },
        daily: daily.map((day: any) => ({
          date: day.date,
          day_of_week: this.getDayOfWeek(day.date),
          high_temp: parseFloat(day.high),
          low_temp: parseFloat(day.low),
          weather_code: day.code_day,
          weather_description: day.text_day,
          humidity: 0,
          wind_speed: parseFloat(day.wind_speed),
          wind_direction: day.wind_direction,
          precipitation_probability: 0,
          sunrise: day.sunrise,
          sunset: day.sunset,
          icon: this.getSeniverseIcon(day.code_day),
        })),
        hourly: [],
        alerts: [],
        updated_at: new Date().toISOString(),
      };

      this.setCachedData(params.location, weatherData);
      return weatherData;
    } catch (error) {
      console.error('[WeatherService] 心知天气获取失败:', formatError(error), error);
      return this.getMockWeather(params);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async getOpenWeatherMapWeather(params: WeatherQueryParams): Promise<WeatherData> {
    if (!this.apiKey) {
      console.warn('[WeatherService] OpenWeatherMap API Key 未配置，使用 Mock 数据');
      return this.getMockWeather(params);
    }

    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), 15000);

    try {
      const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(params.location)}&appid=${this.apiKey}&units=metric&lang=zh_cn`;

      console.log('[WeatherService] Fetching OpenWeatherMap...');

      const response = await httpFetch(url, { signal: abortController.signal });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '无法读取响应');
        throw new Error(`HTTP ${response.status}: ${errorText.substring(0, 200)}`);
      }
      const data = await response.json();

      if (data.cod !== '200') {
        throw new Error(data.message || '获取天气失败');
      }

      const current = data.list[0];
      const weatherData: WeatherData = {
        location: {
          name: data.city.name,
          country: data.city.country,
          latitude: data.city.coord.lat,
          longitude: data.city.coord.lon,
          timezone: `UTC${data.city.timezone >= 0 ? '+' : ''}${data.city.timezone / 3600}`,
        },
        current: {
          temperature: current.main.temp,
          feels_like: current.main.feels_like,
          humidity: current.main.humidity,
          pressure: current.main.pressure,
          wind_speed: current.wind.speed,
          wind_direction: this.getWindDirection(current.wind.deg),
          weather_code: String(current.weather[0].id),
          weather_description: current.weather[0].description,
          visibility: current.visibility / 1000,
          uv_index: 0,
          icon: this.getOpenWeatherIcon(current.weather[0].icon),
        },
        daily: [],
        hourly: data.list.slice(0, 24).map((item: any) => ({
          time: item.dt_txt.split(' ')[1],
          temperature: item.main.temp,
          weather_code: String(item.weather[0].id),
          weather_description: item.weather[0].description,
          precipitation_probability: (item.pop || 0) * 100,
          icon: this.getOpenWeatherIcon(item.weather[0].icon),
        })),
        alerts: [],
        updated_at: new Date().toISOString(),
      };

      this.setCachedData(params.location, weatherData);
      return weatherData;
    } catch (error) {
      console.error('[WeatherService] OpenWeatherMap 天气获取失败:', formatError(error), error);
      return this.getMockWeather(params);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async getAirQuality(location: string): Promise<AirQuality | null> {
    try {
      let lat = 39.9042;
      let lng = 116.4074;

      try {
        await mapService.init();
        const geocodeResults = await mapService.geocode(location);
        if (geocodeResults && geocodeResults.length > 0) {
          lat = geocodeResults[0].location.lat;
          lng = geocodeResults[0].location.lng;
        }
      } catch (geoError) {
        const fallbackCoords = await this.getFallbackCoordinates(location);
        if (fallbackCoords) {
          lat = fallbackCoords.lat;
          lng = fallbackCoords.lng;
        }
      }

      const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=european_aqi,us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&timezone=auto`;

      const response = await httpFetch(url);
      const data = await response.json();

      if (data.error) {
        return null;
      }

      const aqi = data.current.us_aqi;
      let level = '优';
      let description = '空气质量令人满意，基本无空气污染';
      let advice = '各类人群可正常活动';

      if (aqi > 50) { level = '良'; description = '空气质量可接受，但某些污染物可能对极少数异常敏感人群健康有较弱影响'; advice = '极少数异常敏感人群应减少户外活动'; }
      if (aqi > 100) { level = '轻度污染'; description = '易感人群症状有轻度加剧，健康人群出现刺激症状'; advice = '儿童、老年人及心脏病、呼吸系统疾病患者应减少长时间、高强度的户外锻炼'; }
      if (aqi > 150) { level = '中度污染'; description = '进一步加剧易感人群症状，可能对健康人群心脏、呼吸系统有影响'; advice = '疾病患者避免长时间、高强度的户外锻炼，一般人群适量减少户外运动'; }
      if (aqi > 200) { level = '重度污染'; description = '心脏病和肺病患者症状显著加剧，运动耐受力降低，健康人群普遍出现症状'; advice = '儿童、老年人和病人应停留在室内，避免体力消耗，一般人群避免户外活动'; }
      if (aqi > 300) { level = '严重污染'; description = '健康人群运动耐受力降低，有明显强烈症状，提前出现某些疾病'; advice = '儿童、老年人和病人应停留在室内，避免体力消耗，一般人群避免户外活动'; }

      return {
        aqi,
        pm25: data.current.pm2_5,
        pm10: data.current.pm10,
        o3: data.current.ozone,
        no2: data.current.nitrogen_dioxide,
        so2: data.current.sulphur_dioxide,
        co: data.current.carbon_monoxide,
        level,
        description,
        advice,
      };
    } catch (error) {
      console.error('获取空气质量失败:', error);
      return null;
    }
  }

  private getWindDirection(deg: number): string {
    const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
    const index = Math.round(deg / 45) % 8;
    return directions[index] + '风';
  }

  private getDayOfWeek(dateStr: string): string {
    const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const date = new Date(dateStr);
    return days[date.getDay()];
  }

  private getSeniverseIcon(code: string): string {
    const iconMap: Record<string, string> = {
      '0': '☀️', '1': '🌤️', '2': '⛅', '3': '☁️', '4': '☁️',
      '5': '🌫️', '6': '🌫️', '7': '🌫️', '8': '🌧️', '9': '🌧️',
      '10': '🌧️', '11': '⛈️', '12': '⛈️', '13': '🌨️', '14': '🌨️',
      '15': '🌨️', '16': '🌨️', '17': '🌨️', '18': '🌨️', '19': '🌨️',
      '20': '🌨️', '21': '🌨️', '22': '🌨️', '23': '🌨️', '24': '🌨️',
      '25': '🌨️', '26': '🌨️', '27': '🌨️', '28': '🌨️', '29': '🌨️',
      '30': '🌫️', '31': '🌫️', '32': '🌪️', '33': '🌪️', '34': '🌪️',
      '35': '🌪️', '36': '🌪️', '37': '🌪️', '38': '🌪️',
    };
    return iconMap[code] || '❓';
  }

  private getOpenWeatherIcon(icon: string): string {
    const iconMap: Record<string, string> = {
      '01d': '☀️', '01n': '🌙', '02d': '🌤️', '02n': '🌤️',
      '03d': '⛅', '03n': '⛅', '04d': '☁️', '04n': '☁️',
      '09d': '🌧️', '09n': '🌧️', '10d': '🌦️', '10n': '🌧️',
      '11d': '⛈️', '11n': '⛈️', '13d': '🌨️', '13n': '🌨️',
      '50d': '🌫️', '50n': '🌫️',
    };
    return iconMap[icon] || '❓';
  }

  private getMockWeather(params: WeatherQueryParams): WeatherData {
    const days = params.days || 7;
    const today = new Date();
    const mockDaily: DailyWeather[] = [];

    for (let i = 0; i < days; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() + i);
      const weatherCodes = ['0', '1', '2', '3', '51', '61', '80', '95'];
      const randomCode = weatherCodes[Math.floor(Math.random() * weatherCodes.length)];
      const weatherInfo = getWeatherDescription(randomCode);

      mockDaily.push({
        date: date.toISOString().split('T')[0],
        day_of_week: this.getDayOfWeek(date.toISOString()),
        high_temp: 20 + Math.floor(Math.random() * 10),
        low_temp: 10 + Math.floor(Math.random() * 8),
        weather_code: randomCode,
        weather_description: weatherInfo.description,
        humidity: 40 + Math.floor(Math.random() * 40),
        wind_speed: Math.floor(Math.random() * 20),
        wind_direction: ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'][Math.floor(Math.random() * 8)],
        precipitation_probability: Math.floor(Math.random() * 50),
        sunrise: '06:00',
        sunset: '18:30',
        icon: weatherInfo.icon,
      });
    }

    const mockHourly: HourlyWeather[] = [];
    for (let i = 0; i < 24; i++) {
      const hour = i.toString().padStart(2, '0') + ':00';
      mockHourly.push({
        time: hour,
        temperature: 15 + Math.floor(Math.random() * 10),
        weather_code: '1',
        weather_description: '多云',
        precipitation_probability: Math.floor(Math.random() * 20),
        icon: '🌤️',
      });
    }

    return {
      location: {
        name: params.city || params.location || '示例城市',
        country: '中国',
        latitude: 39.9042,
        longitude: 116.4074,
        timezone: 'Asia/Shanghai',
      },
      current: {
        temperature: 22,
        feels_like: 21,
        humidity: 45,
        pressure: 1013,
        wind_speed: 8,
        wind_direction: '东南风',
        weather_code: '1',
        weather_description: '多云',
        visibility: 10,
        uv_index: 5,
        icon: '🌤️',
      },
      daily: mockDaily,
      hourly: mockHourly,
      alerts: [],
      updated_at: new Date().toISOString(),
    };
  }
}

export function createWeatherService(): WeatherService {
  return new WeatherService();
}

export const weatherService = createWeatherService();
