# Advanced Features Design

## Goal

Add V1 versions of the third-tier advanced travel features: offline map data cache, trip review, preference memory, and multi-city itinerary support.

## Scope

- Offline cache stores itinerary places, addresses, coordinates, node order, and route text summaries. It does not cache map tiles.
- Trip review is local and appears in itinerary details after completion or any time the user opens the tab.
- Preference memory is explicit: users choose to save learned preferences from an itinerary.
- Multi-city support is backward compatible by adding optional segment metadata to itineraries and itinerary plans.

## Data Model

- `ItineraryNode.address?: string`
- `ItineraryNode.review?: { completed?: boolean; notes?: string; photo_placeholders?: string[] }`
- `ItinerarySegment` describes city, date range, transport, hotel, and day numbers.
- `Itinerary.segments?: string | null` is optional for compatibility.

## UX

- Itinerary details gain tabs for offline cache, trip review, and multi-city route.
- Offline cache can generate a local snapshot and view cached key route/place text.
- Trip review summarizes completed nodes, actual spend, budget difference, and allows notes/photos placeholders per node.
- Preference memory has a button to save inferred preferences into the existing user preferences row.
- Multi-city route view groups days by segment when available and otherwise shows the current destination as a single segment.

## Verification

- `npm run lint`
- `npm run build`
- Targeted `git diff --check`
