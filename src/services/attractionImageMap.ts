// 景点图片映射表 - 已废弃，保留此文件仅为兼容性
// 当前系统已改为使用高德地图API直接获取景点图片

export interface AttractionImageInfo {
  name: string;
  images: string[];
  description?: string;
}

export const ATTRACTION_IMAGE_MAP: Record<string, AttractionImageInfo> = {};

export function getAttractionImages(name: string, _type?: string, count: number = 3): string[] {
  console.warn('[AttractionImageMap] getAttractionImages is deprecated, use amapImageService instead');
  const fallbackImages: string[] = [];
  for (let i = 0; i < count; i++) {
    fallbackImages.push(getFallbackImage(name));
  }
  return fallbackImages;
}

export function getFallbackImage(name: string): string {
  const colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe'];
  const color1 = colors[name.length % colors.length];
  const color2 = colors[(name.length + 1) % colors.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:${color1}"/>
        <stop offset="100%" style="stop-color:${color2}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="600" fill="url(#g)"/>
    <text x="400" y="300" font-family="Arial, sans-serif" font-size="48" fill="white" text-anchor="middle" dominant-baseline="middle">${name}</text>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function getTypeImages(type: string, count: number = 3): string[] {
  console.warn('[AttractionImageMap] getTypeImages is deprecated, use amapImageService instead');
  const fallbackImages: string[] = [];
  for (let i = 0; i < count; i++) {
    fallbackImages.push(getFallbackImage(type));
  }
  return fallbackImages;
}