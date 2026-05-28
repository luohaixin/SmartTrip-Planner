import { useState, useEffect, useCallback } from 'react';
import {
  ItineraryService,
  ItineraryDayService,
} from '@/lib/db-services';
import type { Itinerary, ItineraryDay } from '@/types/database';

export function useItineraries() {
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadItineraries = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ItineraryService.getAll();
      setItineraries(data);
    } catch (error) {
      console.error('[useItineraries] 加载行程列表失败:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItineraries();
  }, [loadItineraries]);

  const create = useCallback(async (data: Omit<Itinerary, 'id' | 'created_at' | 'updated_at'>) => {
    const id = await ItineraryService.create(data);
    await loadItineraries();
    return id;
  }, [loadItineraries]);

  const remove = useCallback(async (id: number) => {
    await ItineraryService.delete(id);
    await loadItineraries();
  }, [loadItineraries]);

  return { itineraries, loading, refresh: loadItineraries, create, remove };
}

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
    try {
      const data = await ItineraryService.getById(id);
      setItinerary(data);
    } catch (error) {
      console.error('[useItinerary] 加载行程失败:', error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadItinerary();
  }, [loadItinerary]);

  const update = useCallback(async (updates: Partial<Omit<Itinerary, 'id' | 'created_at'>>) => {
    if (!id) return;
    await ItineraryService.update(id, updates);
    await loadItinerary();
  }, [id, loadItinerary]);

  return { itinerary, loading, refresh: loadItinerary, update };
}

export function useItineraryDays(itineraryId: number | null) {
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDays = useCallback(async () => {
    if (!itineraryId) {
      setDays([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await ItineraryDayService.getByItineraryId(itineraryId);
      setDays(data);
    } catch (error) {
      console.error('[useItineraryDays] 加载天数失败:', error);
    } finally {
      setLoading(false);
    }
  }, [itineraryId]);

  useEffect(() => {
    loadDays();
  }, [loadDays]);

  return { days, loading, refresh: loadDays };
}