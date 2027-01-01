import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { beacon } from '@/constants/beacon';
import { useAppTheme } from '@/context/ThemeContext';

export function useBeaconColors() {
  const { isDark } = useAppTheme();
  return isDark ? beacon.dark : beacon.light;
}

type ButtonProps = {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'gold' | 'on-forest' | 'soft';
  busy?: boolean;
  disabled?: boolean;
};

export function BeaconButton({
  label, accessibilityLabel = label, onPress, variant = 'primary', busy = false, disabled = false,
}: ButtonProps) {
  const colors = useBeaconColors();
  const appearance = {
    primary: { backgroundColor: colors.primary, borderColor: colors.primary, color: colors.onPrimary },
    outline: { backgroundColor: 'transparent', borderColor: colors.outline, color: colors.link },
    soft: { backgroundColor: colors.surface === '#FFFFFF' ? '#E3F3E9' : '#203C30', borderColor: 'transparent', color: colors.link },
    gold: { backgroundColor: beacon.gold, borderColor: beacon.gold, color: beacon.forest },
    'on-forest': { backgroundColor: 'transparent', borderColor: beacon.outlineOnForest, color: beacon.onForest },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: appearance.backgroundColor, borderColor: appearance.borderColor },
        { opacity: disabled && !busy ? 0.55 : pressed ? 0.82 : 1 },
      ]}
    >
      {busy ? <ActivityIndicator color={appearance.color} /> : (
        <Text style={[styles.buttonText, { color: appearance.color }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function BeaconField({ label, password, ...props }: TextInputProps & {
  label: string;
  password?: boolean;
}) {
  const colors = useBeaconColors();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={[
        styles.field,
        { backgroundColor: colors.field, borderColor: focused ? colors.link : colors.border },
      ]}>
        <TextInput
          {...props}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          secureTextEntry={password && !visible}
          onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
          style={[styles.input, { color: colors.text }, props.style]}
        />
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            onPress={() => setVisible((current) => !current)}
            style={styles.visibility}
          >
            <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={21} color={colors.text} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function BeaconLink({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useBeaconColors();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed }) => [styles.link, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Text style={[styles.label, { color: colors.link, fontSize: 14 }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: beacon.radius.pill,
    borderWidth: 1,
  },
  buttonText: {
    fontFamily: beacon.font.heading,
    fontSize: 16,
    lineHeight: 22,
    includeFontPadding: false,
    textAlign: 'center',
  },
  fieldGroup: { gap: 5 },
  label: { fontFamily: beacon.font.label, fontSize: 13 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: beacon.radius.field,
    borderWidth: 1,
  },
  input: { flex: 1, minWidth: 0, paddingVertical: 12, fontFamily: beacon.font.body, fontSize: 14 },
  visibility: { width: 44, height: 44, marginRight: -8, justifyContent: 'center', alignItems: 'center' },
  link: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
});
