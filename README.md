# Sahayak — Kolkata's Voice Assistant

> **"Boliye. Kaaj Hoye Jabe."** — *Your Voice. Your Support.*

Sahayak is a hands-free, voice-first assistant built for senior citizens and persons with visual or physical disabilities in Kolkata. Users can speak naturally in **Bengali (`বাংলা`)**, **Hindi/Hinglish (`हिन्दी`)**, or **English**—including mixed-language sentences—and confirm every action aloud before anything runs.

---

## Key Features

### 6 Core Tasks
1. **Book a Cab** (`book_cab`) — Extracts pickup, Kolkata destination, AC/Non-AC preference, and fare estimate (e.g. *"Ami bari theke station jabo, ekta cab book koro, AC lagbe na."*).
2. **Pay CESC Electricity Bill** (`pay_bill`) — Looks up consumer ID and bill amount, reads them back aloud, and confirms before paying.
3. **Call Family** (`call_contact`) — Fuzzy-matches saved family/doctor contacts (`Riya`, `Arjun`, `Dr. Sen`, `Ananya`).
4. **Set Medicine Reminders** (`set_reminder`) — Captures medicine name and reminder time, asking one short question at a time if a detail is missing.
5. **Reorder Essentials** (`order_items`) — Reorders saved medicines and daily essentials with an estimated total.
6. **Emergency SOS** (`send_sos`) — Starts a **5-second countdown** on a high-visibility red screen with a large **Cancel** button, fetches live browser geolocation (with Kolkata fallback), and alerts saved emergency contacts.

### Voice & Accessibility Safeguards
- **Mixed-Language NLU + Read-Back**: Detects Bengali, Hindi/Hinglish, and English mid-sentence, speaks replies warmly and slowly via browser `SpeechSynthesis`, and shows every reply as large text.
- **Explicit Confirmation**: Acts only after spoken `"Haan"`, `"Yes"`, or `"Hyan"` (or tapping **Confirm**). `"Na"` / `"Cancel"` stops immediately, and mid-confirmation corrections update details and re-read them back.
- **Noise, Silence & Fallback**:
  - Low-confidence speech asks *"Ektu aste bolben?"* / *"Could you speak a bit slower?"* and prompts to repeat; after **2 failures**, displays **6 large tap buttons**.
  - **8 seconds of silence** asks once if help is needed, then stops listening.
  - Denied or unsupported microphone access shows a clear explanation, a text-test input, and the 6 tap buttons.
- **Senior-First Design**: Flat high-contrast palette (`#FBF6EC`, `#1A1A17`, `#F5B50A`, `#1F5D3A`, `#B3261E`, `#E3DACA`), `18px+` body text, `48px+` tap targets, paired icon+text labels, Noto Serif/Sans/Bengali/Devanagari typography, and `prefers-reduced-motion` support (`useReducedMotion`).
- **Privacy First**: Stores nothing sensitive permanently (only UI language preference is saved in `localStorage` with `try/catch`).

---

## Tech Stack

- **Frontend (`client/`)**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Framer Motion, `lucide-react`
- **Backend (`server/`)**: Node.js, Express, TypeScript, Mongoose, Zod *(scaffolded; see [docs/plan.md](./docs/plan.md))*

---

## App Routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page (Sticky Navbar, Hero, 6-Screen Continuous Slider, 3-Column Section, Footer) |
| `/app` | Working voice assistant workspace + live phone screen preview + tap fallback |
| `/login` | Demo phone login page |
| `/signup` | Demo account creation page |
| `/settings` | Saved family/emergency contacts, essentials list, and microphone permission check |
| `/history` | Session-only completed/cancelled actions log |

---

## Project Structure

```text
voice_asistant/
├── client/                  # Next.js App Router frontend
│   ├── public/icons/        # Kolkata illustrations (bridge, building, lady, old_age, sketch, taxi)
│   └── src/
│       ├── app/             # Routes: /, /app, /login, /signup, /settings, /history
│       ├── components/      # Landing sections, 6 phone screens, voice UI, confirmation cards
│       ├── content/         # Localized copy in en.ts, bn.ts, hi.ts
│       ├── context/         # LanguageContext (বাংলা | हिन्दी | English)
│       ├── hooks/           # SpeechRecognition, SpeechSynthesis, Geolocation, useAssistant
│       ├── lib/speech/      # Mixed-language detection, NLU, fuzzy name match, yes/no parser
│       └── state/           # Assistant state machine & provider
├── server/                  # Express + Mongoose backend skeleton
├── docs/                    # Architecture, API, and implementation plan (plan.md)
└── package.json             # Root helper scripts targeting client/
```

---

## Getting Started

### Prerequisites
- Node.js 18+ (tested with Node 26 / npm 12)
- A modern Chromium-based browser (Chrome / Edge) for Web Speech API (`SpeechRecognition` & `SpeechSynthesis`), or any browser using the built-in text input and tap fallback on `/app`.

### Install & Run

From the repository root:
```powershell
cd client
npm install
npm run dev
```

Or run root scripts after installing `client` dependencies:
```powershell
npm run dev
```

Open:
- Landing page: `http://localhost:3000`
- Voice assistant demo: `http://localhost:3000/app`

### Available Scripts (from `client/` or root)
- `npm run dev` — Start the Next.js development server
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run `next lint`
- `npm run build` — Build the production bundle *(stop `npm run dev` first so `.next` is not overwritten while dev is running)*
- `npm run start` — Start the production server after building

---

## Documentation

- [Full-Stack Implementation Plan](./docs/plan.md)
- [Architecture Notes](./docs/architecture.md)
- [API Specification](./docs/api.md)

# gravity_falls
