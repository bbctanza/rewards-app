import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BeaconButton } from '@/components/beacon/beacon-controls';
import { MemberBody, MemberPage, MemberSectionTitle, useMemberPalette } from '@/components/beacon/member-page';
import { memberType } from '@/components/beacon/member-ui';
import { useAppTheme, type ThemePreference } from '@/context/ThemeContext';

const options: readonly [ThemePreference, string, string][] = [
  ['system', 'System default', 'Follow your device settings'],
  ['light', 'Light', 'Bright and clean surfaces'],
  ['dark', 'Dark', 'Low-glare emerald and charcoal'],
];

export default function MemberAppearanceScreen() {
  const router = useRouter();
  const palette = useMemberPalette();
  const { themePreference, systemColorScheme, setThemePreference } = useAppTheme();
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/profile');

  return (
    <MemberPage title="Appearance" onBack={back}
      footer={<BeaconButton label="Done" variant="soft" onPress={back} />}>
      <View style={styles.heading}>
        <MemberSectionTitle>Theme</MemberSectionTitle>
        <MemberBody>Choose how Beacon appears on your device.</MemberBody>
      </View>
      <View style={styles.options}>
        {options.map(([value, label, description]) => {
          const selected = themePreference === value;
          const subtitle =
            value === 'system'
              ? `${description} · Currently ${systemColorScheme === 'dark' ? 'Dark' : 'Light'}`
              : description;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected }}
              onPress={() => setThemePreference(value)}
              style={[styles.option, { backgroundColor: selected ? palette.soft : palette.field }]}
            >
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
                <Text style={{ color: palette.muted, fontSize: 13 }}>{subtitle}</Text>
              </View>
              <Ionicons
                name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                color={selected ? palette.link : palette.border}
                size={29}
              />
            </Pressable>
          );
        })}
      </View>
    </MemberPage>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 6, marginBottom: 14 },
  options: { gap: 14 },
  option: { minHeight: 78, padding: 16, alignItems: 'center', flexDirection: 'row', gap: 12, borderRadius: 18 },
  label: { ...memberType.label, fontSize: 16 },
});
