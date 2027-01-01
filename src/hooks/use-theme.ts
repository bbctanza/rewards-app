import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { RoleColors } from '@/constants/theme';
import { beacon } from '@/constants/beacon';

export function useTheme() {
  const { colors, isDark } = useAppTheme();
  const { role } = useAuth();

  if (role === 'user') {
    const palette = isDark ? beacon.dark : beacon.light;
    const surface = isDark ? '#111B16' : palette.surface;
    const cardSurface = isDark ? '#192620' : palette.surface;
    const primary = isDark ? '#157653' : palette.primary;
    return {
      ...colors,
      background: surface,
      headerBackground: surface,
      cardBackground: cardSurface,
      inputBackground: palette.field,
      backgroundElement: palette.field,
      backgroundSelected: isDark ? '#27513E' : '#E1F3E8',
      border: palette.border,
      borderLight: isDark ? '#466756' : '#D6E1D9',
      text: palette.text,
      textPrimary: palette.text,
      textSecondary: palette.muted,
      textMuted: palette.muted,
      primary,
      primaryDark: '#00563B',
      primaryLight: palette.link,
      roleAccent: primary,
    };
  }

  const roleAccent =
    role === 'admin'
      ? RoleColors.admin
      : role === 'staff'
      ? RoleColors.staff
      : RoleColors.member;

  return {
    ...colors,
    primary: roleAccent,
    roleAccent,
  };
}
