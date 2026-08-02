import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database } from '@/types/database';

type QuestRow = Database['public']['Tables']['quests']['Row'];
type ProofSubmissionRow = Database['public']['Tables']['proof_submissions']['Row'];

export default function QuestsScreen() {
  const { profile } = useAuth();
  const colors = useTheme();

  const [quests, setQuests] = useState<QuestRow[]>([]);
  const [submissionsMap, setSubmissionsMap] = useState<Record<string, ProofSubmissionRow>>({});
  const [filter, setFilter] = useState<'all' | 'auto' | 'proof'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal State
  const [selectedQuest, setSelectedQuest] = useState<QuestRow | null>(null);
  const [proofText, setProofText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchQuestsAndSubmissions = useCallback(async () => {
    try {
      const now = new Date().toISOString();
      const { data: questData, error: questErr } = await supabase
        .from('quests')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (!questErr && questData) {
        // Filter out expired quests
        const validQuests = questData.filter(
          (q) => !q.expires_at || new Date(q.expires_at).toISOString() > now
        );
        setQuests(validQuests);
      }

      if (profile?.id) {
        const { data: subData } = await supabase
          .from('proof_submissions')
          .select('*')
          .eq('student_id', profile.id)
          .order('created_at', { ascending: true });

        if (subData) {
          // Map latest submission per quest
          const map: Record<string, ProofSubmissionRow> = {};
          subData.forEach((s) => {
            map[s.quest_id] = s;
          });
          setSubmissionsMap(map);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchQuestsAndSubmissions();
    setRefreshing(false);
  }, [fetchQuestsAndSubmissions]);

  useEffect(() => {
    fetchQuestsAndSubmissions();
  }, [fetchQuestsAndSubmissions]);

  async function handleSubmitProof() {
    if (!selectedQuest || !profile?.id) return;

    if (!proofText.trim()) {
      Alert.alert('Proof required', 'Please provide a short description or proof text.');
      return;
    }

    try {
      setSubmitting(true);
      const { error } = await supabase.from('proof_submissions').insert({
        quest_id: selectedQuest.id,
        student_id: profile.id,
        proof_text: proofText.trim(),
      } as any);

      if (error) throw error;

      Alert.alert(
        'Proof Submitted! 🚀',
        'Your submission has been sent to the leaders for approval.',
        [{ text: 'Awesome!', onPress: () => setSelectedQuest(null) }]
      );
      setProofText('');
      fetchQuestsAndSubmissions();
    } catch (err: any) {
      Alert.alert('Submission failed', err.message ?? 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredQuests = quests.filter((q) => {
    if (filter === 'auto') return q.claim_type === 'auto';
    if (filter === 'proof') return q.claim_type === 'proof_submission';
    return true;
  });

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.headerContainer}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Youth Quests ⚔️</Text>
        <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
          Complete tasks to earn points
        </Text>

        {/* Filter Chips */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[
              styles.filterChip,
              { backgroundColor: colors.cardBackground, borderColor: colors.border },
              filter === 'all' && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
            onPress={() => setFilter('all')}>
            <Text
              style={[
                styles.filterText,
                { color: colors.textMuted },
                filter === 'all' && { color: '#FFFFFF' },
              ]}>
              All Quests
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterChip,
              { backgroundColor: colors.cardBackground, borderColor: colors.border },
              filter === 'proof' && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
            onPress={() => setFilter('proof')}>
            <Text
              style={[
                styles.filterText,
                { color: colors.textMuted },
                filter === 'proof' && { color: '#FFFFFF' },
              ]}>
              Proof Required
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterChip,
              { backgroundColor: colors.cardBackground, borderColor: colors.border },
              filter === 'auto' && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
            onPress={() => setFilter('auto')}>
            <Text
              style={[
                styles.filterText,
                { color: colors.textMuted },
                filter === 'auto' && { color: '#FFFFFF' },
              ]}>
              Instant Claim
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredQuests}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="compass-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No active quests</Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>Check back soon for new challenges!</Text>
            </View>
          }
          renderItem={({ item }) => {
            const latestSub = submissionsMap[item.id];
            const subStatus = latestSub?.status;

            const isPending = subStatus === 'pending';
            const isApproved = subStatus === 'approved';
            const isRejected = subStatus === 'rejected';

            let btnLabel = 'Submit Proof';
            let btnBg = colors.primary;
            let btnIcon = 'send-outline';
            let isDisabled = false;

            if (isPending) {
              btnLabel = 'Pending Review ⏳';
              btnBg = '#F59E0B';
              btnIcon = 'time-outline';
              isDisabled = true;
            } else if (isApproved) {
              btnLabel = 'Claimed / Approved 🎉';
              btnBg = '#10B981';
              btnIcon = 'checkmark-circle-outline';
              isDisabled = true;
            } else if (isRejected) {
              btnLabel = 'Resubmit Proof 🔄';
              btnBg = '#EF4444';
              btnIcon = 'refresh-outline';
              isDisabled = false;
            }

            return (
              <View style={[styles.questCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                <View style={styles.questTopRow}>
                  <View style={styles.pointsBadge}>
                    <Ionicons name="sparkles" size={14} color="#F59E0B" />
                    <Text style={styles.pointsBadgeText}>+{item.points_reward} pts</Text>
                  </View>

                  {item.expires_at ? (
                    <View style={[styles.claimsBadge, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}>
                      <Ionicons name="timer-outline" size={12} color="#EF4444" />
                      <Text style={[styles.claimsText, { color: '#EF4444', marginLeft: 4 }]}>
                        Expires {new Date(item.expires_at).toLocaleDateString()}
                      </Text>
                    </View>
                  ) : (
                    item.max_claims && (
                      <View style={[styles.claimsBadge, { backgroundColor: colors.inputBackground }]}>
                        <Text style={[styles.claimsText, { color: colors.textMuted }]}>
                          {item.current_claims}/{item.max_claims} claimed
                        </Text>
                      </View>
                    )
                  )}
                </View>

                <Text style={[styles.questTitle, { color: colors.text }]}>{item.title}</Text>
                {item.description ? (
                  <Text style={[styles.questDescription, { color: colors.textMuted }]}>
                    {item.description}
                  </Text>
                ) : null}

                {isRejected && latestSub?.reviewer_note ? (
                  <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: 10, borderRadius: 10, marginVertical: 8 }}>
                    <Text style={{ color: '#EF4444', fontSize: 12, fontWeight: '700' }}>Rejection Reason:</Text>
                    <Text style={{ color: '#EF4444', fontSize: 12, marginTop: 2 }}>{latestSub.reviewer_note}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  style={[styles.claimButton, { backgroundColor: btnBg, opacity: isDisabled ? 0.75 : 1 }]}
                  onPress={() => setSelectedQuest(item)}
                  disabled={isDisabled}
                  activeOpacity={0.8}>
                  <Ionicons name={btnIcon as any} size={16} color="#FFFFFF" />
                  <Text style={styles.claimButtonText}>{btnLabel}</Text>
                </TouchableOpacity>
              </View>
            );
          }}
        />
      )}

      {/* Proof Submission Modal */}
      <Modal
        visible={!!selectedQuest}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedQuest(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.cardBackground }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Submit Proof</Text>
              <TouchableOpacity onPress={() => setSelectedQuest(null)}>
                <Ionicons name="close-circle" size={26} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalQuestName, { color: colors.primary }]}>
              {selectedQuest?.title}
            </Text>
            <Text style={styles.modalQuestPts}>+{selectedQuest?.points_reward} pts</Text>

            <Text style={[styles.label, { color: colors.textMuted }]}>Proof Details / Message:</Text>
            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              placeholder="Describe your completion (e.g., 'Brought my friend Sarah tonight!')"
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={4}
              value={proofText}
              onChangeText={setProofText}
            />

            <TouchableOpacity
              style={[styles.modalSubmitBtn, { backgroundColor: colors.primary }]}
              onPress={handleSubmitProof}
              disabled={submitting}
              activeOpacity={0.85}>
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.modalSubmitText}>Submit for Leader Approval</Text>
              )}
            </TouchableOpacity>
          </View>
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
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 14,
    marginTop: 4,
    marginBottom: 16,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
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
    borderRadius: 22,
    padding: 20,
    marginBottom: 14,
    borderWidth: 1,
  },
  questTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  pointsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  pointsBadgeText: {
    color: '#F59E0B',
    fontSize: 13,
    fontWeight: '800',
  },
  claimsBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  claimsText: {
    fontSize: 11,
    fontWeight: '600',
  },
  questTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  questDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  claimButton: {
    flexDirection: 'row',
    borderRadius: 16,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  claimButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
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
  emptySub: {
    fontSize: 13,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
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
  modalQuestName: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalQuestPts: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F59E0B',
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  textArea: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    fontSize: 14,
    textAlignVertical: 'top',
    height: 100,
    marginBottom: 20,
  },
  modalSubmitBtn: {
    borderRadius: 20,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSubmitText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
