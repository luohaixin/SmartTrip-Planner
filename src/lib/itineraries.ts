import { getDatabase, initDatabase } from './db';

export interface Activity {
  id?: number;
  title: string;
  description?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  cost?: number;
}

export interface ItineraryDay {
  id?: number;
  dayNumber: number;
  date?: string;
  notes?: string;
  activities: Activity[];
}

export interface Itinerary {
  id?: number;
  title: string;
  destination: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
  status: 'planning' | 'ongoing' | 'completed' | 'cancelled';
  days: ItineraryDay[];
  createdAt?: string;
  updatedAt?: string;
}

// 创建行程
export async function createItinerary(itinerary: Omit<Itinerary, 'id' | 'createdAt' | 'updatedAt'>): Promise<number | undefined> {
  const db = await initDatabase();
  if (!db) return undefined;
  
  const result = await db.execute(
    `INSERT INTO itineraries (title, destination, start_date, end_date, budget, status) 
     VALUES (?, ?, ?, ?, ?, ?)`,
    [itinerary.title, itinerary.destination, itinerary.startDate, itinerary.endDate, itinerary.budget, itinerary.status]
  );
  
  const itineraryId = result.lastInsertId;
  if (!itineraryId) return undefined;
  
  // 插入天数
  for (const day of itinerary.days) {
    const dayResult = await db.execute(
      `INSERT INTO itinerary_days (itinerary_id, day_number, date, notes) VALUES (?, ?, ?, ?)`,
      [itineraryId, day.dayNumber, day.date, day.notes]
    );
    
    const dayId = dayResult.lastInsertId;
    if (!dayId) continue;
    
    // 插入活动
    for (const activity of day.activities) {
      await db.execute(
        `INSERT INTO activities (day_id, title, description, start_time, end_time, location, cost) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [dayId, activity.title, activity.description, activity.startTime, activity.endTime, activity.location, activity.cost]
      );
    }
  }
  
  return itineraryId;
}

// 获取所有行程
export async function getAllItineraries(): Promise<Itinerary[]> {
  const db = getDatabase();
  if (!db) return [];
  
  const result = await db.select<{
    id: number;
    title: string;
    destination: string;
    start_date: string;
    end_date: string;
    budget: number;
    status: string;
    created_at: string;
    updated_at: string;
  }[]>(`SELECT * FROM itineraries ORDER BY updated_at DESC`);
  
  const itineraries: Itinerary[] = [];
  
  for (const row of result) {
    const days = await getItineraryDays(row.id);
    itineraries.push({
      id: row.id,
      title: row.title,
      destination: row.destination,
      startDate: row.start_date,
      endDate: row.end_date,
      budget: row.budget,
      status: row.status as Itinerary['status'],
      days,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }
  
  return itineraries;
}

// 获取单个行程
export async function getItinerary(id: number): Promise<Itinerary | null> {
  const db = getDatabase();
  if (!db) return null;
  
  const result = await db.select<{
    id: number;
    title: string;
    destination: string;
    start_date: string;
    end_date: string;
    budget: number;
    status: string;
    created_at: string;
    updated_at: string;
  }[]>(`SELECT * FROM itineraries WHERE id = ?`, [id]);
  
  if (result.length === 0) return null;
  
  const row = result[0];
  const days = await getItineraryDays(row.id);
  
  return {
    id: row.id,
    title: row.title,
    destination: row.destination,
    startDate: row.start_date,
    endDate: row.end_date,
    budget: row.budget,
    status: row.status as Itinerary['status'],
    days,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// 获取行程天数
async function getItineraryDays(itineraryId: number): Promise<ItineraryDay[]> {
  const db = getDatabase();
  if (!db) return [];
  
  const result = await db.select<{
    id: number;
    day_number: number;
    date: string;
    notes: string;
  }[]>(`SELECT * FROM itinerary_days WHERE itinerary_id = ? ORDER BY day_number`, [itineraryId]);
  
  const days: ItineraryDay[] = [];
  
  for (const row of result) {
    const activities = await getDayActivities(row.id);
    days.push({
      id: row.id,
      dayNumber: row.day_number,
      date: row.date,
      notes: row.notes,
      activities,
    });
  }
  
  return days;
}

// 获取某天的活动
async function getDayActivities(dayId: number): Promise<Activity[]> {
  const db = getDatabase();
  if (!db) return [];
  
  const result = await db.select<{
    id: number;
    title: string;
    description: string;
    start_time: string;
    end_time: string;
    location: string;
    cost: number;
  }[]>(`SELECT * FROM activities WHERE day_id = ? ORDER BY start_time`, [dayId]);
  
  return result.map(row => ({
    id: row.id,
    title: row.title,
    description: row.description,
    startTime: row.start_time,
    endTime: row.end_time,
    location: row.location,
    cost: row.cost,
  }));
}

// 更新行程
export async function updateItinerary(id: number, updates: Partial<Itinerary>): Promise<void> {
  const db = getDatabase();
  if (!db) return;
  
  const fields: string[] = [];
  const values: any[] = [];
  
  if (updates.title !== undefined) {
    fields.push('title = ?');
    values.push(updates.title);
  }
  if (updates.destination !== undefined) {
    fields.push('destination = ?');
    values.push(updates.destination);
  }
  if (updates.startDate !== undefined) {
    fields.push('start_date = ?');
    values.push(updates.startDate);
  }
  if (updates.endDate !== undefined) {
    fields.push('end_date = ?');
    values.push(updates.endDate);
  }
  if (updates.budget !== undefined) {
    fields.push('budget = ?');
    values.push(updates.budget);
  }
  if (updates.status !== undefined) {
    fields.push('status = ?');
    values.push(updates.status);
  }
  
  if (fields.length > 0) {
    fields.push('updated_at = datetime("now")');
    values.push(id);
    
    await db.execute(
      `UPDATE itineraries SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  }
}

// 删除行程
export async function deleteItinerary(id: number): Promise<void> {
  const db = getDatabase();
  if (!db) return;
  
  await db.execute('DELETE FROM itineraries WHERE id = ?', [id]);
}

// 添加活动
export async function addActivity(dayId: number, activity: Activity): Promise<number | undefined> {
  const db = await initDatabase();
  if (!db) return undefined;
  
  const result = await db.execute(
    `INSERT INTO activities (day_id, title, description, start_time, end_time, location, cost) 
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [dayId, activity.title, activity.description, activity.startTime, activity.endTime, activity.location, activity.cost]
  );
  
  return result.lastInsertId;
}

// 删除活动
export async function deleteActivity(activityId: number): Promise<void> {
  const db = getDatabase();
  if (!db) return;
  
  await db.execute('DELETE FROM activities WHERE id = ?', [activityId]);
}
