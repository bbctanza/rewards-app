import '@/global.css';
import { Platform } from 'react-native';

export const RoleColors = {
  member: '#10B981', // Green
  staff: '#3B82F6',  // Blue
  admin: '#EF4444',  // Red
} as const;

export const Colors = {
  light: {
    background: '#F8FAFC',
    headerBackground: '#FFFFFF',
    cardBackground: '#FFFFFF',
    inputBackground: '#F1F5F9',
    primary: RoleColors.member,
    primaryDark: '#059669',
    primaryLight: '#34D399',
    text: '#0F172A',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#64748B',
    border: '#E2E8F0',
    borderLight: '#CBD5E1',
    backgroundElement: '#F1F5F9',
    backgroundSelected: '#E2E8F0',
    roleMember: RoleColors.member,
    roleStaff: RoleColors.staff,
    roleAdmin: RoleColors.admin,
    warning: '#F59E0B',
    slateSubtext: '#94A3B8',
    indigoAccent: '#818CF8',
    overlayBackdrop: 'rgba(0,0,0,0.5)',
  },
  dark: {
    background: '#09090B',
    headerBackground: '#141417',
    cardBackground: '#1F1F23',
    inputBackground: '#2E2E33',
    primary: RoleColors.member,
    primaryDark: '#059669',
    primaryLight: '#34D399',
    text: '#FAFAFA',
    textPrimary: '#FAFAFA',
    textSecondary: '#D4D4D8',
    textMuted: '#A1A1AA',
    border: '#3F3F46',
    borderLight: '#52525B',
    backgroundElement: '#1F1F23',
    backgroundSelected: '#2E2E33',
    roleMember: RoleColors.member,
    roleStaff: RoleColors.staff,
    roleAdmin: RoleColors.admin,
    warning: '#F59E0B',
    slateSubtext: '#CBD5E1',
    indigoAccent: '#818CF8',
    overlayBackdrop: 'rgba(0,0,0,0.5)',
  },
};

export const AppColors = Colors.light;

export type ThemeColor = keyof typeof Colors.light;

export const BottomTabInset = 16;
export const MaxContentWidth = 800;

export const BorderRadius = {
  card: 10,
  button: 12,
  modal: 14,
  input: 8,
  badge: 6,
  pill: 23,
  full: 9999,
};

export const Spacing = {
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  six: 24,
  eight: 32,
};

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'system-ui',
    mono: 'monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
});
