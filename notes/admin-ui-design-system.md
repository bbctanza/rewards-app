# Admin UI Design System — Rewards App

> **Source of Truth:** `src/app/admin/rewards.tsx`
> **Purpose:** Every admin screen MUST follow these exact values. No deviations. When building any new admin UI, copy-paste from this spec, not from memory.

---

## 1. Color Palette

### Role Accent (Admin)
```
ADMIN_PRIMARY = "#EF4444"   // Red — all admin CTAs, active tabs, icons, swipe-delete bg
```

### Theme Tokens (from `useTheme()` → `colors.*`)
| Token | Light Value | Dark Value | Used For |
|---|---|---|---|
| `colors.background` | `#F8FAFC` | `#09090B` | Screen background |
| `colors.cardBackground` | `#FFFFFF` | `#18181B` | Cards, drawers, modals |
| `colors.inputBackground` | `#F1F5F9` | `#27272A` | Inputs, inactive tabs |
| `colors.text` | `#0F172A` | `#FAFAFA` | Primary text |
| `colors.textMuted` | `#64748B` | `#71717A` | Labels, placeholders, secondary text |
| `colors.border` | `#E2E8F0` | `#27272A` | Card borders, input borders, dividers |

### Semantic Status Colors (hardcoded, never from theme)
```
Active / Success    #10B981   green
Inactive / Error    #EF4444   red
Warning / Archived  #F59E0B   amber
Info / Staff        #3B82F6   blue
Dark overlay        #1E293B   (undo banner, scanner bg)
Dark surface        #0F172A   (scanner modal bg)
```

### Status Badge Alphas
```
Green bg  rgba(16, 185, 129, 0.12)
Red bg    rgba(239, 68, 68, 0.12)
Amber bg  rgba(245, 158, 11, 0.12)
Blue bg   rgba(59, 130, 246, 0.12)
```

---

## 2. Typography

All fonts use the **Inter** family via `fontFamily` prop:
```
Inter_800ExtraBold   — page titles, drawer titles, code text
Inter_700Bold        — card titles, button text, tab pills, labels
Inter_600SemiBold    — (use sparingly)
Inter_500Medium      — descriptions, secondary text, inputs
```

### Type Scale
| Role | fontSize | fontWeight | fontFamily |
|---|---|---|---|
| Page title | 28 | 800 | Inter_800ExtraBold |
| Drawer title | 20 | 800 | Inter_800ExtraBold (or Inter_700Bold) |
| Card title | 16 | 700 | Inter_700Bold |
| Card subtitle / points | 13 | 700 | Inter_700Bold |
| Body / description | 13 | — | Inter_500Medium, lineHeight: 18 |
| Input label | 12 | 700 | Inter_700Bold |
| Meta tag / badge text | 11–12 | 800 | Inter_700Bold |
| Section label (uppercase) | 11 | 800 | Inter_700Bold, textTransform uppercase, letterSpacing 0.5 |
| Claim code | 17 | 800 | Inter_800ExtraBold, letterSpacing 1.5 |
| Button text | 13–15 | 700 | Inter_700Bold |

---

## 3. Spacing & Layout

### Screen Container
```tsx
<SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
```

### Page Header Block
```
paddingHorizontal: 20
paddingTop: 16
marginBottom: 16
```

### Header Top Row (title + CTA button)
```
flexDirection: "row"
justifyContent: "space-between"
alignItems: "center"
marginBottom: 14
```

### List Content Padding
```
paddingHorizontal: 20
paddingBottom: 100   // always leave room for FABs / bottom nav
```

### Card Gap in List
```
marginBottom: 12    // between each card
```

---

## 4. Components

### 4.1 — Page Title
```tsx
<Text style={{
  fontSize: 28,
  fontWeight: "800",
  fontFamily: "Inter_800ExtraBold",
  color: colors.text,
}}>
  Rewards
</Text>
```

### 4.2 — CTA Header Button (New Item)
```tsx
<TouchableOpacity style={{
  flexDirection: "row",
  alignItems: "center",
  gap: 6,
  paddingHorizontal: 14,
  paddingVertical: 8,
  borderRadius: 20,             // fully rounded pill
  backgroundColor: ADMIN_PRIMARY,
}} activeOpacity={0.8}>
  <Ionicons name="add" size={18} color="#FFFFFF" />
  <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" }}>
    New Reward
  </Text>
</TouchableOpacity>
```

### 4.3 — Tab Pill Segment Switcher
```tsx
// Container
<View style={{ flexDirection: "row", gap: 10 }}>

// Active tab
<TouchableOpacity style={{
  paddingHorizontal: 16,
  paddingVertical: 8,
  borderRadius: 20,
  backgroundColor: ADMIN_PRIMARY,
}}>
  <Text style={{ fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold", color: "#FFFFFF" }}>
    Catalog (12)
  </Text>
</TouchableOpacity>

// Inactive tab
<TouchableOpacity style={{
  paddingHorizontal: 16,
  paddingVertical: 8,
  borderRadius: 20,
  backgroundColor: colors.inputBackground,
  borderColor: colors.border,
  borderWidth: 1,
}}>
  <Text style={{ fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold", color: colors.text }}>
    Claims (5)
  </Text>
</TouchableOpacity>
```
> **Rule:** Tab counts shown as `Label (n)`. Active = `ADMIN_PRIMARY` bg + white text. Inactive = `inputBackground` bg + border + `colors.text`.

### 4.4 — Search Bar
```tsx
<View style={{ marginBottom: 16 }}>
  <View style={{
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 1.5,
    gap: 10,
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
  }}>
    <Ionicons name="search-outline" size={20} color={colors.textMuted} />
    <TextInput
      style={{ flex: 1, fontSize: 15, fontFamily: "Inter_500Medium", padding: 0, color: colors.text }}
      placeholder="Search rewards catalog..."
      placeholderTextColor={colors.textMuted}
    />
  </View>
</View>
```
> **Rule:** Always `borderRadius: 18`, `borderWidth: 1.5`, search icon on left.

### 4.5 — Catalog Card (List Item)

**Outer wrapper** (handles swipe):
```
marginBottom: 12
borderRadius: 18        // NOTE: rewards uses 18, quests uses 22 — STANDARDIZE TO 22
overflow: "hidden"
```

**Card surface:**
```
borderRadius: 18 (rewards) / 22 (quests)
padding: 16
borderWidth: 1
borderColor: colors.border
backgroundColor: colors.cardBackground
opacity: is_active ? 1 : 0.65
```

**Card Header row:**
```
flexDirection: "row"
alignItems: "center"
gap: 12
```

**Thumbnail / Icon Box:**
```
width: 50, height: 50     (rewards — has image)
width: 44, height: 44     (quests — icon-only box)
borderRadius: 12 (rewards) / 14 (quests)
backgroundColor: rgba(239, 68, 68, 0.12)
justifyContent: "center"
alignItems: "center"
```
> **Rule for icon-only (no image):** Use `rgba(ADMIN_PRIMARY, 0.12)` background + matching Ionicons icon in `ADMIN_PRIMARY` color.

**Info column:**
```
flex: 1
```
- Title: `fontSize: 16, fontWeight: "700", fontFamily: "Inter_700Bold"`, `numberOfLines={1}`
- Points: `fontSize: 13, fontWeight: "700"`, color = `ADMIN_PRIMARY`

**Edit icon button (top-right):**
```tsx
<TouchableOpacity style={{ padding: 4 }}>
  <Ionicons name="create-outline" size={20} color={colors.textMuted} />
</TouchableOpacity>
```

**Description line (optional):**
```
fontSize: 13
fontFamily: "Inter_500Medium"
lineHeight: 18
marginTop: 8
color: colors.textMuted
numberOfLines={2}
```

**Meta footer (bottom row of card):**
```
flexDirection: "row"
flexWrap: "wrap"
alignItems: "center"
gap: 6
marginTop: 12
paddingTop: 10
borderTopWidth: StyleSheet.hairlineWidth
borderTopColor: rgba(150, 150, 150, 0.08)
```

Meta tag items separated by `•` (dot separator):
```tsx
// Dot separator
<Text style={{ fontSize: 14, fontWeight: "700", color: colors.textMuted, marginHorizontal: 3 }}>•</Text>

// Status tag
<View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
  <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: is_active ? "#10B981" : "#EF4444" }} />
  <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: is_active ? "#10B981" : "#EF4444", fontWeight: "700" }}>
    {is_active ? "Active" : "Inactive"}
  </Text>
</View>

// Plain meta tag
<Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: colors.textMuted }}>
  Stock: ∞
</Text>
```

### 4.6 — Archived Card (in Archived tab)

Same card structure but:
- `opacity: 0.85`
- Thumbnail background: `rgba(245, 158, 11, 0.12)`, icon: `archive-outline`, icon color: `#F59E0B`
- Title text: `color: colors.text`
- Status label: `"In Trash"` (red) or `"Archived (15d Auto-Delete)"` (amber)
- Action buttons (top-right, inside card header):
  - **Restore:** `backgroundColor: rgba(16, 185, 129, 0.12)`, icon `refresh-outline` size 14, color `#10B981`, paddingHorizontal 10, paddingVertical 6, borderRadius 10, label "Restore"
  - **Delete:** `backgroundColor: rgba(239, 68, 68, 0.12)`, icon `trash-outline` size 16, color `#EF4444`, padding 6, borderRadius 10

### 4.7 — Status Badge (inline, no background)
Used in list rows for redemption status:
```tsx
<View style={{
  paddingHorizontal: 8,
  paddingVertical: 3,
  borderRadius: 10,
  backgroundColor: "rgba(16, 185, 129, 0.12)",   // or red/amber/blue variant
}}>
  <Text style={{ color: "#10B981", fontSize: 10, fontWeight: "800" }}>
    FULFILLED
  </Text>
</View>
```

### 4.8 — Empty State Card
```tsx
<View style={{
  padding: 32,
  borderRadius: 24,
  borderWidth: 1,
  alignItems: "center",
  backgroundColor: colors.cardBackground,
  borderColor: colors.border,
}}>
  <Ionicons name="gift-outline" size={40} color={colors.textMuted} />
  <Text style={{ fontSize: 17, fontWeight: "800", marginTop: 12, color: colors.text }}>
    No Rewards Found
  </Text>
  <Text style={{ fontSize: 13, marginTop: 4, color: colors.textMuted }}>
    Tap 'New Reward' above to create rewards for members!
  </Text>
</View>
```

---

## 5. Swipe-to-Delete / Archive

> See also: `notes/swipe-delete-archive-pattern.md` for full detail.

**Outer wrapper:**
```tsx
<View style={{ marginBottom: 12, borderRadius: 22, overflow: "hidden" }}>
```

**Background reveal (absoluteFill):**
- Color = `"#EF4444"` when `swipingDir === "left"` (delete)
- Color = `"#F59E0B"` when `swipingDir === "right"` (archive)
- Color = `"transparent"` when idle
- Labels shown with `opacity: swipingDir === "direction" ? 1 : 0`
- Left label: archive icon + "Archive (15d)"
- Right label: "Delete" + trash icon

**Thresholds:** detect ±50, commit ±160
**Driver:** `useNativeDriver: true` (translation only)

---

## 6. Undo Banner (Floating)

Positioned above bottom nav / FAB:
```tsx
<View style={{
  position: "absolute",
  bottom: 95,           // rewards value (above FAB); quests uses 20 (no FAB)
  left: 20,
  right: 20,
  backgroundColor: "#1E293B",
  borderRadius: 18,
  padding: 14,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  elevation: 8,
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.2,
  shadowRadius: 10,
  zIndex: 9999,
}}>
  <View style={{ flex: 1 }}>
    <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700" }}>
      Reward moved to trash
    </Text>
    <Text style={{ color: "#94A3B8", fontSize: 11, marginTop: 1 }}>
      "Gift Certificate"
    </Text>
  </View>
  <TouchableOpacity style={{
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: ADMIN_PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  }}>
    <Ionicons name="arrow-undo-outline" size={16} color="#FFFFFF" />
    <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "800" }}>UNDO (5s)</Text>
  </TouchableOpacity>
</View>
```

---

## 7. Bottom Sheet Drawer Modal (Create / Edit)

```tsx
// Backdrop (dismisses on tap)
<Modal visible={modalVisible} transparent animationType="slide">
  <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}
    activeOpacity={1} onPress={closeModal}>

    // Sheet surface (non-dismissable inner tap)
    <TouchableOpacity activeOpacity={1} style={{
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      paddingTop: 12,
      maxHeight: "85%",
      backgroundColor: colors.cardBackground,
      paddingBottom: Math.max(insets.bottom, 16),
    }}>

      // Drag handle
      <View style={{ width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12, backgroundColor: colors.border }} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>

        // Sheet header
        <View style={{
          flexDirection: "row", justifyContent: "space-between", alignItems: "center",
          paddingBottom: 10, marginBottom: 12,
          borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(150, 150, 150, 0.15)"
        }}>
          <Text style={{ fontSize: 20, fontWeight: "800", color: colors.text }}>Edit Reward</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            {/* trash icon — only on edit mode */}
            <TouchableOpacity style={{ padding: 4 }}>
              <Ionicons name="trash-outline" size={20} color="#EF4444" />
            </TouchableOpacity>
            {/* close */}
            <TouchableOpacity style={{ padding: 4 }}>
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ... form fields ... */}

      </ScrollView>
    </TouchableOpacity>
  </TouchableOpacity>
</Modal>
```

### Form Field Pattern
```tsx
// Label
<Text style={{ fontSize: 12, fontWeight: "700", marginTop: 10, marginBottom: 4, color: colors.textMuted }}>
  Reward Title
</Text>

// Input
<TextInput style={{
  height: 46,
  borderRadius: 14,
  borderWidth: 1,
  paddingHorizontal: 14,
  fontSize: 14,
  backgroundColor: colors.inputBackground,
  borderColor: colors.border,
  color: colors.text,
}} />

// Multi-column row
<View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
  <View style={{ flex: 1 }}>...</View>
  <View style={{ flex: 1 }}>...</View>
</View>
```

### Title + Active Switch Row
```tsx
<View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
  <View style={{ flex: 1 }}>
    {/* Title input */}
  </View>
  <View style={{ alignItems: "center", justifyContent: "center", paddingLeft: 12 }}>
    <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textMuted, marginBottom: 4 }}>Active</Text>
    <Switch value={isActive} onValueChange={setIsActive}
      trackColor={{ false: colors.border, true: "#10B981" }} thumbColor="#FFFFFF" />
  </View>
</View>
```

### Expiry Pill Selector
```tsx
<View style={{ flexDirection: "row", gap: 8, marginTop: 4, marginBottom: 8 }}>
  {["none", "7", "30", "90"].map(opt => (
    <TouchableOpacity style={{
      flex: 1, height: 38, borderRadius: 12, justifyContent: "center", alignItems: "center",
      backgroundColor: selected ? ADMIN_PRIMARY : colors.inputBackground,
      borderColor: selected ? undefined : colors.border,
      borderWidth: selected ? 0 : 1,
    }}>
      <Text style={{ fontSize: 12, fontWeight: "700", color: selected ? "#FFFFFF" : colors.text }}>
        {opt === "none" ? "No Expiry" : `${opt} Days`}
      </Text>
    </TouchableOpacity>
  ))}
</View>
```

### Image Picker (Fixed-Height Container — Zero Layout Shift)
```tsx
// CRITICAL: Both empty and selected states use identical height (52px)
<View style={{ height: 52, marginTop: 4, marginBottom: 4 }}>
  {imageUrl ? (
    <View style={{ height: 52, flexDirection: "row", alignItems: "center", gap: 12,
      paddingHorizontal: 12, borderRadius: 14, borderWidth: 1,
      backgroundColor: colors.inputBackground, borderColor: colors.border }}>
      <Image source={{ uri: imageUrl }} style={{ width: 36, height: 36, borderRadius: 8 }} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>Photo Selected</Text>
        <Text style={{ fontSize: 11, color: colors.textMuted }}>Image ready to upload</Text>
      </View>
      <TouchableOpacity onPress={() => setImageUrl("")} style={{ padding: 8 }}>
        <Ionicons name="trash-outline" size={18} color="#EF4444" />
      </TouchableOpacity>
    </View>
  ) : (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <TouchableOpacity style={{ flex: 1, height: 52, flexDirection: "row", alignItems: "center",
        justifyContent: "center", gap: 8, borderRadius: 14, borderWidth: 1,
        backgroundColor: colors.inputBackground, borderColor: colors.border }}>
        <Ionicons name="camera-outline" size={20} color={ADMIN_PRIMARY} />
        <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>Camera</Text>
      </TouchableOpacity>
      <TouchableOpacity style={{ flex: 1, height: 52, ... }}>
        <Ionicons name="images-outline" size={20} color="#3B82F6" />
        <Text ...>Gallery</Text>
      </TouchableOpacity>
    </View>
  )}
</View>
```

### Modal Action Buttons (Cancel + Save)
```tsx
<View style={{ flexDirection: "row", gap: 10, marginTop: 20 }}>
  <TouchableOpacity style={{
    flex: 1, height: 46, borderRadius: 14, justifyContent: "center", alignItems: "center",
    backgroundColor: colors.inputBackground,
  }}>
    <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>Cancel</Text>
  </TouchableOpacity>

  <TouchableOpacity style={{
    flex: 1, height: 46, borderRadius: 14, justifyContent: "center", alignItems: "center",
    backgroundColor: ADMIN_PRIMARY,
  }}>
    <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>Save Reward</Text>
  </TouchableOpacity>
</View>
```

---

## 8. Drawer Section Pattern (Detail View)

Used in "Claim Details" drawer to show structured info:
```tsx
// Section label (uppercase, muted)
<Text style={{
  fontSize: 11, fontWeight: "800", textTransform: "uppercase",
  letterSpacing: 0.5, marginBottom: 8, fontFamily: "Inter_700Bold",
  color: colors.textMuted,
}}>
  MEMBER
</Text>

// Section row (icon + text)
<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
  <View style={{ width: 42, height: 42, borderRadius: 14, overflow: "hidden" }}>
    {/* avatar image or icon fallback */}
  </View>
  <View style={{ flex: 1 }}>
    <Text style={{ fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold", color: colors.text }}>
      Karl Tan
    </Text>
    <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 2, color: colors.textMuted }}>
      Registered Member
    </Text>
  </View>
</View>
```

---

## 9. Floating Action Button (FAB)

```tsx
<TouchableOpacity style={{
  position: "absolute",
  bottom: 30,
  right: 20,
  width: 56,
  height: 56,
  borderRadius: 28,
  justifyContent: "center",
  alignItems: "center",
  elevation: 6,
  backgroundColor: ADMIN_PRIMARY,
}}>
  <Ionicons name="barcode-outline" size={24} color="#FFFFFF" />
</TouchableOpacity>
```

---

## 10. Known Inconsistencies to Fix

These are documented mismatches found during the audit:

| Issue | Rewards | Quests | Resolution |
|---|---|---|---|
| Card `borderRadius` | 18 | 22 | **Standardize to 22** |
| Header title `fontSize` | 28 | 34 | **Standardize to 28** |
| Tab pill `borderRadius` | 20 | 14 | **Standardize to 20** |
| Swipe wrapper `borderRadius` | 18 | 22 | **Standardize to 22** |
| Undo banner `bottom` | 95 (above FAB) | 20 (no FAB) | **Use 95 when FAB present, 20 without** |
| Drawer `borderTopRadius` | 26 | 28 | **Standardize to 26** |
| Sheet handle | 36×4, radius 2, mb 12 | 38×5, radius 3, mt 10, mb 6 | **Standardize to rewards (36×4)** |
| Input height | 46 | 50 | **Standardize to 46** |
| CTA button borderRadius | 20 (pill) | 14 (rounded rect) | **Standardize to 20 (pill)** |

---

## 11. RefreshControl

Always use `ADMIN_PRIMARY` as tint color:
```tsx
<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ADMIN_PRIMARY} />
```

---

## 12. Overlay / Modal Backdrop

```
backgroundColor: "rgba(0,0,0,0.45)"    // bottom sheet backdrop
backgroundColor: "rgba(0,0,0,0.5)"     // center modal backdrop
```

---

## Quick Reference Cheat Sheet

```
Card borderRadius:       22
Card padding:            16
Card marginBottom:       12
Card border:             1px colors.border

Header px:               20
Header pt:               16
Header mb:               16
Title row mb:            14

Tab pill borderRadius:   20
Tab pill px:             16, py: 8

Search borderRadius:     18
Search borderWidth:      1.5

Input height:            46
Input borderRadius:      14
Input borderWidth:       1
Input px:                14

CTA button borderRadius: 20 (pill)
CTA button px:           14, py: 8

FAB size:                56×56, br: 28
FAB bottom:              30, right: 20

Drawer top borderRadius: 26
Drawer maxHeight:        85%
Sheet handle:            36×4, br: 2

Undo banner borderRadius: 18
Undo banner bg:           #1E293B

List paddingBottom:      100
```
