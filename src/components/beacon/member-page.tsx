import type { ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/context/ThemeContext';
import { memberType } from '@/components/beacon/member-ui';
import { memberTabClearance } from '@/components/beacon/member-tab-spacing';
import { WebPullToRefresh } from '@/components/ui/web-pull-to-refresh';

export function useMemberPalette() {
  const { isDark } = useAppTheme();
  return isDark ? {
    isDark, surface: '#111B16', text: '#F2F7F2', muted: '#C4D5C9', field: '#22332A',
    row: '#22332A', border: '#405648', soft: '#203C30', icon: '#21573D', link: '#94E0B6',
  } : {
    isDark, surface: '#FFFFFF', text: '#182C23', muted: '#63736A', field: '#F3F5F3',
    row: '#EBF0EB', border: '#D8E1DA', soft: '#E3F3E9', icon: '#C9E8D4', link: '#006844',
  };
}

export function MemberPage({
  title, onBack, children, footer, headerAction, tabbed = false, showBack = !tabbed, onRefresh, refreshing = false,
}: { title: string; onBack: () => void; children: ReactNode; footer?: ReactNode; headerAction?: ReactNode; tabbed?: boolean; showBack?: boolean; onRefresh?: () => void | Promise<void>; refreshing?: boolean }) {
  const palette = useMemberPalette();
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView edges={tabbed ? ['top', 'left', 'right'] : undefined} style={[styles.safe, { backgroundColor: palette.surface }]}>
      <KeyboardAvoidingView style={styles.safe} behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: Math.max(12, (tabbed ? 70 : 57) - insets.top) }]}>
          {showBack && <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack}
            style={[styles.back, { backgroundColor: palette.field }]}>
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </Pressable>}
          <Text accessibilityRole="header" style={[styles.headerTitle, { color: palette.text, fontSize: tabbed ? 30 : 22 }]}>{title}</Text>
          {headerAction}
        </View>
        <WebPullToRefresh onRefresh={onRefresh ?? (() => {})} refreshing={refreshing} tintColor={palette.link} enabled={!!onRefresh}>
        <ScrollView
          style={styles.scroller}
          contentContainerStyle={[
            styles.content,
            tabbed && !footer && { paddingBottom: memberTabClearance(insets.bottom) },
          ]}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.link} colors={[palette.link]} /> : undefined}
        >
          {children}
        </ScrollView>
        </WebPullToRefresh>
        {footer && <View style={[styles.footer, { paddingBottom: tabbed ? memberTabClearance(insets.bottom) : Math.max(16, 38 - insets.bottom) }]}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function MemberModal({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const { isDark, surface } = useMemberPalette();
  if (!visible) return null;
  return (
    <Modal visible onRequestClose={onClose} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent navigationBarTranslucent>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: surface }}>{children}</View>
    </Modal>
  );
}

export function MemberSectionTitle({ children }: { children: ReactNode }) {
  const { text } = useMemberPalette();
  return <Text accessibilityRole="header" style={[styles.section, { color: text }]}>{children}</Text>;
}

export function MemberBody({ children }: { children: ReactNode }) {
  const { muted } = useMemberPalette();
  return <Text style={[styles.body, { color: muted }]}>{children}</Text>;
}

export function MemberEmpty({ title, description, icon }: {
  title: string; description: string; icon: keyof typeof Ionicons.glyphMap;
}) {
  const palette = useMemberPalette();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: palette.icon }]}>
        <Ionicons name={icon} size={27} color={palette.link} />
      </View>
      <Text style={[styles.section, { color: palette.text, textAlign: 'center' }]}>{title}</Text>
      <Text style={[styles.body, { color: palette.muted, textAlign: 'center' }]}>{description}</Text>
    </View>
  );
}

export const memberPageStyles = StyleSheet.create({
  card: { padding: 20, borderRadius: 24, gap: 8 },
  form: { gap: 18 },
  section: { gap: 12 },
  footer: { gap: 12 },
});

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingBottom: 18 },
  back: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { ...memberType.heading, fontSize: 22, flex: 1 },
  scroller: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 24, gap: 24 },
  footer: { paddingHorizontal: 24, paddingTop: 12, gap: 12 },
  section: { ...memberType.heading, fontSize: 22, lineHeight: 28 },
  body: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 23 },
  empty: { flexGrow: 1, minHeight: 280, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 20 },
  emptyIcon: { width: 88, height: 88, borderRadius: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
});
