# Sahayak REST API Reference

Base URL: `http://localhost:5000/api` (configured via `PORT` on server and `NEXT_PUBLIC_API_URL` on client).

All request bodies and ObjectId route parameters are validated with Zod (`server/src/validators/`). Invalid ObjectIds return `HTTP 400`.

---

## 1. Health & Voice Token

### `GET /api/health`
Returns service health and MongoDB connection status.

**Response `200 OK`**
```json
{
  "status": "ok",
  "service": "sahayak-backend",
  "timestamp": "2026-11-29T11:01:24.899Z",
  "database": true
}
```

### `GET /api/voice/token`
Returns an ephemeral speech-to-text configuration/token for Wispr Flow (`server/src/routes/voice.routes.ts`). Returns `503` if the voice token provider is unavailable or unconfigured.

---

## 2. Natural Language Understanding

### `POST /api/understand`
Detects user language (`hi`, `en`), intent (`book_cab`, `pay_bill`, `call_contact`, `set_reminder`, `send_sos`, `order_items`, or `unknown`), extracts slots, enforces single-question clarification, and creates or updates a `PendingAction` when actionable.

**Request Body**
```json
{
  "transcript": "Mujhe ghar se railway station jaana hai, ek cab book karo, AC nahi chahiye.",
  "language": "hi",
  "pendingActionId": null,
  "existingTask": null,
  "existingSlots": null,
  "missingField": null,
  "inConfirmationPhase": false
}
```
- `transcript`: `string` (`1–1000` chars, trimmed, required)
- `language`: `'hi' | 'en' | 'mixed'` (default `'en'`; `'mixed'` maps to `'hi'`)
- `pendingActionId`, `existingTask`, `existingSlots`, `missingField`: optional multi-turn context
- `inConfirmationPhase`: `boolean` (default `false`)

**Response `200 OK`**
```json
{
  "pendingActionId": "6b0c06058ad67ccdb33252d4",
  "language": "hi",
  "task": "book_cab",
  "details": {
    "task": "book_cab",
    "data": {
      "pickup": "Green Park, New Delhi",
      "drop": "Railway Station",
      "fareEstimate": 180,
      "ac": false
    }
  },
  "missingField": null,
  "replyText": "Green Park, New Delhi se Railway Station, Non-AC cab, kiraya lagbhag ₹180. Kya main book kar doon?",
  "needsConfirmation": true,
  "decisionSource": "keywordFallback",
  "source": "fallback"
}
```

**Validation Errors (`400 Bad Request`)**
Empty or `>1000`-char `transcript` returns:
```json
{
  "success": false,
  "error": "Validation failed",
  "details": []
}
```

---

## 3. Pending Actions (Confirm / Cancel Lifecycle)

Actions are **never executed automatically** during `/api/understand`. They execute only when explicitly confirmed via `/api/actions/:id/confirm`.

### `POST /api/actions`
Creates a `PendingAction` directly (used by tap-fallback cards).

**Request Body**
```json
{
  "task": "book_cab",
  "slots": { "pickup": "Home", "drop": "Station", "ac": false, "fareEstimate": 180 },
  "readbackText": "Home to Station, Non-AC cab, fare about ₹180.",
  "language": "en"
}
```

### `POST /api/actions/:id/confirm`
Atomically confirms and executes a pending action, then logs it to `ActionLog`.
- `200 OK`: `{ "success": true, "task": "...", "summary": "...", "data": { ... } }`
- `400 Bad Request`: Invalid ObjectId, expired action, or previously cancelled action
- `404 Not Found`: Action not found or belongs to another user
- `409 Conflict`: Concurrent double-confirmation attempt

### `POST /api/actions/:id/cancel`
Cancels a pending action without executing it.

---

## 4. User Profile & Dashboard Summary

### `GET /api/users/me`
Returns the active user profile (`name`, `preferredLanguage`, `homeAddress`, `cescConsumerId`, `voiceRate`).

### `PATCH /api/users/me`
Updates profile preferences (`name`, `preferredLanguage`, `homeAddress`, `cescConsumerId`, `voiceRate` in `0.5–1.5`).

### `GET /api/summary`
Returns next medicine reminder (`nextReminder`) and unpaid electricity bill summary (`dueBill`).

---

## 5. Contacts, Reminders, Favourites & History

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/contacts` | `GET` | List saved family & emergency contacts |
| `/api/contacts` | `POST` | Add contact (`name`, `relation`, `phone`, `aliases[]`, `isEmergency`) |
| `/api/contacts/:id` | `DELETE` | Delete contact by ObjectId |
| `/api/reminders` | `GET` | List medicine reminders |
| `/api/reminders` | `POST` | Create reminder (`medicine`, `scheduleTime`, `repeat`) |
| `/api/reminders/:id` | `DELETE` | Delete reminder by ObjectId |
| `/api/favourites` | `GET` | List saved essential items |
| `/api/favourites` | `POST` | Add essential (`label`, `category`, `price`, `aliases[]`) |
| `/api/favourites/:id` | `DELETE` | Delete essential by ObjectId |
| `/api/history` | `GET` | List completed/cancelled `ActionLog` entries |
| `/api/history` | `DELETE` | Clear user `ActionLog` entries (`{ success, count, message }`) |

---

## 6. Voice STT & TTS Endpoints

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/voice/status` | `GET` | Reports configured speech providers (`deepgramConfigured`, `murfConfigured`, `sttProvider`, `ttsProvider`) without exposing keys |
| `/api/voice/transcribe` | `POST` | Accepts raw `audio/wav` payload and proxies to Deepgram Nova-3 (`?language=hi-IN\|en-IN\|multi`) |
| `/api/voice/tts` | `POST` | Synthesizes speech via Murf AI (`/v1/speech/generate`) for `{ text, language, voiceRate }` |
