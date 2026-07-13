import { useState, useEffect, useCallback, useRef } from 'react';
import { TripProgressService, NodeCompletionService, ItineraryDayService } from '@/lib/db-services';
import type { TripProgress, TripExecutionStatus, ItineraryDay, ItineraryNode } from '@/types/database';

interface DayProgress {
  day: ItineraryDay;
  nodes: ItineraryNode[];
  completionMap: Map<string, boolean>;
  stats: { completed: number; total: number; percentage: number };
}

interface TripExecutionState {
  progress: TripProgress | null;
  days: DayProgress[];
  isLoading: boolean;
  error: string | null;
}

export function useTripExecution(itineraryId: number | null) {
  const [state, setState] = useState<TripExecutionState>({
    progress: null,
    days: [],
    isLoading: false,
    error: null,
  });

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadProgress = useCallback(async (options: { background?: boolean } = {}) => {
    if (!itineraryId) return;

    setState((prev) => ({
      ...prev,
      isLoading: options.background && prev.days.length > 0 ? prev.isLoading : true,
      error: null,
    }));

    try {
      let progress = await TripProgressService.getByItineraryId(itineraryId);

      if (!progress) {
        await TripProgressService.create(itineraryId);
        progress = await TripProgressService.getByItineraryId(itineraryId);
      }

      const daysData = await ItineraryDayService.getByItineraryId(itineraryId);
      const completionMap = progress
        ? await NodeCompletionService.getCompletionMap(progress.id)
        : new Map<string, boolean>();

      const daysWithProgress: DayProgress[] = await Promise.all(
        daysData.map(async (day) => {
          const nodes = ItineraryDayService.parseNodes(day);

          const nodesWithCompletion = nodes.map((node, index) => ({
            ...node,
            completed: completionMap.get(`${day.id}-${index}`) || false,
          }));

          const stats = progress
            ? await NodeCompletionService.getDayCompletionStats(progress.id, day.id, nodes.length)
            : { completed: 0, total: nodes.length, percentage: 0 };

          return {
            day,
            nodes: nodesWithCompletion,
            completionMap,
            stats: { ...stats, total: nodes.length },
          };
        })
      );

      setState({
        progress,
        days: daysWithProgress,
        isLoading: false,
        error: null,
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err.message : '加载行程进度失败',
      }));
    }
  }, [itineraryId]);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  useEffect(() => {
    if (state.progress?.status === 'in_progress') {
      intervalRef.current = setInterval(() => {
        loadProgress({ background: true });
      }, 5000);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [state.progress?.status, loadProgress]);

  const startTrip = useCallback(async (startDayId?: number) => {
    if (!itineraryId) return;

    try {
      const firstDayId = startDayId || state.days[0]?.day.id;
      if (!firstDayId) {
        throw new Error('没有可开始的行程天数');
      }

      await TripProgressService.startTrip(itineraryId, firstDayId);
      await loadProgress();
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : '启动行程失败',
      }));
    }
  }, [itineraryId, state.days, loadProgress]);

  const pauseTrip = useCallback(async () => {
    if (!itineraryId) return;

    try {
      await TripProgressService.pauseTrip(itineraryId);
      setState((prev) => ({
        ...prev,
        progress: prev.progress
          ? { ...prev.progress, status: 'paused' as TripExecutionStatus }
          : null,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : '暂停行程失败',
      }));
    }
  }, [itineraryId]);

  const resumeTrip = useCallback(async () => {
    if (!itineraryId) return;

    try {
      await TripProgressService.resumeTrip(itineraryId);
      setState((prev) => ({
        ...prev,
        progress: prev.progress
          ? { ...prev.progress, status: 'in_progress' as TripExecutionStatus }
          : null,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : '继续行程失败',
      }));
    }
  }, [itineraryId]);

  const completeTrip = useCallback(async () => {
    if (!itineraryId) return;

    try {
      await TripProgressService.completeTrip(itineraryId);
      setState((prev) => ({
        ...prev,
        progress: prev.progress
          ? { ...prev.progress, status: 'completed' as TripExecutionStatus }
          : null,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : '完成行程失败',
      }));
    }
  }, [itineraryId]);

  const resetTrip = useCallback(async () => {
    if (!itineraryId) return;

    try {
      await TripProgressService.resetTrip(itineraryId);
      await loadProgress();
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : '重置行程失败',
      }));
    }
  }, [itineraryId, loadProgress]);

  const toggleNodeCompletion = useCallback(async (dayId: number, nodeIndex: number) => {
    if (!itineraryId || !state.progress) return;

    try {
      const dayProgress = state.days.find((d) => d.day.id === dayId);
      if (!dayProgress) return;

      const currentStatus = dayProgress.completionMap.get(`${dayId}-${nodeIndex}`) || false;
      const newStatus = !currentStatus;

      await NodeCompletionService.setCompletion(
        state.progress.id,
        dayId,
        nodeIndex,
        newStatus
      );

      setState((prev) => ({
        ...prev,
        days: prev.days.map((d) => {
          if (d.day.id !== dayId) return d;

          const newCompletionMap = new Map(d.completionMap);
          newCompletionMap.set(`${dayId}-${nodeIndex}`, newStatus);

          const newNodes = d.nodes.map((node, idx) =>
            idx === nodeIndex ? { ...node, completed: newStatus } : node
          );

          const completedCount = Array.from(newCompletionMap.values()).filter(Boolean).length;

          return {
            ...d,
            nodes: newNodes,
            completionMap: newCompletionMap,
            stats: {
              completed: completedCount,
              total: d.nodes.length,
              percentage: Math.round((completedCount / d.nodes.length) * 100),
            },
          };
        }),
      }));

      if (newStatus) {
        await autoAdvance(dayId, nodeIndex);
      }
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : '更新任务状态失败',
      }));
    }
  }, [itineraryId, state.progress, state.days]);

  const autoAdvance = useCallback(async (currentDayId: number, currentNodeIndex: number) => {
    if (!itineraryId || !state.progress) return;

    const currentDay = state.days.find((d) => d.day.id === currentDayId);
    if (!currentDay) return;

    const isLastNodeOfDay = currentNodeIndex === currentDay.nodes.length - 1;
    const currentDayIndex = state.days.findIndex((d) => d.day.id === currentDayId);
    const isLastDay = currentDayIndex === state.days.length - 1;

    if (isLastNodeOfDay && !isLastDay) {
      const nextDay = state.days[currentDayIndex + 1];
      await TripProgressService.updateCurrentPosition(itineraryId, nextDay.day.id, 0);
    } else if (!isLastNodeOfDay) {
      await TripProgressService.updateCurrentPosition(
        itineraryId,
        currentDayId,
        currentNodeIndex + 1
      );
    } else if (isLastNodeOfDay && isLastDay) {
      await TripProgressService.completeTrip(itineraryId);
      setState((prev) => ({
        ...prev,
        progress: prev.progress
          ? { ...prev.progress, status: 'completed' as TripExecutionStatus }
          : null,
      }));
    }
  }, [itineraryId, state.progress, state.days]);

  const getCurrentPosition = useCallback(() => {
    if (!state.progress) return null;

    const { current_day_id, current_node_index } = state.progress;
    if (!current_day_id || current_node_index === null) return null;

    const dayProgress = state.days.find((d) => d.day.id === current_day_id);
    if (!dayProgress) return null;

    return {
      day: dayProgress.day,
      node: dayProgress.nodes[current_node_index],
      nodeIndex: current_node_index,
      dayProgress,
    };
  }, [state.progress, state.days]);

  const getOverallProgress = useCallback(() => {
    const totalNodes = state.days.reduce((sum, d) => sum + d.nodes.length, 0);
    const completedNodes = state.days.reduce((sum, d) => sum + d.stats.completed, 0);

    return {
      completed: completedNodes,
      total: totalNodes,
      percentage: totalNodes > 0 ? Math.round((completedNodes / totalNodes) * 100) : 0,
    };
  }, [state.days]);

  return {
    ...state,
    startTrip,
    pauseTrip,
    resumeTrip,
    completeTrip,
    resetTrip,
    toggleNodeCompletion,
    getCurrentPosition,
    getOverallProgress,
    refresh: loadProgress,
  };
}
