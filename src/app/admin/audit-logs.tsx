import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';

export default function AdminAuditLogs() {
  const colors = useTheme();

  const [logs, setLogs] = useState<any[]>([]);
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

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.headerContainer}>
        <Text style={[styles.roleTag, { color: '#EF4444' }]}>ADMINISTRATION 👑</Text>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Master Audit Logs</Text>
        <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
          Immutable system ledger for security & staff accountability
        </Text>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#EF4444" />
        </View>
      ) : (
        <FlatList
          data={logs}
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
  headerContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  roleTag: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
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
    borderRadius: 20,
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
    borderRadius: 12,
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
    borderRadius: 12,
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
    borderRadius: 20,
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
});
