import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database } from '@/types/database';

type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];

export default function ProfileHistoryScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const colors = useTheme();

  const [history, setHistory] = useState<AuditLogRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = useCallback(async () => {
    if (!profile?.id) return;
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .eq('recipient_id', profile.id)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setHistory(data);
      }
    } catch (e) {
      console.error(e);
    }
  }, [profile?.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchHistory();
    setRefreshing(false);
  }, [fetchHistory]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header Bar */}
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Points History</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}>

        {history.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
            <Ionicons name="receipt-outline" size={40} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Transactions Yet</Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              Earn points by completing quests to see your history here!
            </Text>
          </View>
        ) : (
          history.map((item) => {
            const isPositive = item.points_delta > 0;
            return (
              <View
                key={item.id}
                style={[styles.historyRow, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                <View style={styles.historyIconBg}>
                  <Ionicons
                    name={isPositive ? 'add-circle-outline' : 'remove-circle-outline'}
                    size={22}
                    color={isPositive ? '#10B981' : '#EF4444'}
                  />
                </View>

                <View style={styles.historyInfo}>
                  <Text style={[styles.historyReason, { color: colors.text }]}>
                    {item.reason || item.action.replace('_', ' ')}
                  </Text>
                  <Text style={[styles.historyDate, { color: colors.textMuted }]}>
                    {new Date(item.created_at).toLocaleString()}
                  </Text>
                </View>

                <Text style={[styles.historyDelta, { color: isPositive ? '#10B981' : '#EF4444' }]}>
                  {isPositive ? `+${item.points_delta}` : item.points_delta} pts
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    gap: 10,
  },
  emptyCard: {
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  historyIconBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  historyInfo: {
    flex: 1,
  },
  historyReason: {
    fontSize: 14,
    fontWeight: '600',
  },
  historyDate: {
    fontSize: 11,
    marginTop: 2,
  },
  historyDelta: {
    fontSize: 14,
    fontWeight: '800',
  },
});
