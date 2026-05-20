import { HashRouter as Router, Routes, Route } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import HomePage from "@/pages/HomePage";
import ItinerariesPage from "@/pages/ItinerariesPage";
import ItineraryDetailPage from "@/pages/ItineraryDetailPage";
import TripExecutionPage from "@/pages/TripExecutionPage";
import ChatPage from "@/pages/ChatPage";
import PreferencesPage from "@/pages/PreferencesPage";
import SettingsPage from "@/pages/SettingsPage";
import MapPage from "@/pages/MapPage";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<HomePage />} />
          <Route path="itineraries" element={<ItinerariesPage />} />
          <Route path="itineraries/:id" element={<ItineraryDetailPage />} />
          <Route path="itineraries/:id/execute" element={<TripExecutionPage />} />
          <Route path="map" element={<MapPage />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="preferences" element={<PreferencesPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
