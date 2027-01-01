import { useCallback, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemberData } from '@/hooks/use-member-data';

export const defaultMemberPreferences = { quests: true, submissions: true, rewards: true };
export type MemberPreferences = typeof defaultMemberPreferences;

export function useMemberNotificationPreferences(profileId: string | undefined) {
  const key = profileId ? `beacon:member-notifications:${profileId}` : null;
  const read = useCallback(async (): Promise<MemberPreferences> => {
    if (!key) return defaultMemberPreferences;
    const payload = await AsyncStorage.getItem(key);
    if (!payload) return defaultMemberPreferences;
    const value = JSON.parse(payload);
    return {
      quests: typeof value.quests === 'boolean' ? value.quests : true,
      submissions: typeof value.submissions === 'boolean' ? value.submissions : true,
      rewards: typeof value.rewards === 'boolean' ? value.rewards : true,
    };
  }, [key]);
  const { data, loading, refresh } = useMemberData(read);
  const [saving, setSaving] = useState(false);

  async function setPreference(name: keyof MemberPreferences, enabled: boolean) {
    if (!key || !data || saving) return;
    setSaving(true);
    try {
      await AsyncStorage.setItem(key, JSON.stringify({ ...data, [name]: enabled }));
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  return { preferences: data ?? defaultMemberPreferences, loading, saving, setPreference };
}
