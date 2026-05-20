// React Hook for fetching attraction images with Amap API priority
import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  getAttractionImagesById, 
  getAttractionImagesByName,
  preloadImage,
  getFallbackImage 
} from '../services/amapImageService';

interface UseAttractionImagesOptions {
  count?: number;
  preload?: boolean;
}

interface UseAttractionImagesResult {
  images: string[];
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
}

/**
 * React Hook for fetching attraction images
 * Prioritizes Amap API images, with fallback to SVG placeholder
 *
 * @param poiId - The POI ID of the attraction
 * @param name - The name of the attraction
 * @param type - The type of the attraction (optional)
 * @param options - Configuration options
 * @returns Object containing images, loading state, error, and refetch function
 */
export function useAttractionImages(
  poiId: string | undefined,
  name: string,
  type?: string,
  options: UseAttractionImagesOptions = {}
): UseAttractionImagesResult {
  const { count = 3, preload = false } = options;

  const [images, setImages] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  // Use ref to track if component is mounted
  const isMounted = useRef(true);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  const fetchImages = useCallback(async () => {
    if (!name) {
      setImages([]);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      let fetchedImages: string[];

      // 如果有POI ID，优先使用高德API获取
      if (poiId) {
        fetchedImages = await getAttractionImagesById(poiId, name, type, count);
      } else {
        // 没有POI ID，使用名称获取（会生成SVG占位图）
        fetchedImages = await getAttractionImagesByName(name, count);
      }

      if (isMounted.current) {
        setImages(fetchedImages);

        // Preload images if requested
        if (preload && fetchedImages.length > 0) {
          fetchedImages.forEach((url: string) => {
            preloadImage(url).catch((err) => {
              console.warn(`[useAttractionImages] Failed to preload image: ${url}`, err);
            });
          });
        }
      }
    } catch (err) {
      console.error('[useAttractionImages] Error fetching images:', err);
      if (isMounted.current) {
        setError(err instanceof Error ? err : new Error('Failed to fetch images'));
        // 设置备用图片
        const fallbackImages: string[] = [];
        for (let i = 0; i < count; i++) {
          fallbackImages.push(getFallbackImage(name));
        }
        setImages(fallbackImages);
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
      }
    }
  }, [poiId, name, type, count, preload]);

  useEffect(() => {
    fetchImages();
  }, [fetchImages]);

  const refetch = useCallback(() => {
    fetchImages();
  }, [fetchImages]);

  return {
    images,
    isLoading,
    error,
    refetch,
  };
}

/**
 * Hook for fetching images for multiple attractions at once
 *
 * @param pois - Array of POI objects with id, name, and optional type
 * @param options - Configuration options
 * @returns Object containing images map, loading state, and error
 */
export function useBatchAttractionImages(
  pois: Array<{ id: string; name: string; type?: string }>,
  options: UseAttractionImagesOptions = {}
): {
  imagesMap: Map<string, string[]>;
  isLoading: boolean;
  error: Error | null;
} {
  const { count = 3 } = options;

  const [imagesMap, setImagesMap] = useState<Map<string, string[]>>(new Map());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  const isMounted = useRef(true);

  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!pois || pois.length === 0) {
      setImagesMap(new Map());
      return;
    }

    const fetchBatchImages = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const { batchGetAttractionImages } = await import('../services/amapImageService');
        const results = await batchGetAttractionImages(
          pois.map((poi) => ({ ...poi, type: poi.type }))
        );

        if (isMounted.current) {
          setImagesMap(results);
        }
      } catch (err) {
        console.error('[useBatchAttractionImages] Error fetching images:', err);
        if (isMounted.current) {
          setError(err instanceof Error ? err : new Error('Failed to fetch images'));
        }
      } finally {
        if (isMounted.current) {
          setIsLoading(false);
        }
      }
    };

    fetchBatchImages();
  }, [pois, count]);

  return {
    imagesMap,
    isLoading,
    error,
  };
}

export default useAttractionImages;