import React, { useEffect, useState, useCallback } from 'react';
import { Alert } from '@/utils/alert';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Switch,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database } from '@/types/database';

type QuestRow = Database['public']['Tables']['quests']['Row'];

export default function AdminQuestsManager() {
  const { profile } = useAuth();
  const colors = useTheme();

  const [quests, setQuests] = useState<QuestRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal Form State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingQuest, setEditingQuest] = useState<QuestRow | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pointsReward, setPointsReward] = useState('50');
  const [claimType, setClaimType] = useState<'proof_submission' | 'auto' | 'staff_grant'>('proof_submission');
  const [maxClaims, setMaxClaims] = useState('');
  const [doesExpire, setDoesExpire] = useState(false);
  const [expiryDays, setExpiryDays] = useState('30');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchQuests = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('quests')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setQuests(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQuests();
  }, [fetchQuests]);

  function openCreateModal() {
    setEditingQuest(null);
    setTitle('');
    setDescription('');
    setPointsReward('50');
    setClaimType('proof_submission');
    setMaxClaims('');
    setDoesExpire(false);
    setExpiryDays('30');
    setIsActive(true);
    setModalVisible(true);
  }

  function openEditModal(quest: QuestRow) {
    setEditingQuest(quest);
    setTitle(quest.title);
    setDescription(quest.description ?? '');
    setPointsReward(String(quest.points_reward));
    setClaimType((quest.claim_type as any) ?? 'proof_submission');
    setMaxClaims(quest.max_claims !== null ? String(quest.max_claims) : '');
    setDoesExpire(!!quest.expires_at);
    if (quest.expires_at) {
      const diffTime = new Date(quest.expires_at).getTime() - new Date().getTime();
      const diffDays = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));
      setExpiryDays(String(diffDays));
    } else {
      setExpiryDays('30');
    }
    setIsActive(quest.is_active);
    setModalVisible(true);
  }

  async function handleSaveQuest() {
    if (!title.trim()) {
      Alert.alert('Missing field', 'Please enter a quest title.');
      return;
    }

    const pts = parseInt(pointsReward, 10);
    if (isNaN(pts) || pts <= 0) {
      Alert.alert('Invalid points', 'Points reward must be a positive number.');
      return;
    }

    const claims = maxClaims.trim() ? parseInt(maxClaims, 10) : null;
    let expiresAt: string | null = null;
    if (doesExpire) {
      const days = parseInt(expiryDays, 10);
      if (isNaN(days) || days <= 0) {
        Alert.alert('Invalid expiry', 'Please enter a valid number of days before expiry.');
        return;
      }
      const expDate = new Date();
      expDate.setDate(expDate.getDate() + days);
      expiresAt = expDate.toISOString();
    }

    try {
      setSubmitting(true);
      if (editingQuest) {
        // Update
        const { error } = await (supabase as any)
          .from('quests')
          .update({
            title: title.trim(),
            description: description.trim() || null,
            points_reward: pts,
            claim_type: claimType,
            max_claims: claims,
            expires_at: expiresAt,
            is_active: isActive,
          })
          .eq('id', editingQuest.id);

        if (error) throw error;
      } else {
        // Insert
        if (!profile?.id) return;
        const { error } = await (supabase as any).from('quests').insert({
          title: title.trim(),
          description: description.trim() || null,
          points_reward: pts,
          claim_type: claimType,
          max_claims: claims,
          expires_at: expiresAt,
          is_active: isActive,
          created_by: profile.id,
        });

        if (error) throw error;
      }

      setModalVisible(false);
      fetchQuests();
    } catch (err: any) {
      Alert.alert('Save failed', err.message ?? 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.headerContainer}>
        <View>
          <Text style={[styles.roleTag, { color: '#EF4444' }]}>ADMINISTRATION</Text>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Quests Manager</Text>
        </View>

        <TouchableOpacity style={styles.createBtn} onPress={openCreateModal}>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.createBtnText}>New Quest</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#EF4444" />
        </View>
      ) : (
        <FlatList
          data={quests}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="compass-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No quests created yet</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.questCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
              onPress={() => openEditModal(item)}
              activeOpacity={0.8}>
              <View style={styles.questTopRow}>
                <Text style={[styles.questTitle, { color: colors.text }]}>{item.title}</Text>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: item.is_active ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)' },
                  ]}>
                  <Text style={{ color: item.is_active ? '#10B981' : '#EF4444', fontSize: 11, fontWeight: '800' }}>
                    {item.is_active ? 'ACTIVE' : 'DRAFT'}
                  </Text>
                </View>
              </View>

              <Text style={[styles.questDesc, { color: colors.textMuted }]}>
                {item.description || 'No description provided.'}
              </Text>

              <View style={styles.metaRow}>
                <View style={styles.metaBadge}>
                  <Ionicons name="sparkles" size={14} color="#F59E0B" />
                  <Text style={styles.metaText}>+{item.points_reward} pts</Text>
                </View>

                <View style={styles.metaBadge}>
                  <Ionicons name="layers-outline" size={14} color={colors.textMuted} />
                  <Text style={[styles.metaText, { color: colors.textMuted }]}>
                    {item.claim_type === 'auto'
                      ? 'Instant Claim'
                      : item.claim_type === 'staff_grant'
                      ? 'Staff Verification'
                      : 'Proof Required'}
                  </Text>
                </View>

                <View style={styles.metaBadge}>
                  <Ionicons name="people-outline" size={14} color={colors.textMuted} />
                  <Text style={[styles.metaText, { color: colors.textMuted }]}>
                    Claims: {item.max_claims ? `${item.current_claims}/${item.max_claims}` : 'Unlimited'}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {/* Create / Edit Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <View style={[styles.modalContent, { backgroundColor: colors.cardBackground }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {editingQuest ? 'Edit Quest' : 'Create New Quest'}
                </Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Ionicons name="close-circle" size={26} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.label, { color: colors.textMuted }]}>Quest Title *</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="e.g. Bring a Friend to Youth Rally"
                placeholderTextColor={colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />

              <Text style={[styles.label, { color: colors.textMuted }]}>Description</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="Quest details or instructions..."
                placeholderTextColor={colors.textMuted}
                value={description}
                onChangeText={setDescription}
              />

              <View style={styles.rowTwo}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Points Reward *</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                    placeholder="50"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    value={pointsReward}
                    onChangeText={setPointsReward}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Max Claims Limit</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                    placeholder="Leave blank = Unlimited"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    value={maxClaims}
                    onChangeText={setMaxClaims}
                  />
                </View>
              </View>

              <Text style={[styles.label, { color: colors.textMuted }]}>Claim Type</Text>
              <View style={styles.claimTypeRow}>
                <TouchableOpacity
                  style={[
                    styles.typeChip,
                    { backgroundColor: colors.inputBackground, borderColor: colors.border },
                    claimType === 'proof_submission' && styles.typeChipActive,
                  ]}
                  onPress={() => setClaimType('proof_submission')}>
                  <Text
                    style={[
                      styles.typeChipText,
                      { color: colors.textMuted },
                      claimType === 'proof_submission' && { color: '#FFFFFF' },
                    ]}>
                    Proof Required
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.typeChip,
                    { backgroundColor: colors.inputBackground, borderColor: colors.border },
                    claimType === 'staff_grant' && styles.typeChipActive,
                  ]}
                  onPress={() => setClaimType('staff_grant')}>
                  <Text
                    style={[
                      styles.typeChipText,
                      { color: colors.textMuted },
                      claimType === 'staff_grant' && { color: '#FFFFFF' },
                    ]}>
                    Staff Check
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.typeChip,
                    { backgroundColor: colors.inputBackground, borderColor: colors.border },
                    claimType === 'auto' && styles.typeChipActive,
                  ]}
                  onPress={() => setClaimType('auto')}>
                  <Text
                    style={[
                      styles.typeChipText,
                      { color: colors.textMuted },
                      claimType === 'auto' && { color: '#FFFFFF' },
                    ]}>
                    Instant Claim
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Set Expiration Date</Text>
                <Switch value={doesExpire} onValueChange={setDoesExpire} trackColor={{ false: '#374151', true: '#EF4444' }} />
              </View>

              {doesExpire && (
                <View style={{ marginBottom: 12 }}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Expires In (Days)</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                    placeholder="30"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    value={expiryDays}
                    onChangeText={setExpiryDays}
                  />
                </View>
              )}

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Publish (Active for Members)</Text>
                <Switch value={isActive} onValueChange={setIsActive} trackColor={{ false: '#374151', true: '#EF4444' }} />
              </View>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveQuest}
                disabled={submitting}
                activeOpacity={0.85}>
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {editingQuest ? 'Update Quest' : 'Save & Publish Quest'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  createBtn: {
    flexDirection: 'row',
    backgroundColor: '#EF4444',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 4,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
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
  questCard: {
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
  },
  questTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  questTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  questDesc: {
    fontSize: 13,
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F59E0B',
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  modalContent: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    height: 48,
    paddingHorizontal: 14,
    fontSize: 14,
    marginBottom: 12,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 12,
  },
  claimTypeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  typeChip: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  typeChipActive: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  typeChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 14,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  saveBtn: {
    backgroundColor: '#EF4444',
    borderRadius: 20,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
