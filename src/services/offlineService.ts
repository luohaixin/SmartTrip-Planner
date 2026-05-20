// Network status and offline cache management service

export interface NetworkStatus {
  isOnline: boolean;
  type: string | null;
  effectiveType: string | null;
  downlink: number | null;
  rtt: number | null;
  lastChangedAt: Date;
}

export interface OfflineCacheItem {
  id: string;
  type: 'poi' | 'weather' | 'route' | 'geocode';
  data: unknown;
  cachedAt: Date;
  expiresAt: Date;
}

class OfflineService {
  private static instance: OfflineService;
  private _isOnline: boolean = navigator.onLine;
  private _status: NetworkStatus;
  private listeners: Set<(status: NetworkStatus) => void> = new Set();
  private memoryCache: Map<string, OfflineCacheItem> = new Map();

  private constructor() {
    this._status = {
      isOnline: navigator.onLine,
      type: null,
      effectiveType: null,
      downlink: null,
      rtt: null,
      lastChangedAt: new Date(),
    };

    this.setupEventListeners();
    this.updateNetworkInfo();
  }

  static getInstance(): OfflineService {
    if (!OfflineService.instance) {
      OfflineService.instance = new OfflineService();
    }
    return OfflineService.instance;
  }

  private setupEventListeners(): void {
    window.addEventListener('online', () => this.handleOnlineChange(true));
    window.addEventListener('offline', () => this.handleOnlineChange(false));

    if ('connection' in navigator) {
      (navigator as any).connection?.addEventListener('change', () => {
        this.updateNetworkInfo();
      });
    }
  }

  private handleOnlineChange(isOnline: boolean): void {
    this._isOnline = isOnline;
    this._status = {
      ...this._status,
      isOnline,
      lastChangedAt: new Date(),
    };
    this.updateNetworkInfo();
    this.notifyListeners();

    console.log(`[OfflineService] Network status changed: ${isOnline ? 'online' : 'offline'}`);
  }

  private updateNetworkInfo(): void {
    const connection = (navigator as any).connection;
    if (connection) {
      this._status = {
        ...this._status,
        type: connection.type || null,
        effectiveType: connection.effectiveType || null,
        downlink: connection.downlink || null,
        rtt: connection.rtt || null,
      };
    }
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this._status));
  }

  subscribe(listener: (status: NetworkStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get isOnline(): boolean {
    return this._isOnline;
  }

  get status(): NetworkStatus {
    return { ...this._status };
  }

  async checkConnectivity(): Promise<boolean> {
    if (!navigator.onLine) {
      return false;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      await fetch('https://www.google.com/generate_204', {
        method: 'HEAD',
        mode: 'no-cors',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      return true;
    } catch {
      return false;
    }
  }

  cacheData<T>(id: string, type: OfflineCacheItem['type'], data: T, ttlMinutes: number = 60): void {
    const now = new Date();
    const cacheItem: OfflineCacheItem = {
      id,
      type,
      data,
      cachedAt: now,
      expiresAt: new Date(now.getTime() + ttlMinutes * 60 * 1000),
    };

    this.memoryCache.set(id, cacheItem);
    console.log(`[OfflineService] Cached ${type} data: ${id}`);
  }

  getCachedData<T>(id: string): T | null {
    const item = this.memoryCache.get(id);
    if (!item) return null;

    if (new Date() > item.expiresAt) {
      this.memoryCache.delete(id);
      return null;
    }

    return item.data as T;
  }

  clearExpiredCache(): void {
    const now = new Date();
    for (const [id, item] of this.memoryCache.entries()) {
      if (now > item.expiresAt) {
        this.memoryCache.delete(id);
      }
    }
  }

  getAllCachedItems(): OfflineCacheItem[] {
    return Array.from(this.memoryCache.values());
  }

  clearCache(type?: OfflineCacheItem['type']): void {
    if (type) {
      for (const [id, item] of this.memoryCache.entries()) {
        if (item.type === type) {
          this.memoryCache.delete(id);
        }
      }
    } else {
      this.memoryCache.clear();
    }
  }

  getCacheStats(): {
    totalItems: number;
    byType: Record<string, number>;
    oldestCache: Date | null;
    newestCache: Date | null;
  } {
    const items = this.getAllCachedItems();
    const byType: Record<string, number> = {};

    let oldestCache: Date | null = null;
    let newestCache: Date | null = null;

    items.forEach((item) => {
      byType[item.type] = (byType[item.type] || 0) + 1;

      if (!oldestCache || item.cachedAt < oldestCache) {
        oldestCache = item.cachedAt;
      }
      if (!newestCache || item.cachedAt > newestCache) {
        newestCache = item.cachedAt;
      }
    });

    return {
      totalItems: items.length,
      byType,
      oldestCache,
      newestCache,
    };
  }
}

export const offlineService = OfflineService.getInstance();

export function useNetworkStatus(): NetworkStatus {
  return offlineService.status;
}

export function isNetworkAvailable(): boolean {
  return offlineService.isOnline;
}
