import Database from '@tauri-apps/plugin-sql';
import { logger } from './logger';

const console = logger;

let db: Database | null = null;
let dbInitialized = false;
let dbError: string | null = null;

// 检测是否为移动设备
function isMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
}

// 获取数据库路径 - 使用平台特定的路径
async function getDatabasePath(): Promise<string> {
  try {
    // 在 Android 上使用不同的路径格式
    if (isMobile()) {
      // 使用简化的相对路径，让 Tauri SQL 插件自动处理路径
      console.log('[DB] Using mobile database path');
      return 'sqlite:smarttrip.db';
    }
    // 桌面端使用简写路径
    return 'sqlite:smarttrip.db';
  } catch (error) {
    console.warn('[DB] Failed to determine path, using default:', error);
    return 'sqlite:smarttrip.db';
  }
}

export async function initDatabase(): Promise<Database | null> {
  if (dbInitialized) return db;
  if (dbError) return null;

  try {
    console.log('[DB] Initializing database...');
    console.log('[DB] Platform:', isMobile() ? 'mobile' : 'desktop');
    console.log('[DB] UserAgent:', navigator.userAgent.substring(0, 50));
    
    const dbPath = await getDatabasePath();
    console.log('[DB] Database path:', dbPath);
    
    db = await Database.load(dbPath);
    console.log('[DB] Database loaded successfully');

    // 创建偏好设置表 (preferences.ts 使用)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS preferences (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[DB] preferences table ready');

    // 创建应用配置表 (db-services.ts 使用)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS app_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[DB] app_config table ready');

    // 创建用户偏好表 (db-services.ts 使用)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS user_preferences (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        travel_types TEXT DEFAULT '[]',
        budget_min REAL DEFAULT 0,
        budget_max REAL DEFAULT 0,
        transport_types TEXT DEFAULT '[]',
        companions TEXT DEFAULT '[]',
        dietary_restrictions TEXT DEFAULT '[]',
        accommodation_types TEXT DEFAULT '[]',
        pace_preference TEXT DEFAULT 'moderate',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);
    // 插入默认用户偏好记录
    await db.execute(`
      INSERT OR IGNORE INTO user_preferences (id) VALUES (1)
    `);
    console.log('[DB] user_preferences table ready');

    // 创建行程表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS itineraries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        destination TEXT,
        start_date TEXT,
        end_date TEXT,
        total_budget REAL DEFAULT 0,
        actual_cost REAL DEFAULT 0,
        status TEXT DEFAULT 'draft',
        segments TEXT DEFAULT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);
    try {
      await db.execute(`ALTER TABLE itineraries ADD COLUMN segments TEXT DEFAULT NULL`);
    } catch {
      // Existing databases already have this column.
    }
    console.log('[DB] itineraries table ready');

    // 创建行程天数表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS itinerary_days (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        itinerary_id INTEGER NOT NULL,
        day_number INTEGER NOT NULL,
        date TEXT,
        nodes TEXT DEFAULT '[]',
        daily_budget REAL DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (itinerary_id) REFERENCES itineraries(id) ON DELETE CASCADE
      )
    `);
    console.log('[DB] itinerary_days table ready');

    // 创建行程活动表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        day_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        start_time TEXT,
        end_time TEXT,
        location TEXT,
        cost REAL DEFAULT 0,
        FOREIGN KEY (day_id) REFERENCES itinerary_days(id) ON DELETE CASCADE
      )
    `);
    console.log('[DB] activities table ready');

    // 创建AI对话历史表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS chat_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        itinerary_id INTEGER,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (itinerary_id) REFERENCES itineraries(id) ON DELETE SET NULL
      )
    `);
    console.log('[DB] chat_history table ready');

    // 创建POI缓存表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS poi_cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        poi_type TEXT NOT NULL,
        poi_id TEXT NOT NULL,
        name TEXT NOT NULL,
        data TEXT NOT NULL,
        cached_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[DB] poi_cache table ready');

    // 创建聊天会话表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS chat_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_type TEXT NOT NULL,
        content TEXT NOT NULL,
        metadata TEXT DEFAULT '{}',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);
    try {
      await db.execute(`ALTER TABLE chat_sessions ADD COLUMN updated_at TEXT DEFAULT CURRENT_TIMESTAMP`);
    } catch {
      // Existing databases already have this column.
    }
    console.log('[DB] chat_sessions table ready');

    // 创建行程执行进度表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS trip_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        itinerary_id INTEGER NOT NULL UNIQUE,
        status TEXT DEFAULT 'not_started',
        current_day_id INTEGER,
        current_node_index INTEGER,
        started_at TEXT,
        completed_at TEXT,
        paused_at TEXT,
        resumed_at TEXT,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (itinerary_id) REFERENCES itineraries(id) ON DELETE CASCADE
      )
    `);
    console.log('[DB] trip_progress table ready');

    // 创建节点完成状态表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS node_completions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        trip_progress_id INTEGER NOT NULL,
        day_id INTEGER NOT NULL,
        node_index INTEGER NOT NULL,
        completed BOOLEAN DEFAULT 0,
        completed_at TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (trip_progress_id) REFERENCES trip_progress(id) ON DELETE CASCADE,
        UNIQUE(trip_progress_id, day_id, node_index)
      )
    `);
    console.log('[DB] node_completions table ready');

    // 创建收藏 POI 表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS favorite_pois (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        poi_id TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        poi_type TEXT DEFAULT '',
        address TEXT DEFAULT '',
        location TEXT DEFAULT '{}',
        data TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[DB] favorite_pois table ready');

    // 创建行前清单表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS packing_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        itinerary_id INTEGER NOT NULL,
        text TEXT NOT NULL,
        category TEXT DEFAULT '其他',
        checked BOOLEAN DEFAULT 0,
        source TEXT DEFAULT 'manual',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (itinerary_id) REFERENCES itineraries(id) ON DELETE CASCADE,
        UNIQUE(itinerary_id, text)
      )
    `);
    console.log('[DB] packing_items table ready');

    // 创建费用记账表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        itinerary_id INTEGER NOT NULL,
        day_id INTEGER,
        node_index INTEGER,
        category TEXT DEFAULT '其他',
        amount REAL NOT NULL,
        note TEXT DEFAULT '',
        payment_method TEXT DEFAULT '未记录',
        spent_at TEXT DEFAULT CURRENT_TIMESTAMP,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (itinerary_id) REFERENCES itineraries(id) ON DELETE CASCADE,
        FOREIGN KEY (day_id) REFERENCES itinerary_days(id) ON DELETE SET NULL
      )
    `);
    console.log('[DB] expenses table ready');

    // 创建离线行程缓存表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS offline_itinerary_cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        itinerary_id INTEGER NOT NULL UNIQUE,
        snapshot TEXT NOT NULL,
        cached_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (itinerary_id) REFERENCES itineraries(id) ON DELETE CASCADE
      )
    `);
    console.log('[DB] offline_itinerary_cache table ready');

    dbInitialized = true;
    console.log('[DB] Database initialized successfully');
    return db;
  } catch (error) {
    dbError = error instanceof Error ? error.message : String(error);
    console.error('[DB] Database initialization failed:', dbError);
    db = null;
    return null;
  }
}

export function getDatabase(): Database | null {
  return db;
}

export function isDatabaseReady(): boolean {
  return dbInitialized;
}

export function getDatabaseError(): string | null {
  return dbError;
}

export async function closeDatabase(): Promise<void> {
  if (db) {
    await db.close();
    db = null;
    dbInitialized = false;
    dbError = null;
  }
}
