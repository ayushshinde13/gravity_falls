# Sahayak — Full-Stack Implementation Plan (Frontend & Backend)

> **Product**: Sahayak — Kolkata's hands-free, voice-first assistant for senior citizens and persons with disabilities.  
> **Languages**: Bengali (`bn-IN`), Hindi/Hinglish (`hi-IN`), and English (`en-IN`), including mixed-language utterances.  
> **Status**: Completed full-stack implementation across `client/` and `server/`.

---

## 1. Product Rules Enforced Everywhere

1. **No Auth / No Forms**: NO login, signup, phone input, or OTP anywhere in the application. Users enter directly as fixed demo user `demo_user_kolkata` (`Basanti Roy`, Gariahat, Kolkata).
2. **No Typing**: No text-entry inputs in the primary user flow. Interface operates via voice-first interaction and large tap buttons.
3. **Explicit Yes / No**: Nothing involving financial transactions, cab rides, phone calls, medicine reminders, orders or alerts happens without an explicit spoken `"Yes"`, `"Haan"`, `"Hyan"`, `"Thik ache"` or tap on **Confirm**. Enforced atomically on the backend.
4. **Visible Demo Badges**: Every simulated service (cab booking, CESC bill payment, medicine order, emergency alert) displays a prominent `Demo` label.
5. **Fail-Safe Offline Resilience**: If `NEXT_PUBLIC_API_URL` is unset or backend is offline, the client seamlessly falls back to client-side NLU and local mock execution.

---

## 2. Completed Frontend Implementation (`client/`)

### Phase F1 — Design System & Accessibility (Done)
- Warm flat palette: Cream `#FBF6EC`, Ink `#1A1A17`, Taxi Yellow `#F5B50A`, Deep Green `#1F5D3A`, Emergency Red `#B3261E`, Divider `#E3DACA`.
- 18px+ typography, 48px+ tap targets, 7:1+ contrast, `useReducedMotion` support, icon + text pairings.
- Multilingual copy in `src/content/{en,bn,hi}.ts` with `LanguageContext`.

### Phase F2 — Auth Cleanup, Navigation & Landing Page Preservation (Done)
- Preserved original landing page (`/`) design, copy, structure, showcase, header, and modals intact as requested.
- Preserved `/login` and `/signup` presentation pages for full fidelity with landing page links, with direct link to the voice assistant `/app`.
- Landing page (`/`) and Voice Demo (`/app`) are separate routes.
- Stored fixed demo user ID `demo_user_kolkata` in `src/lib/constants.ts`.
- Removed text typing input box from main demo screen in favor of voice-first interaction and tap-friendly quick sample chips.

### Phase F3 — Voice Interaction & Emergency Refinements (Done)
- Constants updated: Silence timeout set to `6000ms`, `TapFallbackGrid` shown after `3 failures`.
- Spoken confirmation helpers updated:
  - Yes words: `haan`, `hyan`, `ha`, `yes`, `thik ache`, `okay`, `ji` (and native script equivalents).
  - No words: `na`, `nahi`, `cancel`, `thak` (and native script equivalents).
- Emergency SOS flow:
  - Removed auto-dispatch interval countdown.
  - Assistant asks once: *"Send help alert to Rahul and your neighbour now? Say yes."*
  - Shows large red **Send alert** button + **Cancel** button.
  - Sends alert only upon explicit spoken yes or tap.
- Wake-word toggle:
  - Default OFF with note: *"Optional (default OFF). Keeps mic on. Tap-to-speak is default."*
- Retry Strategy:
  - Rotates recognition language (`bn-IN`, `hi-IN`, `en-IN`) on low confidence.
  - Prompts user to repeat, keeps highest-confidence result, reads back understood text and asks yes/no.
- Cards:
  - Added visible `Demo` badge to `CabCard`, `BillCard`, `OrderCard`, and `SosCard`.

### Phase F4 — API Integration & Dashboard (Done)
- Created `src/lib/api/` client modules: `client.ts`, `understand.ts`, `actions.ts`, `contacts.ts`, `users.ts`, `reminders.ts`, `favourites.ts`, `history.ts`, `summary.ts`.
- Added Today's `SummaryStrip` in `/app` (next medicine reminder + due CESC bill).
- Wired `/settings` to tap-based home address and voice speed updates, saved contacts, and essentials.
- Wired `/history` to ActionLog history with one-tap history deletion.

---

## 3. Completed Backend Implementation (`server/`)

### Phase B1 — Core Server, Config & Middleware (Done)
- Express + TypeScript + NodeNext configuration with scripts (`dev`, `build`, `start`, `seed`, `test`, `typecheck`).
- `src/config/env.ts`: Validates `PORT`, `MONGODB_URI`, `CLIENT_URL`, `LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY` with Zod.
- `src/config/db.ts`: Mongoose connection with graceful shutdown (`SIGINT`, `SIGTERM`).
- `src/config/cors.ts`: Restricts origins to `CLIENT_URL`.
- Middleware: `requestId`, `logger`, `rateLimiter`, `validate` (Zod), `notFound`, `errorHandler`, `ApiError`, `asyncHandler`.
- Demo User Middleware (`src/middleware/demoUser.ts`): Automatically attaches seeded Kolkata user to every request. No auth routes or session cookies.

### Phase B2 — MongoDB Models & Seed Data (Done)
- `User`: `{ name, preferredLanguage, homeAddress, cescConsumerId, voiceRate }` (No password, OTP or phone fields).
- `Contact`: `{ userId, name, relation, phone, aliases, isEmergency }`.
- `Reminder`: `{ userId, medicine, scheduleTime, repeat, active }`.
- `FavouriteItem`: `{ userId, label, category, price, aliases }`.
- `PendingAction`: `{ userId, task, slots, readbackText, language, status, expiresAt }` with TTL index on `expiresAt`.
- `ActionLog`: `{ userId, task, summary, metadata, status, createdAt }` with compound index on `{ userId: 1, createdAt: -1 }`.
- `src/seed/seed.ts`: Seeds demo user `Basanti Roy`, Gariahat home, CESC consumer ID `CESC-700019`, emergency contacts (`Rahul`, `Riya`, `Dr. Sen`), reminders, favourites, and bill.

### Phase B3 — Understanding & Confirmation Engine (Done)
- `POST /api/understand`: Validates request, extracts intent via `services/llm/` (with strict prompt rules for mixed Bengali/Hindi/English) and creates a `PendingAction` in MongoDB.
- `services/llm/keywordFallback.ts`: Resilient offline regex & fuzzy fallback matcher used on any LLM failure or timeout.
- `POST /api/actions/:id/confirm`:
  - Atomic `findOneAndUpdate({ _id, status: 'pending' }, { status: 'confirmed' })` to prevent double-execution from double taps.
  - Explicit 5-minute code expiration check (`expiresAt < new Date()`).
  - Executes intent handlers (`bookCab`, `payBill`, `setReminder`, `callContact`, `orderItems`, `sendSos`).
  - Writes completed record to `ActionLog`.
- `POST /api/actions/:id/cancel`: Marks pending action cancelled and records cancellation in `ActionLog`.
- Mock Services in `services/mock/`: Clearly labeled demo mock services for cab bookings, CESC bill receipts, store orders, and simulated emergency notification logger.

### Phase B4 — REST API Endpoints (Done)
- `GET /api/health`: Health status & database connection state.
- `GET /api/users/me` & `PATCH /api/users/me`: Profile retrieval and tap-to-update address/voice speed.
- `GET/POST/DELETE /api/contacts`: Manage family and emergency contacts.
- `GET/POST/DELETE /api/reminders`: Manage medicine reminders.
- `GET/POST/DELETE /api/favourites`: Manage reorderable essentials.
- `GET/DELETE /api/history`: View and clear audited action logs.
- `GET /api/summary`: Retrieve next reminder and due CESC bill for dashboard strip.

---

## 4. Verification & Automated Tests (Done)

- **Client Tests** (`client/tests/`):
  - `yesNo.test.ts`: Verifies all yes words (`haan`, `hyan`, `ha`, `yes`, `thik ache`, `okay`, `ji`) and no words (`na`, `nahi`, `cancel`, `thak`).
  - `languages.test.ts`: Verifies mixed-language detection across Bengali, Devanagari, Roman Bengali, and Roman Hindi.
  - `nameMatch.test.ts`: Verifies direct alias match and fuzzy Levenshtein distance contact matching.
- **Server Tests** (`server/tests/`):
  - `pendingAction.test.ts`: Verifies atomic prevention of double-confirmations (409 Conflict) and in-code rejection of expired actions (400 Bad Request).
- **TypeScript & Build Verification**:
  - `npm run typecheck` passes with zero errors on both client and server.
  - `npm run build` generates optimized production builds for both client and server.
  - All 14 tests pass cleanly.
