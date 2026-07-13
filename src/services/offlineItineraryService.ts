import type {
  Itinerary,
  ItineraryDay,
  ItineraryNode,
  ItinerarySegment,
  OfflineItinerarySnapshot,
} from "@/types/database";

function parseNodes(nodesJson: string): ItineraryNode[] {
  try {
    const nodes = JSON.parse(nodesJson);
    return Array.isArray(nodes) ? nodes : [];
  } catch {
    return [];
  }
}

export function parseItinerarySegments(itinerary: Itinerary, days: ItineraryDay[]): ItinerarySegment[] {
  if (itinerary.segments) {
    try {
      const segments = JSON.parse(itinerary.segments) as ItinerarySegment[];
      if (Array.isArray(segments) && segments.length > 0) {
        return segments;
      }
    } catch {
      // Fall back to a single destination segment.
    }
  }

  return [
    {
      city: itinerary.destination || "未命名目的地",
      start_date: itinerary.start_date,
      end_date: itinerary.end_date,
      day_numbers: days.map((day) => day.day_number),
      transport: "按每日行程安排",
      notes: "单城市行程",
    },
  ];
}

export function buildOfflineItinerarySnapshot(
  itinerary: Itinerary,
  days: ItineraryDay[]
): OfflineItinerarySnapshot {
  const segments = parseItinerarySegments(itinerary, days);
  const snapshotDays = days.map((day) => {
    const nodes = parseNodes(day.nodes);
    const places = nodes.map((node) => ({
      name: node.name,
      type: node.type,
      address: node.address,
      location: node.location,
      time: `${node.start_time || "--:--"}-${node.end_time || "--:--"}`,
      notes: node.notes,
    }));
    const routeText = places.length > 0
      ? places.map((place, index) => `${index + 1}. ${place.name}（${place.time}）`).join(" -> ")
      : "当天暂无路线节点";

    return {
      day_number: day.day_number,
      date: day.date,
      route_text: routeText,
      places,
    };
  });

  return {
    itineraryId: itinerary.id,
    title: itinerary.title,
    destination: itinerary.destination,
    cachedAt: new Date().toISOString(),
    summary: `${itinerary.title} · ${itinerary.start_date} 至 ${itinerary.end_date} · ${snapshotDays.length} 天`,
    segments,
    days: snapshotDays,
  };
}

export function parseOfflineItinerarySnapshot(snapshot: string): OfflineItinerarySnapshot | null {
  try {
    const parsed = JSON.parse(snapshot) as OfflineItinerarySnapshot;
    return parsed?.itineraryId ? parsed : null;
  } catch {
    return null;
  }
}
