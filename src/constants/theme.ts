import '@/global.css';
import { Platform } from 'react-native';

export const RoleColors = {
  member: '#10B981', // Green
  staff: '#3B82F6',  // Blue
  admin: '#EF4444',  // Red
} as const;

export const Colors = {
  light: {
    background: Platform.OS === 'web' ? 'var(--bg-app)' : '#F8FAFC',
    headerBackground: Platform.OS === 'web' ? 'var(--bg-header)' : '#FFFFFF',
    cardBackground: Platform.OS === 'web' ? 'var(--bg-card)' : '#FFFFFF',
    inputBackground: Platform.OS === 'web' ? 'var(--bg-input)' : '#F1F5F9',
    primary: RoleColors.member,
    primaryDark: '#059669',
    primaryLight: '#34D399',
    text: Platform.OS === 'web' ? 'var(--text-main)' : '#0F172A',
    textPrimary: Platform.OS === 'web' ? 'var(--text-main)' : '#0F172A',
    textSecondary: Platform.OS === 'web' ? 'var(--text-secondary)' : '#475569',
    textMuted: Platform.OS === 'web' ? 'var(--text-muted)' : '#64748B',
    border: Platform.OS === 'web' ? 'var(--border-color)' : '#E2E8F0',
    borderLight: Platform.OS === 'web' ? 'var(--border-light)' : '#CBD5E1',
    backgroundElement: Platform.OS === 'web' ? 'var(--bg-card)' : '#F1F5F9',
    backgroundSelected: '#E2E8F0',
    roleMember: RoleColors.member,
    roleStaff: RoleColors.staff,
    roleAdmin: RoleColors.admin,
  },
  dark: {
    background: Platform.OS === 'web' ? 'var(--bg-app)' : '#000000',
    headerBackground: Platform.OS === 'web' ? 'var(--bg-header)' : '#09090B',
    cardBackground: Platform.OS === 'web' ? 'var(--bg-card)' : '#121214',
    inputBackground: Platform.OS === 'web' ? 'var(--bg-input)' : '#18181B',
    primary: RoleColors.member,
    primaryDark: '#059669',
    primaryLight: '#34D399',
    text: Platform.OS === 'web' ? 'var(--text-main)' : '#FAFAFA',
    textPrimary: Platform.OS === 'web' ? 'var(--text-main)' : '#FAFAFA',
    textSecondary: Platform.OS === 'web' ? 'var(--text-secondary)' : '#A1A1AA',
    textMuted: Platform.OS === 'web' ? 'var(--text-muted)' : '#71717A',
    border: Platform.OS === 'web' ? 'var(--border-color)' : '#27272A',
    borderLight: Platform.OS === 'web' ? 'var(--border-light)' : '#3F3F46',
    backgroundElement: Platform.OS === 'web' ? 'var(--bg-card)' : '#121214',
    backgroundSelected: '#27272A',
    roleMember: RoleColors.member,
    roleStaff: RoleColors.staff,
    roleAdmin: RoleColors.admin,
  },
} as const;

export const AppColors = Colors.dark;

export type ThemeColor = keyof typeof Colors.light;

export const BottomTabInset = 16;
export const MaxContentWidth = 800;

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
