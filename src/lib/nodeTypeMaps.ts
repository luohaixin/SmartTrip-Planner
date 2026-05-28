import type { LucideIcon } from 'lucide-react';
import {
  Navigation,
  Utensils,
  Hotel,
  Camera,
  MapPin,
  Clock,
} from 'lucide-react';

export const NODE_TYPE_ICONS: Record<string, LucideIcon> = {
  transport: Navigation,
  attraction: Camera,
  dining: Utensils,
  hotel: Hotel,
  activity: MapPin,
  free_time: Clock,
};

export const NODE_TYPE_LABELS: Record<string, string> = {
  transport: '交通',
  attraction: '景点',
  dining: '餐饮',
  hotel: '住宿',
  activity: '活动',
  free_time: '自由活动',
};

export const NODE_TYPE_OPTIONS = [
  { value: 'transport', label: '交通' },
  { value: 'attraction', label: '景点' },
  { value: 'dining', label: '餐饮' },
  { value: 'hotel', label: '住宿' },
  { value: 'activity', label: '活动' },
  { value: 'free_time', label: '自由活动' },
];

export const NODE_EMOJI_MAP: Record<string, string> = {
  transport: '🚗',
  attraction: '🏛️',
  dining: '🍽️',
  hotel: '🏨',
  activity: '🎯',
  free_time: '☕',
};

export function getNodeEmoji(type: string): string {
  return NODE_EMOJI_MAP[type] || '📍';
}

export function getNodeTypeLabel(type: string): string {
  return NODE_TYPE_LABELS[type] || type;
}

export function getNodeIcon(type: string) {
  return NODE_TYPE_ICONS[type] || MapPin;
}