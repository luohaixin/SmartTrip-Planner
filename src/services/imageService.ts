// 景点图片服务 - 处理图片URL生成、加载和错误处理
// 优先使用高德地图API获取图片，移除对本地映射表的依赖

import { 
  getFallbackImage, 
  getCachedAttractionImages,
  preloadImage as amapPreloadImage,
  handleImageLoadError as amapHandleImageLoadError
} from './amapImageService';

export interface ImageLoadOptions {
  width?: number;
  height?: number;
  fallbackText?: string;
}

export { getFallbackImage };

export function getAttractionImage(name: string, type?: string): string {
  return getAttractionImages(name, type, 1)[0];
}

function isValidUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export function extractImagesFromPOI(poi: any): string[] {
  const images: string[] = [];

  if (!poi) return images;

  if (poi.photos && Array.isArray(poi.photos)) {
    for (const photo of poi.photos) {
      if (typeof photo === 'string' && isValidUrl(photo)) {
        images.push(photo);
      } else if (photo && typeof photo === 'object') {
        const url = photo.originurl || photo.url || photo.smallurl || photo.path;
        if (url && isValidUrl(url)) {
          images.push(url);
        }
      }
    }
  }

  if (poi.photo) {
    if (typeof poi.photo === 'string' && isValidUrl(poi.photo)) {
      images.push(poi.photo);
    } else if (Array.isArray(poi.photo)) {
      for (const p of poi.photo) {
        if (typeof p === 'string' && isValidUrl(p)) {
          images.push(p);
        } else if (p && typeof p === 'object') {
          const url = p.originurl || p.url;
          if (url && isValidUrl(url)) {
            images.push(url);
          }
        }
      }
    }
  }

  if (poi.image && typeof poi.image === 'string' && isValidUrl(poi.image)) {
    images.push(poi.image);
  }

  if (poi.biz_ext?.photos && Array.isArray(poi.biz_ext.photos)) {
    for (const photo of poi.biz_ext.photos) {
      if (typeof photo === 'string' && isValidUrl(photo)) {
        images.push(photo);
      } else if (photo && typeof photo === 'object') {
        const url = photo.url || photo.originurl;
        if (url && isValidUrl(url)) {
          images.push(url);
        }
      }
    }
  }

  if (poi.pictures && Array.isArray(poi.pictures)) {
    for (const pic of poi.pictures) {
      if (typeof pic === 'string' && isValidUrl(pic)) {
        images.push(pic);
      } else if (pic && typeof pic === 'object') {
        const url = pic.url || pic.src || pic.imageUrl;
        if (url && isValidUrl(url)) {
          images.push(url);
        }
      }
    }
  }

  return images;
}

const DEFAULT_IMAGE_PATTERNS = [
  'picsum.photos',
  'placeholder',
  'example.com',
  'sample.jpg',
  'default.jpg',
];

function isDefaultImage(url: string): boolean {
  if (!url) return true;
  const lowerUrl = url.toLowerCase();
  return DEFAULT_IMAGE_PATTERNS.some((pattern) => lowerUrl.includes(pattern.toLowerCase()));
}

function isUnsplashImage(url: string): boolean {
  if (!url) return false;
  return url.includes('unsplash.com');
}

export function getPOIImageUrlsSync(poi: any, fallbackCount: number = 3): string[] {
  if (!poi) return [];

  const name = poi.name || poi.title || '景点';
  const id = poi.id || poi.poiId || '';

  console.log(`[ImageService] Getting images for "${name}" (id: "${id}")`);

  const extractedImages = extractImagesFromPOI(poi);
  
  if (extractedImages.length > 0) {
    console.log(`[ImageService] Found ${extractedImages.length} images from POI data`);
    
    const validExtractedImages = extractedImages.filter((url) => {
      if (isDefaultImage(url) && !isUnsplashImage(url)) {
        console.log(`[ImageService] Skipping placeholder image: ${url}`);
        return false;
      }
      return true;
    });

    if (validExtractedImages.length > 0) {
      console.log(`[ImageService] Using ${validExtractedImages.length} valid images for: ${name}`);
      return validExtractedImages.slice(0, fallbackCount);
    } else {
      console.log(`[ImageService] All extracted images are placeholders, using cached or fallback`);
    }
  }

  if (id) {
    const cachedImages = getCachedAttractionImages(id, name, fallbackCount);
    if (cachedImages.length > 0) {
      return cachedImages;
    }
  }

  console.log(`[ImageService] No matching images found for: ${name}, using default images`);
  const fallbackImages: string[] = [];
  for (let i = 0; i < fallbackCount; i++) {
    fallbackImages.push(getFallbackImage(name));
  }
  return fallbackImages;
}

export function getAttractionImages(name: string, _type?: string, count: number = 3): string[] {
  console.log(`[ImageService] getAttractionImages called for: ${name}`);
  
  const cacheKey = `name_${name}`;
  return getCachedAttractionImages(cacheKey, name, count);
}

export async function getPOIImageUrls(poi: any, fallbackCount: number = 3): Promise<string[]> {
  return getPOIImageUrlsSync(poi, fallbackCount);
}

export function handleImageError(
  event: React.SyntheticEvent<HTMLImageElement>,
  fallbackUrl?: string
): void {
  const img = event.target as HTMLImageElement;

  if (img.dataset.errorHandled === 'true') return;
  img.dataset.errorHandled = 'true';

  console.warn('[ImageService] Image failed to load:', img.src);

  if (fallbackUrl) {
    img.src = fallbackUrl;
  } else {
    const alt = img.alt || '景点';
    img.src = getFallbackImage(alt);
  }
}

export function preloadImage(url: string): Promise<boolean> {
  return amapPreloadImage(url);
}

export async function preloadImages(urls: string[]): Promise<void> {
  const promises = urls.map((url) => preloadImage(url));
  await Promise.all(promises);
}

export function enrichPOIWithImages(poi: any): any {
  if (!poi) return poi;

  const images = getPOIImageUrlsSync(poi, 3);
  
  return {
    ...poi,
    images,
    image: images[0] || undefined,
    photo: images[0] || undefined,
  };
}

export function enrichPOIsWithImages(pois: any[]): any[] {
  if (!Array.isArray(pois)) return [];
  
  return pois.map((poi) => enrichPOIWithImages(poi));
}

export function handleImageLoadError(
  event: React.SyntheticEvent<HTMLImageElement>,
  fallbackImages: string[],
  currentIndex: number = 0
): void {
  amapHandleImageLoadError(event, fallbackImages, currentIndex);
}