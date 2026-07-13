import { initDatabase } from './db';
import { isSensitiveKey, secureStore, secureRetrieve } from './crypto';
import { logger } from './logger';
import type {
  UserPreferences,
  Itinerary,
  ItineraryDay,
  POICache,
  ChatSession,
  AppConfig,
  ItineraryPlan,
  TripProgress,
  NodeCompletion,
  FavoritePOI,
  PackingItem,
  Expense,
  OfflineItineraryCache,
} from '../types/database';

const console = logger;

// Helper function to execute SQL
async function execute(sql: string, params?: any[]) {
  console.log('[DB Execute] SQL:', sql.substring(0, 100), 'Params:', params);
  const db = await initDatabase();
  if (!db) {
    console.error('[DB Execute] Database not initialized');
    throw new Error('Database not initialized');
  }
  try {
    const result = await db.execute(sql, params);
    console.log('[DB Execute] Success');
    return result;
  } catch (error) {
    console.error('[DB Execute] Error:', error);
    throw error;
  }
}

// Helper function to select data
async function select<T>(sql: string, params?: any[]): Promise<T[]> {
  console.log('[DB Select] SQL:', sql.substring(0, 100), 'Params:', params);
  const db = await initDatabase();
  if (!db) {
    console.warn('[DB Select] Database not initialized, returning empty');
    return [];
  }
  try {
    const result = await db.select<T[]>(sql, params);
    console.log('[DB Select] Success, rows:', result.length);
    return result;
  } catch (error) {
    console.error('[DB Select] Error:', error);
    return [];
  }
}

export const UserPreferencesService = {
  async get(): Promise<UserPreferences | null> {
    const rows = await select<UserPreferences>(
      'SELECT * FROM user_preferences WHERE id = 1'
    );
    return rows[0] || null;
  },

  async update(data: Partial<Omit<UserPreferences, 'id' | 'created_at'>>): Promise<void> {
    const fields: string[] = [];
    const values: unknown[] = [];

    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) {
        fields.push(`${key} = ?`);
        values.push(
          Array.isArray(value) ? JSON.stringify(value) : value
        );
      }
    });

    if (fields.length === 0) return;

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(1);

    await execute(
      `UPDATE user_preferences SET ${fields.join(', ')} WHERE id = ?`,
      [...values.slice(0, -1), 1]
    );
  },

  parseTravelTypes(pref: UserPreferences): string[] {
    try {
      return JSON.parse(pref.travel_types);
    } catch {
      return [];
    }
  },

  parseTransportTypes(pref: UserPreferences): string[] {
    try {
      return JSON.parse(pref.transport_types);
    } catch {
      return [];
    }
  },

  parseCompanions(pref: UserPreferences): string[] {
    try {
      return JSON.parse(pref.companions);
    } catch {
      return [];
    }
  },

  parseDietaryRestrictions(pref: UserPreferences): string[] {
    try {
      return JSON.parse(pref.dietary_restrictions);
    } catch {
      return [];
    }
  },

  parseAccommodationTypes(pref: UserPreferences): string[] {
    try {
      return JSON.parse(pref.accommodation_types);
    } catch {
      return [];
    }
  },
};

export const ItineraryService = {
  async create(data: Omit<Itinerary, 'id' | 'created_at' | 'updated_at'>): Promise<number> {
    const result = await execute(
      `INSERT INTO itineraries (title, destination, start_date, end_date, total_budget, actual_cost, status, segments)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [data.title, data.destination, data.start_date, data.end_date, data.total_budget, data.actual_cost, data.status, data.segments || null]
    );
    return result.lastInsertId ?? 0;
  },

  async getById(id: number): Promise<Itinerary | null> {
    const rows = await select<Itinerary>('SELECT * FROM itineraries WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async getAll(): Promise<Itinerary[]> {
    return select<Itinerary>('SELECT * FROM itineraries ORDER BY created_at DESC');
  },

  async update(id: number, data: Partial<Omit<Itinerary, 'id' | 'created_at'>>): Promise<void> {
    const fields: string[] = [];
    const values: unknown[] = [];

    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) {
        fields.push(`${key} = ?`);
        values.push(value);
      }
    });

    if (fields.length === 0) return;

    fields.push('updated_at = CURRENT_TIMESTAMP');

    await execute(
      `UPDATE itineraries SET ${fields.join(', ')} WHERE id = ?`,
      [...values, id]
    );
  },

  async delete(id: number): Promise<void> {
    console.log(`[ItineraryService] Deleting itinerary with id: ${id}`);
    const daysResult = await execute('DELETE FROM itinerary_days WHERE itinerary_id = ?', [id]);
    console.log(`[ItineraryService] Deleted ${daysResult.rowsAffected} itinerary_days records`);
    const itineraryResult = await execute('DELETE FROM itineraries WHERE id = ?', [id]);
    console.log(`[ItineraryService] Deleted ${itineraryResult.rowsAffected} itinerary records`);
  },

  async savePlan(plan: ItineraryPlan): Promise<number> {
    const itineraryId = await this.create({
      title: plan.summary || `${plan.destination || '未知目的地'}行程`,
      destination: plan.destination || plan.days[0]?.theme || '',
      start_date: plan.days[0]?.date || '',
      end_date: plan.days[plan.days.length - 1]?.date || '',
      total_budget: plan.total_budget,
      actual_cost: 0,
      status: 'draft',
      segments: plan.segments ? JSON.stringify(plan.segments) : null,
    });

    for (const day of plan.days) {
      await ItineraryDayService.create({
        itinerary_id: itineraryId,
        day_number: day.day,
        date: day.date,
        nodes: JSON.stringify(day.nodes),
        daily_budget: day.daily_budget,
      });
    }

    return itineraryId;
  },
};

export const ItineraryDayService = {
  async create(data: Omit<ItineraryDay, 'id' | 'created_at'>): Promise<number> {
    const result = await execute(
      `INSERT INTO itinerary_days (itinerary_id, day_number, date, nodes, daily_budget)
       VALUES (?, ?, ?, ?, ?)`,
      [data.itinerary_id, data.day_number, data.date, data.nodes, data.daily_budget]
    );
    return result.lastInsertId ?? 0;
  },

  async getByItineraryId(itineraryId: number): Promise<ItineraryDay[]> {
    return select<ItineraryDay>(
      'SELECT * FROM itinerary_days WHERE itinerary_id = ? ORDER BY day_number',
      [itineraryId]
    );
  },

  async updateNodes(id: number, nodes: ItineraryPlan['days'][0]['nodes']): Promise<void> {
    const totalBudget = nodes.reduce((sum, node) => sum + (node.budget || 0), 0);
    await execute(
      'UPDATE itinerary_days SET nodes = ?, daily_budget = ? WHERE id = ?',
      [JSON.stringify(nodes), totalBudget, id]
    );
  },

  parseNodes(day: ItineraryDay): ItineraryPlan['days'][0]['nodes'] {
    try {
      return JSON.parse(day.nodes);
    } catch {
      return [];
    }
  },
};

export const POICacheService = {
  async create(data: Omit<POICache, 'id' | 'cached_at'>): Promise<void> {
    await execute(
      `INSERT OR REPLACE INTO poi_cache (poi_type, poi_id, name, data, cached_at)
       VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [data.poi_type, data.poi_id, data.name, data.data]
    );
  },

  async getByTypeAndId(poiType: string, poiId: string): Promise<POICache | null> {
    const rows = await select<POICache>(
      'SELECT * FROM poi_cache WHERE poi_type = ? AND poi_id = ?',
      [poiType, poiId]
    );
    return rows[0] || null;
  },

  async searchByName(keyword: string, poiType?: string): Promise<POICache[]> {
    if (poiType) {
      return select<POICache>(
        'SELECT * FROM poi_cache WHERE name LIKE ? AND poi_type = ? ORDER BY cached_at DESC',
        [`%${keyword}%`, poiType]
      );
    }
    return select<POICache>(
      'SELECT * FROM poi_cache WHERE name LIKE ? ORDER BY cached_at DESC',
      [`%${keyword}%`]
    );
  },

  async cleanExpired(days: number = 7): Promise<void> {
    await execute(
      'DELETE FROM poi_cache WHERE cached_at < datetime("now", "-? days")',
      [days]
    );
  },
};

type FavoritePOIInput = {
  id: string;
  name: string;
  type?: string;
  address?: string;
  location?: { lat: number; lng: number };
};

export const FavoritePOIService = {
  async getAll(): Promise<FavoritePOI[]> {
    return select<FavoritePOI>('SELECT * FROM favorite_pois ORDER BY created_at DESC');
  },

  async isFavorite(poiId: string): Promise<boolean> {
    const rows = await select<{ count: number }>(
      'SELECT COUNT(*) as count FROM favorite_pois WHERE poi_id = ?',
      [poiId]
    );
    return (rows[0]?.count || 0) > 0;
  },

  async upsertFromPOI(poi: FavoritePOIInput): Promise<void> {
    await execute(
      `INSERT INTO favorite_pois (poi_id, name, poi_type, address, location, data, created_at)
       VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(poi_id) DO UPDATE SET
       name = excluded.name,
       poi_type = excluded.poi_type,
       address = excluded.address,
       location = excluded.location,
       data = excluded.data`,
      [
        poi.id,
        poi.name || '未命名地点',
        poi.type || '',
        poi.address || '',
        JSON.stringify(poi.location || {}),
        JSON.stringify(poi),
      ]
    );
  },

  async deleteByPoiId(poiId: string): Promise<void> {
    await execute('DELETE FROM favorite_pois WHERE poi_id = ?', [poiId]);
  },

  parseData<T = FavoritePOIInput>(favorite: FavoritePOI): T {
    try {
      return JSON.parse(favorite.data);
    } catch {
      return {
        id: favorite.poi_id,
        name: favorite.name,
        type: favorite.poi_type,
        address: favorite.address,
        location: JSON.parse(favorite.location || '{}'),
      } as T;
    }
  },
};

export const PackingItemService = {
  async getByItineraryId(itineraryId: number): Promise<PackingItem[]> {
    return select<PackingItem>(
      'SELECT * FROM packing_items WHERE itinerary_id = ? ORDER BY checked ASC, category ASC, id ASC',
      [itineraryId]
    );
  },

  async create(
    itineraryId: number,
    text: string,
    category: string = '其他',
    source: PackingItem['source'] = 'manual'
  ): Promise<number> {
    const result = await execute(
      `INSERT OR IGNORE INTO packing_items (itinerary_id, text, category, source, updated_at)
       VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [itineraryId, text.trim(), category, source]
    );
    return result.lastInsertId ?? 0;
  },

  async createMany(
    itineraryId: number,
    items: Array<{ text: string; category: string; source?: PackingItem['source'] }>
  ): Promise<void> {
    for (const item of items) {
      await this.create(itineraryId, item.text, item.category, item.source || 'auto');
    }
  },

  async setChecked(id: number, checked: boolean): Promise<void> {
    await execute(
      'UPDATE packing_items SET checked = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [checked ? 1 : 0, id]
    );
  },

  async delete(id: number): Promise<void> {
    await execute('DELETE FROM packing_items WHERE id = ?', [id]);
  },
};

export const ExpenseService = {
  async getByItineraryId(itineraryId: number): Promise<Expense[]> {
    return select<Expense>(
      'SELECT * FROM expenses WHERE itinerary_id = ? ORDER BY spent_at DESC, id DESC',
      [itineraryId]
    );
  },

  async create(data: Omit<Expense, 'id' | 'created_at' | 'updated_at'>): Promise<number> {
    const result = await execute(
      `INSERT INTO expenses (itinerary_id, day_id, node_index, category, amount, note, payment_method, spent_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.itinerary_id,
        data.day_id,
        data.node_index,
        data.category,
        data.amount,
        data.note,
        data.payment_method,
        data.spent_at,
      ]
    );
    return result.lastInsertId ?? 0;
  },

  async delete(id: number): Promise<void> {
    await execute('DELETE FROM expenses WHERE id = ?', [id]);
  },
};

export const OfflineItineraryCacheService = {
  async getByItineraryId(itineraryId: number): Promise<OfflineItineraryCache | null> {
    const rows = await select<OfflineItineraryCache>(
      'SELECT * FROM offline_itinerary_cache WHERE itinerary_id = ?',
      [itineraryId]
    );
    return rows[0] || null;
  },

  async upsert(itineraryId: number, snapshot: string): Promise<void> {
    await execute(
      `INSERT INTO offline_itinerary_cache (itinerary_id, snapshot, cached_at, updated_at)
       VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT(itinerary_id) DO UPDATE SET
       snapshot = excluded.snapshot,
       updated_at = CURRENT_TIMESTAMP`,
      [itineraryId, snapshot]
    );
  },

  async delete(itineraryId: number): Promise<void> {
    await execute('DELETE FROM offline_itinerary_cache WHERE itinerary_id = ?', [itineraryId]);
  },
};

export const ChatSessionService = {
  async create(data: Omit<ChatSession, 'id' | 'created_at'>): Promise<number> {
    const result = await execute(
      `INSERT INTO chat_sessions (session_type, content, metadata, updated_at)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
      [data.session_type, data.content, data.metadata]
    );
    return result.lastInsertId ?? 0;
  },

  async getRecent(limit: number = 10): Promise<ChatSession[]> {
    return select<ChatSession>(
      'SELECT * FROM chat_sessions ORDER BY updated_at DESC, id DESC LIMIT ?',
      [limit]
    );
  },

  async getBySessionType(sessionType: string, limit: number = 10): Promise<ChatSession[]> {
    return select<ChatSession>(
      'SELECT * FROM chat_sessions WHERE session_type = ? ORDER BY updated_at DESC, id DESC LIMIT ?',
      [sessionType, limit]
    );
  },

  async update(id: number, data: Partial<Omit<ChatSession, 'id' | 'created_at'>>): Promise<void> {
    const fields: string[] = [];
    const values: unknown[] = [];

    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) {
        fields.push(`${key} = ?`);
        values.push(value);
      }
    });

    if (fields.length === 0) return;

    fields.push('updated_at = CURRENT_TIMESTAMP');

    await execute(
      `UPDATE chat_sessions SET ${fields.join(', ')} WHERE id = ?`,
      [...values, id]
    );
  },

  async delete(id: number): Promise<void> {
    await execute('DELETE FROM chat_sessions WHERE id = ?', [id]);
  },

  async clearBySessionType(sessionType: string): Promise<void> {
    await execute('DELETE FROM chat_sessions WHERE session_type = ?', [sessionType]);
  },

  async clearAll(): Promise<void> {
    await execute('DELETE FROM chat_sessions');
  },
};

export const AppConfigService = {
  async get(key: string): Promise<string | null> {
    console.log(`[AppConfigService] Getting key: ${key}`);
    const rows = await select<AppConfig>('SELECT * FROM app_config WHERE key = ?', [key]);
    const rawValue = rows[0]?.value || null;
    if (rawValue === null) {
      console.log(`[AppConfigService] Key ${key} result: not found`);
      return null;
    }
    const resolvedValue = isSensitiveKey(key)
      ? await secureRetrieve(rawValue)
      : rawValue;
    console.log(`[AppConfigService] Key ${key} result:`, resolvedValue ? 'found' : 'not found');
    return resolvedValue;
  },

  async set(key: string, value: string): Promise<void> {
    console.log(`[AppConfigService] Setting key: ${key}`);
    try {
      const storedValue = isSensitiveKey(key)
        ? await secureStore(value)
        : value;
      await execute(
        `INSERT INTO app_config (key, value, updated_at)
         VALUES (?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         updated_at = CURRENT_TIMESTAMP`,
        [key, storedValue]
      );
      console.log(`[AppConfigService] Key ${key} saved successfully`);
    } catch (error) {
      console.error(`[AppConfigService] Failed to set key "${key}":`, error);
      throw error;
    }
  },

  async getLLMConfig(): Promise<{ apiKey: string; model: string; baseUrl: string }> {
    console.log('[AppConfigService] Getting LLM config...');
    const apiKey = (await this.get('llm_api_key')) || '';
    const model = (await this.get('llm_model')) || 'deepseek-v4-flash';
    const baseUrl = (await this.get('llm_base_url')) || 'https://api.deepseek.com';
    const result = { apiKey, model, baseUrl };
    console.log('[AppConfigService] LLM config:', { apiKey: apiKey ? '***' : '(empty)', model, baseUrl });
    return result;
  },

  async setLLMConfig(config: { apiKey?: string; model?: string; baseUrl?: string }): Promise<void> {
    console.log('[AppConfigService] Setting LLM config...');
    if (config.apiKey !== undefined) await this.set('llm_api_key', config.apiKey);
    if (config.model !== undefined) await this.set('llm_model', config.model);
    if (config.baseUrl !== undefined) await this.set('llm_base_url', config.baseUrl);
    console.log('[AppConfigService] LLM config saved');
  },
};

export const TripProgressService = {
  async getByItineraryId(itineraryId: number): Promise<TripProgress | null> {
    const rows = await select<TripProgress>(
      'SELECT * FROM trip_progress WHERE itinerary_id = ?',
      [itineraryId]
    );
    return rows[0] || null;
  },

  async create(itineraryId: number): Promise<number> {
    const result = await execute(
      `INSERT INTO trip_progress (itinerary_id, status, current_day_id, current_node_index)
       VALUES (?, 'not_started', NULL, NULL)`,
      [itineraryId]
    );
    return result.lastInsertId ?? 0;
  },

  async startTrip(itineraryId: number, dayId: number): Promise<void> {
    const existing = await this.getByItineraryId(itineraryId);
    if (!existing) {
      await execute(
        `INSERT INTO trip_progress (itinerary_id, status, current_day_id, current_node_index, started_at, updated_at)
         VALUES (?, 'in_progress', ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [itineraryId, dayId]
      );
    } else {
      await execute(
        `UPDATE trip_progress 
         SET status = 'in_progress', current_day_id = ?, current_node_index = 0, 
             started_at = COALESCE(started_at, CURRENT_TIMESTAMP), 
             resumed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE itinerary_id = ?`,
        [dayId, itineraryId]
      );
    }
  },

  async pauseTrip(itineraryId: number): Promise<void> {
    await execute(
      `UPDATE trip_progress 
       SET status = 'paused', paused_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE itinerary_id = ?`,
      [itineraryId]
    );
  },

  async resumeTrip(itineraryId: number): Promise<void> {
    await execute(
      `UPDATE trip_progress 
       SET status = 'in_progress', resumed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE itinerary_id = ?`,
      [itineraryId]
    );
  },

  async completeTrip(itineraryId: number): Promise<void> {
    await execute(
      `UPDATE trip_progress 
       SET status = 'completed', completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE itinerary_id = ?`,
      [itineraryId]
    );
  },

  async updateCurrentPosition(itineraryId: number, dayId: number, nodeIndex: number): Promise<void> {
    await execute(
      `UPDATE trip_progress 
       SET current_day_id = ?, current_node_index = ?, updated_at = CURRENT_TIMESTAMP
       WHERE itinerary_id = ?`,
      [dayId, nodeIndex, itineraryId]
    );
  },

  async resetTrip(itineraryId: number): Promise<void> {
    const progress = await this.getByItineraryId(itineraryId);
    if (progress) {
      await execute('DELETE FROM node_completions WHERE trip_progress_id = ?', [progress.id]);
    }
    await execute(
      `UPDATE trip_progress 
       SET status = 'not_started', current_day_id = NULL, current_node_index = NULL,
           started_at = NULL, completed_at = NULL, paused_at = NULL, resumed_at = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE itinerary_id = ?`,
      [itineraryId]
    );
  },
};

export const NodeCompletionService = {
  async getByTripProgressId(tripProgressId: number): Promise<NodeCompletion[]> {
    return select<NodeCompletion>(
      'SELECT * FROM node_completions WHERE trip_progress_id = ? ORDER BY day_id, node_index',
      [tripProgressId]
    );
  },

  async getByDayId(tripProgressId: number, dayId: number): Promise<NodeCompletion[]> {
    return select<NodeCompletion>(
      'SELECT * FROM node_completions WHERE trip_progress_id = ? AND day_id = ? ORDER BY node_index',
      [tripProgressId, dayId]
    );
  },

  async setCompletion(
    tripProgressId: number,
    dayId: number,
    nodeIndex: number,
    completed: boolean
  ): Promise<void> {
    const completedAt = completed ? 'CURRENT_TIMESTAMP' : 'NULL';
    await execute(
      `INSERT INTO node_completions (trip_progress_id, day_id, node_index, completed, completed_at)
       VALUES (?, ?, ?, ?, ${completedAt})
       ON CONFLICT(trip_progress_id, day_id, node_index) 
       DO UPDATE SET completed = ?, completed_at = ${completedAt}`,
      [tripProgressId, dayId, nodeIndex, completed ? 1 : 0, completed ? 1 : 0]
    );
  },

  async getCompletionMap(tripProgressId: number): Promise<Map<string, boolean>> {
    const completions = await this.getByTripProgressId(tripProgressId);
    const map = new Map<string, boolean>();
    completions.forEach((c) => {
      map.set(`${c.day_id}-${c.node_index}`, c.completed);
    });
    return map;
  },

  async getDayCompletionStats(tripProgressId: number, dayId: number, totalNodes: number): Promise<{ completed: number; total: number; percentage: number }> {
    const completions = await this.getByDayId(tripProgressId, dayId);
    const completedCount = completions.filter((c) => c.completed).length;
    return {
      completed: completedCount,
      total: totalNodes,
      percentage: totalNodes > 0 ? Math.round((completedCount / totalNodes) * 100) : 0,
    };
  },
};
