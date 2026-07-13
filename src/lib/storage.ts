// 统一的存储接口，使用 localStorage 作为可靠存储

import { isSensitiveKey, secureStore, secureRetrieve } from './crypto';

const STORAGE_KEY_PREFIX = 'smarttrip_';

// 简单的 localStorage 存储实现
class LocalStorageBackend {
  async get(key: string): Promise<string | null> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PREFIX + key);
      if (raw === null) return null;
      if (isSensitiveKey(key)) {
        return secureRetrieve(raw);
      }
      return raw;
    } catch {
      return null;
    }
  }

  async set(key: string, value: string): Promise<void> {
    try {
      const storedValue = isSensitiveKey(key)
        ? await secureStore(value)
        : value;
      localStorage.setItem(STORAGE_KEY_PREFIX + key, storedValue);
    } catch (e) {
      console.error('localStorage set failed:', e);
    }
  }

  async remove(key: string): Promise<void> {
    try {
      localStorage.removeItem(STORAGE_KEY_PREFIX + key);
    } catch {}
  }

  async getAll(): Promise<Record<string, string>> {
    const result: Record<string, string> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(STORAGE_KEY_PREFIX)) {
          const value = localStorage.getItem(key);
          if (value !== null) {
            result[key.slice(STORAGE_KEY_PREFIX.length)] = value;
          }
        }
      }
    } catch {}
    return result;
  }
}

// 全局存储后端实例
let storageBackend: LocalStorageBackend | null = null;

function getStorage(): LocalStorageBackend {
  if (!storageBackend) {
    storageBackend = new LocalStorageBackend();
  }
  return storageBackend;
}

// 导出统一的存储 API
export const storage = {
  async get(key: string): Promise<string | null> {
    return getStorage().get(key);
  },

  async set(key: string, value: string): Promise<void> {
    return getStorage().set(key, value);
  },

  async remove(key: string): Promise<void> {
    return getStorage().remove(key);
  },

  async getAll(): Promise<Record<string, string>> {
    return getStorage().getAll();
  },

  // 用于 API 配置的专用方法
  async getLLMConfig(): Promise<{ apiKey: string; model: string; baseUrl: string }> {
    const apiKey = (await this.get('llm_api_key')) || '';
    const model = (await this.get('llm_model')) || 'deepseek-v4-flash';
    const baseUrl = (await this.get('llm_base_url')) || 'https://api.deepseek.com';
    return { apiKey, model, baseUrl };
  },

  async setLLMConfig(config: { apiKey?: string; model?: string; baseUrl?: string }): Promise<void> {
    if (config.apiKey !== undefined) await this.set('llm_api_key', config.apiKey);
    if (config.model !== undefined) await this.set('llm_model', config.model);
    if (config.baseUrl !== undefined) await this.set('llm_base_url', config.baseUrl);
  },

  // 用于高德地图配置的专用方法
  async getMapConfig(): Promise<{ amapKey: string; amapJsKey: string; amapSecurityJsCode: string }> {
    const amapKey = (await this.get('amap_key')) || '';
    const amapJsKey = (await this.get('amap_js_key')) || '';
    const amapSecurityJsCode = (await this.get('amap_security_js_code')) || '';
    return { amapKey, amapJsKey, amapSecurityJsCode };
  },

  async setMapConfig(config: { amapKey?: string; amapJsKey?: string; amapSecurityJsCode?: string }): Promise<void> {
    if (config.amapKey !== undefined) await this.set('amap_key', config.amapKey);
    if (config.amapJsKey !== undefined) await this.set('amap_js_key', config.amapJsKey);
    if (config.amapSecurityJsCode !== undefined) await this.set('amap_security_js_code', config.amapSecurityJsCode);
  },
};

export default storage;
