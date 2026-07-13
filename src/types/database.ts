export interface UserPreferences {
  id: number;
  travel_types: string;
  budget_min: number;
  budget_max: number;
  transport_types: string;
  companions: string;
  dietary_restrictions: string;
  accommodation_types: string;
  pace_preference: string;
  created_at: string;
  updated_at: string;
}

export interface Itinerary {
  id: number;
  title: string;
  destination: string;
  start_date: string;
  end_date: string;
  total_budget: number;
  actual_cost: number;
  status: 'draft' | 'confirmed' | 'completed';
  segments?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItineraryDay {
  id: number;
  itinerary_id: number;
  day_number: number;
  date: string;
  nodes: string;
  daily_budget: number;
  created_at: string;
}

export interface POICache {
  id: number;
  poi_type: string;
  poi_id: string;
  name: string;
  data: string;
  cached_at: string;
}

export interface FavoritePOI {
  id: number;
  poi_id: string;
  name: string;
  poi_type: string;
  address: string;
  location: string;
  data: string;
  created_at: string;
}

export interface PackingItem {
  id: number;
  itinerary_id: number;
  text: string;
  category: string;
  checked: boolean | number;
  source: 'auto' | 'manual';
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: number;
  itinerary_id: number;
  day_id: number | null;
  node_index: number | null;
  category: string;
  amount: number;
  note: string;
  payment_method: string;
  spent_at: string;
  created_at: string;
  updated_at: string;
}

export interface OfflineItineraryCache {
  id: number;
  itinerary_id: number;
  snapshot: string;
  cached_at: string;
  updated_at: string;
}

export interface ChatSession {
  id: number;
  session_type: string;
  content: string;
  metadata: string;
  created_at: string;
  updated_at?: string;
}

export interface AppConfig {
  id: number;
  key: string;
  value: string;
  updated_at: string;
}

export type ItineraryNode = {
  type: 'transport' | 'attraction' | 'dining' | 'hotel' | 'activity' | 'free_time';
  name: string;
  start_time: string;
  end_time: string;
  duration: number;
  budget: number;
  location?: { lat: number; lng: number };
  address?: string;
  notes?: string;
  booking_url?: string;
  reservation?: {
    order_no?: string;
    reserved_at?: string;
    qr_image?: string;
    notes?: string;
  };
  review?: {
    completed?: boolean;
    notes?: string;
    photo_placeholders?: string[];
  };
  completed?: boolean;
};

export type ItinerarySegment = {
  city: string;
  start_date: string;
  end_date: string;
  transport?: string;
  hotel?: string;
  day_numbers: number[];
  notes?: string;
};

export type OfflineItinerarySnapshot = {
  itineraryId: number;
  title: string;
  destination: string;
  cachedAt: string;
  summary: string;
  segments: ItinerarySegment[];
  days: Array<{
    day_number: number;
    date: string;
    route_text: string;
    places: Array<{
      name: string;
      type: ItineraryNode['type'];
      address?: string;
      location?: { lat: number; lng: number };
      time: string;
      notes?: string;
    }>;
  }>;
};

export type TripExecutionStatus = 'not_started' | 'in_progress' | 'paused' | 'completed';

export interface TripProgress {
  id: number;
  itinerary_id: number;
  status: TripExecutionStatus;
  current_day_id: number | null;
  current_node_index: number | null;
  started_at: string | null;
  completed_at: string | null;
  paused_at: string | null;
  resumed_at: string | null;
  updated_at: string;
}

export interface NodeCompletion {
  id: number;
  trip_progress_id: number;
  day_id: number;
  node_index: number;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
}

export type ItineraryPlan = {
  version: string;
  summary: string;
  destination: string;
  total_budget: number;
  days: {
    day: number;
    date: string;
    theme: string;
    nodes: ItineraryNode[];
    daily_budget: number;
  }[];
  alternatives?: string[];
  general_tips?: string[];
  packing_list?: string[];
  segments?: ItinerarySegment[];
};
