# LLM Stream Priority Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make AI chat streaming use real SSE first in desktop/web contexts, falling back to the existing Tauri command if SSE fails.

**Architecture:** Keep non-streaming `chat()` unchanged and low-risk. Change only `LLMService.chatStream()` so it calls the existing SSE parser first via the shared HTTP client, then falls back to `llm_chat` for one-shot output.

**Tech Stack:** React, TypeScript, Vite, Tauri 2, `@tauri-apps/plugin-http`.

---

### Task 1: Prefer SSE For Streaming

**Files:**
- Modify: `src/services/llm.ts`

- [ ] **Step 1: Confirm current behavior**

Current `chatStream()` calls Tauri `llm_chat` first when available, so desktop streaming receives one full response.

- [ ] **Step 2: Update streaming priority**

Change `chatStream()` to call `chatStreamWithFetch()` first. If it throws, log the SSE failure and call a new `chatStreamWithTauriFallback()` helper.

- [ ] **Step 3: Route SSE through shared HTTP client**

Change `chatStreamWithFetch()` from global `fetch` to `httpFetch` so Tauri desktop can use `@tauri-apps/plugin-http`.

- [ ] **Step 4: Verify**

Run `npm run lint`, `npm run build`, and `cargo check`. Expected: all pass; Vite chunk warnings are acceptable.
