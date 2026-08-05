# Staff UI Design System — Rewards App

> **Source of Truth:** `src/app/staff/redemptions.tsx` (already aligned)  
> **Screens:** `staff/submissions.tsx`, `staff/redemptions.tsx`, `staff/index.tsx`  
> **Role Accent:** `STAFF_PRIMARY = "#3B82F6"` (blue)

---

## Design Philosophy

Staff UI sits **between** admin and member:
- Shares the **same layout structure** as admin (SafeAreaView, header block, tab pills, search bar, FlatList/ScrollView, bottom sheet drawer)
- Uses **blue** (`#3B82F6`) as the role accent instead of admin red
- Has **no swipe-delete/archive pattern** — staff cannot soft-delete
- Two unique screens: **Redemptions** (barcode scanner + claims list) and **Submissions** (swipe-card approval deck + give points)

---

## 1. Color Palette

```
STAFF_PRIMARY = "#3B82F6"      // Blue — all staff CTAs, active tabs, badges, FAB
```

All other tokens are the **same** as admin — uses `useTheme()` → `colors.*`:

| Token | Used For |
|---|---|
| `colors.background` | Screen background |
| `colors.cardBackground` | Cards, drawers |
| `colors.inputBackground` | Inputs, inactive tabs |
| `colors.text` | Primary text |
| `colors.textMuted` | Labels, placeholders |
| `colors.border` | Borders |
| `colors.primary` | Resolves to `STAFF_PRIMARY` for staff role |

### Semantic Status Colors (same as admin — hardcoded)
```
Active / Approved   #10B981   green
Rejected / Error    #EF4444   red
Pending / Warning   #F59E0B   amber
Staff/Info          #3B82F6   blue
Dark overlay        #1E293B   (scanner bg)
Dark surface        #0F172A   (scanner modal bg)
```

---

## 2. Typography — Identical to Admin

```
Inter_800ExtraBold  — page titles, drawer titles
Inter_700Bold       — card titles, button text, tab pills, labels
Inter_500Medium     — descriptions, secondary text, inputs
```

### Type Scale
| Role | fontSize | fontWeight |
|---|---|---|
| Page title | 28 | 800 |
| Drawer title | 20 | 800 |
| Card title | 15–16 | 700 |
| Body | 13–14 | 500 |
| Label (uppercase) | 11–12 | 800 |
| Badge / meta text | 10–12 | 800 |

> **NEVER use** `letterSpacing: -0.5` on headers — removed from all screens.

---

## 3. Layout — Same as Admin Spec

```
Screen paddingHorizontal:   20
Header paddingTop:          16
Header marginBottom:        16
List paddingBottom:         100
Card marginBottom:          12
Card borderRadius:          22
Card padding:               16
Card borderWidth:           1
```

---

## 4. Shared Components

### Page Header Block
```tsx
<View style={{ paddingHorizontal: 20, paddingTop: 16, marginBottom: 16 }}>
  <Text style={{ fontSize: 28, fontWeight: "800", fontFamily: "Inter_800ExtraBold", color: colors.text }}>
    Redemptions
  </Text>
</View>
```

### Tab Pill Switcher (staff uses the same pill style as admin)
```tsx
// Container
<View style={{ flexDirection: "row", gap: 10, marginHorizontal: 20, marginBottom: 16 }}>

// Active
<TouchableOpacity style={{
  paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
  flexDirection: "row", alignItems: "center", gap: 6,
  backgroundColor: STAFF_PRIMARY,
}}>
  <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
  <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>Approvals</Text>
</TouchableOpacity>

// Inactive
<TouchableOpacity style={{
  paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
  flexDirection: "row", alignItems: "center", gap: 6,
  backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1,
}}>
  <Ionicons name="add-circle" size={16} color={colors.textMuted} />
  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>Give Points</Text>
</TouchableOpacity>
```

### Search Bar — Same as Admin
```
borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 14, height: 46
```

### List Card (Redemptions)
```tsx
// borderRadius: 22, padding: 16, borderWidth: 1
// Contains: avatar circle (44×44, br:22) + name/time col + status badge
// Divider: 1px line at 50% opacity
// Prize row below divider: prize image/icon (36×36 br:12) + prize title
```

### Status Badge (inline pill)
```tsx
<View style={{ backgroundColor: badge.bg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 }}>
  <Text style={{ color: badge.color, fontSize: 10, fontWeight: "800" }}>FULFILLED</Text>
</View>
```

### Bottom Sheet Drawer — **Identical to Admin**
```
drawerOverlay:    rgba(0,0,0,0.45), justifyContent: "flex-end"
drawerContent:    borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 12, maxHeight: "85%"
sheetHandle:      36×4, br:2, alignSelf: "center", marginBottom: 12
drawerScrollContent: paddingHorizontal: 20
drawerHeader:     row, space-between, paddingBottom: 12, marginBottom: 14, hairline divider
drawerTitle:      fontSize: 20, fontWeight: "800"
```

### Drawer Section Row — Identical to Admin
```tsx
// Section label (uppercase muted)
<Text style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8, color: colors.textMuted }}>
  MEMBER
</Text>

// Section icon + text row
<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
  <View style={{ width: 42, height: 42, borderRadius: 14, overflow: "hidden" }}>
    {/* avatar image or colored icon fallback */}
  </View>
  <View style={{ flex: 1 }}>
    <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text }}>Karl Tan</Text>
    <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 2, color: colors.textMuted }}>Registered Member</Text>
  </View>
</View>
```

### Fulfill Action Button
```tsx
<View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
  <TouchableOpacity style={{
    flex: 1, height: 46, borderRadius: 14,
    justifyContent: "center", alignItems: "center", gap: 6,
    flexDirection: "row",
    backgroundColor: STAFF_PRIMARY,  // or "#10B981" for confirm
  }}>
    <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
    <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "800" }}>Mark Fulfilled</Text>
  </TouchableOpacity>
</View>
```

### Floating Camera FAB — Same as Admin
```
width: 56, height: 56, borderRadius: 28
bottom: 30, right: 20
backgroundColor: STAFF_PRIMARY (blue instead of red)
elevation: 6
```

---

## 5. Staff-Specific: Approval Deck (submissions.tsx)

The "Approvals" tab uses a unique **Tinder-style swipe card deck** — NOT a FlatList. This is intentional and staff-specific:

```tsx
// Card positioned with Animated.View + PanResponder
<Animated.View style={[styles.card, rotateAndTranslate, { backgroundColor: colors.cardBackground }]}
  {...panResponder.panHandlers}>
  {/* Quest title, proof text/image, action buttons */}
</Animated.View>
```

Card style:
```
borderRadius: 22    // matches unified spec
padding: 20
borderWidth: 1
shadowOpacity: 0.12, shadowRadius: 12, elevation: 6
```

Swipe directions:
- **Right swipe** → Approve → `handleApprove(id)` → awards points via RPC
- **Left swipe** → Deny → `handleDeny(id)` → shows rejection reason modal

Action Buttons (bottom of card):
```tsx
// Deny (left)
<TouchableOpacity style={{ width: 64, height: 64, borderRadius: 32,
  backgroundColor: "rgba(239, 68, 68, 0.15)", borderWidth: 1.5, borderColor: "#EF4444" }}>
  <Ionicons name="close" size={28} color="#EF4444" />
</TouchableOpacity>

// Approve (right)
<TouchableOpacity style={{ width: 64, height: 64, borderRadius: 32,
  backgroundColor: "rgba(16, 185, 129, 0.15)", borderWidth: 1.5, borderColor: "#10B981" }}>
  <Ionicons name="checkmark" size={28} color="#10B981" />
</TouchableOpacity>
```

---

## 6. Staff-Specific: Give Points (submissions.tsx)

The "Give Points" tab is a ScrollView form with:

### Member Search + List
```
searchWrapper: borderRadius: 18, borderWidth: 1.5, height: 46, paddingHorizontal: 14
studentRow:    borderRadius: 16, padding: 14, borderWidth: 1, marginBottom: 8
avatarMini:    38×38, borderRadius: 19
```

### Selected Member Card
```
backgroundColor: rgba(16, 185, 129, 0.12)
borderRadius: 20, padding: 16, borderWidth: 1.2, borderColor: #10B981
```

### Preset Point Chips
```tsx
// 5 chips in a row: [10] [25] [50] [100] [250]
presetChip: { flex: 1, height: 44, borderRadius: 14, borderWidth: 1 }
// Active: backgroundColor: STAFF_PRIMARY, borderColor: STAFF_PRIMARY
```

### Custom Amount Input
```
borderRadius: 14, borderWidth: 1, height: 46, paddingHorizontal: 14
```

### Reason Textarea
```
borderRadius: 14, borderWidth: 1, padding: 14, height: 90
```

### Grant Button
```tsx
<TouchableOpacity style={{
  flexDirection: "row", borderRadius: 20, height: 50,
  justifyContent: "center", alignItems: "center", gap: 8,
  backgroundColor: STAFF_PRIMARY,
  shadowColor: STAFF_PRIMARY, shadowOffset: {width: 0, height: 4},
  shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
}}>
  <Ionicons name="add-circle" size={20} color="#FFFFFF" />
  <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "800" }}>Grant Points</Text>
</TouchableOpacity>
```

---

## 7. Barcode Scanner Modal — Same as Admin

```
Modal presentationStyle="pageSheet", animationType="slide"
Screen bg: "#0F172A" (dark navy)
Header: title (white, 18px) + close (X icon)
Camera box: borderRadius: 24, overflow: "hidden", bg: "#1E293B"
Viewfinder: 4-corner brackets in STAFF_PRIMARY blue, red laser line
Manual input: bg: "#1E293B", borderRadius: 14, height: 48
Submit button: STAFF_PRIMARY, borderRadius: 14
```

---

## 8. Inconsistencies Found & Fixed

| Screen | Property | Was | Now |
|---|---|---|---|
| submissions.tsx | `mainHeaderTitle fontSize` | 34 | **28** |
| submissions.tsx | `mainHeaderTitle letterSpacing` | -0.5 | **removed** |
| submissions.tsx | Tab style | Segment card (bordered pill container) | **Individual pill buttons** |
| submissions.tsx | `tabText fontSize` | 14 | **13** |
| submissions.tsx | `card borderRadius` | 28 | **22** |
| submissions.tsx | `card padding` | 24 | **20** |
| submissions.tsx | `card borderWidth` | 1.2 | **1** |
| submissions.tsx | `card shadowOpacity` | 0.25 | **0.12** |
| submissions.tsx | `emptyCard borderRadius` | 28 | **22** |
| submissions.tsx | `emptyCard padding` | 36 | **32** |
| submissions.tsx | `emptyTitle fontSize` | 22 | **17** |
| submissions.tsx | `searchWrapper borderRadius` | 16 | **18** |
| submissions.tsx | `searchWrapper borderWidth` | 1 | **1.5** |
| submissions.tsx | `searchWrapper height` | 52 | **46** |
| submissions.tsx | `customInput borderRadius` | 16 | **14** |
| submissions.tsx | `customInput height` | 50 | **46** |
| submissions.tsx | `reasonInput borderRadius` | 18 | **14** |
| redemptions.tsx | `mainHeaderTitle letterSpacing` | -0.5 | **removed** |
| redemptions.tsx | Drawer styles | Already correct ✓ | — |

---

## 9. Quick Reference Cheat Sheet (Staff)

```
Role accent:         #3B82F6 (STAFF_PRIMARY)

Card borderRadius:   22
Card padding:        16
Card marginBottom:   12
Card border:         1px colors.border

Header px:           20
Header pt:           16
Header mb:           16
Title fontSize:      28

Tab pill borderRadius: 20
Tab pill px:           16, py: 8
Tab container gap:     10

Search borderRadius:   18
Search borderWidth:    1.5
Search height:         46

Input borderRadius:    14
Input height:          46

Preset chip:           height 44, br 14
Grant btn height:      50, br 20

FAB size:              56×56, br: 28
FAB bottom:            30, right: 20

Drawer top br:         26
Drawer maxHeight:      85%
Sheet handle:          36×4, br:2, mb:12
```

---

## 10. Cross-Role Consistency Checklist

Things that MUST match across admin, staff, and member:
- [x] Page title: `fontSize: 28, fontWeight: "800", fontFamily: "Inter_800ExtraBold"`
- [x] No `letterSpacing: -0.5` on any header
- [x] Tab pills: `borderRadius: 20, px:16, py:8, gap:10`
- [x] Search bar: `borderRadius: 18, borderWidth: 1.5`
- [x] Card: `borderRadius: 22, padding: 16, borderWidth: 1`
- [x] Input: `borderRadius: 14, height: 46`
- [x] Drawer: `borderTopRadius: 26, maxHeight: 85%`
- [x] Sheet handle: `36×4, br:2, mb:12`
- [x] Overlay: `rgba(0,0,0,0.45)`
- [x] FAB: `56×56, br:28, bottom:30, right:20`
- [x] Status colors: green `#10B981`, red `#EF4444`, amber `#F59E0B`, blue `#3B82F6`
- [x] Status badge: `px:8, py:2–3, br:8–10, fontSize: 10, fontWeight: "800"`
