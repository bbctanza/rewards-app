const brand = {
  forest: '#082C22',
  gold: '#FFC629',
  onForest: '#FFFFFF',
  mutedOnForest: '#DBEBE0',
  outlineOnForest: '#7A9B89',
};

export const beacon = {
  ...brand,
  light: {
    surface: '#FFFFFF',
    text: '#182C23',
    muted: '#52685B',
    field: '#F3F5F3',
    border: '#E0E7E1',
    outline: '#708578',
    primary: '#006844',
    onPrimary: '#FFFFFF',
    link: '#006844',
  },
  dark: {
    surface: '#11251D',
    text: '#F4FBF6',
    muted: '#B1C8BA',
    field: '#1B3328',
    border: '#375447',
    outline: '#7A9B89',
    primary: '#A8E6C4',
    onPrimary: '#082C22',
    link: '#A8E6C4',
  },
  radius: { field: 16, pill: 28, sheet: 34 },
  font: {
    body: 'Inter_400Regular',
    label: 'Inter_600SemiBold',
    heading: 'PlusJakartaSans_700Bold',
    display: 'PlusJakartaSans_800ExtraBold',
  },
};
