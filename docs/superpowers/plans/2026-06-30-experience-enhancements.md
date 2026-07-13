# Experience Enhancements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add node-level expense shortcuts, reservation metadata, a richer local template marketplace, and speech input for the AI assistant.

**Architecture:** Keep data close to existing structures. Expenses continue using the `expenses` table. Reservations live in `ItineraryNode` JSON. Template enhancements stay in `ItinerariesPage`. Speech input stays in `ChatPage`.

**Tech Stack:** React, TypeScript, Vite, Tauri, existing UI components, Web Speech API.

---

### Task 1: Data Model And Reservation Editing

**Files:**
- Modify: `src/types/database.ts`
- Modify: `src/components/NodeEditForm.tsx`

- [ ] Add `reservation` to `ItineraryNode`.
- [ ] Add reservation fields to the node edit form.
- [ ] Preserve existing node save behavior.

### Task 2: Node-Level Expense UX

**Files:**
- Modify: `src/pages/ItineraryDetailPage.tsx`

- [ ] Calculate actual spend per day/node from `expenses`.
- [ ] Show planned and actual spend on daily node cards.
- [ ] Add a "记一笔" quick action on each node that pre-fills the budget tab expense form.
- [ ] Show reservation summary on node cards when present.

### Task 3: Template Marketplace

**Files:**
- Modify: `src/pages/ItinerariesPage.tsx`

- [ ] Extend template metadata with category, audience, highlights, and difficulty.
- [ ] Add more local templates.
- [ ] Add category filtering and richer template cards.
- [ ] Keep one-click creation behavior unchanged.

### Task 4: AI Speech Input

**Files:**
- Modify: `src/pages/ChatPage.tsx`

- [ ] Add speech recognition type declarations local to the component.
- [ ] Add microphone state and button.
- [ ] Fill recognized speech into the input box.
- [ ] Handle unsupported browsers and recognition errors with toasts.

### Task 5: Verification

**Files:**
- Run project commands only.

- [ ] Run `npm run lint`.
- [ ] Run `npm run build`.
- [ ] Run targeted `git diff --check`.
