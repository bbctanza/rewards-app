import { useCallback, useId, type ComponentProps } from 'react';
import { Tabs, useSegments } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { memberType } from '@/components/beacon/member-ui';
import { memberTabBottom } from '@/components/beacon/member-tab-spacing';
import { BeaconIcon } from '@/components/beacon/beacon-icons';
import { useAppTheme } from '@/context/ThemeContext';

const BAR_HEIGHT = 64;

const tabs = {
  index: { title: 'Home', icon: 'home' },
  quests: { title: 'Quests', icon: 'book' },
  journey: { title: 'Journey', icon: 'calendar' },
  rewards: { title: 'Rewards', icon: 'ribbon' },
  profile: { title: 'Profile', icon: 'person' },
} as const;

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function MemberTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  showBar,
  hasSubpage,
  isDark,
  surface,
  inactive,
  bottomInset,
}: TabBarProps & {
  showBar: boolean;
  hasSubpage: boolean;
  isDark: boolean;
  surface: string;
  inactive: string;
  bottomInset: number;
}) {
  const gradientId = useId().replace(/[^a-z0-9_-]/gi, '');

  if (!showBar) {
    return bottomInset > 0 ? (
      <View
        pointerEvents="none"
        style={[styles.bottomMask, { height: bottomInset, backgroundColor: surface }]}
      />
    ) : null;
  }

  const barBottom = memberTabBottom(bottomInset);
  const fadeSpan = Math.round(BAR_HEIGHT * 0.75);
  const fadeHeight = barBottom + fadeSpan;
  const solidStop = fadeSpan / fadeHeight;

  return (
    <View pointerEvents="box-none" style={[styles.overlay, { height: barBottom + BAR_HEIGHT + 16 }]}>
      <View pointerEvents="none" style={[styles.fade, { height: fadeHeight }]}>
        <Svg pointerEvents="none" width="100%" height={fadeHeight}>
          <Defs>
            <LinearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={surface} stopOpacity="0" />
              <Stop offset={`${(solidStop * 35).toFixed(2)}%`} stopColor={surface} stopOpacity="0.32" />
              <Stop offset={`${(solidStop * 70).toFixed(2)}%`} stopColor={surface} stopOpacity="0.78" />
              <Stop offset={`${(solidStop * 100).toFixed(2)}%`} stopColor={surface} stopOpacity="1" />
              <Stop offset="100%" stopColor={surface} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
        </Svg>
      </View>

      <View
        style={[
          styles.bar,
          {
            backgroundColor: isDark ? '#25372C' : '#FFFFFF',
            borderColor: isDark ? '#405648' : '#E3E9E3',
            bottom: barBottom,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const tab = tabs[route.name as keyof typeof tabs];
          if (!tab) return null;
          const focused = state.index === index;
          const descriptor = descriptors[route.key];
          const options = descriptor?.options;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (event.defaultPrevented) return;
            if (!focused) {
              navigateToTab(route.key);
            } else if (hasSubpage) {
              descriptor?.navigation.navigate(route.name, { screen: 'index' });
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={options?.tabBarAccessibilityLabel ?? tab.title}
              testID={options?.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.item}
            >
              <View style={styles.icon}>
                {focused && <View pointerEvents="none" style={styles.activePill} />}
                <BeaconIcon name={tab.icon} tint={focused ? '#006844' : inactive} />
              </View>
              <Text
                style={[
                  styles.label,
                  {
                    color: focused ? (isDark ? '#FFFFFF' : '#006844') : inactive,
                    fontFamily: focused ? 'Inter_600SemiBold' : 'Inter_400Regular',
                  },
                ]}
              >
                {tab.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function MemberLayout() {
  const { isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [, , section, subpage] = useSegments();
  const hasSubpage = !!subpage;
  const showBar = !subpage || (section === 'rewards' && subpage === 'catalog') || (section === 'quests' && subpage === 'more');
  const inactive = isDark ? '#C4D5C9' : '#63736A';
  const surface = isDark ? '#111B16' : '#FFFFFF';

  const renderTabBar = useCallback(
    (props: TabBarProps) => (
      <MemberTabBar
        {...props}
        showBar={showBar}
        hasSubpage={hasSubpage}
        isDark={isDark}
        surface={surface}
        inactive={inactive}
        bottomInset={insets.bottom}
      />
    ),
    [showBar, hasSubpage, isDark, surface, inactive, insets.bottom]
  );

  const screenOptions = useCallback(
    ({ route }: { route: { name: string } }) => ({
      title: tabs[route.name as keyof typeof tabs]?.title,
      headerShown: false,
      sceneStyle: { backgroundColor: surface },
    }),
    [surface]
  );

  return (
    <View style={{ flex: 1, backgroundColor: surface }}>
      <Tabs
        backBehavior="history"
        detachInactiveScreens={false}
        tabBar={renderTabBar}
        screenOptions={screenOptions}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="quests" />
        <Tabs.Screen name="journey" />
        <Tabs.Screen name="rewards" />
        <Tabs.Screen name="profile" />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
  },
  bottomMask: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
  },
  fade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  bar: {
    position: 'absolute',
    left: 24,
    right: 24,
    height: BAR_HEIGHT,
    borderRadius: 31,
    borderWidth: 1,
    paddingHorizontal: 5,
    paddingTop: 5,
    paddingBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1,
    elevation: 2,
    shadowColor: '#082C22',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  item: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: { ...memberType.label, fontSize: 10, lineHeight: 14 },
  icon: { width: 48, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  activePill: { ...StyleSheet.absoluteFill, borderRadius: 16, backgroundColor: '#E3F3E9' },
});
