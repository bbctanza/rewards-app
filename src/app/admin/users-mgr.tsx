import React, { useEffect, useState, useCallback } from 'react';
import { Alert } from '@/utils/alert';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database, UserRole } from '@/types/database';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export default function AdminUsersManager() {
  const colors = useTheme();

  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchProfiles = useCallback(async (query: string) => {
    try {
      setLoading(true);
      let builder = supabase.from('profiles').select('*').order('created_at', { ascending: false });

      if (query.trim()) {
        builder = builder.ilike('display_name', `%${query.trim()}%`);
      }

      const { data, error } = await builder.limit(20);
      if (!error && data) {
        setProfiles(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfiles(search);
  }, [search, fetchProfiles]);

  async function handleRoleChange(profileId: string, currentRole: UserRole, targetRole: UserRole) {
    if (currentRole === targetRole) return;

    Alert.alert(
      'Confirm Role Change 🛡️',
      `Change role to '${targetRole.toUpperCase()}'?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Update Role',
          onPress: async () => {
            try {
              setUpdatingId(profileId);
              const { error } = await (supabase as any)
                .from('profiles')
                .update({ role: targetRole })
                .eq('id', profileId);

              if (error) throw error;

              Alert.alert('Role updated!', `User is now assigned to ${targetRole.toUpperCase()} role.`);
              fetchProfiles(search);
            } catch (err: any) {
              Alert.alert('Role update failed', err.message ?? 'Unknown error');
            } finally {
              setUpdatingId(null);
            }
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.headerContainer}>
        <Text style={[styles.roleTag, { color: '#EF4444' }]}>ADMINISTRATION</Text>
        <Text style={[styles.headerTitle, { color: colors.text }]}>User Roles</Text>
        <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
          Manage team permissions and promote staff members
        </Text>

        <View style={[styles.searchWrapper, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search users by name..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#EF4444" />
        </View>
      ) : (
        <FlatList
          data={profiles}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={[styles.userCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <View style={styles.userTop}>
                <View style={styles.avatarMini}>
                  <Text style={styles.avatarText}>{item.display_name[0].toUpperCase()}</Text>
                </View>
                <View style={styles.userInfo}>
                  <Text style={[styles.userName, { color: colors.text }]}>{item.display_name}</Text>
                  <Text style={[styles.userBalance, { color: colors.textMuted }]}>
                    {item.points_balance} pts • Role: {item.role}
                  </Text>
                </View>
              </View>

              <Text style={[styles.roleLabel, { color: colors.textMuted }]}>Assign Role:</Text>
              <View style={styles.roleChipsRow}>
                {(['user', 'staff', 'admin'] as UserRole[]).map((r) => {
                  const isCurrent = item.role === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      style={[
                        styles.roleChip,
                        { backgroundColor: colors.inputBackground, borderColor: colors.border },
                        isCurrent && styles.roleChipActive,
                      ]}
                      onPress={() => handleRoleChange(item.id, item.role, r)}
                      disabled={updatingId === item.id}>
                      <Text
                        style={[
                          styles.roleChipText,
                          { color: colors.textMuted },
                          isCurrent && { color: '#FFFFFF' },
                        ]}>
                        {r.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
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
    marginBottom: 14,
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    height: 48,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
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
  userCard: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  userTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarMini: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
  },
  userBalance: {
    fontSize: 12,
    marginTop: 2,
  },
  roleLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  roleChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  roleChip: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  roleChipActive: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
