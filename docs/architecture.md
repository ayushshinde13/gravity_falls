# Sahayak — System Architecture & Technical Specifications
**Kolkata's Voice-First Assistant for Senior Citizens and Persons with Disabilities**
**Team: Gravity Falls**

---

## 1. Executive Summary & Problem Space

### 1.1 The Challenge
Standard digital interfaces present severe cognitive, visual, and motor barriers for elderly individuals and persons with disabilities in Kolkata:
- **Navigation & Fine Motor Strain**: Tiny tap targets, nested navigation tabs, and complex form fields.
- **Cognitive Anxiety**: Multi-step payment confirmations and unexpected OTP messages.
- **Language & Script Barriers**: Kolkata residents colloquialise daily communication by naturally interweaving Bengali, Hindi, and English (e.g., *"Ami bari theke station jabo, ekta cab book koro, AC lagbe na"*). Commercial assistants often reject or misinterpret these mixed-language phrases.

### 1.2 The Sahayak Architectural Solution
Sahayak operates on five non-negotiable architectural pillars:
1. **Zero-Friction Identity**: No login, signup, phone numbers, passwords, or OTP forms. Every session attaches the pre-seeded resident **Basanti Roy** (Gariahat, Kolkata) via server-side middleware and client-side constant `demo_user_kolkata`.
2. **Strictly Hands-Free & Zero-Typing**: Primary interaction is speech-driven via Wispr Flow (WebSocket streaming 16kHz PCM), with oversized (48px+) high-contrast tap fallbacks.
3. **Mandatory Confirmation Safety Gate**: No financial transaction, ride booking, call, order, or alert executes without an explicit affirmative response (*"Yes"*, *"Haan"*, *"Hyan"*, *"Thik ache"*) verbally or tapped. This is enforced atomically at both the client and server levels.
4. **Visible Demo Badging**: All simulated external services (Kolkata yellow taxis, CESC electricity bills, pharmacy deliveries, emergency alerts) display an explicit `Demo` badge.
5. **Fail-Safe Offline Resilience**: If the backend server is unreachable or offline, the client automatically falls back to in-browser local NLU so the voice assistant never fails during an interaction.

---

## 2. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client (Next.js 14 App Router — Port 3000)"]
        UI["Landing Page (/) & Voice Assistant (/app)"]
        SpeechIn["Wispr Flow (WebSocket PCM STT)"]
        TTS["SpeechSynthesis (bn-IN, hi-IN, en-IN)"]
        FSM["Assistant State Machine (7 Phases)"]
        LocalNLU["Client-Side Fallback NLU Engine"]
        APIClient["Typed API Layer (src/lib/api/*)"]
    end

    subgraph Server ["Server (Express + TypeScript — Port 5000)"]
        MW["Middleware (Helmet, CORS, RateLimiter, DemoUser, Validate)"]
        LLM["Understanding Engine (LLM Service + Strict JSON Prompt)"]
        KeywordNLU["Keyword & Regex Fallback NLU Engine"]
        ActionService["PendingAction Service (Atomic Locking & TTL Validation)"]
        Handlers["Intent Handlers (bookCab, payBill, setReminder, callContact, orderItems, sendSos)"]
        MockServices["Mock Services (Kolkata Cab, CESC, Pharmacy, Notification Logger)"]
    end

    subgraph Database ["MongoDB Atlas"]
        M_User[("users")]
        M_Action[("pendingactions (TTL 300s)")]
        M_Log[("actionlogs (Compound Index)")]
        M_Data[("contacts, reminders, favouriteitems")]
    end

    UI --> SpeechIn
    SpeechIn --> FSM
    FSM --> APIClient
    FSM -.->|If Server Down| LocalNLU
    FSM --> TTS

    APIClient -->|HTTP / JSON| MW
    MW --> LLM
    LLM -.->|On Failure / Timeout| KeywordNLU
    LLM --> ActionService
    KeywordNLU --> ActionService
    ActionService --> M_Action

    APIClient -->|POST /api/actions/:id/confirm| ActionService
    ActionService --> Handlers
    Handlers --> MockServices
    Handlers --> M_Log
    Handlers --> M_Data
    MW --> M_User
```

---

## 3. Core Component Breakdown

### 3.1 Frontend (`client/`)
Built with **Next.js 14 (App Router)**, **TypeScript**, and **Tailwind CSS**.

- **App Router (`src/app/`)**:
  - `page.tsx`: Accessible landing page featuring the top navigation header, hero showcase, and direct "Try the Demo" CTA to `/app`.
  - `app/page.tsx`: Voice assistant studio (`/app`). Contains microphone controls, real-time waveform visualizer, transcript readback banner, active confirmation cards, localized quick-tap chips, today's summary strip, and side-by-side interactive mobile frame preview.
  - `settings/page.tsx`: Tap-based settings view to toggle home address presets (Gariahat, Salt Lake, Behala) and voice speed (0.8x, 1.0x, 1.2x) without typing.
  - `history/page.tsx`: Session and persistent activity log displaying timestamps, status badges, and one-tap history deletion.
- **Assistant Finite State Machine (`src/state/assistantMachine.ts`)**:
  Governs seven mutually exclusive interaction phases:
  1. `home`: Idle state, awaiting mic activation or quick task selection.
  2. `listening`: Audio recording active, capturing interim results.
  3. `thinking`: NLU evaluation underway (remote API or local fallback).
  4. `clarifying`: Asking for single missing slot (e.g., cab destination or AC preference).
  5. `confirmation`: Verbal readback active, awaiting explicit Yes or No.
  6. `emergency`: Emergency SOS dispatch mode awaiting final verbal or tapped confirmation.
  7. `done`: Task executed, audit log updated, voice confirmation played.
- **Speech Integration (`src/hooks/` & `src/lib/speech/`)**:
  - `useSpeechRecognition.ts`: Manages browser mic capture, 6,000ms silence detection, and recognition restart recovery.
  - `useSpeechSynthesis.ts`: Speech synthesis controller prioritizing regional Indian voices (`bn-IN`, `hi-IN`, `en-IN`).
  - `retryStrategy.ts`: Automatic recognition language cycling on low confidence or garbled audio.
  - `yesNo.ts`: Multilingual affirmative and negative phrase parser.

### 3.2 Backend (`server/`)
Built with **Node.js**, **Express**, **TypeScript**, **Mongoose**, and **Zod**.

- **Server Core (`src/server.ts` & `src/app.ts`)**:
  - Restricts CORS to `CLIENT_URL`.
  - Implements `helmet` security headers and IP rate limiting (100 req / 15 min).
  - Registers graceful shutdown hooks (`SIGINT`, `SIGTERM`) to cleanly terminate Mongoose connection pools.
- **Demo User Middleware (`src/middleware/demoUser.ts`)**:
  Automatically queries or seeds the demo profile (`Basanti Roy`, `demo_user_kolkata`) and injects it into `req.user`. Eliminates authentication requirements across all protected routes.
- **NLU & Understanding Pipeline (`src/controllers/understand.controller.ts`)**:
  1. Validates input schema (`transcript`, `language`, optional `pendingActionId`).
  2. Executes `llm.service.ts` with strict system prompt tuned for mixed Bengali/Hindi/English utterances.
  3. Falls back immediately to `keywordFallback.ts` (regex + fuzzy Levenshtein matcher) if LLM times out or returns malformed JSON.
  4. Persists intent into `PendingAction` collection with 5-minute expiry.
- **Confirmation & Safety Engine (`src/services/pendingAction.service.ts`)**:
  - **Atomic Double-Click Lock**: Executes `findOneAndUpdate({ _id, status: 'pending' }, { status: 'confirmed' })`. If a user taps twice rapidly, the second query returns `null` and aborts execution.
  - **Expiry Enforcement**: Enforces `expiresAt > new Date()` in application code to guard against MongoDB TTL deletion lag.
  - **Audit Logging**: Upon successful confirmation, dispatches the intent handler and records the immutable result to `ActionLog`.

---

## 4. Database Schema & Indexing Strategy

```mermaid
erDiagram
    User ||--o{ Contact : owns
    User ||--o{ Reminder : owns
    User ||--o{ FavouriteItem : owns
    User ||--o{ PendingAction : initiates
    User ||--o{ ActionLog : audits

    User {
        string _id PK "demo_user_kolkata"
        string name "Basanti Roy"
        string preferredLanguage "bn | hi | en"
        string homeAddress "Gariahat, Kolkata"
        string cescConsumerId "CESC-700019"
        number voiceRate "0.8 - 1.2"
    }

    PendingAction {
        ObjectId _id PK
        string userId FK
        string task "book_cab | pay_bill | set_reminder | call_contact | order_items | send_sos"
        Mixed slots
        string readbackText
        string language
        string status "pending | confirmed | cancelled | expired"
        Date expiresAt "TTL Index (300s)"
    }

    ActionLog {
        ObjectId _id PK
        string userId FK
        string task
        string summary
        Mixed metadata
        string status "completed | cancelled"
        Date createdAt "Compound Index {userId, createdAt}"
    }

    Contact {
        ObjectId _id PK
        string userId FK
        string name "Rahul / Dr. Sen"
        string relation "Son / Neighbour"
        string phone
        string[] aliases
        boolean isEmergency
    }

    Reminder {
        ObjectId _id PK
        string userId FK
        string medicine "Metformin"
        string scheduleTime "8:00 PM"
        string repeat "daily"
        boolean active
    }

    FavouriteItem {
        ObjectId _id PK
        string userId FK
        string label "BP & Sugar Medicines"
        string category "pharmacy"
        number price "540"
        string[] aliases
    }
```

---

## 5. End-to-End Task Execution Flow

```
User Voice Input: "Ekta cab book koro station jabo, AC lagbe na"
       │
       ▼
[Wispr Flow STT] captures audio -> transcript: "Ekta cab book koro station jabo, AC lagbe na"
       │
       ▼
[POST /api/understand]
Payload: { transcript: "...", language: "bn" }
       │
       ▼
[Server Understanding Engine]
Extracts: Task = "book_cab", Pickup = "Home", Drop = "Station", AC = false, Fare = 180
Creates PendingAction in MongoDB: { status: "pending", expiresAt: +5 mins }
Returns: { pendingActionId: "...", readbackText: "Bari theke Station, non-AC cab, bhara proy ₹180. Book korbo?" }
       │
       ▼
[SpeechSynthesis] reads aloud: "Bari theke Station, non-AC cab, bhara proy ₹180. Book korbo?"
UI displays: CabCard (with "Demo" badge) + Confirm / Cancel buttons
       │
       ▼
User replies: "Haan" (or taps Confirm button)
       │
       ▼
[POST /api/actions/:id/confirm]
Server performs atomic check: findOneAndUpdate({ _id, status: 'pending' }, { status: 'confirmed' })
Checks TTL expiry: expiresAt < new Date() -> Valid
Executes bookCab intent handler -> Dispatches mock yellow taxi
Records audit log in ActionLog collection
       │
       ▼
[UI Phase -> 'done']: Spoken success message + DoneCard confirmation displayed
```

---

## 6. REST API Endpoint Specifications

| Method & Route | Access | Description | Input / Output |
|---|---|---|---|
| `POST /api/understand` | Public | Extracts intent slots and creates pending action | Body: `{ transcript, language }`<br>Response: `{ pendingActionId, task, details, readbackText }` |
| `POST /api/actions/:id/confirm` | Public | Atomically executes and logs pending action | Param: `id`<br>Response: `{ status: "confirmed", result }` |
| `POST /api/actions/:id/cancel` | Public | Cancels pending action without execution | Param: `id`<br>Response: `{ status: "cancelled" }` |
| `GET /api/summary` | Public | Returns dashboard summary (next reminder + due bill) | Response: `{ nextReminder, dueBill }` |
| `GET /api/history` | Public | Retrieves all historical action logs | Response: `ActionLog[]` |
| `DELETE /api/history` | Public | Clears action log history | Response: `{ success: true, count }` |
| `GET /api/contacts` | Public | Lists family and emergency contacts | Response: `Contact[]` |
| `GET /api/reminders` | Public | Lists active medicine reminders | Response: `Reminder[]` |
| `GET /api/users/me` | Public | Retrieves demo user profile | Response: `User` object |
| `PATCH /api/users/me` | Public | Updates address or voice speed setting | Body: `{ homeAddress?, voiceRate? }` |
| `GET /api/health` | Public | Service health and database connection status | Response: `{ status: "ok", database: "connected" }` |

---

## 7. Automated Testing & Verification

The project includes 14 unit and integration tests executing across 4 test suites (`npm run test`):

```powershell
▶ detectMixedLanguage
  ✔ detects Bengali native script
  ✔ detects Devanagari script
  ✔ detects Roman Bengali words
  ✔ detects Roman Hindi words
  ✔ falls back to provided default for neutral English
✔ detectMixedLanguage (1.48ms)

▶ fuzzyMatchContact
  ✔ matches direct contact names
  ✔ matches Bengali aliases and relations
  ✔ handles minor typos via Levenshtein distance
  ✔ returns null when no contact matches
✔ fuzzyMatchContact (1.75ms)

▶ yesNo helpers
  ✔ correctly matches yes words
  ✔ correctly matches no words
  ✔ rejects ambiguous or irrelevant input
✔ yesNo helpers (1.23ms)

▶ PendingAction Confirmation & Expiration Rules
  ✔ blocks double confirmation atomically
  ✔ rejects expired pending action even before MongoDB TTL collection cleans it up
✔ PendingAction Confirmation & Expiration Rules (1.39ms)

ℹ tests 14 | suites 4 | pass 14 | fail 0
```

---

## 8. Development & Deployment Guide

### 8.1 Prerequisites
- Node.js v18 or higher
- MongoDB instance (Atlas or local `mongodb://localhost:27017/sahayak`)

### 8.2 Execution Steps
```powershell
# 1. Start Backend API (Port 5000)
cd server
npm install
npm run seed       # Populates demo resident Basanti Roy & Kolkata data
npm run dev        # Starts Express server on http://localhost:5000

# 2. Start Frontend Application (Port 3000)
cd client
npm install
npm run dev        # Starts Next.js app on http://localhost:3000

# 3. Run Automated Tests
npm run test       # Executes all 14 unit & integration test suites
```
