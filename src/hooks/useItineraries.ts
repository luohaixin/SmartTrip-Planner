import { useState, useEffect, useCallback } from 'react';
import {
  getAllItineraries,
  getItinerary,
  createItinerary,
  updateItinerary,
  deleteItinerary,
  addActivity,
  deleteActivity,
  Itinerary,
  Activity,
} from '@/lib/itineraries';

// 所有行程列表 Hook
export function useItineraries() {
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadItineraries = useCallback(async () => {
    setLoading(true);
    const data = await getAllItineraries();
    setItineraries(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadItineraries();
  }, [loadItineraries]);

  const create = useCallback(async (itinerary: Omit<Itinerary, 'id' | 'createdAt' | 'updatedAt'>) => {
    await createItinerary(itinerary);
    await loadItineraries();
  }, [loadItineraries]);

  const remove = useCallback(async (id: number) => {
    await deleteItinerary(id);
    await loadItineraries();
  }, [loadItineraries]);

  return { itineraries, loading, refresh: loadItineraries, create, remove };
}

// 单个行程 Hook
export function useItinerary(id: number | null) {
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadItinerary = useCallback(async () => {
    if (!id) {
      setItinerary(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const data = await getItinerary(id);
    setItinerary(data);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadItinerary();
  }, [loadItinerary]);

  const update = useCallback(async (updates: Partial<Itinerary>) => {
    if (!id) return;
    await updateItinerary(id, updates);
    await loadItinerary();
  }, [id, loadItinerary]);

  return { itinerary, loading, refresh: loadItinerary, update };
}

// 活动管理 Hook
export function useActivities(dayId: number | null) {
  const add = useCallback(async (activity: Activity) => {
    if (!dayId) return;
    await addActivity(dayId, activity);
  }, [dayId]);

  const remove = useCallback(async (activityId: number) => {
    await deleteActivity(activityId);
  }, []);

  return { add, remove };
}
