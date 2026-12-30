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
7. **Prizes**: Highly customizable rewards (stock limits, per-user limits, progress bars, Lottie confetti).
8. **UI/UX & Design Language**: Default to light mode; precision sharp card containers (`borderRadius: 10`), clean category scrollbars, integrated search inputs with clear icons, floating bottom sheet modal drawers, bold headings, and color-coded status badges. Exception: Profile Pictures/Avatars MUST be perfectly circular (`borderRadius: 9999`).
9. **Terminology**: Use 'Rewards' (never 'Prizes') across all user-facing UI labels and screen titles.
10. **Alerts & Dialogs**: NEVER import `Alert` from `react-native` or use browser native dialogs (`alert`, `confirm`). ALWAYS import `Alert` from `@/utils/alert` or use `useToast()` / `ToastContext` / `ConfirmContext` so alerts display as clean in-app Toasts and custom Modals on web.
11. **Zero-Layout-Shift Photo Pickers**: Ensure image selection containers (empty state Camera/Gallery picker vs. attached state image preview box) maintain identical fixed height and layout bounds so swapping images causes 0 visual layout shift or jumping.
12. **Role Profile Layout Differences**: ONLY the `user`/`student` (Member) profile card contains the bottom Key ID row and QR Code button pass modal. Admin and Staff profiles MUST NOT feature Key ID or QR Code buttons (their profile card is strictly top profile info).
13. **Cross-Role Verification**: Whenever a user requests a change across multiple roles (e.g., "member, staff, admin"), you MUST explicitly verify the layout, routing, and component structure for EVERY requested role. Do not assume that fixing or verifying one role automatically guarantees the structural integrity of the others.

