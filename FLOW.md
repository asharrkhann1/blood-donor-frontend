# BloodBridge — Working & End-to-End Flows

This document explains how every core feature in BloodBridge works across the React frontend, Express backend, PostgreSQL database, and Supabase Realtime.

---

## 1. System Architecture

```mermaid
flowchart LR
  UI["React Frontend (Vite :5173)"]
  Proxy["Vite Dev Proxy (/api, /health)"]
  API["Express Backend (:3000)"]
  SupaAuth["Supabase Auth & Profiles"]
  SupaRT["Supabase Realtime (WebSocket)"]
  DB[("PostgreSQL + RLS (db1.sql)")]

  UI -->|"Auth & Profile CRUD"| SupaAuth
  UI <-->|"postgres_changes + broadcast + presence"| SupaRT
  UI -->|"REST + Bearer JWT"| Proxy --> API
  API -->|"JWT verification + Scoped DB Client"| DB
  SupaAuth --> DB
  DB -->|"INSERT on public.messages"| SupaRT
```

### Why this split exists
- **Supabase Direct**: Handles user authentication (`supabase.auth.*`), user profile records (`public.profiles`), and real-time chat channels (`supabase.channel('bloodbridge-messenger')`).
- **Backend REST API**: Handles all business workflows (`blood_requests`, `donors`, `connection_requests`, `messages`, and `admin` donor verification) using the caller's Supabase JWT via `verifyAuth` and `requireProfile`.

---

## 2. Authentication, Onboarding & Route Guard Flow

```mermaid
flowchart TD
  Visit["User navigates to route"] --> SessionCheck{"Has Supabase Session?"}
  SessionCheck -->|No| PublicOrLogin["Public routes (/, /requests, /donors) allowed; Protected routes -> /login"]
  SessionCheck -->|Yes| ProfileCheck{"Has public.profiles row?"}
  ProfileCheck -->|No| Onboarding["RequireNotOnboarded -> /onboarding (3 steps)"]
  Onboarding -->|"Normal User / Apply as Donor"| ProfileSaved["Profile created in public.profiles"]
  ProfileCheck -->|Yes| RoleCheck{"profile.role"}
  RoleCheck -->|admin| AdminUI["/admin (RequireAdmin)"]
  RoleCheck -->|user| UserUI["/profile, /request-blood, /messages, /donor/apply"]
  RoleCheck -->|donor| DonorUI["/profile, /request-blood, /messages (/donor/apply blocked -> /profile)"]
```

### Guard Behavior (`src/components/RouteGuards.jsx`)
1. `GuestOnly`: Redirects signed-in users away from `/login` and `/register` to their intended `from` route (or `/profile`, `/onboarding`, `/admin`).
2. `RequireNotOnboarded`: Ensures users without a profile complete `/onboarding` once; already-onboarded users are redirected to `/profile`.
3. `RequireOnboarding`: Ensures `user` exists and `profile` is loaded before rendering `/request-blood`, `/messages`, `/profile`, or `/donor/apply`.
4. `RequireNonAdmin`: Redirects `admin` accounts away from `/profile` and `/donor/apply` to `/admin`.
5. `RequireNotDonor`: Prevents users who already applied (`role === 'donor'`, pending or verified) from opening `/donor/apply`, redirecting them to `/profile`.

---

## 3. Donor Verification & 90-Day Cooldown Flow

1. **Application**:
   - A `role === 'user'` account applies during `/onboarding` or at `/donor/apply` (`DonorApplicationPage.jsx`).
   - Submitting sets `role = 'donor'` and `is_verified = false` in `public.profiles`.
   - From this point onward, `Navbar.jsx`, `ProfilePage.jsx`, `LandingPage.jsx`, and `RequireNotDonor` hide all "Apply as donor" links and block the application form.
2. **Admin Review**:
   - Admins view profiles on `/admin` (`AdminDashboardPage.jsx`).
   - Clicking **Approve** calls `PATCH /api/admin/donors/:id/verify` (`{ approved: true }`), setting `is_verified = true`, `verified_at`, and `verified_by`.
   - Verified donors automatically appear in `public.donor_directory_view` and `GET /api/donors`.
3. **Donation & Cooldown**:
   - On `/profile`, an eligible verified donor can click **Record donation today**, calling `POST /api/donors/:id/complete-donation`.
   - The backend sets `last_donation_date` to today (`YYYY-MM-DD`) and returns `on_cooldown: true` with `cooldown_days_remaining: 90`.
   - `canUserDonate(profile)` on the frontend and `donor_directory_view` in Postgres both enforce the 90-day recovery window.

---

## 4. Blood Request Lifecycle

```mermaid
sequenceDiagram
  actor Recipient
  participant FE as RequestBloodPage / RequestsPage
  participant API as Express Backend (/api/requests)
  participant DB as PostgreSQL (blood_requests)
  actor Donor as Verified Donor

  Recipient->>FE: Submit patient, blood_group, units, hospital, area, phone, urgency
  FE->>API: POST /api/requests (Bearer JWT)
  API->>DB: Insert status='Active', expires_at=now + 48h
  DB-->>FE: 201 Created
  Donor->>API: GET /api/requests?status=Active
  API-->>Donor: Active requests (sorted Critical first, newest first)
  Donor->>API: POST /api/requests/:id/messages ("I can donate today")
  Recipient->>API: PATCH /api/requests/:id/fulfill
  API->>DB: Update status='Fulfilled'
```

### Display Separation & Pagination
- **Landing Page (`/`)**: Displays the 3-step instructions section and only the **5 most recent** active requests and verified donors (`slice(0, 5)`), linking out to the full directories.
- **Requests Directory (`/requests`)**: Fetches all requests via `GET /api/requests` with filters (`status`, `blood_group`, `urgency`, `karachi_area`, text search) and client-side pagination (`8` per page).
- **Donors Directory (`/donors`)**: Fetches all verified donors via `GET /api/donors` with filters (`blood_group`, `compatible=true`, `karachi_area`, `Eligible only`, text search) and pagination (`8` per page).

---

## 5. Profile Tabs (`ProfilePage.jsx`)

To avoid long vertical scrolling, `/profile` splits the main workspace into 3 URL-synced tabs (`?tab=`):
1. **Account Settings** (default): Edit name, phone, Karachi location/map pin, blood group, availability, and bio.
2. **Blood Requests** (`?tab=requests`): View own `Active` and `Fulfilled` requests, inspect incoming donor messages, and mark open requests as `Fulfilled`.
3. **Connections** (`?tab=connections`): View sent connection requests and (for donors) incoming connection requests with **Accept**, **Decline**, and **Chat** actions.

---

## 6. Real-Time Facebook-Style Messenger Flow

```mermaid
sequenceDiagram
  actor UserA as Sender Browser
  participant ChatCtx as ChatContext (Supabase Channel)
  participant API as Backend (/api/chat)
  participant SupaRT as Supabase Realtime
  actor UserB as Receiver Browser

  UserA->>SupaRT: Join channel "bloodbridge-messenger" & track Presence
  UserB->>SupaRT: Join channel "bloodbridge-messenger" & track Presence
  SupaRT-->>UserA: Presence sync (onlineIds -> green "Active now" dot)
  UserA->>SupaRT: Broadcast typing { sender_id, receiver_id, is_typing: true }
  SupaRT-->>UserB: Show "Typing…" indicator
  UserA->>API: POST /api/chat/messages { receiver_id, content }
  API-->>UserA: 201 Created (persisted message)
  API--)SupaRT: (When inserted into public.messages) postgres_changes INSERT
  UserA->>SupaRT: Broadcast chat-message { message }
  SupaRT-->>UserB: Instant message delivery (deduped by message.id)
```

### How Messenger Works in the UI
- **Global Presence & Unread Tracking (`ChatContext.jsx`)**: Connects automatically for authenticated, onboarded users. Tracks `onlineIds`, `unreadByPeer`, `typingByPeer`, and `threads`.
- **Floating Messenger Dock (`ChatDock.jsx`)**: Available in the bottom-right corner on all pages except `/messages`, providing a contacts/chats drawer and up to 2 side-by-side popup chat windows.
- **Full Messenger Workspace (`/messages`, `ChatPage.jsx`)**: Two-pane Facebook Messenger interface with `Chats` / `People` tabs, search, online indicators, live typing status, and auto-scrolling message bubbles.
- **Message Persistence (`../backend/modules/chat/route.service.js`)**:
  - When messaging a verified donor, the backend automatically resolves or creates a `connection_requests` thread so the message is stored in `public.messages` under PostgreSQL RLS rules.
  - For direct user-to-user chats without a donor/request thread constraint match, the backend falls back to `backend/data/direct-messages.json` and merges both sources chronologically in `GET /api/chat/conversations` and `GET /api/chat/messages/:peerId`.
