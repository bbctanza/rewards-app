import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MemberAccountGroups, MemberAccountHeader } from '@/components/beacon/member-account';
import { MemberPass } from '@/components/beacon/member-pass';
import { useMemberPalette } from '@/components/beacon/member-page';
import { MemberHeading, memberType } from '@/components/beacon/member-ui';
import { memberTabClearance } from '@/components/beacon/member-tab-spacing';
import { useAuth } from '@/context/AuthContext';

export default function MemberProfileScreen() {
  const router = useRouter();
  const palette = useMemberPalette();
  const { top, bottom } = useSafeAreaInsets();
  const { profile } = useAuth();
  const [pass, setPass] = useState(false);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: palette.surface }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: Math.max(24, 70 - top), paddingBottom: memberTabClearance(bottom) }]}>
        <MemberHeading title="Profile" />
        <View style={styles.identity}>
          <MemberAccountHeader onPress={() => router.push('/student/profile/edit')} />
          <Pressable accessibilityRole="button" accessibilityLabel="Member pass" onPress={() => setPass(true)}
            style={[styles.pass, { backgroundColor: palette.soft }]}>
            <Ionicons name="person-outline" size={23} color={palette.text} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[memberType.label, { color: palette.link, fontSize: 15 }]}>Member pass</Text>
              {profile?.id && <Text style={{ color: palette.muted, fontSize: 11 }}>Key ID · {profile.id.slice(0, 8)}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.link} />
          </Pressable>
        </View>
        <MemberAccountGroups />
      </ScrollView>
      <MemberPass visible={pass} onClose={() => setPass(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 23, paddingBottom: 24, gap: 28 },
  identity: { gap: 16, marginBottom: 8 },
  pass: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, gap: 12 },
});
