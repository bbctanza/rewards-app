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
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SkeletonCard } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database, UserRole } from '@/types/database';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export default function AdminUsersManager() {
  const router = useRouter();
  const colors = useTheme();
  const { user } = useAuth();

  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Invite Modal State
  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('staff');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteSubmitting, setInviteSubmitting] = useState(false);

  // Edit / Action Security Challenge Modal State
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    profile: ProfileRow;
    targetRole: UserRole;
  } | null>(null);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [verifyingPassword, setVerifyingPassword] = useState(false);

  // Strictly query ONLY staff and admin roles
  const fetchProfiles = useCallback(async (query: string) => {
    try {
      setLoading(true);
      let builder = supabase
        .from('profiles')
        .select('*')
        .in('role', ['staff', 'admin'])
        .order('created_at', { ascending: false });

      if (query.trim()) {
        builder = builder.or(`display_name.ilike.%${query.trim()}%,id.eq.${query.trim()}`);
      }

      const { data, error } = await builder;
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

  // Execute Role Update with Mandatory Password Verification
  async function confirmRoleChange() {
    if (!pendingRoleChange || !user?.email) return;
    if (!confirmPassword.trim()) {
      Alert.alert('Security Required 🔒', 'Please enter your Admin password to authorize this role change.');
      return;
    }

    const { profile, targetRole } = pendingRoleChange;

    try {
      setVerifyingPassword(true);
      
      // 1. Verify Admin Password with Supabase Auth
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: confirmPassword,
      });

      if (authErr) {
        Alert.alert('Security Verification Failed ❌', 'Incorrect Admin password. Action aborted.');
        return;
      }

      setUpdatingId(profile.id);

      // 2. Perform Database Mutation
      const { error: dbErr } = await (supabase as any)
        .from('profiles')
        .update({ role: targetRole })
        .eq('id', profile.id);

      if (dbErr) throw dbErr;

      // 3. Log Audit Trail
      await (supabase as any).from('audit_logs').insert({
        admin_id: user.id,
        action_type: 'ROLE_CHANGE',
        details: `Updated ${profile.display_name ?? 'User'} (${profile.id}) role from ${profile.role} to ${targetRole}`,
      });

      Alert.alert(
        'Role Updated! 🛡️',
        `${profile.display_name ?? 'User'} is now assigned to ${targetRole.toUpperCase()} role.`
      );
      fetchProfiles(search);
      setPendingRoleChange(null);
      setConfirmPassword('');
    } catch (err: any) {
      Alert.alert('Role Update Failed', err.message ?? 'Unknown error');
    } finally {
      setVerifyingPassword(false);
      setUpdatingId(null);
    }
  }

  // Handle Invitation Submission with Password Verification
  async function handleSendInvite() {
    if (!user?.email) return;
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    if (!inviteName.trim()) {
      Alert.alert('Name Required', 'Please enter the full name for the invitee.');
      return;
    }
    if (!invitePassword.trim()) {
      Alert.alert('Security Required 🔒', 'Please enter your Admin password to authorize sending this invitation.');
      return;
    }

    try {
      setInviteSubmitting(true);

      // 1. Verify Admin Password
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: invitePassword,
      });

      if (authErr) {
        Alert.alert('Security Verification Failed ❌', 'Incorrect Admin password. Action aborted.');
        return;
      }

      // 2. Check if a profile with this email or display name exists
      const { data: existingProfiles } = await supabase
        .from('profiles')
        .select('*')
        .ilike('display_name', inviteName.trim())
        .limit(1);

      if (existingProfiles && existingProfiles.length > 0) {
        // Upgrade target staff/admin
        const target = existingProfiles[0] as ProfileRow;
        const { error: updateErr } = await (supabase as any)
          .from('profiles')
          .update({ role: inviteRole })
          .eq('id', target.id);

        if (updateErr) throw updateErr;
      }

      // 3. Call Supabase Auth resend to dispatch confirmation/invitation email
      await supabase.auth.resend({
        type: 'signup',
        email: inviteEmail.trim(),
      });

      // 4. Log Audit Trail
      await (supabase as any).from('audit_logs').insert({
        admin_id: user.id,
        action_type: 'STAFF_INVITE',
        details: `Invited/Assigned ${inviteName.trim()} (${inviteEmail.trim()}) as ${inviteRole.toUpperCase()}`,
      });

      Alert.alert(
        'Invitation Sent! 🎉',
        `Supabase Auth invitation resent to ${inviteEmail.trim()}.\n\n${inviteName.trim()} has been assigned as ${inviteRole.toUpperCase()}.`
      );

      setInviteModalVisible(false);
      setInviteEmail('');
      setInviteName('');
      setInviteRole('staff');
      setInvitePassword('');
      fetchProfiles(search);
    } catch (err: any) {
      Alert.alert('Invite Failed', err.message ?? 'Unknown error');
    } finally {
      setInviteSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header Bar */}
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Staff & Admin Roles
        </Text>
        <TouchableOpacity
          style={styles.addInviteHeaderBtn}
          onPress={() => setInviteModalVisible(true)}>
          <Ionicons name="person-add" size={20} color="#EF4444" />
        </TouchableOpacity>
      </View>

      {/* Info Banner */}
      <View style={[styles.infoBanner, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
        <Ionicons name="shield-checkmark" size={20} color="#EF4444" />
        <Text style={[styles.infoBannerText, { color: colors.textMuted }]}>
          Only authorized Staff & Admins are shown. Member accounts are excluded to prevent clutter.
        </Text>
      </View>

      <View style={styles.container}>
        <View style={[styles.searchWrapper, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search staff or admin..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {loading ? (
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={profiles}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={[styles.emptyBox, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="people-circle" size={48} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Staff or Admins found</Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Tap the "+ Invite" button above to add team members.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.userCard,
                { backgroundColor: colors.cardBackground, borderColor: colors.border },
              ]}>
              <View style={styles.userTop}>
                <View style={[styles.avatarMini, { backgroundColor: item.role === 'admin' ? '#EF4444' : '#3B82F6' }]}>
                  <Text style={styles.avatarText}>
                    {item.display_name ? item.display_name[0].toUpperCase() : 'U'}
                  </Text>
                </View>
                <View style={styles.userInfo}>
                  <Text style={[styles.userName, { color: colors.text }]}>
                    {item.display_name ?? 'Team Member'}
                  </Text>
                  <Text style={[styles.userBalance, { color: colors.textMuted }]}>
                    Role: {item.role.toUpperCase()}
                  </Text>
                </View>
              </View>

              <Text style={[styles.roleLabel, { color: colors.textMuted }]}>Change Privileges:</Text>
              <View style={styles.roleChipsRow}>
                {(['staff', 'admin'] as UserRole[]).map((r) => {
                  const isCurrent = item.role === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      style={[
                        styles.roleChip,
                        { backgroundColor: colors.inputBackground, borderColor: colors.border },
                        isCurrent && (r === 'admin' ? styles.roleChipAdminActive : styles.roleChipStaffActive),
                      ]}
                      onPress={() => {
                        if (item.role !== r) {
                          setPendingRoleChange({ profile: item, targetRole: r });
                          setConfirmPassword('');
                        }
                      }}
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

      {/* 1. INVITE STAFF / ADMIN MODAL */}
      <Modal visible={inviteModalVisible} transparent animationType="fade" onRequestClose={() => setInviteModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setInviteModalVisible(false)}>
          <Pressable style={[styles.roleModalContainer, { backgroundColor: colors.cardBackground, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.roleModalHeader}>
              <View style={styles.roleShieldIcon}>
                <Ionicons name="person-add" size={24} color="#EF4444" />
              </View>
              <Text style={[styles.roleModalTitle, { color: colors.text }]}>
                Invite Team Member
              </Text>
            </View>

            <Text style={[styles.roleModalSubText, { color: colors.textMuted }]}>
              Enter team member details. Authorized accounts will immediately receive designated privileges.
            </Text>

            {/* Inputs */}
            <View style={styles.formGroup}>
              <Text style={[styles.inputLabel, { color: colors.text }]}>Full Name</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="e.g. Sarah Jenkins"
                placeholderTextColor={colors.textMuted}
                value={inviteName}
                onChangeText={setInviteName}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.inputLabel, { color: colors.text }]}>Email Address</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="sarah@organization.com"
                placeholderTextColor={colors.textMuted}
                value={inviteEmail}
                onChangeText={setInviteEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {/* Role Picker */}
            <Text style={[styles.inputLabel, { color: colors.text }]}>Select Role</Text>
            <View style={[styles.roleChipsRow, { marginBottom: 16 }]}>
              {(['staff', 'admin'] as UserRole[]).map((r) => {
                const isSelected = inviteRole === r;
                return (
                  <TouchableOpacity
                    key={r}
                    style={[
                      styles.roleChip,
                      { backgroundColor: colors.inputBackground, borderColor: colors.border },
                      isSelected && (r === 'admin' ? styles.roleChipAdminActive : styles.roleChipStaffActive),
                    ]}
                    onPress={() => setInviteRole(r)}>
                    <Text style={[styles.roleChipText, { color: isSelected ? '#FFFFFF' : colors.textMuted }]}>
                      {r.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Mandatory Admin Password Verification */}
            <View style={[styles.securityChallengeBox, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Ionicons name="lock-closed" size={14} color="#EF4444" />
                <Text style={[styles.securityChallengeTitle, { color: colors.text }]}>Admin Security Re-authentication</Text>
              </View>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.cardBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="Enter YOUR Admin password..."
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                value={invitePassword}
                onChangeText={setInvitePassword}
              />
            </View>

            {/* Action Buttons */}
            <View style={styles.roleModalActions}>
              <TouchableOpacity
                style={[styles.modalBtnCancel, { borderColor: colors.border }]}
                onPress={() => setInviteModalVisible(false)}
                disabled={inviteSubmitting}>
                <Text style={[styles.modalBtnCancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtnConfirm, { backgroundColor: '#EF4444' }]}
                onPress={handleSendInvite}
                disabled={inviteSubmitting}>
                {inviteSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalBtnConfirmText}>Send Invitation</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* 2. ROLE CHANGE SECURITY CHALLENGE MODAL */}
      <Modal visible={!!pendingRoleChange} transparent animationType="fade" onRequestClose={() => setPendingRoleChange(null)}>
        <Pressable style={styles.modalOverlay} onPress={() => setPendingRoleChange(null)}>
          <Pressable style={[styles.roleModalContainer, { backgroundColor: colors.cardBackground, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.roleModalHeader}>
              <View style={styles.roleShieldIcon}>
                <Ionicons name="shield-checkmark" size={28} color="#EF4444" />
              </View>
              <Text style={[styles.roleModalTitle, { color: colors.text }]}>
                Security Re-verification
              </Text>
            </View>

            <Text style={[styles.roleModalSubText, { color: colors.textMuted }]}>
              You are updating permissions for <Text style={{ fontWeight: '800', color: colors.text }}>{pendingRoleChange?.profile.display_name ?? 'this account'}</Text>.
            </Text>

            <View style={[styles.roleBadgesRow, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
              <View style={styles.roleBadgeColumn}>
                <Text style={styles.roleBadgeTag}>FROM</Text>
                <Text style={[styles.roleBadgeValue, { color: colors.textMuted }]}>
                  {pendingRoleChange?.profile.role.toUpperCase()}
                </Text>
              </View>
              <Ionicons name="arrow-forward" size={20} color={colors.textMuted} />
              <View style={styles.roleBadgeColumn}>
                <Text style={styles.roleBadgeTag}>TO</Text>
                <Text style={[styles.roleBadgeValue, { color: '#EF4444' }]}>
                  {pendingRoleChange?.targetRole.toUpperCase()}
                </Text>
              </View>
            </View>

            {/* Mandatory Admin Password Verification Input */}
            <View style={[styles.securityChallengeBox, { backgroundColor: colors.inputBackground, borderColor: colors.border, marginBottom: 20 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Ionicons name="lock-closed" size={14} color="#EF4444" />
                <Text style={[styles.securityChallengeTitle, { color: colors.text }]}>Enter Admin Password</Text>
              </View>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.cardBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="Enter YOUR Admin password..."
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
            </View>

            {/* Action Buttons */}
            <View style={styles.roleModalActions}>
              <TouchableOpacity
                style={[styles.modalBtnCancel, { borderColor: colors.border }]}
                onPress={() => setPendingRoleChange(null)}
                disabled={verifyingPassword}>
                <Text style={[styles.modalBtnCancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtnConfirm, { backgroundColor: '#EF4444' }]}
                onPress={confirmRoleChange}
                disabled={verifyingPassword}>
                {verifyingPassword ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalBtnConfirmText}>Verify & Update</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
  container: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
    padding: 0,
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
    borderRadius: 10,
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
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  roleChipStaffActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  roleChipAdminActive: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  addInviteHeaderBtn: {
    padding: 6,
    borderRadius: 8,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 4,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  emptyBox: {
    padding: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 10,
  },
  emptySub: {
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  formGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  modalInput: {
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  securityChallengeBox: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 16,
  },
  securityChallengeTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  roleModalContainer: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 10,
    padding: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  roleModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  roleShieldIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  roleModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
  },
  roleModalSubText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  roleBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 14,
  },
  roleBadgeColumn: {
    alignItems: 'center',
  },
  roleBadgeTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  roleBadgeValue: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
  },
  privilegeHintBox: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  privilegeHintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  roleModalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalBtnCancel: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBtnCancelText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalBtnConfirm: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBtnConfirmText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
