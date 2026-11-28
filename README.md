# Sahayak — Kolkata's Voice Assistant

> **"Boliye. Kaaj Hoye Jabe."** — *Your Voice. Your Support.*

Sahayak is an accessible, voice-first assistant built for senior citizens and persons with visual or physical disabilities in Kolkata. Users can speak naturally in **Bengali (`বাংলা`)**, **Hindi/Hinglish (`हिन्दी`)**, or **English**—including mixed-language utterances—and confirm every action aloud or by tap before anything executes.

---

## Product Rules & Philosophy

- **Zero Auth Barrier**: There is NO login, signup, phone number input, or OTP anywhere in the product. Users land directly in the demo as a seeded Kolkata resident (`Basanti Roy`, Gariahat).
- **No Typing**: No text-typing inputs in the primary user flow. The interface is strictly voice-first with large tap button fallbacks.
- **Double Safeguard on Actions**: Nothing involving money, cab rides, phone calls, reminders, orders or alerts happens without an explicit spoken or tapped `"Yes"` / `"Haan"` / `"Hyan"`. This is enforced atomically on the server.
- **Visible Demo Labels**: Every simulated service (cab booking, CESC bill payment, pharmacy order, emergency alert) clearly displays a `Demo` badge.

---

## 6 Core Voice Tasks

1. **Book a Cab** (`book_cab`) — Calculates route from home (`Gariahat`), destination (`Howrah Station`, `Airport`, `Hospital`, etc.), AC/Non-AC preference, and returns mock booking reference with fare.
2. **Pay CESC Electricity Bill** (`pay_bill`) — Looks up consumer ID (`CESC-700019`) and bill amount (₹1420), reads them back aloud, and marks paid only after explicit confirmation.
3. **Call Family** (`call_contact`) — Fuzzy-matches saved family contacts (`Rahul`, `Riya`, `Dr. Sen`, `Ananya`) and triggers a phone call action.
4. **Set Medicine Reminders** (`set_reminder`) — Saves daily reminders for medicines (`Metformin`, `BP Tablet`) and schedules alerts.
5. **Reorder Essentials** (`order_items`) — Places orders for saved medicines and grocery items with estimated totals.
6. **Emergency SOS** (`send_sos`) — The fastest flow: immediately asks *"Send help alert to Rahul and your neighbour now? Say yes."*, displays a prominent red **Send alert** button and **Cancel** button, and dispatches on spoken `"Haan"`/`"Yes"` or tap.

---

## Tech Stack & Architecture

- **Client (`client/`)**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Framer Motion, `lucide-react`.
- **Server (`server/`)**: Node.js, Express, TypeScript, Mongoose, Zod, Helmet, CORS, Rate Limiting.
- **Database**: MongoDB Atlas or local MongoDB with TTL indexes for pending actions and ActionLog auditing.
- **Resilience**: If the server is offline or unreachable, the client automatically falls back to client-side NLU and local actions so the demo never breaks.

---

## App Routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page (Hero with "Try the Demo", Screen Showcase slider, Features, Footer) |
| `/app` | Main voice assistant interface + Today's Summary Strip + Live phone mirror |
| `/settings` | Tap-to-edit home address and voice rate, saved contacts, essentials, mic permission check |
| `/history` | Audited action logs with a "Clear History" privacy button |

---

## Setup & Running

### Prerequisites
- Node.js 18+ (tested with Node 20 / 22 / 24)
- MongoDB instance (Atlas connection string or local `mongodb://localhost:27017/sahayak`)

### 1. Configure Environment
```bash
# In server/
cp server/.env.example server/.env

# In client/
cp client/.env.local.example client/.env.local
```

### 2. Seed Demo Data
Populates demo user `Basanti Roy`, Gariahat home address, CESC consumer ID, emergency contacts, reminders, and essentials:
```bash
npm run seed
```

### 3. Start Development Servers
In separate terminals (or concurrently):
```bash
# Start backend server (port 5000)
npm run dev:server

# Start frontend client (port 3000)
npm run dev
```

Visit `http://localhost:3000` to view the landing page, or click **Try the Demo** to open `http://localhost:3000/app`.

---

## Available Scripts (from Root)

- `npm run dev` — Run Next.js frontend dev server (`localhost:3000`)
- `npm run dev:server` — Run Express backend dev server with `tsx watch` (`localhost:5000`)
- `npm run build` — Build both client and server for production
- `npm run typecheck` — Typecheck both client and server TypeScript code
- `npm run test` — Run all unit and integration tests (yes/no helpers, language detection, fuzzy contact match, atomic double-confirm, TTL expiration)
- `npm run seed` — Seed realistic Kolkata demo data into MongoDB

---

## License & Team
Built with care by team **Gravity Falls** for Kolkata's senior citizens and persons with disabilities.
