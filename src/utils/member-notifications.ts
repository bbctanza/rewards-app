import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultMemberPreferences, type MemberPreferences } from '@/hooks/use-member-notification-preferences';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

type Audit = Database['public']['Tables']['audit_logs']['Row'];
type Pending = { id: string; quest_id: string; created_at: string; quest: { title: string } | null };
type Quest = { id: string; title: string; description: string | null; created_at: string; expires_at: string | null; is_deleted: boolean | null };
type Fulfilled = { id: string; redeemed_at: string; prize: { title: string } | null };

export type Notice = {
  id: string;
  title: string;
  description: string;
  date: string;
  kind: 'quests' | 'submissions' | 'rewards';
  questId?: string;
  details?: string | null;
  icon: 'calendar-outline' | 'book-outline' | 'ribbon-outline';
};

export type NoticeState = {
  read: string[];
  dismissed: string[];
};

export const MAX_MEMBER_NOTICES = 25;
export const noticeKey = (item: Notice) => `${item.kind}:${item.id}`;
export const memberNoticeStorageKey = (profileId: string) => `beacon:member-notice-state:${profileId}`;

export async function readMemberNoticeState(profileId: string): Promise<NoticeState> {
  try {
    const raw = await AsyncStorage.getItem(memberNoticeStorageKey(profileId));
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      read: Array.isArray(parsed?.read) ? parsed.read.filter((v: unknown): v is string => typeof v === 'string') : [],
      dismissed: Array.isArray(parsed?.dismissed) ? parsed.dismissed.filter((v: unknown): v is string => typeof v === 'string') : [],
    };
  } catch {
    return { read: [], dismissed: [] };
  }
}

export async function readMemberNotificationPrefs(profileId: string): Promise<MemberPreferences> {
  try {
    const raw = await AsyncStorage.getItem(`beacon:member-notifications:${profileId}`);
    if (!raw) return defaultMemberPreferences;
    const value = JSON.parse(raw);
    return {
      quests: typeof value.quests === 'boolean' ? value.quests : true,
      submissions: typeof value.submissions === 'boolean' ? value.submissions : true,
      rewards: typeof value.rewards === 'boolean' ? value.rewards : true,
    };
  } catch {
    return defaultMemberPreferences;
  }
}

export async function loadMemberNotices(profileId: string, signal?: AbortSignal): Promise<Notice[]> {
  let reviewsQuery = supabase.from('audit_logs').select('*').eq('recipient_id', profileId)
    .in('action', ['quest_approved', 'quest_rejected', 'staff_grant', 'points_revoked'])
    .order('created_at', { ascending: false }).limit(12);
  let submittedQuery = supabase.from('proof_submissions').select('id, quest_id, created_at, quest:quests(title)')
    .eq('student_id', profileId).eq('status', 'pending')
    .order('created_at', { ascending: false }).limit(12);
  let questsQuery = supabase.from('quests').select('id, title, description, created_at, expires_at, is_deleted')
    .eq('is_active', true).order('created_at', { ascending: false }).limit(12);
  let fulfilledQuery = supabase.from('redemptions').select('id, redeemed_at, prize:prizes(title)')
    .eq('student_id', profileId).eq('status', 'fulfilled')
    .order('redeemed_at', { ascending: false }).limit(12);

  if (signal) {
    reviewsQuery = reviewsQuery.abortSignal(signal);
    submittedQuery = submittedQuery.abortSignal(signal);
    questsQuery = questsQuery.abortSignal(signal);
    fulfilledQuery = fulfilledQuery.abortSignal(signal);
  }

  const [reviews, submitted, quests, fulfilled] = await Promise.all([
    reviewsQuery,
    submittedQuery,
    questsQuery,
    fulfilledQuery,
  ]);
  if (reviews.error && submitted.error && quests.error && fulfilled.error) {
    throw new Error('Couldn’t load updates');
  }

  const result: Notice[] = [];
  for (const log of (reviews.data ?? []) as Audit[]) {
    const title = log.action === 'quest_rejected'
      ? 'Submission needs attention'
      : log.points_delta > 0 ? 'Points awarded' : 'Points adjusted';
    result.push({
      id: log.id,
      title,
      date: log.created_at,
      kind: 'submissions',
      icon: 'ribbon-outline',
      description: [log.reason, log.points_delta !== 0 ? `${log.points_delta > 0 ? '+' : ''}${log.points_delta} pts` : null]
        .filter(Boolean).join(' · ') || 'Quest reviewed',
    });
  }
  for (const item of (submitted.data ?? []) as Pending[]) {
    result.push({
      id: item.id,
      title: 'Submission received',
      description: `${item.quest?.title ?? 'Quest'} · In review`,
      date: item.created_at,
      kind: 'submissions',
      icon: 'book-outline',
      questId: item.quest_id,
    });
  }
  for (const item of (quests.data ?? []) as Quest[]) {
    if (item.is_deleted || (item.expires_at && Date.parse(item.expires_at) <= Date.now())) continue;
    result.push({
      id: item.id,
      title: item.title,
      description: 'New activity published',
      date: item.created_at,
      kind: 'quests',
      icon: 'calendar-outline',
      questId: item.id,
      details: item.description,
    });
  }
  for (const item of (fulfilled.data ?? []) as Fulfilled[]) {
    result.push({
      id: item.id,
      title: 'Reward fulfilled',
      description: item.prize?.title ?? 'A reward was handed off',
      date: item.redeemed_at,
      kind: 'rewards',
      icon: 'ribbon-outline',
    });
  }

  return result
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, MAX_MEMBER_NOTICES);
}

export async function hasUnreadMemberNotices(profileId: string): Promise<boolean> {
  try {
    const [notices, state, prefs] = await Promise.all([
      loadMemberNotices(profileId),
      readMemberNoticeState(profileId),
      readMemberNotificationPrefs(profileId),
    ]);
    const readSet = new Set(state.read);
    const dismissedSet = new Set(state.dismissed);
    return notices.some((item) => {
      if (!prefs[item.kind]) return false;
      const key = noticeKey(item);
      return !dismissedSet.has(key) && !readSet.has(key);
    });
  } catch {
    return false;
  }
}
