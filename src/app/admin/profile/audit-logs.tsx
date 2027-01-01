import { backOrReplace } from '@/utils/back-navigation';
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';

type AuditFilter = 'all' | 'grants' | 'redemptions';

export default function AdminAuditLogs() {
  const router = useRouter();
  const colors = useTheme();

  const [logs, setLogs] = useState<any[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<AuditFilter>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAuditLogs = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select(`
          id,
          action,
          points_delta,
          reason,
          created_at,
          actor:profiles!actor_id(display_name, role),
          recipient:profiles!recipient_id(display_name)
        `)
        .order('created_at', { ascending: false })
        .limit(50);

      if (!error && data) {
        setLogs(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchAuditLogs();
    setRefreshing(false);
  }, [fetchAuditLogs]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      if (selectedFilter === 'grants') return item.points_delta > 0;
      if (selectedFilter === 'redemptions') return item.points_delta < 0;
      return true;
    });
  }, [logs, selectedFilter]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn} onPress={() => backOrReplace(router, '/admin/profile')}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Master Audit Logs
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.container}>
        {/* Quick Category Filter Pills */}
        <View style={styles.filterPillsRow}>
          {(['all', 'grants', 'redemptions'] as const).map((filterKey) => {
            const isActive = selectedFilter === filterKey;
            const label = filterKey === 'all' ? 'All Logs' : filterKey === 'grants' ? 'Point Grants' : 'Redemptions';
            return (
              <TouchableOpacity
                key={filterKey}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: isActive ? '#EF4444' : colors.inputBackground,
                    borderColor: isActive ? '#EF4444' : colors.border,
                  },
                ]}
                onPress={() => setSelectedFilter(filterKey)}
                activeOpacity={0.8}>
                <Text
                  style={[
                    styles.filterPillText,
                    { color: isActive ? '#FFFFFF' : colors.text },
                  ]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#EF4444" />
        </View>
      ) : (
        <FlatList
          data={filteredLogs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#EF4444" />
          }
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="shield-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No audit log entries</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isPositive = item.points_delta > 0;
            return (
              <View style={[styles.logCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                <View style={styles.logHeader}>
                  <View style={styles.actionBadge}>
                    <Text style={styles.actionText}>{item.action.toUpperCase()}</Text>
                  </View>
                  <Text
                    style={[
                      styles.deltaText,
                      { color: isPositive ? '#10B981' : '#EF4444' },
                    ]}>
                    {isPositive ? `+${item.points_delta}` : item.points_delta} pts
                  </Text>
                </View>

                <Text style={[styles.logActor, { color: colors.text }]}>
                  Actor: {item.actor?.display_name ?? 'System'} ({item.actor?.role ?? 'system'})
                </Text>
                <Text style={[styles.logRecipient, { color: colors.textMuted }]}>
                  Recipient: {item.recipient?.display_name ?? 'User'}
                </Text>

                {item.reason ? (
                  <View style={[styles.reasonBox, { backgroundColor: colors.inputBackground }]}>
                    <Text style={[styles.reasonText, { color: colors.text }]}>"{item.reason}"</Text>
                  </View>
                ) : null}

                <Text style={[styles.logDate, { color: colors.textMuted }]}>
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </View>
            );
          }}
        />
      )}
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
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '800', fontFamily: 'Inter_700Bold' },
  container: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  logCard: {
    borderRadius: 10,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionBadge: {
    backgroundColor: 'rgba(236, 72, 153, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  actionText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: '800',
  },
  deltaText: {
    fontSize: 16,
    fontWeight: '800',
  },
  logActor: {
    fontSize: 14,
    fontWeight: '700',
  },
  logRecipient: {
    fontSize: 13,
    marginTop: 2,
  },
  reasonBox: {
    borderRadius: 6,
    padding: 10,
    marginTop: 8,
    marginBottom: 4,
  },
  reasonText: {
    fontSize: 13,
    fontStyle: 'italic',
  },
  logDate: {
    fontSize: 11,
    marginTop: 6,
  },
  emptyCard: {
    borderRadius: 10,
    padding: 40,
    alignItems: 'center',
    borderWidth: 1,
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 12,
  },

  // Filter Pills
  filterPillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
});
