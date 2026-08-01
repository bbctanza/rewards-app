# Rewards App (Expo + Supabase) Project Plan & Master Architecture

## 1. Project Core Concept
A gamified Rewards Mobile App built with **React Native (Expo SDK 56)** and **Supabase BaaS**.
Staff award points to students for completing tasks/quests, and students save up points to redeem real-world prizes.

---

## 2. User Roles & Security
* **Roles**: `user` (student), `staff` (leader), `admin`.
* **Server-Side Authority**: Clients NEVER update point totals directly. All point changes (approvals, manual grants, redemptions) MUST go through Supabase Database Functions (RPCs) using atomic transactions.
* **Audit Logging**: Manual point grants by Staff/Admin are recorded in an immutable `audit_logs` table (`actor_id`, `recipient_id`, `points_delta`, `reason`, `created_at`).
* **Row Level Security (RLS)**: Enforce role-based table write permissions directly in Supabase policies.

---

## 3. Rewards & Prize System (Starbucks / McDonald's Style)
Prizes are highly customizable and dynamic:
* `title`, `description`, `image_url`
* `points_required`
* `is_active` (boolean — draft until published by Staff/Admin)
* `stock_quantity` (null = unlimited, integer = limited inventory with auto-locking)
* `max_claims_per_user` (null = unlimited, integer = per-student cap)
* `expires_at` (optional timestamp for timed prizes)

---

## 4. Design & UI Experience
* **Theme**: Full Dark & Light Mode support.
* **Micro-Animations**: `lottie-react-native` for interactive elements and full-screen confetti upon prize redemption.
* **Progress Bars**: Prize cards display progress percentage (e.g. *"80% of the way to Coffee! (400/500 pts)"*).
* **Push Notifications**: Expo Notifications on point approvals and manual grants (`expo_push_token` stored in profiles).

---

## 5. Role-Based Navigation Architecture (`expo-router`)
* **Student Layout**:
  - `(student)/index`: Home & Point Balance Dashboard + Live Activity Feed.
  - `(student)/quests`: Dynamic Quests list (claim or submit proof).
  - `(student)/prizes`: Rewards Shop Grid (disabled when points < cost, progress bar).
  - `(student)/profile`: Identification QR code, transaction history, theme/account settings.
* **Staff Layout**:
  - `(staff)/index`: Staff Dashboard (daily stats, active counters).
  - `(staff)/approval`: Tinder-like swipe deck (`react-native-gesture-handler` + `react-native-reanimated`) to approve/deny proof submissions.
  - `(staff)/give-points`: Search student by name/email/QR to grant points with required audit note.
* **Admin Features**:
  - Quest & Prize creation/management UI + Audit log viewer.

---

## 6. Database Schema

### Tables
| Table | Purpose |
|---|---|
| `profiles` | Extends `auth.users`. Stores `role`, `points_balance`, `expo_push_token`. |
| `quests` | Dynamic task definitions. Supports `is_active`, `expires_at`, `max_claims`. |
| `proof_submissions` | Student uploads proof. Status: `pending → approved / denied`. |
| `prizes` | Prize catalog. Supports stock, per-user limits, expiry. |
| `redemptions` | Immutable record of every prize claim. |
| `audit_logs` | Immutable record of every point mutation (who, what, when, why). |

### RPC Functions (Server-Side Only)
| Function | Caller | Description |
|---|---|---|
| `rpc_staff_grant_points(recipient_id, points, reason)` | Staff/Admin | Manually grants points. Writes immutable audit_log. |
| `rpc_approve_submission(submission_id, note)` | Staff/Admin | Approves proof, grants quest points, writes audit_log. |
| `rpc_deny_submission(submission_id, note)` | Staff/Admin | Denies proof submission. |
| `rpc_redeem_prize(prize_id)` | User | Atomic redemption: deducts points, increments stock, writes audit_log. Race-condition safe via row locking. |

---

## 7. Implementation Roadmap

### ✅ Phase 1 — Supabase Schema & Security
* [x] Tables: `profiles`, `quests`, `proof_submissions`, `prizes`, `redemptions`, `audit_logs`
* [x] Enums: `user_role`, `submission_status`, `quest_claim_type`, `audit_action`
* [x] RLS policies on all tables
* [x] RPC functions for all point mutations
* [x] Auto-profile creation trigger on `auth.users` insert
* [x] Migration file: `supabase/migrations/001_initial_schema.sql`

### Phase 2 — App Architecture & Auth Provider
* Supabase client initialisation (`src/lib/supabase.ts`)
* Auth context & session management
* Role-aware Expo Router navigation (student / staff / admin routing)
* Theme provider (Dark/Light mode)

### Phase 3 — Student UI
* Dashboard: Point balance + activity feed
* Quests view: Quest list + proof submission modal
* Rewards Shop: Progress bars + confetti (`lottie-react-native`)
* Profile: QR code + transaction history

### Phase 4 — Staff UI
* Dashboard: Daily stats
* Swipeable Approval Queue (Tinder cards)
* Manual Point Grant with Audit Logging

### Phase 5 — Admin UI & Polish
* Prize/Quest creation & management
* Audit log viewer
* Expo Push Notifications
* Theme & accessibility polish
