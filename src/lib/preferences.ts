import { setStoreValue, getStoreValue, deleteStoreValue } from './tauriStore';
import { getDatabase, initDatabase, isDatabaseReady } from './db';

// 内存缓存，用于快速访问
const memoryCache: Record<string, any> = {};

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  currency: string;
  notifications: boolean;
}

// 保存偏好设置 - 优先使用 Tauri Store
export async function savePreference<T>(key: string, value: T): Promise<void> {
  console.log(`[Preferences] Saving key: ${key}`);
  
  // 保存到内存缓存
  memoryCache[key] = value;
  
  // 优先保存到 Tauri Store（跨平台可靠存储）
  try {
    await setStoreValue(key, value);
    console.log(`[Preferences] Saved to Tauri Store: ${key}`);
  } catch (error) {
    console.error(`[Preferences] Failed to save to Tauri Store: ${key}`, error);
    throw error;
  }
  
  // 同时尝试保存到数据库作为备份
  try {
    if (!isDatabaseReady()) {
      await initDatabase();
    }
    
    const db = getDatabase();
    if (db) {
      await db.execute(
        'INSERT OR REPLACE INTO preferences (key, value, updated_at) VALUES (?, ?, datetime("now"))',
        [key, JSON.stringify(value)]
      );
      console.log(`[Preferences] Also saved to database: ${key}`);
    }
  } catch (error) {
    console.warn(`[Preferences] Failed to save to database (non-critical): ${key}`, error);
    // Tauri Store 已保存，继续运行
  }
}

// 获取偏好设置 - 优先从 Tauri Store 读取
export async function getPreference<T>(key: string, defaultValue?: T): Promise<T | undefined> {
  console.log(`[Preferences] Getting key: ${key}`);
  
  // 先检查内存缓存
  if (memoryCache[key] !== undefined) {
    console.log(`[Preferences] Found in memory cache: ${key}`);
    return memoryCache[key] as T;
  }
  
  // 优先从 Tauri Store 读取
  try {
    const value = await getStoreValue<T>(key);
    if (value !== undefined) {
      console.log(`[Preferences] Found in Tauri Store: ${key}`);
      memoryCache[key] = value; // 同步到内存缓存
      return value;
    }
  } catch (error) {
    console.error(`[Preferences] Error reading from Tauri Store: ${key}`, error);
  }
  
  // 尝试从数据库读取
  try {
    if (!isDatabaseReady()) {
      await initDatabase();
    }
    
    const db = getDatabase();
    if (!db) {
      console.log(`[Preferences] Database not available, using default for: ${key}`);
      return defaultValue;
    }
    
    const result = await db.select<{value: string}[]>(
      'SELECT value FROM preferences WHERE key = ?',
      [key]
    );
    
    if (result.length === 0) {
      console.log(`[Preferences] Not found in database, using default for: ${key}`);
      return defaultValue;
    }
    
    try {
      const value = JSON.parse(result[0].value) as T;
      // 同步到内存缓存和 Tauri Store
      memoryCache[key] = value;
      await setStoreValue(key, value).catch(() => {});
      console.log(`[Preferences] Found in database and migrated to Tauri Store: ${key}`);
      return value;
    } catch {
      const value = result[0].value as unknown as T;
      memoryCache[key] = value;
      await setStoreValue(key, value).catch(() => {});
      return value;
    }
  } catch (error) {
    console.warn(`[Preferences] Failed to get from database: ${key}`, error);
    return defaultValue;
  }
}

// 删除偏好设置
export async function deletePreference(key: string): Promise<void> {
  delete memoryCache[key];
  
  try {
    await deleteStoreValue(key);
  } catch (error) {
    console.warn(`[Preferences] Failed to delete from Tauri Store: ${key}`, error);
  }
  
  try {
    const db = getDatabase();
    if (!db) return;
    
    await db.execute('DELETE FROM preferences WHERE key = ?', [key]);
  } catch (error) {
    console.warn(`[Preferences] Failed to delete from database: ${key}`, error);
  }
}

// 获取所有偏好设置
export async function getAllPreferences(): Promise<Record<string, any>> {
  // 从 Tauri Store 获取所有数据
  const preferences: Record<string, any> = { ...memoryCache };
  
  // TODO: 实现从 Tauri Store 获取所有键值对
  // 目前 Tauri Store 没有直接提供获取所有数据的方法
  // 可以通过存储一个索引键来跟踪所有保存的键
  
  return preferences;
}

// 用户偏好相关
export async function saveUserPreferences(prefs: UserPreferences): Promise<void> {
  await savePreference('user_preferences', prefs);
}

export async function getUserPreferences(): Promise<UserPreferences> {
  const prefs = await getPreference<UserPreferences>('user_preferences', {
    theme: 'system',
    language: 'zh-CN',
    currency: 'CNY',
    notifications: true,
  });
  
  return prefs ?? {
    theme: 'system',
    language: 'zh-CN',
    currency: 'CNY',
    notifications: true,
  };
}

// 主题设置
export async function saveTheme(theme: 'light' | 'dark' | 'system'): Promise<void> {
  const prefs = await getUserPreferences();
  prefs.theme = theme;
  await saveUserPreferences(prefs);
}

export async function getTheme(): Promise<'light' | 'dark' | 'system'> {
  const prefs = await getUserPreferences();
  return prefs.theme;
}
