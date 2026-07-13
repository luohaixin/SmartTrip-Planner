import { POICacheService } from '../lib/db-services';
import { offlineService } from './offlineService';
import { getMapConfig } from '../lib/tauriStore';
import { extractImagesFromPOI } from './imageService';
import { httpFetch } from '../lib/httpClient';
import { getAttractionImagesById, getFallbackImage } from './amapImageService';
import { normalizeImageUrls } from './imageUrl';

export interface POIQueryParams {
  keywords: string;
  city?: string;
  types?: string;
  radius?: number;
  location?: { lat: number; lng: number };
  page?: number;
  offset?: number;
}

export interface POIResult {
  id: string;
  name: string;
  type: string;
  address: string;
  location: {
    lat: number;
    lng: number;
  };
  tel?: string;
  rating?: number;
  price?: number;
  photos?: string[];
  website?: string;
  opening_hours?: string;
  description?: string;
  tags?: string[];
  distance?: number;
}

export interface POIResponse {
  status: number;
  info: string;
  count: number;
  pois: POIResult[];
}

export interface POIDetail {
  id: string;
  name: string;
  type: string;
  address: string;
  location: {
    lat: number;
    lng: number;
  };
  tel?: string;
  rating?: number;
  price?: number;
  photos?: string[];
  website?: string;
  opening_hours?: string;
  description?: string;
  tags?: string[];
  indoor_map?: boolean;
  group_buy?: boolean;
  discount?: boolean;
}

export type POIType =
  | 'attraction'      // 景点
  | 'hotel'           // 酒店
  | 'restaurant'      // 餐厅
  | 'shopping'        // 购物
  | 'transport'       // 交通
  | 'entertainment'   // 娱乐
  | 'service';        // 服务

const POI_TYPE_MAP: Record<string, string> = {
  attraction: '110000|110100|110101|110102|110103|110104|110105|110106|110107|110108|110109|110110|110111|110112|110113|110114|110115',
  hotel: '100000|100100|100101|100102|100103|100104|100105|100106|100200|100201|100202|100203|100204|100205|100206',
  restaurant: '050000|050100|050101|050102|050103|050104|050105|050106|050107|050108|050109|050110|050111|050112|050113|050114|050115|050116|050117|050118|050119|050120|050121|050122|050123|050124|050125|050126|050127|050128|050129|050130|050131|050132|050133|050134|050135|050136|050137|050138|050139|050140|050141|050142|050143|050144|050145|050146|050147|050148|050149|050150|050151|050152|050153|050154|050155|050156|050157|050158|050159|050160|050161|050162|050163|050164|050165|050166|050167|050168|050169|050170|050171|050172|050173|050174|050175|050176|050177|050178|050179|050180|050181|050182|050183|050184|050185|050186|050187|050188|050189|050190|050191|050192|050193|050194|050195|050196|050197|050198|050199',
  shopping: '060000|060100|060101|060102|060103|060104|060105|060200|060201|060202|060203|060204|060205|060206|060207|060208|060209|060210|060211|060212|060213|060214|060215|060216|060217|060218|060219|060220|060221|060222|060223|060224|060225|060226|060227|060228|060229|060230|060231|060232|060233|060234|060235|060236|060237|060238|060239|060240|060241|060242|060243|060244|060245|060246|060247|060248|060249|060250|060251|060252|060253|060254|060255|060256|060257|060258|060259|060260|060261|060262|060263|060264|060265|060266|060267|060268|060269|060270|060271|060272|060273|060274|060275|060276|060277|060278|060279|060280|060281|060282|060283|060284|060285|060286|060287|060288|060289|060290|060291|060292|060293|060294|060295|060296|060297|060298|060299',
  transport: '150000|150100|150101|150102|150103|150104|150105|150106|150107|150108|150109|150110|150111|150112|150113|150114|150115|150116|150117|150118|150119|150120|150121|150122|150123|150124|150125|150126|150127|150128|150129|150130|150131|150132|150133|150134|150135|150136|150137|150138|150139|150140|150141|150142|150143|150144|150145|150146|150147|150148|150149|150150|150151|150152|150153|150154|150155|150156|150157|150158|150159|150160|150161|150162|150163|150164|150165|150166|150167|150168|150169|150170|150171|150172|150173|150174|150175|150176|150177|150178|150179|150180|150181|150182|150183|150184|150185|150186|150187|150188|150189|150190|150191|150192|150193|150194|150195|150196|150197|150198|150199',
  entertainment: '080000|080100|080101|080102|080103|080104|080105|080106|080107|080108|080109|080110|080111|080112|080113|080114|080115|080116|080117|080118|080119|080120|080121|080122|080123|080124|080125|080126|080127|080128|080129|080130|080131|080132|080133|080134|080135|080136|080137|080138|080139|080140|080141|080142|080143|080144|080145|080146|080147|080148|080149|080150|080151|080152|080153|080154|080155|080156|080157|080158|080159|080160|080161|080162|080163|080164|080165|080166|080167|080168|080169|080170|080171|080172|080173|080174|080175|080176|080177|080178|080179|080180|080181|080182|080183|080184|080185|080186|080187|080188|080189|080190|080191|080192|080193|080194|080195|080196|080197|080198|080199',
  service: '130000|130100|130101|130102|130103|130104|130105|130106|130107|130108|130109|130110|130111|130112|130113|130114|130115|130116|130117|130118|130119|130120|130121|130122|130123|130124|130125|130126|130127|130128|130129|130130|130131|130132|133|130134|130135|130136|130137|130138|130139|130140|130141|130142|130143|130144|130145|130146|130147|130148|130149|130150|130151|130152|130153|130154|130155|130156|130157|130158|130159|130160|130161|130162|130163|130164|130165|130166|130167|130168|130169|130170|130171|130172|130173|130174|130175|130176|130177|178|130179|130180|130181|130182|130183|130184|130185|130186|130187|130188|130189|130190|130191|130192|130193|130194|130195|196|130197|130198|130199',
};

const CACHE_DURATION_DAYS = 30;

const DESTINATION_CITY_ALIASES: Record<string, string> = {
  新疆: '乌鲁木齐',
  新疆维吾尔自治区: '乌鲁木齐',
  西藏: '拉萨',
  西藏自治区: '拉萨',
  内蒙古: '呼和浩特',
  内蒙古自治区: '呼和浩特',
  宁夏: '银川',
  宁夏回族自治区: '银川',
  广西: '南宁',
  广西壮族自治区: '南宁',
  香港: '香港',
  澳门: '澳门',
  台湾: '台北',
};

function normalizeDestinationCity(city?: string): string | undefined {
  const value = city?.trim();
  if (!value) return value;

  const normalized = value.replace(/市$/, '');
  return DESTINATION_CITY_ALIASES[value] || DESTINATION_CITY_ALIASES[normalized] || value;
}

function formatAmapApiError(context: string, data: any, httpStatus?: number): string {
  const parts = [context];

  if (httpStatus && httpStatus >= 400) {
    parts.push(`HTTP ${httpStatus}`);
  }

  if (data?.info) {
    parts.push(data.info);
  }

  if (data?.infocode) {
    parts.push(`infocode=${data.infocode}`);
  }

  if (data?.status !== undefined) {
    parts.push(`status=${data.status}`);
  }

  return parts.join(': ');
}

function isAmapKeyPlatformMismatch(message: string): boolean {
  return message.includes('USERKEY_PLAT_NOMATCH') || message.includes('infocode=10009');
}

function normalizePOIPhotos(poi: POIResult): POIResult {
  return {
    ...poi,
    photos: poi.photos ? normalizeImageUrls(poi.photos) : poi.photos,
  };
}

function normalizePOIResponsePhotos(response: POIResponse): POIResponse {
  return {
    ...response,
    pois: response.pois.map(normalizePOIPhotos),
  };
}

export class POIService {
  private amapKey: string = '';
  private baseUrl: string = 'https://restapi.amap.com/v3';

  async init(): Promise<void> {
    try {
      const config = await getMapConfig();
      if (config && config.amapKey) {
        this.amapKey = config.amapKey;
        console.log('[POIService] API Key loaded successfully');
      } else {
        console.warn('[POIService] No API Key found in config');
      }
    } catch (error) {
      console.error('[POIService] Failed to load API Key:', error);
    }
  }

  setApiKey(key: string): void {
    this.amapKey = key;
  }

  private async checkCache(poiType: string, poiId: string): Promise<POIResult | null> {
    const cached = await POICacheService.getByTypeAndId(poiType, poiId);
    if (cached) {
      try {
        const data = JSON.parse(cached.data) as POIResult;
        const cachedAt = new Date(cached.cached_at);
        const now = new Date();
        const diffDays = (now.getTime() - cachedAt.getTime()) / (1000 * 60 * 60 * 24);

        if (diffDays <= CACHE_DURATION_DAYS) {
          return {
            ...data,
            photos: data.photos ? normalizeImageUrls(data.photos) : data.photos,
          };
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  private async saveToCache(poiType: string, poi: POIResult): Promise<void> {
    const normalizedPOI = {
      ...poi,
      photos: poi.photos ? normalizeImageUrls(poi.photos) : poi.photos,
    };

    await POICacheService.create({
      poi_type: poiType,
      poi_id: normalizedPOI.id,
      name: normalizedPOI.name,
      data: JSON.stringify(normalizedPOI),
    });
  }

  async searchPOI(params: POIQueryParams): Promise<POIResponse> {
    const normalizedCity = normalizeDestinationCity(params.city);
    const cacheKey = `poi_search_${params.keywords}_${normalizedCity || ''}`;

    if (!offlineService.isOnline) {
      const cached = offlineService.getCachedData<POIResponse>(cacheKey);
      if (cached) {
        console.log('[POIService] Using offline cached data');
        return normalizePOIResponsePhotos(cached);
      }
      return this.mockSearchPOI({ ...params, city: normalizedCity || params.city });
    }

    if (!this.amapKey) {
      return this.mockSearchPOI({ ...params, city: normalizedCity || params.city });
    }

    try {
      const broaderParams = {
        ...params,
        keywords: `${params.city || normalizedCity || ''}${params.keywords || '景点'}`,
        city: undefined,
        page: 1,
      };

      let data: any;

      try {
        data = await this.requestTextSearch(params, normalizedCity);
      } catch (primaryError) {
        if (!params.city) {
          throw primaryError;
        }

        const message = primaryError instanceof Error ? primaryError.message : String(primaryError);
        console.warn(`[POIService] City-limited search failed, retrying broader search: ${message}`);
        data = await this.requestTextSearch(broaderParams);
      }

      if ((!data.pois || data.pois.length === 0) && params.city) {
        console.warn(`[POIService] No POI results for ${params.keywords} in ${normalizedCity || params.city}, retrying with keyword: ${broaderParams.keywords}`);
        data = await this.requestTextSearch(broaderParams);
      }

      if (!data.pois || data.pois.length === 0) {
        console.warn('[POIService] POI API returned no results, using mock data');
        return this.mockSearchPOI({ ...params, city: normalizedCity || params.city });
      }

      const pois: POIResult[] = data.pois.map((poi: any) => this.transformPOIData(poi));

      for (const poi of pois) {
        await this.saveToCache('search', poi);
      }

      const result: POIResponse = {
        status: 1,
        info: 'OK',
        count: parseInt(data.count) || 0,
        pois: pois.map(normalizePOIPhotos),
      };

      offlineService.cacheData(cacheKey, 'poi', result, 60);

      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (isAmapKeyPlatformMismatch(message)) {
        console.warn(
          '高德地图 Key 平台类型不匹配，请在高德开放平台创建并填写「Web服务」Key。当前 Key 不能调用 restapi.amap.com Web 服务接口。',
          message
        );
      } else {
        console.error('POI搜索失败:', message);
      }
      const cached = offlineService.getCachedData<POIResponse>(cacheKey);
      if (cached) {
        return normalizePOIResponsePhotos(cached);
      }
      return this.mockSearchPOI({ ...params, city: normalizedCity || params.city });
    }
  }

  private async requestTextSearch(params: POIQueryParams, cityOverride?: string): Promise<any> {
    const searchParams = new URLSearchParams({
      key: this.amapKey,
      keywords: params.keywords,
      offset: String(params.offset || 20),
      page: String(params.page || 1),
      extensions: 'all',
      output: 'json',
      citylimit: cityOverride ? 'true' : 'false',
    });

    if (cityOverride) {
      searchParams.append('city', cityOverride);
    }

    if (params.types) {
      searchParams.append('types', params.types);
    }

    const url = `${this.baseUrl}/place/text?${searchParams}`;
    console.log(`[POIService] Searching POI: keywords=${params.keywords}, city=${cityOverride || '(全国)'}, types=${params.types || '(any)'}`);

    const apiResponse = await httpFetch(url);
    const data = await apiResponse.json().catch(() => null);

    if (!apiResponse.ok) {
      throw new Error(formatAmapApiError('POI搜索HTTP失败', data, apiResponse.status));
    }

    if (!data || data.status !== '1') {
      throw new Error(formatAmapApiError('POI搜索API失败', data));
    }

    if (!Array.isArray(data.pois)) {
      throw new Error(formatAmapApiError('POI搜索响应格式异常', data));
    }

    return data;
  }

  async searchNearby(params: POIQueryParams): Promise<POIResponse> {
    if (!this.amapKey || !params.location) {
      return this.mockSearchPOI({ ...params, city: normalizeDestinationCity(params.city) || params.city });
    }

    try {
      const searchParams = new URLSearchParams({
        key: this.amapKey,
        location: `${params.location.lng},${params.location.lat}`,
        radius: String(params.radius || 3000),
        offset: String(params.offset || 20),
        page: String(params.page || 1),
      });

      if (params.keywords) {
        searchParams.append('keywords', params.keywords);
      }

      if (params.types) {
        searchParams.append('types', params.types);
      }

      const response = await httpFetch(`${this.baseUrl}/place/around?${searchParams}`);
      const data = await response.json();

      if (data.status !== '1') {
        throw new Error(data.info || '周边搜索失败');
      }

      const pois: POIResult[] = data.pois.map((poi: any) => this.transformPOIData(poi));

      return {
        status: 1,
        info: 'OK',
        count: parseInt(data.count) || 0,
        pois,
      };
    } catch (error) {
      console.error('周边搜索失败:', error);
      return this.mockSearchPOI({ ...params, city: normalizeDestinationCity(params.city) || params.city });
    }
  }

  async getPOIDetail(id: string): Promise<POIDetail | null> {
    const cached = await this.checkCache('detail', id);
    if (cached) {
      return cached as POIDetail;
    }

    if (!this.amapKey) {
      return this.mockPOIDetail(id);
    }

    try {
      const searchParams = new URLSearchParams({
        key: this.amapKey,
        id: id,
        extensions: 'all',
        output: 'json',
      });

      const response = await httpFetch(
        `${this.baseUrl}/place/detail?${searchParams}`
      );
      const data = await response.json();

      console.log('POI Detail Response:', data);

      if (data.status !== '1' || !data.pois || data.pois.length === 0) {
        return null;
      }

      const poi = this.transformPOIData(data.pois[0]) as POIDetail;
      await this.saveToCache('detail', poi);

      return poi;
    } catch (error) {
      console.error('获取POI详情失败:', error);
      return this.mockPOIDetail(id);
    }
  }

  async searchByType(type: POIType, city: string, limit: number = 20): Promise<POIResult[]> {
    const types = POI_TYPE_MAP[type];
    if (!types) {
      return [];
    }

    const response = await this.searchPOI({
      keywords: '',
      city,
      types,
      offset: limit,
    });

    return response.pois;
  }

  async searchByKeyword(keyword: string, city?: string, limit: number = 20, type?: string): Promise<POIResult[]> {
    const types = type && POI_TYPE_MAP[type as POIType] ? POI_TYPE_MAP[type as POIType] : undefined;

    const response = await this.searchPOI({
      keywords: keyword,
      city: city || '北京',
      types,
      offset: limit,
    });

    return response.pois;
  }

  private transformPOIData(poi: any): POIResult {
    const location = poi.location?.split(',');
    const lat = location ? parseFloat(location[1]) : 0;
    const lng = location ? parseFloat(location[0]) : 0;

    const name = poi.name || poi.pname || poi.cityname || poi.adname || poi.district || '未知景点';

    const rating = poi.biz_ext?.rating ? parseFloat(poi.biz_ext.rating) :
      poi.rating ? parseFloat(poi.rating) : undefined;
    const price = poi.biz_ext?.cost ? parseFloat(poi.biz_ext.cost) :
      poi.cost ? parseFloat(poi.cost) : undefined;

    const tags = typeof poi.tag === 'string' ? poi.tag.split(';').filter((t: string) => t.trim()) :
      Array.isArray(poi.tag) ? poi.tag.filter((t: string) => typeof t === 'string' && t.trim()) : [];

    return {
      id: poi.id || poi.poiid || String(Math.random()),
      name,
      type: poi.type || poi.typeName || '',
      address: poi.address || poi.address_detail || poi.formatted_address || '',
      location: { lat, lng },
      tel: poi.tel || poi.phone || undefined,
      rating,
      price,
      photos: this.extractPhotos(poi),
      website: poi.website,
      opening_hours: poi.business_hours || poi.opentime || poi.open_time || undefined,
      description: poi.intro || poi.description || poi.summary || undefined,
      tags,
      distance: poi.distance ? parseInt(poi.distance) : undefined,
    };
  }

  private extractPhotos(poi: any): string[] {
    const images = extractImagesFromPOI(poi);
    console.log('[POIService] Extracted photos for', poi?.name, ':', images.length, 'images');
    return images;
  }

  async enrichPOIsWithDetailPhotos(pois: POIResult[], count: number = 3): Promise<POIResult[]> {
    return Promise.all(
      pois.map(async (poi) => {
        if (poi.photos && poi.photos.length > 0) {
          return poi;
        }

        if (!poi.id || poi.id.startsWith('mock_')) {
          return {
            ...poi,
            photos: [getFallbackImage(poi.name)],
          };
        }

        const images = await getAttractionImagesById(poi.id, poi.name, poi.type, count);

        return {
          ...poi,
          photos: images.length > 0 ? images : [getFallbackImage(poi.name)],
        };
      })
    );
  }

  private mockSearchPOI(params: POIQueryParams): POIResponse {
    const city = params.city || '北京';
    const cityPOIs: Record<string, POIResult[]> = {
      '北京': [
        {
          id: 'mock_bj_001',
          name: '天安门广场',
          type: '旅游景点',
          address: '东长安街',
          location: { lat: 39.9042, lng: 116.4074 },
          rating: 4.9,
          price: 0,
          tags: ['热门', '必游', '地标'],
          photos: [
            'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?w=800&h=600&fit=crop',
            'https://images.unsplash.com/photo-1547981609-4b6bfe67ca0b?w=800&h=600&fit=crop',
          ],
        },
        {
          id: 'mock_bj_007',
          name: '天安门',
          type: '旅游景点',
          address: '长安街北侧',
          location: { lat: 39.9163, lng: 116.4036 },
          rating: 4.9,
          price: 0,
          tags: ['热门', '必游', '地标'],
          photos: [
            'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?w=800&h=600&fit=crop',
            'https://images.unsplash.com/photo-1547981609-4b6bfe67ca0b?w=800&h=600&fit=crop',
          ],
        },
        {
          id: 'mock_bj_002',
          name: '故宫博物院',
          type: '旅游景点',
          address: '景山前街4号',
          location: { lat: 39.9163, lng: 116.3972 },
          rating: 4.9,
          price: 60,
          tags: ['热门', '必游', '历史'],
          photos: [
            'https://images.unsplash.com/photo-1599571234909-29ed5d1321d6?w=800&h=600&fit=crop',
            'https://images.unsplash.com/photo-1547981609-4b6bfe67ca0b?w=800&h=600&fit=crop',
          ],
        },
        {
          id: 'mock_bj_003',
          name: '天坛公园',
          type: '旅游景点',
          address: '天坛东里甲1号',
          location: { lat: 39.8822, lng: 116.4007 },
          rating: 4.9,
          price: 15,
          tags: ['热门', '文化', '古迹'],
          photos: [
            'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?w=800&h=600&fit=crop',
            'https://images.unsplash.com/photo-1547981609-4b6bfe67ca0b?w=800&h=600&fit=crop',
          ],
        },
        {
          id: 'mock_bj_004',
          name: '前门大街',
          type: '旅游景点',
          address: '小江胡同1号',
          location: { lat: 39.9056, lng: 116.4036 },
          rating: 4.8,
          price: 0,
          tags: ['购物', '美食', '老街'],
          photos: [
            'https://images.unsplash.com/photo-1547981609-4b6bfe67ca0b?w=800&h=600&fit=crop',
            'https://images.unsplash.com/photo-1599571234909-29ed5d1321d6?w=800&h=600&fit=crop',
          ],
        },
        {
          id: 'mock_bj_005',
          name: '中国国家博物馆',
          type: '旅游景点',
          address: '东长安街16号天安门广场东侧',
          location: { lat: 39.9028, lng: 116.4163 },
          rating: 4.9,
          price: 0,
          tags: ['热门', '文化', '博物馆'],
          photos: [
            'https://images.unsplash.com/photo-1566127444979-b3d2b654e3d7?w=800&h=600&fit=crop',
            'https://images.unsplash.com/photo-1554907984-15263bfd63bd?w=800&h=600&fit=crop',
          ],
        },
        {
          id: 'mock_bj_006',
          name: '颐和园',
          type: '旅游景点',
          address: '新建宫门路19号',
          location: { lat: 39.9999, lng: 116.2755 },
          rating: 4.9,
          price: 30,
          tags: ['热门', '园林', '古迹'],
          photos: [
            'https://images.unsplash.com/photo-1547981609-4b6bfe67ca0b?w=800&h=600&fit=crop',
            'https://images.unsplash.com/photo-1599571234909-29ed5d1321d6?w=800&h=600&fit=crop',
          ],
        },
      ],
      '上海': [
        {
          id: 'mock_sh_001',
          name: '外滩',
          type: '旅游景点',
          address: '中山东一路',
          location: { lat: 31.2304, lng: 121.4737 },
          rating: 4.9,
          price: 0,
          tags: ['热门', '必游', '地标'],
          photos: [
            'https://picsum.photos/seed/bund1/800/600',
            'https://picsum.photos/seed/bund2/800/600',
          ],
        },
        {
          id: 'mock_sh_002',
          name: '上海迪士尼乐园',
          type: '旅游景点',
          address: '申迪西路753号',
          location: { lat: 31.1443, lng: 121.6286 },
          rating: 4.8,
          price: 599,
          tags: ['热门', '亲子', '乐园'],
          photos: [
            'https://picsum.photos/seed/disney1/800/600',
            'https://picsum.photos/seed/disney2/800/600',
          ],
        },
        {
          id: 'mock_sh_003',
          name: '东方明珠塔',
          type: '旅游景点',
          address: '世纪大道1号',
          location: { lat: 31.2397, lng: 121.4998 },
          rating: 4.7,
          price: 199,
          tags: ['热门', '地标', '观景'],
          photos: [
            'https://picsum.photos/seed/orientalpearl1/800/600',
            'https://picsum.photos/seed/orientalpearl2/800/600',
          ],
        },
        {
          id: 'mock_sh_004',
          name: '豫园',
          type: '旅游景点',
          address: '安仁街132号',
          location: { lat: 31.2322, lng: 121.4991 },
          rating: 4.8,
          price: 40,
          tags: ['园林', '文化', '古迹'],
          photos: [
            'https://picsum.photos/seed/yuyuan1/800/600',
            'https://picsum.photos/seed/yuyuan2/800/600',
          ],
        },
        {
          id: 'mock_sh_005',
          name: '南京路步行街',
          type: '旅游景点',
          address: '南京东路',
          location: { lat: 31.2397, lng: 121.4998 },
          rating: 4.7,
          price: 0,
          tags: ['购物', '美食', '商业街'],
          photos: [
            'https://picsum.photos/seed/nanjing1/800/600',
            'https://picsum.photos/seed/nanjing2/800/600',
          ],
        },
        {
          id: 'mock_sh_006',
          name: '上海科技馆',
          type: '旅游景点',
          address: '世纪大道2000号',
          location: { lat: 31.2397, lng: 121.5346 },
          rating: 4.8,
          price: 60,
          tags: ['亲子', '科技', '教育'],
          photos: [
            'https://picsum.photos/seed/science1/800/600',
            'https://picsum.photos/seed/science2/800/600',
          ],
        },
      ],
      '杭州': [
        {
          id: 'mock_hz_001',
          name: '西湖',
          type: '旅游景点',
          address: '西湖风景区',
          location: { lat: 30.2741, lng: 120.1552 },
          rating: 4.9,
          price: 0,
          tags: ['热门', '必游', '自然'],
          photos: [
            'https://picsum.photos/seed/westlake1/800/600',
            'https://picsum.photos/seed/westlake2/800/600',
          ],
        },
        {
          id: 'mock_hz_002',
          name: '灵隐寺',
          type: '旅游景点',
          address: '法云弄1号',
          location: { lat: 30.2597, lng: 120.1052 },
          rating: 4.8,
          price: 75,
          tags: ['文化', '宗教', '古迹'],
          photos: [
            'https://picsum.photos/seed/lingyin1/800/600',
            'https://picsum.photos/seed/lingyin2/800/600',
          ],
        },
        {
          id: 'mock_hz_003',
          name: '雷峰塔',
          type: '旅游景点',
          address: '南山路15号',
          location: { lat: 30.2559, lng: 120.1558 },
          rating: 4.7,
          price: 40,
          tags: ['古迹', '地标', '传说'],
          photos: [
            'https://picsum.photos/seed/leifeng1/800/600',
            'https://picsum.photos/seed/leifeng2/800/600',
          ],
        },
        {
          id: 'mock_hz_004',
          name: '千岛湖',
          type: '旅游景点',
          address: '淳安县千岛湖镇',
          location: { lat: 29.6173, lng: 119.0669 },
          rating: 4.8,
          price: 150,
          tags: ['自然', '度假', '湖泊'],
          photos: [
            'https://picsum.photos/seed/qiandao1/800/600',
            'https://picsum.photos/seed/qiandao2/800/600',
          ],
        },
        {
          id: 'mock_hz_005',
          name: '宋城',
          type: '旅游景点',
          address: '之江路148号',
          location: { lat: 30.2167, lng: 120.1233 },
          rating: 4.7,
          price: 320,
          tags: ['文化', '表演', '主题公园'],
          photos: [
            'https://picsum.photos/seed/songcheng1/800/600',
            'https://picsum.photos/seed/songcheng2/800/600',
          ],
        },
        {
          id: 'mock_hz_006',
          name: '西溪湿地',
          type: '旅游景点',
          address: '天目山路518号',
          location: { lat: 30.2798, lng: 120.0496 },
          rating: 4.7,
          price: 80,
          tags: ['自然', '湿地', '生态'],
          photos: [
            'https://picsum.photos/seed/xixi1/800/600',
            'https://picsum.photos/seed/xixi2/800/600',
          ],
        },
      ],
    };

    const pois = cityPOIs[city] || [
      {
        id: 'mock_001',
        name: `${params.keywords || '热门'}景点`,
        type: '旅游景点',
        address: `${city}示例地址`,
        location: { lat: 39.9042, lng: 116.4074 },
        rating: 4.5,
        price: 50,
        tags: ['热门', '推荐'],
        photos: [getFallbackImage(`${params.keywords || '热门'}景点`)],
      },
      {
        id: 'mock_002',
        name: `${city}文化广场`,
        type: '旅游景点',
        address: `${city}中心区域`,
        location: { lat: 39.9142, lng: 116.4174 },
        rating: 4.3,
        price: 0,
        tags: ['文化', '休闲'],
        photos: [getFallbackImage(`${city}文化广场`)],
      },
      {
        id: 'mock_003',
        name: `${city}历史街区`,
        type: '旅游景点',
        address: `${city}老城区`,
        location: { lat: 39.8942, lng: 116.3974 },
        rating: 4.4,
        price: 30,
        tags: ['历史', '古迹'],
        photos: [getFallbackImage(`${city}历史街区`)],
      },
      {
        id: 'mock_004',
        name: `${city}自然风光区`,
        type: '旅游景点',
        address: `${city}郊区`,
        location: { lat: 39.8842, lng: 116.4274 },
        rating: 4.6,
        price: 40,
        tags: ['自然', '风景'],
        photos: [getFallbackImage(`${city}自然风光区`)],
      },
      {
        id: 'mock_005',
        name: `${city}博物馆`,
        type: '旅游景点',
        address: `${city}文化中心`,
        location: { lat: 39.9242, lng: 116.3874 },
        rating: 4.5,
        price: 20,
        tags: ['文化', '教育'],
        photos: [getFallbackImage(`${city}博物馆`)],
      },
      {
        id: 'mock_006',
        name: `${city}商业街`,
        type: '旅游景点',
        address: `${city}市中心`,
        location: { lat: 39.9100, lng: 116.4050 },
        rating: 4.4,
        price: 0,
        tags: ['购物', '美食'],
        photos: [getFallbackImage(`${city}商业街`)],
      },
    ];

    return {
      status: 1,
      info: 'OK (Mock Data)',
      count: pois.length,
      pois,
    };
  }

  private mockPOIDetail(id: string): POIDetail {
    const photoMap: Record<string, string[]> = {
      'mock_bj_001': [
        'https://picsum.photos/seed/tiananmen1/800/600',
        'https://picsum.photos/seed/tiananmen2/800/600',
        'https://picsum.photos/seed/tiananmen3/800/600',
      ],
      'mock_bj_007': [
        'https://picsum.photos/seed/tiananmengate/800/600',
        'https://picsum.photos/seed/tiananmengate2/800/600',
      ],
      'mock_bj_002': [
        'https://picsum.photos/seed/forbidden1/800/600',
        'https://picsum.photos/seed/forbidden2/800/600',
        'https://picsum.photos/seed/forbidden3/800/600',
      ],
      'mock_bj_003': [
        'https://picsum.photos/seed/temple1/800/600',
        'https://picsum.photos/seed/temple2/800/600',
      ],
      'mock_bj_004': [
        'https://picsum.photos/seed/qianmen1/800/600',
        'https://picsum.photos/seed/qianmen2/800/600',
      ],
      'mock_bj_005': [
        'https://picsum.photos/seed/museum1/800/600',
        'https://picsum.photos/seed/museum2/800/600',
      ],
      'mock_bj_006': [
        'https://picsum.photos/seed/summerpalace1/800/600',
        'https://picsum.photos/seed/summerpalace2/800/600',
      ],
      'mock_sh_001': [
        'https://picsum.photos/seed/bund1/800/600',
        'https://picsum.photos/seed/bund2/800/600',
      ],
      'mock_sh_002': [
        'https://picsum.photos/seed/disney1/800/600',
        'https://picsum.photos/seed/disney2/800/600',
      ],
      'mock_sh_003': [
        'https://picsum.photos/seed/orientalpearl1/800/600',
        'https://picsum.photos/seed/orientalpearl2/800/600',
      ],
      'mock_sh_004': [
        'https://picsum.photos/seed/yuyuan1/800/600',
        'https://picsum.photos/seed/yuyuan2/800/600',
      ],
      'mock_sh_005': [
        'https://picsum.photos/seed/nanjing1/800/600',
        'https://picsum.photos/seed/nanjing2/800/600',
      ],
      'mock_sh_006': [
        'https://picsum.photos/seed/science1/800/600',
        'https://picsum.photos/seed/science2/800/600',
      ],
      'mock_hz_001': [
        'https://picsum.photos/seed/westlake1/800/600',
        'https://picsum.photos/seed/westlake2/800/600',
      ],
      'mock_hz_002': [
        'https://picsum.photos/seed/lingyin1/800/600',
        'https://picsum.photos/seed/lingyin2/800/600',
      ],
      'mock_hz_003': [
        'https://picsum.photos/seed/leifeng1/800/600',
        'https://picsum.photos/seed/leifeng2/800/600',
      ],
      'mock_hz_004': [
        'https://picsum.photos/seed/qiandao1/800/600',
        'https://picsum.photos/seed/qiandao2/800/600',
      ],
      'mock_hz_005': [
        'https://picsum.photos/seed/songcheng1/800/600',
        'https://picsum.photos/seed/songcheng2/800/600',
      ],
      'mock_hz_006': [
        'https://picsum.photos/seed/xixi1/800/600',
        'https://picsum.photos/seed/xixi2/800/600',
      ],
    };

    const nameMap: Record<string, string> = {
      'mock_bj_001': '天安门广场',
      'mock_bj_007': '天安门',
      'mock_bj_002': '故宫博物院',
      'mock_bj_003': '天坛公园',
      'mock_bj_004': '前门大街',
      'mock_bj_005': '中国国家博物馆',
      'mock_bj_006': '颐和园',
      'mock_sh_001': '外滩',
      'mock_sh_002': '上海迪士尼乐园',
      'mock_sh_003': '东方明珠塔',
      'mock_sh_004': '豫园',
      'mock_sh_005': '南京路步行街',
      'mock_sh_006': '上海科技馆',
      'mock_hz_001': '西湖',
      'mock_hz_002': '灵隐寺',
      'mock_hz_003': '雷峰塔',
      'mock_hz_004': '千岛湖',
      'mock_hz_005': '宋城',
      'mock_hz_006': '西溪湿地',
    };

    const addressMap: Record<string, string> = {
      'mock_bj_001': '东长安街',
      'mock_bj_007': '长安街北侧',
      'mock_bj_002': '景山前街4号',
      'mock_bj_003': '天坛东里甲1号',
      'mock_bj_004': '小江胡同1号',
      'mock_bj_005': '东长安街16号',
      'mock_bj_006': '新建宫门路19号',
      'mock_sh_001': '中山东一路',
      'mock_sh_002': '申迪西路753号',
      'mock_sh_003': '世纪大道1号',
      'mock_sh_004': '安仁街132号',
      'mock_sh_005': '南京东路',
      'mock_sh_006': '世纪大道2000号',
      'mock_hz_001': '西湖风景区',
      'mock_hz_002': '法云弄1号',
      'mock_hz_003': '南山路15号',
      'mock_hz_004': '淳安县千岛湖镇',
      'mock_hz_005': '之江路148号',
      'mock_hz_006': '天目山路518号',
    };

    const priceMap: Record<string, number> = {
      'mock_bj_001': 0,
      'mock_bj_007': 0,
      'mock_bj_002': 60,
      'mock_bj_003': 15,
      'mock_bj_004': 0,
      'mock_bj_005': 0,
      'mock_bj_006': 30,
      'mock_sh_001': 0,
      'mock_sh_002': 599,
      'mock_sh_003': 199,
      'mock_sh_004': 40,
      'mock_sh_005': 0,
      'mock_sh_006': 60,
      'mock_hz_001': 0,
      'mock_hz_002': 75,
      'mock_hz_003': 40,
      'mock_hz_004': 150,
      'mock_hz_005': 320,
      'mock_hz_006': 80,
    };

    const ratingMap: Record<string, number> = {
      'mock_bj_001': 4.9,
      'mock_bj_007': 4.9,
      'mock_bj_002': 4.9,
      'mock_bj_003': 4.9,
      'mock_bj_004': 4.8,
      'mock_bj_005': 4.9,
      'mock_bj_006': 4.9,
      'mock_sh_001': 4.9,
      'mock_sh_002': 4.8,
      'mock_sh_003': 4.7,
      'mock_sh_004': 4.8,
      'mock_sh_005': 4.7,
      'mock_sh_006': 4.8,
      'mock_hz_001': 4.9,
      'mock_hz_002': 4.8,
      'mock_hz_003': 4.7,
      'mock_hz_004': 4.8,
      'mock_hz_005': 4.7,
      'mock_hz_006': 4.7,
    };

    const defaultPhotos = [
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&h=600&fit=crop',
    ];

    const name = nameMap[id] || this.generateDefaultName(id);

    return {
      id,
      name,
      type: '旅游景点',
      address: addressMap[id] || '详细地址',
      location: { lat: 39.9042, lng: 116.4074 },
      rating: ratingMap[id] || 4.5,
      price: priceMap[id] || 0,
      tel: '010-12345678',
      photos: photoMap[id] || defaultPhotos,
      website: '',
      opening_hours: '09:00-18:00',
      description: `${name}是一处著名的旅游胜地，吸引着众多游客前来观光游览。这里风景优美，历史悠久，是了解当地文化和历史的绝佳去处。`,
      tags: ['热门', '必游', '推荐'],
      indoor_map: true,
      group_buy: false,
      discount: true,
    };
  }

  private generateDefaultName(id: string): string {
    if (id.startsWith('B')) {
      const famousPOIs: Record<string, string> = {
        'B000A83C1S': '天安门广场',
        'B000A83C1T': '故宫博物院',
        'B000A83C1U': '天坛公园',
        'B000A83C1V': '颐和园',
        'B000A83C1W': '八达岭长城',
        'B000A83C2A': '外滩',
        'B000A83C2B': '东方明珠塔',
        'B000A83C2C': '豫园',
        'B000A83C3A': '西湖',
        'B000A83C3B': '灵隐寺',
        'B000A83C3C': '雷峰塔',
      };
      return famousPOIs[id] || `景点${id.slice(-4)}`;
    }
    if (id.startsWith('mock_')) {
      const city = id.split('_')[1].toUpperCase();
      const cityMap: Record<string, string> = {
        'BJ': '北京',
        'SH': '上海',
        'HZ': '杭州',
        'GZ': '广州',
        'CD': '成都',
        'SZ': '深圳',
      };
      const cityName = cityMap[city] || city;
      return `${cityName}景点`;
    }
    return `景点${id.slice(-4)}`;
  }
}

export function createPOIService(): POIService {
  return new POIService();
}

export const poiService = createPOIService();
