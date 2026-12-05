# BloodBridge — Karachi Blood Donor & Emergency Request Platform

BloodBridge connects blood recipients in Karachi with admin-verified donors in real time. The platform enforces donor verification before public listing, automatic 90-day post-donation cooldowns, 48-hour expiry on open blood and connection requests, and Facebook-style real-time messaging.

---

## Architecture & Responsibility Split

BloodBridge uses a clean split between **Supabase** (Authentication, User Profiles, and Realtime WebSockets) and the **Express Backend** (`../backend`, all domain workflows):

| Layer | Technology | Responsibilities |
| --- | --- | --- |
| **Frontend** | React 19, React Router 7, Vite 8, Tailwind CSS 4, Leaflet | UI pages, route guards, location picker, Messenger dock & inbox |
| **Supabase (Direct)** | `@supabase/supabase-js` | Email/password auth (`signUp`, `signInWithPassword`, `signOut`, `getSession`), `public.profiles` CRUD (`AuthContext.jsx`, `AdminDashboardPage.jsx`), and Supabase Realtime (`postgres_changes`, `broadcast`, `presence`) in `ChatContext.jsx` |
| **Backend API** | Express 5, Node.js (`../backend`) | Blood requests (`GET`/`POST`/`PATCH fulfill`), verified donor directory & donation completion (`90`-day cooldown), connection requests, request messages, admin donor verification, and chat history/persistence |
| **Database** | PostgreSQL + Row-Level Security (`db1.sql`) | `profiles`, `blood_requests`, `connection_requests`, `messages`, and `donor_directory_view` |

---

## Project Structure

### Frontend (`bloodbridge/`)

```text
src/
├── App.jsx                         # Route tree & AuthProvider / ChatProvider / ChatDock
├── main.jsx                        # React entry point
├── index.css                       # Tailwind v4 theme tokens (#090909, #151515, #1C1C1C, #E5092F)
├── components/
│   ├── BridgeSvg.jsx               # Hero decorative bridge graphic
│   ├── ChatDock.jsx                # Floating bottom-right Messenger drawer & chat popups
│   ├── CommunityModals.jsx         # Shared Request Details/Messages & Donor Contact/Connection modal
│   ├── LocationPicker.jsx          # Leaflet map + GPS + OpenStreetMap/Google Maps link extractor
│   ├── Navbar.jsx                  # Top navigation with icon-only Messages & Sign in/out controls
│   ├── Pagination.jsx              # Reusable pagination bar
│   └── RouteGuards.jsx             # GuestOnly, RequireAuth, RequireOnboarding, RequireAdmin, RequireNonAdmin, RequireNotDonor
├── context/
│   ├── auth-context.js             # Auth context hook
│   ├── AuthContext.jsx             # Supabase Auth session & public.profiles state
│   ├── chat-context.js             # Chat context hook
│   └── ChatContext.jsx             # Supabase Realtime Messenger state (postgres_changes, broadcast, presence)
├── lib/
│   ├── api.js                      # Backend REST client (attaches Supabase JWT Bearer token)
│   ├── constants.js                # Blood groups, Karachi areas/hospitals, 90-day cooldown & role helpers
│   ├── location.js                 # Google Maps URL parser, geocoding & nearby hospital lookup
│   └── supabase.js                 # Supabase JS client initialization
└── pages/
    ├── AdminDashboardPage.jsx      # Admin profile directory & donor verification (/admin)
    ├── ChatPage.jsx                # Full two-pane Messenger workspace (/messages)
    ├── DonorApplicationPage.jsx    # Donor eligibility & application form (/donor/apply)
    ├── DonorsPage.jsx              # Paginated verified donors directory (/donors)
    ├── LandingPage.jsx             # Overview, instructions, & 5 most recent requests/donors (/)
    ├── LoginPage.jsx               # Email/password sign-in (/login)
    ├── NotFoundPage.jsx            # 404 fallback
    ├── OnboardingPage.jsx          # 3-step initial profile setup (/onboarding)
    ├── ProfilePage.jsx             # Tabbed workspace: Account Settings, Blood Requests, Connections (/profile)
    ├── RegisterPage.jsx            # Account registration (/register)
    ├── RequestBloodPage.jsx        # Create & track blood requests (/request-blood)
    └── RequestsPage.jsx            # Paginated all blood requests directory (/requests)
```

---

## Setup & Running Locally

### 1. Database Setup (Supabase)
Run [db1.sql](./db1.sql) in the Supabase SQL Editor. It creates:
- Enums: `user_role`, `blood_group_type`, `urgency_level`, `request_status`, `connection_status`
- Tables: `profiles`, `blood_requests`, `connection_requests`, `messages`
- View: `donor_directory_view` (computes `on_cooldown`, `cooldown_days_remaining`, and `active_today`)
- RLS policies and `ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;`

### 2. Backend Server (`../backend`)
Configure `../backend/.env`:
```env
PORT=3000
NODE_ENV=development
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
```
Start and test the backend:
```powershell
cd ..\backend
npm install
npm test        # Runs Node smoke tests
npm start       # Starts Express server on http://localhost:3000
```

### 3. Frontend App (`bloodbridge/`)
Configure `.env` (see [.env.example](./.env.example)):
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_API_BASE_URL=
VITE_GOOGLE_MAPS_API_KEY=
```
Vite proxies `/api/*` and `/health` to `http://localhost:3000` (configured in [vite.config.js](./vite.config.js)).

Start and verify the frontend:
```powershell
npm install
npm run dev     # Starts Vite dev server at http://localhost:5173
npm run lint    # Runs ESLint
npm run build   # Builds production bundle into dist/
```

---

## Roles & Business Rules

| Role / State | Condition | Capabilities & Restrictions |
| --- | --- | --- |
| **Guest** | Not signed in | View `/`, `/requests`, `/donors`; redirected to `/login` for actions or `/request-blood` |
| **Unboarded User** | Signed in, no `profiles` row | Redirected to `/onboarding` before accessing protected routes |
| **Normal User** | `role === 'user'` | Can post blood requests, contact/chat with donors, send connection requests, and apply as a donor at `/donor/apply` |
| **Pending Donor** | `role === 'donor'`, `is_verified === false` | Hidden from public donor directory; cannot donate; `/donor/apply` and "Become a donor" CTAs are hidden/blocked |
| **Verified Donor** | `role === 'donor'`, `is_verified === true` | Listed in `/donors`; can message on open blood requests, accept/decline connections, and record completed donations (triggers 90-day cooldown); `/donor/apply` is blocked |
| **Admin** | `role === 'admin'` | Accesses `/admin` to manage profiles and approve/revoke pending donors (`PATCH /api/admin/donors/:id/verify`) |

---

## Frontend Routes

| Path | Guard | Page | Purpose |
| --- | --- | --- | --- |
| `/` | Public | `LandingPage` | Hero, 3-step instructions, and 5 most recent open requests & verified donors |
| `/requests` | Public | `RequestsPage` | Paginated directory of all blood requests with search & filters |
| `/donors` | Public | `DonorsPage` | Paginated directory of all verified donors with compatibility & cooldown filters |
| `/login` | `GuestOnly` | `LoginPage` | Supabase email/password sign-in |
| `/register` | `GuestOnly` | `RegisterPage` | Supabase account sign-up |
| `/onboarding` | `RequireNotOnboarded` | `OnboardingPage` | 3-step initial profile & optional donor application |
| `/request-blood` | `RequireOnboarding` | `RequestBloodPage` | Form to post a blood request (`POST /api/requests`) & view active own requests |
| `/messages` | `RequireOnboarding` | `ChatPage` | Full-screen Facebook-style real-time Messenger |
| `/profile` | `RequireOnboarding` + `RequireNonAdmin` | `ProfilePage` | Tabbed profile settings, blood requests, and connections |
| `/donor/apply` | `RequireOnboarding` + `RequireNonAdmin` + `RequireNotDonor` | `DonorApplicationPage` | Donor application form (redirects to `/profile` if `role === 'donor'`) |
| `/admin` | `RequireAdmin` | `AdminDashboardPage` | Admin user & donor verification workspace |

---

## Related Documentation
- **[FLOW.md](./FLOW.md)** — Detailed workflows, state transitions, and Mermaid architecture/sequence diagrams.
- **[../backend/ROUTES.md](../backend/ROUTES.md)** — Full REST API specification, payloads, status codes, and auth requirements.
