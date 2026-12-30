---
name: Rewards App Design System
description: Minimalist, role-accented cross-platform design system built for Expo SDK 56 & Supabase.
colors:
  primary: "#10B981"
  primary-dark: "#059669"
  primary-light: "#34D399"
  warning: "#F59E0B"
  role-member: "#10B981"
  role-staff: "#3B82F6"
  role-admin: "#EF4444"
  slate-subtext: "#94A3B8"
  indigo-accent: "#818CF8"
  overlay-backdrop: "rgba(0,0,0,0.5)"
  bg-dark: "#09090B"
  border-dark: "#27272A"
  bg-app: "#F8FAFC"
  bg-card: "#FFFFFF"
  bg-input: "#F1F5F9"
  text-main: "#0F172A"
  text-secondary: "#475569"
  text-muted: "#64748B"
  border: "#E2E8F0"
  border-light: "#CBD5E1"
typography:
  display:
    fontFamily: "Inter_800ExtraBold, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: "34px"
    letterSpacing: "-0.5px"
  title:
    fontFamily: "Inter_700Bold, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: "24px"
  body-semibold:
    fontFamily: "Inter_600SemiBold, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: "20px"
  body:
    fontFamily: "Inter_500Medium, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "20px"
  body-regular:
    fontFamily: "Inter_400Regular, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  label:
    fontFamily: "Inter_700Bold, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    letterSpacing: "0.5px"
rounded:
  card: 10
  button: 12
  modal: 14
  input: 8
  badge: 6
  xl: "16px"
  pill: "23px"
spacing:
  one: "4px"
  two: "8px"
  three: "12px"
  four: "16px"
  five: "20px"
  six: "24px"
  eight: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#FFFFFF"
    rounded: "{rounded.pill}"
    padding: "14px 24px"
  button-staff:
    backgroundColor: "{colors.role-staff}"
    textColor: "#FFFFFF"
    rounded: "{rounded.pill}"
    padding: "14px 24px"
  card-container:
    backgroundColor: "{colors.bg-card}"
    textColor: "{colors.text-main}"
    rounded: "{rounded.card}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.bg-input}"
    textColor: "{colors.text-main}"
    rounded: "{rounded.input}"
    padding: "12px 16px"
---

# Design System: Rewards App

## Overview

**Creative North Star: "The Clean Dashboard"**

The Rewards App design system focuses on a minimalist, highly scannable utility layout built for fast operational clarity across iOS, Android, and web preview platforms. Crisp white card containers (`#FFFFFF`) rest against a soft slate background canvas (`#F8FAFC`), giving data-heavy lists, audit trails, and points ledgers clear boundaries and high legibility.

Brand personality is established through purposeful, role-specific accent colors that anchor context immediately: Emerald Green (`#10B981`) for Members/Students, Royal Blue (`#3B82F6`) for Staff, and Crimson Red (`#EF4444`) for Admins. Surfaces use precision sharp card containers (`borderRadius: 10`) to achieve a modern, engineered feel without feeling overly playful or heavy.

**Key Characteristics:**
- **Light-Mode Priority**: Clean slate-to-white surface contrast with crisp 1px borders (`#E2E8F0`).
- **Role-Accented Authority**: Instant visual role differentiation via primary badge and button colors.
- **Precision Sharp Geometry**: `10px` primary container radius (`borderRadius: 10`) providing sharp visual rhythm.
- **Zero-Layout-Shift Controls**: Fixed container bounds for photo pickers and dynamic drawers to eliminate visual jumpiness.
- **Scannable Ledger Layouts**: High-contrast typography with monospaced reference IDs and color-coded status pills.

## Colors

The color palette pairs neutral slate tones with vibrant role identity accents. Accent colors are used intentionally to signal authority, state, and interactive priority.

### Primary
- **Emerald Member Accent** (`#10B981`): Used for primary action buttons, student progress bars, quest claims, and positive point deltas.
- **Deep Emerald Dark** (`#059669`): Used for active press states and high-contrast text on light green backgrounds.
- **Emerald Mint Light** (`#34D399`): Used for subtle badges, secondary highlights, and success indicators.

### Role Accents
- **Staff Royal Blue** (`#3B82F6`): Primary theme color for staff interfaces, redemption scanners, and staff point grant triggers.
- **Admin Crimson Red** (`#EF4444`): Primary theme color for admin dashboards, security logs, user role management, and destructive actions.

### Neutral
- **Slate Canvas Background** (`#F8FAFC`): Screen background canvas for optimal light mode contrast.
- **Pure Card Background** (`#FFFFFF`): Main container background for cards, modals, and list items.
- **Element Background** (`#F1F5F9`): Soft container fill for text inputs, progress tracks, and inactive pills.
- **Primary Text Main** (`#0F172A`): High-contrast slate header and body text.
- **Secondary Text** (`#475569`): Metadata and detail description text.
- **Muted Text** (`#64748B`): Placeholder text, helper text, and secondary timestamps.
- **Border Default** (`#E2E8F0`): Subtle 1px outline for cards, inputs, and tab dividers.

### Named Rules
**The 10% Accent Rule.** Role theme accents (Emerald, Royal Blue, Crimson) are applied to $\le 10\%$ of any given viewport. The accent signals interactive priority or role context; neutrality dominates the rest of the canvas.

## Typography

**Display Font:** `Inter_800ExtraBold` (system-ui, sans-serif)
**Title Font:** `Inter_700Bold` (system-ui, sans-serif)
**Body Font:** `Inter_500Medium` / `Inter_600SemiBold` (system-ui, sans-serif)
**Mono Font:** `Courier`, `monospace` (used for Key IDs, barcode codes, and audit log transaction references)

### Hierarchy
- **Display** (`800ExtraBold`, `28px`, `lineHeight: 34px`): Screen headers, hero points balances, and main title rows.
- **Headline** (`800ExtraBold`, `22px`, `lineHeight: 28px`): Card modal titles, drawer headers, and section group titles.
- **Title** (`700Bold`, `16px–18px`, `lineHeight: 22px`): Item titles, quest names, and user display names.
- **Body** (`500Medium`, `14px–15px`, `lineHeight: 20px`): Main content text and form descriptions.
- **Label** (`700Bold`, `11px–12px`, `letterSpacing: 0.5px`): Uppercase status badges, role pills, and table headers.

### Named Rules
**The Explicit Reference Rule.** Transaction hashes, Key IDs, and barcode values are always rendered in monospace type (`Courier`/`monospace`) with tracking (`letterSpacing: 1.5px`) to ensure instant human auditability.

## Layout

The spatial model relies on a consistent 4px grid (`Spacing.one` to `Spacing.eight`). Screens use 20px horizontal padding (`paddingHorizontal: 20`), with 12px to 16px gaps between cards.

- **Screen Padding**: 20px horizontal, 16px top margin.
- **Card Spacing**: 12px vertical gaps between stacked list cards.
- **Component Padding**: 16px internal padding for standard cards (`card-container`), 20px to 22px for hero stats boxes.
- **Max Content Width**: 800px max width centered container for web and tablet viewports.

## Elevation & Depth

Surfaces are flat-by-default with subtle border strokes (`#E2E8F0`). Subtle ambient shadows appear only on elevated floating elements (drawers, modals, floating action buttons, and active toast alerts).

### Shadow Vocabulary
- **Card Rest** (`shadowColor: #000`, `shadowOpacity: 0.04`, `shadowRadius: 6`, `elevation: 2`): Used on list item cards and stats tiles.
- **Elevated Hero** (`shadowColor: #000`, `shadowOpacity: 0.08`, `shadowRadius: 12`, `elevation: 4`): Used on points hero cards and key summary panels.
- **Floating Modal** (`shadowColor: #000`, `shadowOpacity: 0.20`, `shadowRadius: 20`, `elevation: 10`): Used on bottom sheet drawers, scanner overlays, and confirmation dialogs.

### Named Rules
**The Flat-By-Default Rule.** Standard surface containers rely on 1px `#E2E8F0` borders for separation at rest. Ambient shadows are reserved for floating modals, drawers, and active action triggers.

## Shapes

Forms and containers feature precision sharp 10px rounded corners (`borderRadius: 10`) to establish visual harmony across screens.

- **Primary Cards & Containers**: **`10px`** (`borderRadius: 10`)
- **Pill Buttons & Outer Drawers**: **`23px`** (`borderTopLeftRadius: 27`, `borderRadius: 23`)
- **Inputs & Modal Bodies**: **`8px–14px`** (`borderRadius: 8` for inputs, `14px` for modals)
- **Badges & Category Pills**: **`6px–8px`** (`borderRadius: 6` to `8`)
- **Circular Media & Avatars**: **`9999px` / Full Circle** (must use `borderRadius: 9999` exclusively for user profile pictures and avatars)

## Components

### Buttons
- **Shape**: Pill-shaped (`borderRadius: 23` for height 52px–56px) or rounded rectangle (`borderRadius: 12` for secondary buttons).
- **Primary**: Emerald Green (`#10B981`) background, white text (`#FFFFFF`), `700Bold` 16px font.
- **Staff Action**: Royal Blue (`#3B82F6`) background, white text (`#FFFFFF`).
- **Destructive / Sign Out**: Light red tint background (`rgba(239, 68, 68, 0.12)`), Crimson text (`#EF4444`), 1.2px Crimson border.

### Cards / Containers
- **Corner Style**: `borderRadius: 10`.
- **Background**: `#FFFFFF` card background with 1px `#E2E8F0` border.
- **Padding**: 16px to 20px internal padding.

### Inputs / Search Bars
- **Container**: 46px to 48px height, `borderRadius: 8–10`, 1.2px border (`#E2E8F0`), `#F1F5F9` input fill.
- **Focus**: Border turns primary role color (`#10B981` / `#3B82F6` / `#EF4444`) with 700Bold label position shift.

### Navigation & Bottom Sheets
- **Bottom Tabs**: Floating bottom tab bar with 16px inset (`BottomTabInset = 16`).
- **Sheet Drawers**: Slide-up sheet card with `borderTopLeftRadius: 27`, top drag handle (`36px × 4px`, `borderRadius: 2`).

## Do's and Don'ts

### Do:
- **Do** default to high-contrast light mode with crisp 10px rounded cards (`borderRadius: 10`).
- **Do** import `Alert` from `@/utils/alert` or use `useToast()` / `ConfirmContext` for in-app dialogs instead of browser native alerts.
- **Do** maintain fixed height container bounds on image pickers to ensure zero layout shift when swapping images.
- **Do** use role-themed accents (`#10B981` Member, `#3B82F6` Staff, `#EF4444` Admin) consistently.

### Don't:
- **Don't** perform direct client-side updates to point balances; all point transactions must execute via backend Supabase RPCs.
- **Don't** use the label "Prizes" in user-facing copy; always use "Rewards".
- **Don't** add Key ID or QR Code pass buttons to Admin or Staff profile cards (only Member/Student profiles feature the Key ID pass modal).
- **Don't** reduce circular elements (avatars, round FABs) when updating container corner roundings.
