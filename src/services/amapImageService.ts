import { httpFetch } from '../lib/httpClient';
// 高德地图API图片服务 - 优先从高德API获取景点图片
// 建立景点唯一标识与图片资源的精准映射关系

import { getMapConfig } from '../lib/tauriStore';
import { normalizeImageUrl, normalizeImageUrls } from './imageUrl';

export interface AmapImageResult {
  url: string;
  title?: string;
  source?: string;
}

export interface AttractionImageMapping {
  poiId: string;
  name: string;
  images: string[];
  lastUpdated: number;
  source: 'amap_api' | 'local_cache' | 'fallback';
}

// 景点图片缓存 - 使用POI ID作为唯一标识
const imageCache = new Map<string, AttractionImageMapping>();

// 缓存过期时间：7天
const MAX_CACHE_AGE = 7 * 24 * 60 * 60 * 1000;

// 高德地图API配置
const AMAP_CONFIG = {
  baseUrl: 'https://restapi.amap.com/v3',
  photoUrl: 'https://restapi.amap.com/v3/place/detail',
};

/**
 * 验证图片URL是否有效
 */
function isValidImageUrl(url: string): boolean {
  return Boolean(normalizeImageUrl(url));
}

/**
 * 生成SVG占位图
 */
function generateFallbackSVG(altText: string): string {
  const colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe'];
  const color1 = colors[altText.length % colors.length];
  const color2 = colors[(altText.length + 1) % colors.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:${color1}"/>
        <stop offset="100%" style="stop-color:${color2}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="600" fill="url(#g)"/>
    <text x="400" y="300" font-family="Arial, sans-serif" font-size="48" fill="white" text-anchor="middle" dominant-baseline="middle">${altText}</text>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * 获取默认占位图片
 */
export function getFallbackImage(name: string): string {
  return generateFallbackSVG(name);
}

/**
 * 从高德地图API获取景点图片
 * @param poiId 景点POI ID
 * @param name 景点名称
 * @returns 图片URL数组
 */
export async function fetchImagesFromAmapAPI(
  poiId: string,
  name: string
): Promise<string[]> {
  try {
    const config = await getMapConfig();
    if (!config?.amapKey) {
      console.warn('[AmapImageService] No API key available');
      return [];
    }

    const params = new URLSearchParams({
      key: config.amapKey,
      id: poiId,
      extensions: 'all',
      output: 'json',
    });

    console.log(`[AmapImageService] Fetching images for ${name} (${poiId})`);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await httpFetch(`${AMAP_CONFIG.photoUrl}?${params}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[AmapImageService] HTTP error! status: ${response.status}, body: ${errorText}`);
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.status !== '1' || !data.pois || data.pois.length === 0) {
      console.warn(`[AmapImageService] No POI data found for ${name}, status: ${data.status}, info: ${data.info}`);
      return [];
    }

    const poi = data.pois[0];
    const images: string[] = [];

    // 提取高德地图API返回的图片
    // 1. 处理 photos 数组（主要图片来源）
    if (poi.photos && Array.isArray(poi.photos)) {
      for (const photo of poi.photos) {
        if (typeof photo === 'string') {
          const url = normalizeImageUrl(photo);
          if (url) images.push(url);
        } else if (photo && typeof photo === 'object') {
          const url = photo.originurl || photo.url || photo.smallurl;
          const normalizedUrl = normalizeImageUrl(url);
          if (normalizedUrl) images.push(normalizedUrl);
        }
      }
    }

    // 2. 处理 photo 字段（单数形式）
    if (poi.photo) {
      if (typeof poi.photo === 'string') {
        const url = normalizeImageUrl(poi.photo);
        if (url) images.push(url);
      } else if (Array.isArray(poi.photo)) {
        for (const p of poi.photo) {
          if (typeof p === 'string') {
            const url = normalizeImageUrl(p);
            if (url) images.push(url);
          } else if (p && typeof p === 'object') {
            const url = p.originurl || p.url;
            const normalizedUrl = normalizeImageUrl(url);
            if (normalizedUrl) images.push(normalizedUrl);
          }
        }
      }
    }

    // 3. 处理 biz_ext.photos
    if (poi.biz_ext?.photos && Array.isArray(poi.biz_ext.photos)) {
      for (const photo of poi.biz_ext.photos) {
        if (typeof photo === 'string') {
          const url = normalizeImageUrl(photo);
          if (url) images.push(url);
        } else if (photo && typeof photo === 'object') {
          const url = photo.originurl || photo.url;
          const normalizedUrl = normalizeImageUrl(url);
          if (normalizedUrl) images.push(normalizedUrl);
        }
      }
    }

    // 去重并过滤无效URL
    const validImages = normalizeImageUrls(images).filter(isValidImageUrl);

    console.log(`[AmapImageService] Found ${validImages.length} images for ${name}`);

    // 缓存结果
    if (validImages.length > 0) {
      imageCache.set(poiId, {
        poiId,
        name,
        images: validImages,
        lastUpdated: Date.now(),
        source: 'amap_api',
      });
    }

    return validImages;
  } catch (error) {
    console.error(`[AmapImageService] Error fetching images for ${name}:`, error);
    return [];
  }
}

/**
 * 获取景点图片 - 优先从高德API获取
 * @param poiId 景点POI ID
 * @param name 景点名称
 * @param type 景点类型（可选，用于备选）
 * @param count 需要获取的图片数量
 * @returns 图片URL数组
 */
export async function getAttractionImagesById(
  poiId: string,
  name: string,
  _type?: string,
  count: number = 3
): Promise<string[]> {
  // 1. 首先检查内存缓存
  const cached = imageCache.get(poiId);
  if (cached) {
    const cacheAge = Date.now() - cached.lastUpdated;

    if (cacheAge < MAX_CACHE_AGE) {
      console.log(`[AmapImageService] Using cached images for ${name}`);
      return cached.images.slice(0, count);
    } else {
      console.log(`[AmapImageService] Cache expired for ${name}, fetching new data`);
      imageCache.delete(poiId);
    }
  }

  // 2. 尝试从高德API获取图片
  const apiImages = await fetchImagesFromAmapAPI(poiId, name);
  if (apiImages.length > 0) {
    return apiImages.slice(0, count);
  }

  // 3. 如果API获取失败，生成SVG占位图作为备选
  console.log(`[AmapImageService] API fetch failed, generating fallback images for ${name}`);
  const fallbackImages: string[] = [];
  for (let i = 0; i < count; i++) {
    fallbackImages.push(generateFallbackSVG(name));
  }

  // 缓存备选结果
  imageCache.set(poiId, {
    poiId,
    name,
    images: fallbackImages,
    lastUpdated: Date.now(),
    source: 'fallback',
  });

  return fallbackImages;
}

/**
 * 获取景点图片（仅名称模式，无POI ID）
 * @param name 景点名称
 * @param count 需要获取的图片数量
 * @returns 图片URL数组
 */
export async function getAttractionImagesByName(
  name: string,
  count: number = 3
): Promise<string[]> {
  // 使用名称的哈希作为缓存键
  const cacheKey = `name_${name}`;
  const cached = imageCache.get(cacheKey);

  if (cached && Date.now() - cached.lastUpdated < MAX_CACHE_AGE) {
    return normalizeImageUrls(cached.images).slice(0, count);
  }

  // 没有POI ID时，生成SVG占位图
  const fallbackImages: string[] = [];
  for (let i = 0; i < count; i++) {
    fallbackImages.push(generateFallbackSVG(name));
  }

  imageCache.set(cacheKey, {
    poiId: cacheKey,
    name,
    images: fallbackImages,
    lastUpdated: Date.now(),
    source: 'fallback',
  });

  return fallbackImages;
}

/**
 * 批量获取景点图片
 * @param pois 景点列表
 * @returns 景点ID到图片数组的映射
 */
export async function batchGetAttractionImages(
  pois: Array<{ id: string; name: string; type?: string }>
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();

  // 使用Promise.all并行获取所有景点图片
  const promises = pois.map(async (poi) => {
    const images = await getAttractionImagesById(poi.id, poi.name, poi.type, 3);
    result.set(poi.id, images);
  });

  await Promise.all(promises);
  return result;
}

/**
 * 同步获取缓存的景点图片（用于兼容旧代码）
 * @param poiId 景点POI ID
 * @param name 景点名称
 * @param count 需要获取的图片数量
 * @returns 图片URL数组（仅返回已缓存的数据）
 */
export function getCachedAttractionImages(
  poiId: string,
  name: string,
  count: number = 3
): string[] {
  const cached = imageCache.get(poiId);
  if (cached && Date.now() - cached.lastUpdated < MAX_CACHE_AGE) {
    return normalizeImageUrls(cached.images).slice(0, count);
  }

  // 返回默认占位图
  const fallbackImages: string[] = [];
  for (let i = 0; i < count; i++) {
    fallbackImages.push(generateFallbackSVG(name));
  }
  return fallbackImages;
}

/**
 * 清除图片缓存
 */
export function clearImageCache(): void {
  imageCache.clear();
  console.log('[AmapImageService] Image cache cleared');
}

/**
 * 获取缓存统计信息
 */
export function getCacheStats(): {
  size: number;
  entries: Array<{ poiId: string; name: string; imageCount: number; source: string }>;
} {
  const entries = Array.from(imageCache.entries()).map(([poiId, mapping]) => ({
    poiId,
    name: mapping.name,
    imageCount: mapping.images.length,
    source: mapping.source,
  }));

  return {
    size: imageCache.size,
    entries,
  };
}

/**
 * 预加载图片
 */
export function preloadImage(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!url || !isValidImageUrl(url)) {
      resolve(false);
      return;
    }

    const normalizedUrl = normalizeImageUrl(url);
    if (!normalizedUrl) {
      resolve(false);
      return;
    }

    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = normalizedUrl;
  });
}

/**
 * 处理图片加载错误
 */
export function handleImageLoadError(
  event: React.SyntheticEvent<HTMLImageElement>,
  fallbackImages: string[],
  currentIndex: number = 0
): void {
  const img = event.target as HTMLImageElement;

  // 防止无限循环
  if (img.dataset.errorHandled === 'true') return;

  // 尝试使用备选图片
  if (currentIndex < fallbackImages.length - 1) {
    const nextImage = normalizeImageUrl(fallbackImages[currentIndex + 1]);
    if (nextImage) {
      img.src = nextImage;
      return;
    }
  }

  // 所有备选图片都失败，使用默认占位图
  img.dataset.errorHandled = 'true';
  const alt = img.alt || '景点';
  img.src = generateFallbackSVG(alt);
}
