# Experience Enhancements Design

## Goal

Improve the second-tier travel experience features without changing the app's core architecture: node-level expense entry, reservation details, richer itinerary templates, and speech input for the AI assistant.

## Scope

- Node-level expense entry uses the existing `expenses` table and existing `day_id` plus `node_index` fields.
- Reservation data is stored inside each `ItineraryNode` JSON object to avoid a database migration for per-node metadata.
- Template marketplace remains local and built-in for this release, with richer metadata and more curated templates.
- AI speech input uses browser/WebView speech recognition when available and falls back to a clear unsupported message.

## UX Design

- Daily itinerary nodes show planned budget, actual spend, and quick actions.
- Each node can open the existing edit form to manage reservation info: order number, reservation time, QR/image link, and notes.
- The budget tab keeps the current expense dashboard, while daily nodes provide faster context-aware expense entry.
- The template picker becomes a lightweight marketplace with category filters, audience tags, duration, budget, highlights, and one-click creation.
- The AI assistant input bar gets a microphone button. Recognized text fills the input box for user confirmation before sending.

## Data Design

`ItineraryNode` gains:

- `reservation?: { order_no?: string; reserved_at?: string; qr_image?: string; notes?: string }`

Existing `Expense` rows remain the source of truth for actual spending.

## Error Handling

- Invalid expense amount still shows a toast.
- Unsupported speech recognition shows a toast and leaves the input unchanged.
- Speech errors stop recording and surface a short message.
- Template creation keeps the existing error state.

## Verification

- `npm run lint`
- `npm run build`
- Targeted `git diff --check` for modified files.
