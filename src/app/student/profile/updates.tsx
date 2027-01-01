import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Animated, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BeaconButton } from '@/components/beacon/beacon-controls';
import { MemberEventView } from '@/components/beacon/member-event-view';
import { MemberBody, MemberEmpty, MemberModal, MemberPage, MemberSectionTitle, useMemberPalette } from '@/components/beacon/member-page';
import { MemberRow } from '@/components/beacon/member-ui';
import { useAuth } from '@/context/AuthContext';
import { useMemberData } from '@/hooks/use-member-data';
import { useMemberNotificationPreferences } from '@/hooks/use-member-notification-preferences';
import {
  loadMemberNotices,
  memberNoticeStorageKey,
  noticeKey,
  readMemberNoticeState,
  type Notice,
  type NoticeState,
} from '@/utils/member-notifications';

type Filter = 'all' | Notice['kind'];
const chips: [Filter, string][] = [['all', 'All'], ['quests', 'Quests'], ['submissions', 'Activity'], ['rewards', 'Rewards']];

function NoticeRow({
  item,
  unread,
  onOpen,
  onMarkRead,
  onDismiss,
}: {
  item: Notice;
  unread: boolean;
  onOpen: () => void;
  onMarkRead: () => void;
  onDismiss: () => void;
}) {
  const palette = useMemberPalette();
  const [offset] = useState(() => new Animated.Value(0));
  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
    onPanResponderMove: (_, gesture) => {
      const maxRight = unread ? 110 : 0;
      offset.setValue(Math.min(maxRight, Math.max(-110, gesture.dx)));
    },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dx < -70) {
        Animated.timing(offset, { toValue: -400, duration: 180, useNativeDriver: true }).start(({ finished }) => { if (finished) onDismiss(); });
      } else if (unread && gesture.dx > 70) {
        onMarkRead();
        Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start();
      } else {
        Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start();
      }
    },
    onPanResponderTerminate: () => Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start(),
  }), [offset, unread, onMarkRead, onDismiss]);

  const rightSwipeOpacity = offset.interpolate({
    inputRange: [0, 12],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const leftSwipeOpacity = offset.interpolate({
    inputRange: [-12, 0],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const date = new Date(item.date);
  return (
    <View style={styles.swipeContainer}>
      {unread && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.swipeBackground,
            styles.swipeRightBackground,
            { backgroundColor: '#006844', opacity: rightSwipeOpacity },
          ]}
        >
          <Ionicons name="checkmark-done-outline" size={22} color="#FFFFFF" />
        </Animated.View>
      )}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swipeBackground,
          styles.swipeLeftBackground,
          { opacity: leftSwipeOpacity },
        ]}
      >
        <Ionicons name="trash-outline" size={22} color="#FFFFFF" />
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: offset }] }} {...responder.panHandlers}>
        <View style={[styles.notice, { backgroundColor: unread ? palette.soft : palette.field, borderColor: unread ? palette.link : palette.border }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${unread ? 'Unread, ' : ''}${item.title}, ${item.description}`} onPress={onOpen} style={styles.noticeMain}>
            <View style={[styles.icon, { backgroundColor: palette.icon }]}><Ionicons name={item.icon} size={22} color={palette.link} /></View>
            <View style={styles.noticeCopy}>
              <View style={styles.titleRow}><Text style={[styles.title, { color: palette.text }]}>{item.title}</Text>{unread && <View accessibilityLabel="Unread" style={[styles.dot, { backgroundColor: palette.link }]} />}</View>
              <Text style={[styles.description, { color: palette.muted }]}>{item.description}</Text>
              {!Number.isNaN(date.getTime()) && <Text style={[styles.date, { color: palette.muted }]}>{date.toLocaleDateString()} · {date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text>}
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Dismiss ${item.title}`} onPress={onDismiss} hitSlop={8} style={styles.dismiss}>
            <Ionicons name="close" size={20} color={palette.muted} />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

export default function MemberUpdatesScreen() {
  const router = useRouter();
  const palette = useMemberPalette();
  const profileId = useAuth().profile?.id;
  const [notice, setNotice] = useState<Notice | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [noticeState, setNoticeState] = useState<NoticeState>({ read: [], dismissed: [] });
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const stateRef = useRef(noticeState);
  const writeQueue = useRef(Promise.resolve());
  const storageKey = profileId ? memberNoticeStorageKey(profileId) : null;
  const stateLoaded = !!storageKey && loadedKey === storageKey;
  const { preferences } = useMemberNotificationPreferences(profileId);
  useEffect(() => {
    let active = true;
    stateRef.current = { read: [], dismissed: [] };
    if (!profileId || !storageKey) return;
    readMemberNoticeState(profileId).then((saved) => {
      if (!active) return;
      stateRef.current = saved;
      setNoticeState(saved);
      setLoadedKey(storageKey);
    }).catch(() => { if (active) { setNoticeState({ read: [], dismissed: [] }); setLoadedKey(storageKey); } });
    return () => { active = false; };
  }, [profileId, storageKey]);

  function commitNoticeState(next: NoticeState) {
    if (!storageKey) return;
    stateRef.current = next;
    setNoticeState(next);
    writeQueue.current = writeQueue.current.then(() => AsyncStorage.setItem(storageKey, JSON.stringify(next))).catch(() => {});
  }

  function markKeysRead(keys: string[]) {
    if (!storageKey || keys.length === 0) return;
    const previous = stateRef.current;
    const readSet = new Set(previous.read);
    let changed = false;
    for (const key of keys) {
      if (!readSet.has(key)) {
        readSet.add(key);
        changed = true;
      }
    }
    if (!changed) return;
    commitNoticeState({ ...previous, read: Array.from(readSet) });
  }

  function dismissKeys(keys: string[]) {
    if (!storageKey || keys.length === 0) return;
    const previous = stateRef.current;
    const readSet = new Set(previous.read);
    const dismissedSet = new Set(previous.dismissed);
    let changed = false;
    for (const key of keys) {
      if (!readSet.has(key)) {
        readSet.add(key);
        changed = true;
      }
      if (!dismissedSet.has(key)) {
        dismissedSet.add(key);
        changed = true;
      }
    }
    if (!changed) return;
    commitNoticeState({ read: Array.from(readSet), dismissed: Array.from(dismissedSet) });
  }

  const back = () => router.canGoBack() ? router.back() : router.replace('/student');
  const load = useCallback(async (signal: AbortSignal): Promise<Notice[]> => {
    if (!profileId) throw new Error('Member unavailable');
    return loadMemberNotices(profileId, signal);
  }, [profileId]);
  const { data, error, loading, refresh } = useMemberData(load);
  const enabled = data?.filter((item) => preferences[item.kind] && !noticeState.dismissed.includes(noticeKey(item))) ?? [];
  const visible = enabled.filter((item) => filter === 'all' || item.kind === filter);
  const unreadVisibleKeys = visible.map(noticeKey).filter((key) => !noticeState.read.includes(key));

  function viewNotice() {
    if (!notice) return;
    setNotice(null);
    if (notice.questId) router.navigate({ pathname: '/student/quests', params: { spotlight: notice.questId } });
    else if (notice.kind === 'rewards') router.push('/student/rewards/history');
    else router.push('/student/profile/history');
  }

  return (
    <>
      <MemberPage
        title="Notifications"
        onBack={back}
        onRefresh={refresh}
        refreshing={loading && !!data}
        headerAction={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
            accessibilityState={{ disabled: !stateLoaded || unreadVisibleKeys.length === 0 }}
            disabled={!stateLoaded || unreadVisibleKeys.length === 0}
            hitSlop={8}
            onPress={() => markKeysRead(unreadVisibleKeys)}
            style={({ pressed }) => [
              styles.headerReadButton,
              {
                backgroundColor: stateLoaded && unreadVisibleKeys.length > 0 ? palette.soft : palette.field,
                opacity: !stateLoaded || unreadVisibleKeys.length === 0 ? 0.55 : pressed ? 0.72 : 1,
              },
            ]}
          >
            <Ionicons
              name="checkmark-done-outline"
              size={16}
              color={stateLoaded && unreadVisibleKeys.length > 0 ? palette.link : palette.muted}
            />
            <Text
              style={[
                styles.headerReadText,
                { color: stateLoaded && unreadVisibleKeys.length > 0 ? palette.link : palette.muted },
              ]}
            >
              Read all
            </Text>
          </Pressable>
        }
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips}>
          {chips.map(([value, label]) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: filter === value }} onPress={() => setFilter(value)}
            style={[styles.chip, { backgroundColor: filter === value ? palette.soft : palette.field }]}>
            <Text style={[styles.chipText, { color: filter === value ? palette.link : palette.muted }]}>{label}</Text>
          </Pressable>)}
        </ScrollView>
        {(loading && !data || !stateLoaded) && <ActivityIndicator color={palette.link} />}
        {error && <MemberRow title="Couldn’t load updates" description="Tap to try again." icon="refresh-outline" onPress={refresh} />}
        {visible.length > 0 && <MemberSectionTitle>Recent updates</MemberSectionTitle>}
        {stateLoaded && !loading && !error && visible.length === 0 && <MemberEmpty title={filter === 'all' ? 'No notifications' : 'No updates in this category'} description={filter === 'all' ? 'Recent updates will appear here.' : 'Try another category.'} icon="notifications-outline" />}
        {stateLoaded && visible.map((item) => <NoticeRow key={noticeKey(item)} item={item} unread={!noticeState.read.includes(noticeKey(item))}
          onOpen={() => { markKeysRead([noticeKey(item)]); setNotice(item); }}
          onMarkRead={() => markKeysRead([noticeKey(item)])}
          onDismiss={() => dismissKeys([noticeKey(item)])} />)}
      </MemberPage>
      <MemberModal visible={!!notice} onClose={() => setNotice(null)}>
        {notice?.kind === 'quests' ? <MemberEventView title={notice.title} description={notice.details} onQuest={viewNotice}
          backLabel="Back to notifications" onBack={() => setNotice(null)} /> : notice && <MemberPage title={notice.title} onBack={() => setNotice(null)} footer={<BeaconButton
          label={notice.questId ? 'View quest' : notice.kind === 'rewards' ? 'My claims' : 'Points history'} onPress={viewNotice} />}>
          <MemberBody>{notice.description}</MemberBody>
        </MemberPage>}
      </MemberModal>
    </>
  );
}

const styles = StyleSheet.create({
  chipScroll: { flexGrow: 0, flexShrink: 0, height: 40 },
  chips: { gap: 8, alignItems: 'center' },
  chip: { borderRadius: 999, paddingHorizontal: 17, height: 40, justifyContent: 'center' },
  chipText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  headerReadButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 999 },
  headerReadText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  swipeContainer: { overflow: 'hidden', borderRadius: 10 },
  swipeBackground: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#B73B43', justifyContent: 'center' },
  swipeLeftBackground: { alignItems: 'flex-end', paddingRight: 20 },
  swipeRightBackground: { alignItems: 'flex-start', paddingLeft: 20 },
  notice: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, minHeight: 88 },
  noticeMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingLeft: 14 },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  noticeCopy: { flex: 1, minWidth: 0, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  title: { flexShrink: 1, fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  description: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18 },
  date: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  dismiss: { width: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
