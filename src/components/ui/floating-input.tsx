import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  TextInputProps,
  Platform,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/use-theme';

interface FloatingInputProps extends TextInputProps {
  label: string;
  isPassword?: boolean;
  themeColors?: ReturnType<typeof useTheme>;
  showPasswordStrength?: boolean;
}

export interface PasswordStrengthResult {
  score: number; // 0..4
  label: string; // "Very Weak", "Weak", "So-so", "Good", "Strong"
  color: string; // #94A3B8, #EF4444, #F59E0B, #84CC16, #10B981
  suggestions: string[];
}

export function getPasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return { score: 0, label: 'Very Weak', color: '#94A3B8', suggestions: ['Enter a password to test security strength.'] };
  }

  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  const suggestions: string[] = [];
  if (password.length < 8) {
    suggestions.push('Make it at least 8 to 12 characters long');
  }
  if (!hasUpper) {
    suggestions.push('Add an uppercase letter (A-Z)');
  }
  if (!hasLower) {
    suggestions.push('Add a lowercase letter (a-z)');
  }
  if (!hasNumber) {
    suggestions.push('Add a number (0-9)');
  }
  if (!hasSymbol) {
    suggestions.push('Add a special symbol (!@#$%^&*)');
  }

  // Any password under 6 characters is strictly 1 Bar / Very Weak (#94A3B8)
  if (password.length < 6) {
    return { score: 1, label: 'Very Weak', color: '#94A3B8', suggestions };
  }

  let criteriaCount = 0;
  if (hasUpper) criteriaCount++;
  if (hasLower) criteriaCount++;
  if (hasNumber) criteriaCount++;
  if (hasSymbol) criteriaCount++;

  // Short 6-7 char passwords without numbers or symbols
  if (password.length < 8) {
    if (criteriaCount >= 3) {
      return { score: 2, label: 'Weak', color: '#EF4444', suggestions };
    }
    return { score: 1, label: 'Very Weak', color: '#94A3B8', suggestions };
  }

  // Moderate length 8-11 characters
  if (password.length < 12) {
    if (criteriaCount >= 4) {
      return { score: 4, label: 'Strong', color: '#10B981', suggestions: ['Great password! All security criteria met.'] };
    }
    if (criteriaCount >= 3) {
      return { score: 3, label: 'Moderate', color: '#F59E0B', suggestions };
    }
    return { score: 2, label: 'Weak', color: '#EF4444', suggestions };
  }

  // 12+ characters
  if (criteriaCount >= 3) {
    return { score: 4, label: 'Strong', color: '#10B981', suggestions: ['Excellent password! Highly secure.'] };
  }
  return { score: 3, label: 'Moderate', color: '#F59E0B', suggestions };
}

export function FloatingInput({
  label,
  isPassword = false,
  value,
  onChangeText,
  themeColors,
  showPasswordStrength = false,
  ...props
}: FloatingInputProps) {
  const defaultColors = useTheme();
  const colors = themeColors ?? defaultColors;
  const [isFocused, setIsFocused] = useState(false);
  const [secureText, setSecureText] = useState(isPassword);
  const [infoModalVisible, setInfoModalVisible] = useState(false);

  const hasValue = value && value.length > 0;
  const isActive = isFocused || hasValue;
  const strength = isPassword && showPasswordStrength && value ? getPasswordStrength(value) : null;

  // Custom border color when focused or when password strength is active
  let borderColor = isFocused ? colors.primary : colors.border;
  if (strength && strength.score > 0) {
    borderColor = strength.color;
  }

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.inputWrapper,
          {
            borderColor: borderColor,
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
              { color: strength?.color ?? colors.primaryLight, backgroundColor: colors.background },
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

      {/* Password Strength Multi-Segment Indicator Bar */}
      {showPasswordStrength && hasValue && strength && (
        <View style={styles.strengthContainer}>
          <View style={styles.segmentsRow}>
            {[1, 2, 3, 4].map((step) => {
              const active = step <= strength.score;
              return (
                <View
                  key={step}
                  style={[
                    styles.segment,
                    {
                      backgroundColor: active ? strength.color : colors.borderLight,
                    },
                  ]}
                />
              );
            })}
          </View>
          <View style={styles.labelRow}>
            <TouchableOpacity
              style={styles.infoTouch}
              onPress={() => setInfoModalVisible(true)}
              activeOpacity={0.7}>
              <Text style={[styles.strengthLabel, { color: strength.color }]}>
                {strength.label}
              </Text>
              <Ionicons name="information-circle-outline" size={16} color={strength.color} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Password Improvement Tips Modal */}
      {showPasswordStrength && strength && (
        <Modal
          visible={infoModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setInfoModalVisible(false)}>
          <TouchableWithoutFeedback onPress={() => setInfoModalVisible(false)}>
            <View style={styles.modalOverlay}>
              <TouchableWithoutFeedback>
                <View style={[styles.modalCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                  <View style={[styles.modalHeaderIcon, { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
                    <Ionicons name="shield-checkmark-outline" size={32} color={strength.color} />
                  </View>

                  <Text style={[styles.modalTitle, { color: colors.text }]}>Password Guidance</Text>

                  <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                    Current Rating: <Text style={{ fontWeight: '800', color: strength.color }}>{strength.label}</Text>
                  </Text>

                  <View style={styles.tipsList}>
                    {strength.suggestions.map((tip, idx) => (
                      <View key={idx} style={styles.tipRow}>
                        <Ionicons name="alert-circle-outline" size={18} color={strength.color} />
                        <Text style={[styles.tipText, { color: colors.text }]}>{tip}</Text>
                      </View>
                    ))}
                  </View>

                  <TouchableOpacity
                    style={[styles.modalCloseBtn, { backgroundColor: colors.primary }]}
                    onPress={() => setInfoModalVisible(false)}
                    activeOpacity={0.85}>
                    <Text style={styles.modalCloseBtnText}>Got it!</Text>
                  </TouchableOpacity>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>
      )}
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
    borderRadius: 10,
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
  strengthContainer: {
    marginTop: 6,
    paddingHorizontal: 4,
  },
  segmentsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  infoTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  strengthLabel: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 99999,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 10,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
    zIndex: 100000,
  },
  modalHeaderIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    marginBottom: 18,
  },
  tipsList: {
    width: '100%',
    gap: 10,
    marginBottom: 20,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tipText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
    flex: 1,
  },
  modalCloseBtn: {
    width: '100%',
    height: 46,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
});
