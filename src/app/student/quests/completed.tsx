import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database } from '@/types/database';

import { BottomSheetDrawer } from '@/components/ui/bottom-sheet-drawer';
import { Barcode } from '@/components/ui/barcode';

type QuestRow = Database['public']['Tables']['quests']['Row'];
type ProofSubmissionRow = Database['public']['Tables']['proof_submissions']['Row'];

export default function CompletedQuestsScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const colors = useTheme();

  const [questsMap, setQuestsMap] = useState<Record<string, QuestRow>>({});
  const [completedSubmissions, setCompletedSubmissions] = useState<ProofSubmissionRow[]>([]);
  const [selectedSubmission, setSelectedSubmission] = useState<ProofSubmissionRow | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchCompletedQuests = useCallback(async () => {
    if (!profile?.id) return;
    try {
      // 1. Fetch all quests map
      const { data: questData } = await (supabase as any).from('quests').select('*');
      if (questData) {
        const qMap: Record<string, QuestRow> = {};
        (questData as QuestRow[]).forEach((q) => {
          qMap[q.id] = q;
        });
        setQuestsMap(qMap);
      }

      // 2. Fetch student's proof submissions (approved or pending)
      const { data: subData } = await supabase
        .from('proof_submissions')
        .select('*')
        .eq('student_id', profile.id)
        .order('created_at', { ascending: false });

      if (subData) {
        setCompletedSubmissions(subData);
      }
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchCompletedQuests();
    setRefreshing(false);
  }, [fetchCompletedQuests]);

  useEffect(() => {
    fetchCompletedQuests();
  }, [fetchCompletedQuests]);

  const filteredItems = useMemo(() => {
    return completedSubmissions.filter((sub) => {
      const quest = questsMap[sub.quest_id];
      if (!quest) return false;

      return (
        !searchQuery.trim() ||
        quest.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (quest.description && quest.description.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    });
  }, [completedSubmissions, questsMap, searchQuery]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            {/* Navigation Header */}
            <View style={styles.navRow}>
              <TouchableOpacity
                style={[styles.backBtn, { backgroundColor: colors.inputBackground }]}
                onPress={() => router.back()}
                activeOpacity={0.8}>
                <Ionicons name="arrow-back" size={20} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>Completed Quests</Text>
            </View>

            {/* Search Bar */}
            <View style={[styles.searchBar, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
              <Ionicons name="search-outline" size={20} color={colors.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Search completed quests..."
                placeholderTextColor={colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.loaderContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="checkmark-circle-outline" size={44} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No completed quests yet</Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                {searchQuery ? `No matches for "${searchQuery}"` : 'Complete active challenges to earn rewards and track your achievements here!'}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const quest = questsMap[item.quest_id];
          if (!quest) return null;

          const isApproved = item.status === 'approved';
          const isPending = item.status === 'pending';
          const isRejected = item.status === 'rejected';

          let badgeLabel = 'Completed';
          let badgeBg = 'rgba(16, 185, 129, 0.15)';
          let badgeColor = '#10B981';

          if (isPending) {
            badgeLabel = 'Pending';
            badgeBg = 'rgba(245, 158, 11, 0.15)';
            badgeColor = '#F59E0B';
          } else if (isRejected) {
            badgeLabel = 'Rejected';
            badgeBg = 'rgba(239, 68, 68, 0.15)';
            badgeColor = '#EF4444';
          }

          return (
            <TouchableOpacity
              style={[styles.prizeGroupCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
              onPress={() => setSelectedSubmission(item)}
              activeOpacity={0.85}>
              {/* Left Column: Icon Container */}
              <View style={[styles.leftLogoColumn, { borderRightColor: colors.border }]}>
                <View style={[styles.prizeLogoFallback, { backgroundColor: badgeBg }]}>
                  <Ionicons
                    name={isApproved ? 'checkmark-circle' : isPending ? 'time' : 'close-circle'}
                    size={26}
                    color={badgeColor}
                  />
                </View>
              </View>

              {/* Right Column */}
              <View style={styles.rightInfoColumn}>
                <View style={styles.titleBadgeHeader}>
                  <Text style={[styles.prizeTitle, { color: colors.text }]} numberOfLines={1}>
                    {quest.title}
                  </Text>

                  <View style={[styles.timerBadge, { backgroundColor: badgeBg }]}>
                    <Text style={[styles.timerBadgeText, { color: badgeColor }]}>{badgeLabel}</Text>
                  </View>
                </View>

                {isRejected && item.reviewer_note ? (
                  <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.08)', padding: 8, borderRadius: 8, marginBottom: 6 }}>
                    <Text style={{ color: '#EF4444', fontSize: 11, fontWeight: '600' }} numberOfLines={1}>
                      Reason: {item.reviewer_note}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.bottomPointsRow}>
                  <View style={[styles.ptsPill, { backgroundColor: badgeBg }]}>
                    <Ionicons name="sparkles" size={12} color={badgeColor} />
                    <Text style={[styles.ptsPillText, { color: badgeColor }]}>+{quest.points_reward} Points</Text>
                  </View>

                  <Text style={[styles.completedDate, { color: colors.textMuted }]}>
                    {item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Completed Quest Info BottomSheetDrawer */}
      <BottomSheetDrawer
        visible={!!selectedSubmission}
        onClose={() => setSelectedSubmission(null)}>
        {selectedSubmission && questsMap[selectedSubmission.quest_id] ? (() => {
          const quest = questsMap[selectedSubmission.quest_id];
          const isApproved = selectedSubmission.status === 'approved';
          const isPending = selectedSubmission.status === 'pending';
          const isRejected = selectedSubmission.status === 'rejected';

          let statusLabel = 'Completed';
          let statusColor = '#10B981';
          if (isPending) {
            statusLabel = 'Pending Review';
            statusColor = '#F59E0B';
          } else if (isRejected) {
            statusLabel = 'Rejected';
            statusColor = '#EF4444';
          }

          return (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted }}>
                  {quest.claim_type === 'auto' ? 'Instant Claim' : quest.claim_type === 'staff_grant' ? 'Staff Verification' : 'Proof Required'}
                </Text>
                <TouchableOpacity style={styles.backBtn} onPress={() => setSelectedSubmission(null)}>
                  <Ionicons name="close" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 6, letterSpacing: -0.3 }}>
                {quest.title}
              </Text>

              {quest.description ? (
                <Text style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 12, lineHeight: 20 }}>
                  {quest.description}
                </Text>
              ) : null}

              {/* Expire / Submission Date Pill */}
              <View style={{ flexDirection: 'row', marginBottom: 18, gap: 8 }}>
                <View style={{ backgroundColor: colors.inputBackground, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: statusColor }}>
                    Status: {statusLabel}
                  </Text>
                </View>

                <View style={{ backgroundColor: colors.inputBackground, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>
                    +{quest.points_reward} Points
                  </Text>
                </View>
              </View>

              {/* Submission Proof details or Notes */}
              {selectedSubmission.proof_text ? (
                <View style={{ backgroundColor: colors.inputBackground, padding: 16, borderRadius: 10, marginBottom: 16 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 4 }}>
                    Submission Details:
                  </Text>
                  <Text style={{ fontSize: 13, color: colors.text, lineHeight: 18 }}>
                    {selectedSubmission.proof_text}
                  </Text>
                </View>
              ) : null}

              {isRejected && selectedSubmission.reviewer_note ? (
                <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: 16, borderRadius: 10, marginBottom: 16 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#EF4444', marginBottom: 4 }}>
                    Rejection Reason:
                  </Text>
                  <Text style={{ fontSize: 13, color: '#EF4444', lineHeight: 18 }}>
                    {selectedSubmission.reviewer_note}
                  </Text>
                </View>
              ) : null}

              {/* Barcode display if staff_grant */}
              {quest.claim_type === 'staff_grant' && (
                <View style={{ alignItems: 'center', paddingVertical: 18, paddingHorizontal: 12, backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: colors.border, marginBottom: 12, width: '100%', overflow: 'hidden' }}>
                  <Barcode
                    value={`QST-${quest.id.slice(0, 8)}`}
                    height={75}
                    barWidth={2}
                    color="#000000"
                  />
                </View>
              )}

              <TouchableOpacity
                style={{ backgroundColor: colors.inputBackground, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 8 }}
                onPress={() => setSelectedSubmission(null)}
                activeOpacity={0.85}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Close</Text>
              </TouchableOpacity>
            </>
          );
        })() : null}
      </BottomSheetDrawer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerBlock: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mainHeaderTitle: {
    fontSize: 28,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: -0.5,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    gap: 10,
  
    marginBottom: 8,
},
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
    padding: 0,
  },
  loaderContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  listContent: {
    paddingBottom: 40,
  },
  emptyCard: {
    marginHorizontal: 20,
    padding: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    fontFamily: 'Inter_700Bold',
    marginTop: 12,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    textAlign: 'center',
  },
  prizeGroupCard: {
    flexDirection: 'row',
    marginHorizontal: 20,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  leftLogoColumn: {
    width: 90,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    paddingVertical: 16,
  },
  prizeLogoFallback: {
    width: 54,
    height: 54,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rightInfoColumn: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
  },
  titleBadgeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  prizeTitle: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    flex: 1,
    marginRight: 6,
  },
  timerBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  timerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  questDescText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    lineHeight: 18,
    marginBottom: 10,
  },
  bottomPointsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  ptsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ptsPillText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  completedDate: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
});
