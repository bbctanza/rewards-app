import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { RoleColors } from '@/constants/theme';

export function useTheme() {
  const { colors } = useAppTheme();
  const { role } = useAuth();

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
