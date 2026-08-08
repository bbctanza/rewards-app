# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Stack
Expo SDK 56 with `expo-router`, React Native, Supabase (Auth, RLS, Edge Functions, Database), TypeScript, and Vanilla StyleSheet CSS.

## Users
Primary users are Youth Group / School Members participating in events, quests, and challenges. Secondary users are Staff members (granting points & fulfilling claims) and Administrators (managing catalogs, user roles, and monitoring immutable audit logs).

## Product Purpose
Empower organizations to drive student engagement and participation through interactive quests, role-based point management, and tier-based reward redemptions.

## Positioning
Role-based authority (Member, Staff, Admin) with server-enforced RPC point transactions, instant in-app QR code verification scanning, custom stock-managed reward redemptions, and immutable audit logging for all manual point adjustments.

## Operating Context
Mobile-first cross-platform application (iOS and Android with web preview support) used on-the-go at events, youth nights, and school activities for instant quest proofing, point grants, and reward fulfillment.

## Capabilities and Constraints
- **Role-Based Views**: Dedicated UI layouts tailored for Members/Students, Staff, and Admins.
- **Server Authority**: Client-side point mutations are prohibited; all point updates occur strictly via Supabase RPC procedures.
- **Audit Logging**: Manual point grants require mandatory reason logs written to immutable `audit_logs`.
- **Custom Rewards**: Stock limits, per-user redemption limits, visual progress bars, Lottie confetti, and barcode voucher passes.
- **Pass Modal & QR Scanning**: Key ID and QR code pass modal for Members; built-in QR scanner modal for Staff/Admin fulfillment.
- **Alerts Standard**: Custom in-app Toast (`@/utils/alert`) and Modal contexts instead of native OS dialogs.

## Brand Commitments
- **Name**: Rewards App
- **Design Aesthetic**: Light mode default, crisp rounded card containers (`borderRadius: 17`), pill category scrollbars, integrated search inputs, floating bottom sheet drawers, bold typography, and role-themed color accents (Member: Emerald Green `#10B981`, Staff: Royal Blue `#3B82F6`, Admin: Crimson Red `#EF4444`).
- **Terminology**: Use "Rewards" across all user-facing labels (never "Prizes").

## Evidence on Hand
- Complete role-based Expo Router navigation and screen suite under `src/app/` (`student/`, `staff/`, `admin/`, `auth/`).
- Design system tokens and constants in `src/constants/theme.ts` and `src/global.css`.
- Comprehensive architectural master plan in `PROJECT_PLAN.md` and repository guidelines in `AGENTS.md`.

## Product Principles
1. **Server Authority & Integrity**: Point balances are never mutated on the client; every transaction is validated on the backend with audit trails.
2. **Instant Engagement & Low Friction**: In-app QR barcode scanning and one-tap quest claims keep physical event interactions seamless.
3. **Role-Driven Simplicity**: Every user role receives an interface crafted specifically for their responsibilities, avoiding clutter.
4. **Visual Delight & Reward Recognition**: Rich tier progress, custom vouchers, and interactive confetti celebrate student achievements.
5. **Cross-Platform Consistency**: Uniform UI experience on iOS, Android, and web with zero layout shift.

## Accessibility & Inclusion
- Light mode default with high contrast text (`#0F172A` on `#F8FAFC`).
- Touch target areas formatted for accessibility ($\ge 44\text{px}$ height) with clear icon labels.
