import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Itinerary, UserPreferences } from "@/types/database";

interface LLMConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
}

interface AppState {
  // LLM Config
  llmConfig: LLMConfig;
  setLLMConfig: (config: Partial<LLMConfig>) => void;

  // User Preferences
  userPreferences: UserPreferences | null;
  setUserPreferences: (prefs: UserPreferences | null) => void;

  // Itineraries
  itineraries: Itinerary[];
  setItineraries: (itineraries: Itinerary[]) => void;
  currentItinerary: Itinerary | null;
  setCurrentItinerary: (itinerary: Itinerary | null) => void;

  // UI State
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  error: string | null;
  setError: (error: string | null) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      // LLM Config
      llmConfig: {
        apiKey: "",
        model: "deepseek-v4-flash",
        baseUrl: "https://api.deepseek.com",
      },
      setLLMConfig: (config) =>
        set((state) => ({
          llmConfig: { ...state.llmConfig, ...config },
        })),

      // User Preferences
      userPreferences: null,
      setUserPreferences: (prefs) => set({ userPreferences: prefs }),

      // Itineraries
      itineraries: [],
      setItineraries: (itineraries) => set({ itineraries }),
      currentItinerary: null,
      setCurrentItinerary: (itinerary) => set({ currentItinerary: itinerary }),

      // UI State
      isLoading: false,
      setIsLoading: (loading) => set({ isLoading: loading }),
      error: null,
      setError: (error) => set({ error }),
    }),
    {
      name: "smarttrip-storage",
      partialize: (state) => ({
        llmConfig: state.llmConfig,
      }),
    }
  )
);
