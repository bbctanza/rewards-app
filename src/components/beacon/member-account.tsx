import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BeaconButton } from '@/components/beacon/beacon-controls';
import { MemberBody, MemberSectionTitle, useMemberPalette } from '@/components/beacon/member-page';
import { MemberHero, memberType } from '@/components/beacon/member-ui';
import { BottomSheetDrawer } from '@/components/ui/bottom-sheet-drawer';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Href } from 'expo-router';

const accountRoutes = [
  ['Security', 'lock-closed-outline', '/student/profile/security'],
  ['Notifications', 'notifications-outline', '/student/profile/notifications'],
  ['Appearance', 'contrast-outline', '/student/profile/appearance'],
] as const;
const supportRoutes = [
  ['Privacy & data', 'shield-checkmark-outline', '/student/profile/privacy'],
  ['About Beacon', 'book-outline', '/student/profile/about'],
  ['Help & support', 'help-circle-outline', '/student/profile/support'],
] as const;

export function MemberAccountHeader({ onPress }: { onPress: () => void }) {
  const { profile } = useAuth();
  const name = profile?.display_name || 'Member';
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  return (
    <MemberHero home style={styles.hero}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name}, edit profile`} onPress={onPress} style={styles.identity}>
        {profile?.avatar_url ? <Image source={{ uri: profile.avatar_url }} style={styles.avatar} /> : (
          <View style={[styles.avatar, styles.initialsCircle]}><Text style={styles.initials}>{initials}</Text></View>
        )}
        <View style={styles.identityCopy}>
          <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>{name}</Text>
          <Text style={styles.ministry}>Young Ambassadors of Heaven</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
      </Pressable>
    </MemberHero>
  );
}

export function MemberAccountGroups() {
  const palette = useMemberPalette();
  const router = useRouter();
  const { signOut } = useAuth();
  const { showError } = useToast();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSignOut() {
    if (pending) return;
    setPending(true);
    try {
      await signOut();
    } catch (error) {
      showError('Couldn’t sign out', error instanceof Error ? error.message : 'Please try again.');
      setPending(false);
    }
  }

  function renderLink([label, icon, href]: readonly [string, keyof typeof Ionicons.glyphMap, Href], index: number) {
    return (
      <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(href)}
        style={[styles.menuRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}>
        <Ionicons name={icon} size={23} color={palette.link} />
        <Text style={[styles.menuLabel, { color: palette.text }]}>{label}</Text>
        <Ionicons name="chevron-forward" size={16} color={palette.muted} />
      </Pressable>
    );
  }

  return (
    <>
      <View style={styles.group}>
        <MemberSectionTitle>Account</MemberSectionTitle>
        <View style={[styles.menu, { borderColor: palette.border }]}>{accountRoutes.map(renderLink)}</View>
      </View>
      <View style={styles.group}>
        <MemberSectionTitle>Support & access</MemberSectionTitle>
        <View style={[styles.menu, { borderColor: palette.border }]}>
          {supportRoutes.map(renderLink)}
          <Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => setConfirmSignOut(true)}
            style={[styles.menuRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}>
            <Ionicons name="log-out-outline" size={23} color={palette.isDark ? '#FFB4AB' : '#A82732'} />
            <Text style={[styles.menuLabel, { color: palette.isDark ? '#FFB4AB' : '#A82732' }]}>Sign out</Text>
            <Ionicons name="chevron-forward" size={16} color={palette.muted} />
          </Pressable>
        </View>
      </View>
      <BottomSheetDrawer visible={confirmSignOut} onClose={() => { if (!pending) setConfirmSignOut(false); }} scrollable>
        <View style={styles.confirm}>
          <MemberSectionTitle>Sign out?</MemberSectionTitle>
          <MemberBody>You can sign back in to Beacon using your existing account.</MemberBody>
          <BeaconButton label="Sign out" accessibilityLabel="Confirm sign out" onPress={handleSignOut} busy={pending} />
          <BeaconButton label="Cancel" variant="soft" onPress={() => setConfirmSignOut(false)} disabled={pending} />
        </View>
      </BottomSheetDrawer>
    </>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24, padding: 16, minHeight: 108, justifyContent: 'center' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 60, height: 60, borderRadius: 9999 },
  initialsCircle: { backgroundColor: '#D6F0DE', alignItems: 'center', justifyContent: 'center' },
  initials: { ...memberType.heading, fontSize: 20, color: '#006844' },
  identityCopy: { flex: 1, minWidth: 0, gap: 5 },
  name: { ...memberType.heading, fontSize: 22, color: '#FFFFFF' },
  ministry: { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#E1F3E8' },
  group: { gap: 8 },
  menu: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 15 },
  menuRow: { minHeight: 61, flexDirection: 'row', alignItems: 'center', gap: 14 },
  menuLabel: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 15, lineHeight: 20, includeFontPadding: false },
  confirm: { gap: 14 },
});
