# Sahayak — Full-Stack Implementation Plan (Frontend & Backend)

> **Product**: Sahayak — Kolkata's hands-free, voice-first assistant for senior citizens and persons with disabilities.
> **Languages**: Bengali (`bn-IN`), Hindi/Hinglish (`hi-IN`), and English (`en-IN`), including mixed-language utterances.

---

## 1. Current Repository Status

### Frontend (`client/`) — Prototype Built
- **Landing & Info**: `/` (`HeroSection`, `ScreenShowcase` continuous slider, `ThreeColumnsSection` with *Why Choose Sahayak?*, *Trusted by Kolkata* carousel, and *Safe. Accessible. Reliable.* banner, `Header` with language switcher + Login/Sign Up, `Footer`, and accessible modals).
- **Voice Demo**: `/app` with large mic button, wake-word (`"Sahayak"`) option, browser `SpeechRecognition` + `SpeechSynthesis`, 8-second silence handling, 2-failure `TapFallbackGrid`, mixed-language NLU (`src/lib/speech/nlu.ts`), read-back confirmation (`"Haan"` / `"Yes"` / `"Hyan"` vs `"Na"` / `"Cancel"`), mid-flow corrections, and 5-second Emergency SOS countdown.
- **Auth & Support Pages**: `/login`, `/signup`, `/settings`, `/history`.

### Backend (`server/`) — Folder & File Skeleton Ready
- Directory structure scaffolded under `server/src/` (`config`, `routes`, `controllers`, `services/llm`, `services/intents`, `services/mock`, `models`, `validators`, `middleware`, `utils`, `seed`, `tests`).
- Files are currently empty stubs ready for implementation.

---

## 2. Frontend Plan (`client/`)

### Phase F1 — Design System & Multilingual Core (Completed)
- Flat palette: Cream `#FBF6EC`, Ink `#1A1A17`, Taxi Yellow `#F5B50A`, Deep Green `#1F5D3A`, Emergency Red `#B3261E`, Divider `#E3DACA`.
- Typography: `Noto Serif` (headings), `Noto Sans` (body), `Noto Sans Bengali`, `Noto Sans Devanagari`.
- Accessibility: `18px+` body text, `48px+` tap targets, `7:1+` contrast, `useReducedMotion()` support, icons paired with text labels.
- Localization stored in `src/content/{en,bn,hi}.ts` via `LanguageContext` (`localStorage` wrapped in `try/catch`).

### Phase F2 — Post-Auth User Dashboard & Onboarding (`/app`, `/login`, `/signup`)
- **OTP / Phone Auth Flow**: Connect `/login` and `/signup` to backend auth endpoints (passwordless mobile OTP + session token) and redirect authenticated users to `/app`.
- **First-Time 3-Step Setup** (voice-or-tap friendly, skippable):
  1. Save Home pickup address (e.g., `"Gariahat, Kolkata"`).
  2. Add 2 family/emergency contacts for calling & SOS.
  3. Save CESC Consumer ID and daily medicines.
- **Personalized `/app` Dashboard**:
  - Personalized greeting (`"Namaskar, <Name>!"`).
  - Today's summary strip (next medicine reminder + due CESC bill).
  - Real-time status cards for active cab ride, pending CESC payment, active reminder, or SOS dispatch.

### Phase F3 — API Wiring (`client/src/lib/api/`)
Replace client-side demo fallbacks with live backend calls when `NEXT_PUBLIC_API_URL` is set (keeping local fallback for offline resilience):
- `understand.ts` → `POST /api/understand` (send `{ transcript, language, pendingActionId }`).
- `actions.ts` → `POST /api/actions/:id/confirm` and `POST /api/actions/:id/cancel`.
- `contacts.ts` → `GET/POST/DELETE /api/contacts` and `/api/favourites`.
- Wire `/settings` to persist contacts, essentials, home address, and voice speed preferences.
- Wire `/history` to `GET /api/history` with a `"Delete My History"` privacy action.

### Phase F4 — Frontend Verification & Testing
- Unit tests in `client/tests/` for `detectMixedLanguage`, `isExplicitYes`/`isExplicitNo`, `fuzzyMatchContact`, and `evaluateUtterance` (cab, CESC bill, call, reminder, order, SOS, corrections).
- End-to-end checks across `390px` (mobile), `768px` (tablet), and `1280px` (desktop) in `bn`, `hi`, and `en`.

---

## 3. Backend Plan (`server/`)

### Phase B1 — Core Server, Config & Middleware
- **`server/package.json` & `tsconfig.json`**: Express, Mongoose, Zod, `cors`, `helmet`, `express-rate-limit`, `dotenv`, `tsx` / TypeScript build scripts.
- **`src/config/`**:
  - `env.ts`: Validate `PORT`, `MONGODB_URI`, `LLM_API_KEY`, `CLIENT_URL` with Zod.
  - `db.ts`: Mongoose connection with graceful shutdown.
  - `cors.ts`: Restrict origins to `CLIENT_URL`.
- **`src/middleware/` & `src/utils/`**:
  - `requestId.ts`, `logger.ts`, `rateLimiter.ts`, `validate.ts` (Zod body/params validation), `notFound.ts`, `errorHandler.ts`, `ApiError.ts`, `asyncHandler.ts`.

### Phase B2 — MongoDB Models (`src/models/`)
- `User.ts`: `{ name, phone, preferredLanguage ('bn' | 'hi' | 'en'), homeAddress, cescConsumerId, voiceRate }`.
- `Contact.ts`: `{ userId, name, relation, phone, aliases[], isEmergency }`.
- `Reminder.ts`: `{ userId, medicine, scheduleTime, active, lastTakenAt }`.
- `FavouriteItem.ts`: `{ userId, label, category, price, aliases[] }`.
- `PendingAction.ts`: `{ userId, task, slots, readbackText, language, status ('pending' | 'confirmed' | 'cancelled' | 'expired'), expiresAt }` (TTL index e.g. 5 minutes so stale actions never execute accidentally).
- `ActionLog.ts`: `{ userId, task, summary, metadata, status, createdAt }` for rides, CESC bills, calls, reminders, orders, and SOS history.

### Phase B3 — Mixed-Language NLU & Intent Engine (`src/services/`)
- **`src/services/llm/`**:
  - `prompt.ts`: System prompt instructing strict JSON output for Bengali, Hindi/Hinglish, and English mixed sentences; rule to ask at most one short clarifying question when a slot is missing and never guess addresses or amounts.
  - `schema.ts`: Zod schema validating `{ language, intent, slots, missingSlot, replyText }`.
  - `llm.service.ts`: Calls LLM provider using `LLM_API_KEY`, validates JSON output, falls back automatically to `keywordFallback.ts` on timeout/failure.
  - `keywordFallback.ts`: Deterministic mixed-language regex/keyword + fuzzy matcher fallback.
- **`src/services/pendingAction.service.ts`**:
  - Creates/updates `PendingAction` during multi-turn clarification or mid-confirmation corrections.
  - Executes the intent handler ONLY upon explicit confirmation (`confirm`), or marks cancelled (`cancel`).
- **`src/services/intents/` & `src/services/mock/`**:
  - `bookCab.handler.ts` + `cab.mock.ts`: Calculates route (`Home → Destination`), AC/Non-AC fare estimate, and creates simulated booking reference.
  - `payBill.handler.ts` + `bill.mock.ts`: Looks up CESC bill by `consumerId`, enforces spoken/explicit confirmation of exact amount before marking paid.
  - `callContact.handler.ts`: Fuzzy-matches saved `Contact`, returns contact card / `tel:` link payload.
  - `setReminder.handler.ts`: Saves medicine & time to `Reminder` model.
  - `orderItems.handler.ts` + `order.mock.ts`: Matches `FavouriteItem` list and creates simulated order.
  - `sendSos.handler.ts`: Logs emergency coordinates & notifies saved `isEmergency` contacts (SMS/WhatsApp adapter hook).

### Phase B4 — REST API Routes & Seed Data (`src/routes/`, `src/controllers/`, `src/seed/`)
- `GET /api/health` → service & DB health check.
- `POST /api/understand` → accepts `{ transcript, language, pendingActionId? }`, returns `{ pendingActionId, language, task, details, missingField, replyText, needsConfirmation }`.
- `POST /api/actions/:id/confirm` & `POST /api/actions/:id/cancel` → confirms or cancels a `PendingAction` and writes `ActionLog`.
- `GET/POST/DELETE /api/contacts`, `/api/reminders`, `/api/favourites`.
- `GET/DELETE /api/history` → lists or clears user `ActionLog` entries.
- `src/seed/seed.ts` + `data/{contacts,favourites,bills}.json` → seeds realistic Kolkata demo data.

### Phase B5 — Backend Testing
- Integration tests in `server/tests/` covering `/api/health`, `/api/understand` (mixed Bengali/Hindi/English sentences, missing slot follow-ups, corrections), `/api/actions/:id/confirm` & `/cancel`, and `PendingAction` expiration.

---

## 4. End-to-End Customer Workflow (Connected)

1. User visits `/` → picks language (`বাংলা | हिन्दी | English`) → signs in at `/login` or `/signup` → lands on `/app`.
2. User taps the big mic button (or says `"Sahayak"`) and speaks: e.g., `"Ami bari theke station jabo, ekta cab book koro, AC lagbe na."`
3. Frontend sends transcript to `POST /api/understand` → Backend extracts intent + slots (using `llm.service.ts` or `keywordFallback.ts`) and creates a `PendingAction`.
4. If a slot is missing, frontend speaks and displays one short question; if complete, frontend reads details back aloud (`"Bari theke station, non-AC cab, bhara proy ₹180. Ami ki book kore debo?"`) and renders the large confirmation card.
5. Only when the user says `"Haan"` / `"Yes"` / `"Hyan"` (or taps **Confirm**), frontend calls `POST /api/actions/:id/confirm` → Backend executes the handler, logs to `ActionLog`, and returns `"Done"`.
6. **Emergency SOS exception**: Triggers a 5-second red countdown with a large **Cancel** button; if not cancelled, dispatches live GPS coordinates to saved emergency contacts via `sendSos.handler.ts`.

---

## 5. Privacy, Accessibility & Deployment Checklist
- Store no sensitive voice audio permanently; allow one-tap history deletion.
- Enforce rate limiting (`rateLimiter.ts`), Zod input validation (`validate.ts`), and CORS (`CLIENT_URL`).
- Run CI (`typecheck`, `lint`, `build`, and `tests`) on both `client/` and `server/` via `.github/workflows/ci.yml`.
