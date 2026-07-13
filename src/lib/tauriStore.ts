// Tauri Store 插件封装 - 使用 localStorage 作为备选
// 在 Android 上，Tauri Store 可能不稳定，使用 localStorage 作为可靠的备选方案

import { isSensitiveKey, secureStore, secureRetrieve } from './crypto';
import { logger } from './logger';
import { normalizeApiKey, normalizeBaseUrl, normalizeModelName } from '@/services/llm';

const console = logger;

// 检查是否在 Tauri 环境中
function isTauri(): boolean {
  if (typeof window === 'undefined') return false;
  return !!(window as unknown as Record<string, unknown>).__TAURI__;
}

// 存储键前缀
const STORAGE_PREFIX = 'smarttrip_';

// 保存值到存储
export async function setStoreValue<T>(key: string, value: T): Promise<void> {
  const fullKey = STORAGE_PREFIX + key;
  console.log(`[TauriStore] Saving: ${key}`, isSensitiveKey(key) ? '(encrypted)' : '');
  
  try {
    let serializedValue = JSON.stringify(value);
    
    if (isSensitiveKey(key)) {
      serializedValue = await secureStore(serializedValue);
    }
    
    localStorage.setItem(fullKey, serializedValue);
    console.log(`[TauriStore] Saved to localStorage: ${key}`);
    
    if (isTauri()) {
      try {
        const { Store } = await import('@tauri-apps/plugin-store');
        const store = await Store.load('smarttrip-settings.json');
        await store.set(key, value);
        await store.save();
        console.log(`[TauriStore] Saved to Tauri Store: ${key}`);
      } catch (tauriError) {
        console.warn(`[TauriStore] Failed to save to Tauri Store: ${key}`, tauriError);
      }
    }
  } catch (error) {
    console.error(`[TauriStore] Failed to save ${key}:`, error);
    throw error;
  }
}

// 从存储获取值
export async function getStoreValue<T>(key: string, defaultValue?: T): Promise<T | undefined> {
  const fullKey = STORAGE_PREFIX + key;
  console.log(`[TauriStore] Getting: ${key}`);
  
  try {
    const localValue = localStorage.getItem(fullKey);
    if (localValue !== null) {
      try {
        const resolvedValue = isSensitiveKey(key)
          ? await secureRetrieve(localValue)
          : localValue;
        const parsedValue = JSON.parse(resolvedValue) as T;
        console.log(`[TauriStore] Found in localStorage: ${key}`);
        return parsedValue;
      } catch (parseError) {
        console.warn(`[TauriStore] Failed to parse localStorage value for ${key}:`, parseError);
      }
    }
    
    if (isTauri()) {
      try {
        const { Store } = await import('@tauri-apps/plugin-store');
        const store = await Store.load('smarttrip-settings.json');
        const value = await store.get<T>(key);
        
        if (value !== null && value !== undefined) {
          console.log(`[TauriStore] Found in Tauri Store: ${key}`);
          try {
            const syncValue = isSensitiveKey(key)
              ? await secureStore(JSON.stringify(value))
              : JSON.stringify(value);
            localStorage.setItem(fullKey, syncValue);
          } catch (e) {
          }
          return value;
        }
      } catch (tauriError) {
        console.warn(`[TauriStore] Failed to get from Tauri Store: ${key}`, tauriError);
      }
    }
    
    console.log(`[TauriStore] Not found, returning default: ${key}`);
    return defaultValue;
  } catch (error) {
    console.error(`[TauriStore] Failed to get ${key}:`, error);
    return defaultValue;
  }
}

// 删除值
export async function deleteStoreValue(key: string): Promise<void> {
  const fullKey = STORAGE_PREFIX + key;
  console.log(`[TauriStore] Deleting: ${key}`);
  
  try {
    // 从 localStorage 删除
    localStorage.removeItem(fullKey);
    
    // 如果在 Tauri 环境中，也从 Tauri Store 删除
    if (isTauri()) {
      try {
        const { Store } = await import('@tauri-apps/plugin-store');
        const store = await Store.load('smarttrip-settings.json');
        await store.delete(key);
        await store.save();
      } catch (tauriError) {
        console.warn(`[TauriStore] Failed to delete from Tauri Store: ${key}`, tauriError);
      }
    }
    
    console.log(`[TauriStore] Deleted: ${key}`);
  } catch (error) {
    console.error(`[TauriStore] Failed to delete ${key}:`, error);
    throw error;
  }
}

// 清除所有值
export async function clearStore(): Promise<void> {
  console.log('[TauriStore] Clearing store...');
  
  try {
    // 清除 localStorage 中所有以 STORAGE_PREFIX 开头的项
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
    
    // 如果在 Tauri 环境中，也清除 Tauri Store
    if (isTauri()) {
      try {
        const { Store } = await import('@tauri-apps/plugin-store');
        const store = await Store.load('smarttrip-settings.json');
        await store.clear();
        await store.save();
      } catch (tauriError) {
        console.warn('[TauriStore] Failed to clear Tauri Store:', tauriError);
      }
    }
    
    console.log('[TauriStore] Store cleared');
  } catch (error) {
    console.error('[TauriStore] Failed to clear store:', error);
    throw error;
  }
}

// 获取所有键
export async function getStoreKeys(): Promise<string[]> {
  const keys: string[] = [];
  
  try {
    // 从 localStorage 获取
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) {
        keys.push(key.substring(STORAGE_PREFIX.length));
      }
    }
    
    // 如果在 Tauri 环境中，也从 Tauri Store 获取
    if (isTauri()) {
      try {
        const { Store } = await import('@tauri-apps/plugin-store');
        const store = await Store.load('smarttrip-settings.json');
        const tauriKeys = await store.keys();
        
        // 合并键列表，去重
        tauriKeys.forEach(key => {
          if (!keys.includes(key)) {
            keys.push(key);
          }
        });
      } catch (tauriError) {
        console.warn('[TauriStore] Failed to get keys from Tauri Store:', tauriError);
      }
    }
    
    return keys;
  } catch (error) {
    console.error('[TauriStore] Failed to get keys:', error);
    return [];
  }
}

// LLM 配置专用方法
export async function getLLMConfig(): Promise<{ apiKey: string; model: string; baseUrl: string }> {
  console.log('[TauriStore] Loading LLM config...');
  try {
    const apiKey = (await getStoreValue<string>('llm_api_key')) || '';
    const model = (await getStoreValue<string>('llm_model')) || 'deepseek-v4-flash';
    const baseUrl = (await getStoreValue<string>('llm_base_url')) || 'https://api.deepseek.com';
    
    console.log('[TauriStore] LLM config loaded:', { 
      apiKey: apiKey ? '***' : '(empty)', 
      model, 
      baseUrl 
    });
    
    return { apiKey, model, baseUrl };
  } catch (error) {
    console.error('[TauriStore] Failed to load LLM config:', error);
    return { apiKey: '', model: 'deepseek-v4-flash', baseUrl: 'https://api.deepseek.com' };
  }
}

export async function setLLMConfig(config: { apiKey?: string; model?: string; baseUrl?: string }): Promise<void> {
  console.log('[TauriStore] Saving LLM config...');
  try {
    const promises: Promise<void>[] = [];
    
    if (config.apiKey !== undefined) {
      promises.push(setStoreValue('llm_api_key', normalizeApiKey(config.apiKey)));
    }
    if (config.model !== undefined) {
      promises.push(setStoreValue('llm_model', normalizeModelName(config.model)));
    }
    if (config.baseUrl !== undefined) {
      promises.push(setStoreValue('llm_base_url', normalizeBaseUrl(config.baseUrl)));
    }
    
    await Promise.all(promises);
    console.log('[TauriStore] LLM config saved successfully');
  } catch (error) {
    console.error('[TauriStore] Failed to save LLM config:', error);
    throw error;
  }
}

// 高德地图配置专用方法
export async function getMapConfig(): Promise<{ amapKey: string; amapJsKey: string; amapSecurityJsCode: string }> {
  console.log('[TauriStore] Loading Map config...');
  try {
    const amapKey = (await getStoreValue<string>('amap_key')) || '';
    const amapJsKey = (await getStoreValue<string>('amap_js_key')) || '';
    const amapSecurityJsCode = (await getStoreValue<string>('amap_security_js_code')) || '';
    console.log('[TauriStore] Map config loaded:', {
      amapKey: amapKey ? '***' : '(empty)',
      amapJsKey: amapJsKey ? '***' : '(empty)',
      amapSecurityJsCode: amapSecurityJsCode ? '***' : '(empty)',
    });
    return { amapKey, amapJsKey, amapSecurityJsCode };
  } catch (error) {
    console.error('[TauriStore] Failed to load map config:', error);
    return { amapKey: '', amapJsKey: '', amapSecurityJsCode: '' };
  }
}

export async function setMapConfig(config: { amapKey?: string; amapJsKey?: string; amapSecurityJsCode?: string }): Promise<void> {
  console.log('[TauriStore] Saving Map config...');
  try {
    if (config.amapKey !== undefined) {
      await setStoreValue('amap_key', config.amapKey.trim());
    }
    if (config.amapJsKey !== undefined) {
      await setStoreValue('amap_js_key', config.amapJsKey.trim());
    }
    if (config.amapSecurityJsCode !== undefined) {
      await setStoreValue('amap_security_js_code', config.amapSecurityJsCode.trim());
    }
    console.log('[TauriStore] Map config saved');
  } catch (error) {
    console.error('[TauriStore] Failed to save map config:', error);
    throw error;
  }
}
