# Advanced Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement offline itinerary cache snapshots, trip review, explicit preference memory, and multi-city route display.

**Architecture:** Extend existing optional JSON data instead of forcing disruptive migrations. Add a focused offline cache service for itinerary snapshots, use existing itinerary day node JSON for reviews, and use existing user preferences for explicit preference memory.

**Tech Stack:** React, TypeScript, Vite, Tauri SQL plugin, existing UI components.

---

### Task 1: Types And Persistence

**Files:**
- Modify: `src/types/database.ts`
- Modify: `src/lib/db.ts`
- Modify: `src/lib/db-services.ts`

- [ ] Add segment and offline cache types.
- [ ] Add optional `segments` column to itineraries.
- [ ] Add `offline_itinerary_cache` table and service helpers.

### Task 2: Offline Itinerary Cache

**Files:**
- Create: `src/services/offlineItineraryService.ts`
- Modify: `src/pages/ItineraryDetailPage.tsx`

- [ ] Build snapshots from itinerary, days, and node data.
- [ ] Save and load snapshots.
- [ ] Add an offline cache tab in itinerary details.

### Task 3: Trip Review

**Files:**
- Modify: `src/pages/ItineraryDetailPage.tsx`

- [ ] Summarize completed and pending nodes from node review/completed flags.
- [ ] Allow editing node review notes and photo placeholder links.
- [ ] Save review fields back into day nodes.

### Task 4: Preference Memory

**Files:**
- Modify: `src/pages/ItineraryDetailPage.tsx`

- [ ] Infer pace, travel types, budget, and accommodation signals from current itinerary.
- [ ] Save inferred values through `UserPreferencesService`.
- [ ] Show a clear toast after saving.

### Task 5: Multi-City Route View

**Files:**
- Modify: `src/pages/ItineraryDetailPage.tsx`
- Modify: `src/services/itineraryGenerator.ts`

- [ ] Add optional segments to generated plans.
- [ ] Show segment cards from itinerary metadata or fallback single segment.

### Task 6: Verification

**Files:**
- Run project commands only.

- [ ] Run `npm run lint`.
- [ ] Run `npm run build`.
- [ ] Run targeted `git diff --check`.
