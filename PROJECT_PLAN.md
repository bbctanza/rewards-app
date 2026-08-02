# Rewards App (Expo + Supabase) Project Plan & Master Architecture

## 1. Project Core Concept

A gamified Rewards Mobile App built with **React Native (Expo SDK 56)** and **Supabase BaaS**.
Staff award points to students for completing tasks/quests, and students save up points to redeem real-world prizes.

---

## 2. User Roles & Security

- **Roles**: `user` (student), `staff` (leader), `admin`.
- **Server-Side Authority**: Clients NEVER update point totals directly. All point changes (approvals, manual grants, redemptions) MUST go through Supabase Database Functions (RPCs) using atomic transactions.
- **Audit Logging**: Manual point grants by Staff/Admin are recorded in an immutable `audit_logs` table (`actor_id`, `recipient_id`, `points_delta`, `reason`, `created_at`).
- **Row Level Security (RLS)**: Enforce role-based table write permissions directly in Supabase policies.

---

## 3. Rewards & Prize System (Starbucks / McDonald's Style)

Prizes are highly customizable and dynamic:

- `title`, `description`, `image_url`
- `points_required`
- `is_active` (boolean — draft until published by Staff/Admin)
- `stock_quantity` (null = unlimited, integer = limited inventory with auto-locking)
- `max_claims_per_user` (null = unlimited, integer = per-student cap)
- `expires_at` (optional timestamp for timed prizes)

---

## 4. Design & UI Experience

- **Theme**: Full Dark & Light Mode support.
- **Micro-Animations**: `lottie-react-native` for interactive elements and full-screen confetti upon prize redemption.
- **Progress Bars**: Prize cards display progress percentage (e.g. _"80% of the way to Coffee! (400/500 pts)"_).
- **Push Notifications**: Expo Notifications on point approvals and manual grants (`expo_push_token` stored in profiles).

---

## 5. Role-Based Navigation Architecture (`expo-router`)

- **Student Layout**:
  - `(student)/index`: Home & Point Balance Dashboard + Live Activity Feed.
  - `(student)/quests`: Dynamic Quests list (claim or submit proof).
  - `(student)/prizes`: Rewards Shop Grid (disabled when points < cost, progress bar).
  - `(student)/profile`: Identification QR code, transaction history, theme/account settings.
- **Staff Layout**:
  - `(staff)/index`: Staff Dashboard (daily stats, active counters).
  - `(staff)/approval`: Tinder-like swipe deck (`react-native-gesture-handler` + `react-native-reanimated`) to approve/deny proof submissions.
  - `(staff)/give-points`: Search student by name/email/QR to grant points with required audit note.
- **Admin Features**:
  - Quest & Prize creation/management UI + Audit log viewer.

---

## 6. Database Schema

### Tables

| Table               | Purpose                                                                     |
| ------------------- | --------------------------------------------------------------------------- |
| `profiles`          | Extends `auth.users`. Stores `role`, `points_balance`, `expo_push_token`.   |
| `quests`            | Dynamic task definitions. Supports `is_active`, `expires_at`, `max_claims`. |
| `proof_submissions` | Student uploads proof. Status: `pending → approved / denied`.               |
| `prizes`            | Prize catalog. Supports stock, per-user limits, expiry.                     |
| `redemptions`       | Immutable record of every prize claim.                                      |
| `audit_logs`        | Immutable record of every point mutation (who, what, when, why).            |

### RPC Functions (Server-Side Only)

| Function                                               | Caller      | Description                                                                                                 |
| ------------------------------------------------------ | ----------- | ----------------------------------------------------------------------------------------------------------- |
| `rpc_staff_grant_points(recipient_id, points, reason)` | Staff/Admin | Manually grants points. Writes immutable audit_log.                                                         |
| `rpc_approve_submission(submission_id, note)`          | Staff/Admin | Approves proof, grants quest points, writes audit_log.                                                      |
| `rpc_deny_submission(submission_id, note)`             | Staff/Admin | Denies proof submission.                                                                                    |
| `rpc_redeem_prize(prize_id)`                           | User        | Atomic redemption: deducts points, increments stock, writes audit_log. Race-condition safe via row locking. |

---

## 7. Implementation Roadmap

### ✅ Phase 1 — Supabase Schema & Security

- [x] Tables: `profiles`, `quests`, `proof_submissions`, `prizes`, `redemptions`, `audit_logs`
- [x] Enums: `user_role`, `submission_status`, `quest_claim_type`, `audit_action`
- [x] RLS policies on all tables
- [x] RPC functions for all point mutations
- [x] Auto-profile creation trigger on `auth.users` insert
- [x] Migration file: `supabase/migrations/001_initial_schema.sql`

### ✅ Phase 2 — App Architecture & Auth Provider

- [x] Supabase client (`src/lib/supabase.ts`) — AsyncStorage + publishable key
- [x] TypeScript DB types (`src/types/database.ts`)
- [x] Auth context (`src/context/AuthContext.tsx`) — session, profile, role, signIn, signUp, signOut
- [x] Root layout (`src/app/_layout.tsx`) — wraps in AuthProvider, redirects by role
- [x] Auth screens: `src/app/auth/sign-in.tsx`, `src/app/auth/sign-up.tsx`
- [x] Student section: `src/app/student/` (Home, Quests, Prizes, Profile placeholders)
- [x] Staff section: `src/app/staff/` (Dashboard, Approval, Give Points placeholders)
- [x] Admin section: `src/app/admin/` (Home placeholder)
- [x] Installed: `@react-native-async-storage/async-storage`, `react-native-url-polyfill`

### ✅ Phase 3 — Student UI

- [x] Student Tab Navigation with active tab icons & dark glass bar (`src/app/student/_layout.tsx`)
- [x] Student Dashboard (`src/app/student/index.tsx`): Hero Points Card, Tier Badges, Quick Actions, Real-time Activity Feed
- [x] Youth Quests (`src/app/student/quests.tsx`): Category filters, claim counts, interactive Proof Submission Modal
- [x] Rewards Shop / Prize Wall (`src/app/student/prizes.tsx`): Starbucks/McDo style dynamic progress bars, lock status, Lottie Confetti celebration (`src/components/ui/confetti-overlay.tsx`)
- [x] Student Profile / Wallet (`src/app/student/profile.tsx`): Personal QR code generator (`react-native-qrcode-svg`), full transaction history, sign-out button

### ✅ Phase 4 — Staff UI

- [x] Staff Tab Navigation with active tab icons (`src/app/staff/_layout.tsx`)
- [x] Staff Dashboard (`src/app/staff/index.tsx`): Points Distributed Today metric, Pending Approvals counter, Registered Students counter, Recent Audit Distribution Log
- [x] Swipeable Approval Queue (`src/app/staff/approval.tsx`): Tinder-style card deck with PanResponder gesture handling (Swipe Right = Approve, Swipe Left = Deny), review notes, `rpc_approve_submission` & `rpc_deny_submission` RPC calls
- [x] Give Points Manual Override (`src/app/staff/give-points.tsx`): Real-time student search, preset point chips (+10, +25, +50, +100, +250), compulsory audit reason logging, `rpc_staff_grant_points` server authority

### ✅ Phase 5 — Admin UI & Polish

- [x] Admin Tab Navigation (`src/app/admin/_layout.tsx`) with active tab icons for Prizes, Quests, Audit Logs, and User Roles
- [x] Prizes Manager (`src/app/admin/index.tsx`): Full Starbucks/McDo style dynamic rewards catalog editor (stock limits, per-user limits, draft/publish state)
- [x] Quests Manager (`src/app/admin/quests-mgr.tsx`): Dynamic quest editor (points reward, claim types, max claims, draft/publish state)
- [x] Master Audit Log Viewer (`src/app/admin/audit-logs.tsx`): Complete system audit ledger inspecting all point distribution activity across staff & students
- [x] User Role Manager (`src/app/admin/users-mgr.tsx`): Search profiles and adjust user roles (`user`, `staff`, `admin`) to promote or demote team members
- [x] Expo Metro Config (`metro.config.js`) configured for smooth bundling
