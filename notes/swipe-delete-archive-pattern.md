# Swipe-Delete & Archive Pattern — Admin Screens

> **Pattern Owner:** `rewards.tsx` (admin)  
> **Screens Using This Pattern:** `rewards.tsx`, `quests.tsx`

---

## Overview

All admin list screens use a horizontal swipe gesture on catalog cards to expose **delete** (left swipe) and **archive** (right swipe) actions, followed by a **5-second floating undo banner**.

---

## Canonical Pattern (from `rewards.tsx`)

### `SwipeableCatalogCard` Component

The swipeable wrapper is a generic card that:
- Accepts **`children`** prop — card content is defined by the parent `renderItem`
- Tracks **`swipingDir: "left" | "right" | null`** state (plain React state, not animated)
- Reveals a **plain `View`** with `StyleSheet.absoluteFill` that changes `backgroundColor` based on `swipingDir`
- Uses **`useNativeDriver: true`** for all pan animations (only position/transform is animated)

```tsx
function SwipeableCatalogCard({ item, onPress, onDelete, onArchive, children }) {
  const pan = React.useRef(new Animated.ValueXY()).current;
  const [swipingDir, setSwipingDir] = React.useState<"left" | "right" | null>(null);

  // panResponder: onPanResponderMove sets swipingDir based on dx threshold (+-50)
  // onPanResponderRelease: commits at +-160 or snaps back

  return (
    <View style={{ marginBottom: 12, borderRadius: 22, overflow: "hidden" }}>
      {/* Background reveal — plain View, no animated color */}
      <View style={[StyleSheet.absoluteFill, {
        backgroundColor: swipingDir === "left" ? "#EF4444" : swipingDir === "right" ? "#F59E0B" : "transparent",
        // ...
      }]}>
        {/* Archive label (left side, shown only when swipingDir === "right") */}
        {/* Delete label (right side, shown only when swipingDir === "left") */}
      </View>

      {/* Card surface — animated translate only */}
      <Animated.View {...panResponder.panHandlers} style={{ transform: pan.getTranslateTransform() }}>
        <TouchableOpacity onPress={onPress}>{children}</TouchableOpacity>
      </Animated.View>
    </View>
  );
}
```

**Key characteristics:**
- Background color is **instant** (not interpolated) — snaps to full red/amber once threshold is crossed
- `useNativeDriver: true` enables smooth 60fps animation
- Card content is passed as `children`, keeping the swipe wrapper reusable

### Swipe Thresholds

| Threshold | Behavior |
|---|---|
| `dx > 50` or `dx < -50` | Background color shows, direction set |
| `dx < -160` | Commit delete (slides card to -400, calls `onDelete`) |
| `dx > 160` | Commit archive (slides card to +400, calls `onArchive`) |
| Otherwise | Spring back to center, clear `swipingDir` |

### Undo Banner

A floating dark pill positioned above the bottom of the screen:

```tsx
{undoBanner && (
  <View style={styles.undoFloatingBanner}>
    <View style={{ flex: 1 }}>
      <Text style={styles.undoTitleText}>
        {undoBanner.action === "delete" ? "Item moved to trash" : "Item archived (15d auto-delete)"}
      </Text>
      <Text style={styles.undoSubText}>"{undoBanner.item.title}"</Text>
    </View>
    <TouchableOpacity style={styles.undoBtn} onPress={handlePerformUndo}>
      <Ionicons name="arrow-undo-outline" size={16} color="#FFFFFF" />
      <Text style={styles.undoBtnText}>UNDO ({undoBanner.secondsLeft}s)</Text>
    </TouchableOpacity>
  </View>
)}
```

### Timer Management

- **Rewards** uses `pendingTimersRef[id]` dict — supports multiple concurrent undo timers per item
- **Quests** uses `undoTimerRef` + `countdownIntervalRef` — single timer, replaces previous if new action fires

Both are equivalent in practice (one item at a time), but rewards' dict approach is more robust for rapid successive swipes.

---

## What Was Changed in `quests.tsx`

A previous session built a **different** swipe implementation in `quests.tsx`:
- Used `Animated.View` backgrounds with interpolated `backgroundColor` (smooth gradient reveal)
- Required `useNativeDriver: false`
- Card content was inline in the component (no `children` prop)

This was **replaced** to align with `rewards.tsx`:
- Reverted to `StyleSheet.absoluteFill` plain `View` + `swipingDir` state
- `useNativeDriver: true` restored
- Card content moved to `renderItem` as `children`
- Undo banner updated to `undoFloatingBanner` style with title line + subtitle + UNDO button with icon

---

## Pattern Rules (apply to all future admin screens)

1. **Always use `children` prop** — card content lives in the parent `renderItem`, not inside `SwipeableCatalogCard`
2. **Use `swipingDir` state** — no `Animated.interpolate` on `backgroundColor` (keeps `useNativeDriver: true`)
3. **Swipe thresholds:** detect at +-50, commit at +-160
4. **Left = Delete (red `#EF4444`)**, Right = Archive (amber `#F59E0B`)
5. **Undo banner** always shows item title + action label + countdown + UNDO button with undo icon
6. **5-second countdown** before committing to DB — user can UNDO during this window
7. **`hiddenItemIds` Set** hides the item from the list immediately on swipe commit, before DB call returns

---

## File References

- rewards.tsx — canonical reference (lines 45-127 for component, 1158-1177 for undo banner)
- quests.tsx — aligned to rewards pattern as of 2026-08-04
