# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing any code.

# Rewards App Guidelines & Master Plan

Agents working on this repository MUST strictly follow the architectural guidelines set in [PROJECT_PLAN.md](file:///c:/Users/Karl/Documents/%21Systems/rewards-app-yah/PROJECT_PLAN.md):

1. **Framework**: Expo SDK 56 with `expo-router`.
2. **Backend**: Supabase.
3. **User Roles**: `user`, `staff`, `admin`.
4. **Server Authority**: NEVER perform direct client-side updates to point balances. ALL point adjustments MUST use Supabase RPCs / server procedures.
5. **Staff Point Grants**: Always generate an immutable `audit_logs` record when points are manually granted by staff.
6. **UI Layout**: Role-based layout switcher.
7. **Prizes**: Highly customizable Starbucks/McDo style rewards (stock limits, per-user limits, progress bars, Lottie confetti).
8. **UI/UX & Design Language**: Default to light mode; crisp rounded card containers (`borderRadius: 22`), pill category scrollbars, integrated search inputs with clear icons, floating bottom sheet modal drawers, bold headings, and color-coded status badges.
9. **Terminology**: Use 'Rewards' (never 'Prizes') across all user-facing UI labels and screen titles.
