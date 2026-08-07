import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  TextInputProps,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/use-theme';

interface FloatingInputProps extends TextInputProps {
  label: string;
  isPassword?: boolean;
  themeColors?: ReturnType<typeof useTheme>;
}

export function FloatingInput({
  label,
  isPassword = false,
  value,
  onChangeText,
  themeColors,
  ...props
}: FloatingInputProps) {
  const defaultColors = useTheme();
  const colors = themeColors ?? defaultColors;
  const [isFocused, setIsFocused] = useState(false);
  const [secureText, setSecureText] = useState(isPassword);

  const hasValue = value && value.length > 0;
  const isActive = isFocused || hasValue;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.inputWrapper,
          {
            borderColor: isFocused ? colors.primary : colors.border,
            backgroundColor: isFocused ? colors.cardBackground : colors.inputBackground,
          },
        ]}>
        <Text
          style={[
            styles.label,
            { color: colors.textMuted },
            isActive && [
              styles.labelActive,
              { color: colors.textSecondary, backgroundColor: colors.background },
            ],
            isFocused && [
              styles.labelFocused,
              { color: colors.primaryLight, backgroundColor: colors.background },
            ],
          ]}>
          {label}
        </Text>
        <TextInput
          style={[styles.input, { color: colors.text }]}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          secureTextEntry={isPassword ? secureText : props.secureTextEntry}
          placeholderTextColor="transparent"
          {...props}
        />
        {isPassword && (
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => setSecureText(!secureText)}
            activeOpacity={0.7}>
            <Ionicons
              name={secureText ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  inputWrapper: {
    position: 'relative',
    borderWidth: 1.2,
    borderRadius: 19,
    paddingHorizontal: 20,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
  },
  label: {
    position: 'absolute',
    left: 20,
    top: 17,
    fontSize: 15,
    zIndex: 1,
  },
  labelActive: {
    top: -10,
    left: 18,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 6,
    borderRadius: 4,
    overflow: 'hidden',
  },
  labelFocused: {
    fontWeight: '700',
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    paddingVertical: 2,
  },
  iconButton: {
    padding: 4,
    marginLeft: 8,
  },
});
