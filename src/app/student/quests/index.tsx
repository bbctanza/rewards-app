import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Pressable,
  Image,
  ScrollView,
  Dimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from '@/utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Barcode } from '@/components/ui/barcode';
import { BottomSheetDrawer } from '@/components/ui/bottom-sheet-drawer';
import { ConfettiOverlay } from '@/components/ui/confetti-overlay';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SkeletonCard } from '@/components/ui/skeleton';
import { WebPullToRefresh } from '@/components/ui/web-pull-to-refresh';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database } from '@/types/database';

type QuestRow = Database['public']['Tables']['quests']['Row'];
type ProofSubmissionRow = Database['public']['Tables']['proof_submissions']['Row'];

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'staff_grant', label: 'Staff Verification' },
  { id: 'proof', label: 'Proof Required' },
  { id: 'auto', label: 'Instant Claim' },
];

export default function QuestsScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { showError, showSuccess } = useToast();
  const colors = useTheme();

  const [quests, setQuests] = useState<QuestRow[]>([]);
  const [submissionsMap, setSubmissionsMap] = useState<Record<string, ProofSubmissionRow>>({});
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'auto' | 'proof' | 'staff_grant'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  // Modal State
  const [selectedQuest, setSelectedQuest] = useState<QuestRow | null>(null);
  const [selectedStaffQuest, setSelectedStaffQuest] = useState<QuestRow | null>(null);
  const [proofText, setProofText] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fullscreenImageUri, setFullscreenImageUri] = useState<string | null>(null);

  // Compressed Image Picker Handler
  const handlePickProofImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showError('Permission required', 'Photo library permission is needed to attach proof images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.5, // Compressed for fast upload and lightweight payload
      });

      if (!result.canceled && result.assets[0].uri) {
        setProofImageUrl(result.assets[0].uri);
      }
    } catch (err: any) {
      showError('Image error', err.message ?? 'Failed to pick image');
    }
  };

  const fetchQuestsAndSubmissions = useCallback(async () => {
    try {
      const now = new Date().toISOString();
      const { data: questData, error: questErr } = await supabase
        .from('quests')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (!questErr && questData) {
        const validQuests = (questData as QuestRow[]).filter(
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
          const map: Record<string, ProofSubmissionRow> = {};
          (subData as ProofSubmissionRow[]).forEach((s) => {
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

  // Realtime notification listener for quests screen
  useEffect(() => {
    if (!profile?.id) return;

    const channel = supabase
      .channel(`quests_audit_logs_${profile.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'audit_logs',
          filter: `recipient_id=eq.${profile.id}`,
        },
        () => {
          fetchQuestsAndSubmissions();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.id, fetchQuestsAndSubmissions]);

  async function handleQuestPress(quest: QuestRow) {
    if (quest.claim_type === 'staff_grant') {
      setSelectedStaffQuest(quest);
      return;
    }

    const sub = submissionsMap[quest.id];
    if (sub && sub.status === 'pending') {
      setProofText(sub.proof_text || '');
      setProofImageUrl(sub.proof_image_url || '');
    } else if (!sub || (sub.status !== 'rejected' && sub.status !== 'denied')) {
      setProofText('');
      setProofImageUrl('');
    }

    // Open bottom-sheet drawer for Instant, Proof-Required, and Pending quests
    setSelectedQuest(quest);
  }

  async function handleSubmitProof() {
    if (!selectedQuest || !profile?.id) return;

    const isInstant = selectedQuest.claim_type === 'auto';

    if (!isInstant && !proofText.trim()) {
      showError('Proof required', 'Please provide a short description or proof text.');
      return;
    }

    try {
      setSubmitting(true);
      let uploadedPublicUrl: string | null = null;

      // If user selected a local file image, upload to Supabase Storage bucket
      if (!isInstant && proofImageUrl.trim()) {
        const fileUri = proofImageUrl.trim();
        if (fileUri.startsWith('blob:') || fileUri.startsWith('file:') || fileUri.startsWith('ph:')) {
          const response = await fetch(fileUri);
          const blob = await response.blob();
          const ext = fileUri.split('.').pop()?.split('?')[0] || 'jpg';
          const fileName = `${profile.id}/${Date.now()}.${ext}`;

          const { data: uploadData, error: uploadErr } = await supabase.storage
            .from('proofs')
            .upload(fileName, blob, { contentType: blob.type || 'image/jpeg', upsert: true });

          if (!uploadErr && uploadData) {
            const { data: publicUrlData } = supabase.storage.from('proofs').getPublicUrl(uploadData.path);
            uploadedPublicUrl = publicUrlData.publicUrl;
          } else {
            uploadedPublicUrl = fileUri; // fallback
          }
        } else {
          uploadedPublicUrl = fileUri;
        }
      }

      const { error } = await (supabase as any).from('proof_submissions').insert({
        quest_id: selectedQuest.id,
        student_id: profile.id,
        proof_text: isInstant ? 'Instant Claim' : proofText.trim(),
        proof_image_url: isInstant ? null : uploadedPublicUrl,
        status: isInstant ? 'approved' : 'pending',
      });

      if (error) throw error;

      if (isInstant) {
        setShowConfetti(true);
      }

      showSuccess(
        isInstant ? 'Quest Completed!' : 'Proof Submitted!',
        isInstant
          ? `Awesome! You earned +${selectedQuest.points_reward} points for "${selectedQuest.title}".`
          : 'Your submission has been sent to leaders for approval.'
      );
      setSelectedQuest(null);
      setProofText('');
      setProofImageUrl('');
      fetchQuestsAndSubmissions();
    } catch (err: any) {
      showError('Claim failed', err.message ?? 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredQuests = useMemo(() => {
    return quests.filter((q) => {
      const subStatus = submissionsMap[q.id]?.status;
      // Hide completed/approved quests from active feed
      if (subStatus === 'approved') return false;

      const matchesFilter =
        selectedCategory === 'all' ||
        (selectedCategory === 'auto' && q.claim_type === 'auto') ||
        (selectedCategory === 'proof' && q.claim_type === 'proof_submission') ||
        (selectedCategory === 'staff_grant' && q.claim_type === 'staff_grant');

      const matchesSearch =
        !searchQuery.trim() ||
        q.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (q.description && q.description.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesFilter && matchesSearch;
    });
  }, [quests, submissionsMap, selectedCategory, searchQuery]);

  const approvedCount = useMemo(() => {
    return Object.values(submissionsMap).filter((s) => s.status === 'approved').length;
  }, [submissionsMap]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ConfettiOverlay visible={showConfetti} onFinish={() => setShowConfetti(false)} />
      <WebPullToRefresh onRefresh={onRefresh} refreshing={refreshing} tintColor={colors.primary}>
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
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            {/* Header Title & Top-Right History Icon Button */}
            <View style={styles.headerTitleRow}>
              <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>Quests</Text>
              
              <TouchableOpacity
                style={[styles.historyHeaderBtn, { backgroundColor: colors.inputBackground }]}
                onPress={() => router.push('/student/quests/completed')}
                activeOpacity={0.75}>
                <Ionicons name="time-outline" size={18} color={colors.text} />
                <Text style={[styles.historyBtnText, { color: colors.text }]}>History</Text>
              </TouchableOpacity>
            </View>

            {/* Functional Search Bar */}
            <View style={[styles.searchBar, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
              <Ionicons name="search-outline" size={20} color={colors.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Search quests..."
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

            {/* Category Filter Tabs */}
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={CATEGORIES}
              keyExtractor={(cat) => cat.id}
              style={styles.categoryList}
              renderItem={({ item: cat }) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <TouchableOpacity
                    style={[
                      styles.categoryTab,
                      {
                        backgroundColor: isActive ? colors.primary : colors.inputBackground,
                        borderColor: isActive ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedCategory(cat.id as any)}>
                    <Text
                      style={[
                        styles.categoryText,
                        { color: isActive ? '#FFFFFF' : colors.text },
                      ]}>
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: 12 }}>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="compass" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No quests available</Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                {searchQuery ? `No quests matching "${searchQuery}"` : 'Leaders are updating active challenges!'}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const latestSub = submissionsMap[item.id];
          const subStatus = latestSub?.status;

          const isPending = subStatus === 'pending';
          const isApproved = subStatus === 'approved';
          const isRejected = subStatus === 'rejected' || subStatus === 'denied';

          let statusBadgeText = 'Proof Required';
          let statusBadgeBg = 'rgba(59, 130, 246, 0.12)';
          let statusBadgeColor = '#3B82F6';
          let isDisabled = false;

          if (item.claim_type === 'auto') {
            statusBadgeText = 'Instant';
            statusBadgeBg = 'rgba(16, 185, 129, 0.12)';
            statusBadgeColor = '#10B981';
          } else if (item.claim_type === 'staff_grant') {
            statusBadgeText = 'Staff Check';
            statusBadgeBg = 'rgba(139, 92, 246, 0.15)';
            statusBadgeColor = '#8B5CF6';
          }

          if (isPending) {
            statusBadgeText = 'Pending Review';
            statusBadgeBg = 'rgba(245, 158, 11, 0.15)';
            statusBadgeColor = '#F59E0B';
            isDisabled = false;
          } else if (isApproved) {
            statusBadgeText = 'Completed';
            statusBadgeBg = 'rgba(16, 185, 129, 0.15)';
            statusBadgeColor = '#10B981';
            isDisabled = true;
          } else if (isRejected) {
            statusBadgeText = 'Rejected';
            statusBadgeBg = 'rgba(239, 68, 68, 0.15)';
            statusBadgeColor = '#EF4444';
            isDisabled = false;
          }

          return (
            <TouchableOpacity
              style={[styles.prizeGroupCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
              onPress={() => !isDisabled && handleQuestPress(item)}
              disabled={isDisabled}
              activeOpacity={0.85}>
              
              {/* Left Column: Icon Container matching Rewards style */}
              <View style={[styles.leftLogoColumn, { borderRightColor: colors.border }]}>
                <View style={[styles.prizeLogoFallback, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                  <Ionicons
                    name={isApproved ? 'checkmark-circle' : isPending ? 'time' : 'compass'}
                    size={26}
                    color={isApproved ? '#10B981' : isPending ? '#F59E0B' : '#F59E0B'}
                  />
                </View>
              </View>

              {/* Right Column: Title, Subtitle, Status & Points Badge */}
              <View style={styles.rightInfoColumn}>
                <View style={styles.titleBadgeHeader}>
                  <Text style={[styles.prizeTitle, { color: colors.text }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  
                  <View style={[styles.timerBadge, { backgroundColor: statusBadgeBg }]}>
                    <Text style={[styles.timerBadgeText, { color: statusBadgeColor }]}>
                      {statusBadgeText}
                    </Text>
                  </View>
                </View>

                {/* Description hidden in list preview as requested; shown inside bottom drawer */}

                {isRejected && latestSub?.reviewer_note ? (
                  <View style={styles.rejectionBox}>
                    <Text style={styles.rejectionText} numberOfLines={1}>
                      Reason: {latestSub.reviewer_note}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.bottomPointsRow}>
                  <View style={styles.ptsPill}>
                    <Ionicons name="sparkles" size={12} color="#F59E0B" />
                    <Text style={styles.ptsPillText}>+{item.points_reward} Points</Text>
                  </View>

                  <View style={styles.lockStatusContainer}>
                    <Ionicons
                      name={isApproved ? 'checkmark-circle' : isPending ? 'time-outline' : 'chevron-forward'}
                      size={18}
                      color={isApproved ? colors.primary : colors.textMuted}
                    />
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
      </WebPullToRefresh>

      {/* Proof Submission & Instant Claim Modal Drawer */}
      <BottomSheetDrawer
        visible={!!selectedQuest}
        onClose={() => setSelectedQuest(null)}>
        {/* Top Category Row & Close */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted }}>
            {selectedQuest?.claim_type === 'auto' ? 'Instant Claim' : 'Proof Required'}
          </Text>
          <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setSelectedQuest(null)}>
            <Ionicons name="close" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Title */}
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 6, letterSpacing: -0.3 }}>
          {selectedQuest?.title}
        </Text>

        {/* Description */}
        {selectedQuest?.description ? (
          <Text style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 12, lineHeight: 20 }}>
            {selectedQuest.description}
          </Text>
        ) : null}

        {/* Expire Pill Badge */}
        <View style={{ flexDirection: 'row', marginBottom: 18 }}>
          <View style={{ backgroundColor: colors.inputBackground, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>
              {selectedQuest?.expires_at
                ? `Expire on ${new Date(selectedQuest.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
                : 'No Expiry Date'}
            </Text>
          </View>
        </View>

        {selectedQuest?.claim_type === 'auto' ? (
          <>
            <View style={{ backgroundColor: 'rgba(16, 185, 129, 0.12)', borderColor: 'rgba(16, 185, 129, 0.3)', borderWidth: 1, padding: 16, borderRadius: 10, marginBottom: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <Ionicons name="flash" size={18} color={colors.primary} />
                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.primary }}>Instant Claim Quest</Text>
              </View>
              <Text style={{ fontSize: 13, color: colors.text, lineHeight: 18 }}>
                This is an instant verification quest. Points will be added to your account balance immediately upon claiming!
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.modalSubmitBtn, { backgroundColor: colors.primary }]}
              onPress={handleSubmitProof}
              disabled={submitting}
              activeOpacity={0.85}>
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.modalSubmitText}>Claim Quest Instantly ⚡</Text>
              )}
            </TouchableOpacity>
          </>
        ) : submissionsMap[selectedQuest?.id || '']?.status === 'pending' ? (
          <>
            <View style={{ backgroundColor: 'rgba(245, 158, 11, 0.12)', borderColor: 'rgba(245, 158, 11, 0.35)', borderWidth: 1, padding: 14, borderRadius: 10, marginBottom: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Ionicons name="time" size={18} color="#F59E0B" />
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#F59E0B' }}>Pending Review by Leader</Text>
              </View>
              <Text style={{ fontSize: 13, color: colors.text, lineHeight: 18 }}>
                Your submission is currently under review by a leader. Please wait while your proof is verified!
              </Text>
            </View>

            {proofImageUrl ? (
              <>
                <Text style={[styles.inputLabel, { color: colors.textMuted, marginTop: 4, textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, fontWeight: '700' }]}>
                  Submitted Attachment
                </Text>
                <TouchableOpacity
                  style={{ height: 110, width: '100%', marginBottom: 16, position: 'relative', borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}
                  onPress={() => setFullscreenImageUri(proofImageUrl)}
                  activeOpacity={0.9}>
                  <Image source={{ uri: proofImageUrl }} style={{ width: '100%', height: 110, resizeMode: 'cover' }} />
                  <View style={{ position: 'absolute', bottom: 8, left: 10, backgroundColor: 'rgba(15, 23, 42, 0.75)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="expand" size={12} color="#FFFFFF" />
                    <Text style={{ fontSize: 11, color: '#FFFFFF', fontWeight: '600' }}>Tap to view fullscreen & zoom</Text>
                  </View>
                </TouchableOpacity>
              </>
            ) : null}

            {proofText ? (
              <>
                <Text style={[styles.inputLabel, { color: colors.textMuted, textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, fontWeight: '700' }]}>
                  Submitted Description
                </Text>
                <View style={{ backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1, padding: 14, borderRadius: 10, marginBottom: 20 }}>
                  <Text style={{ fontSize: 14, color: colors.text, lineHeight: 20 }}>{proofText}</Text>
                </View>
              </>
            ) : null}

            <TouchableOpacity
              style={[styles.modalSubmitBtn, { backgroundColor: '#F59E0B', opacity: 0.95 }]}
              onPress={() => setSelectedQuest(null)}
              activeOpacity={0.85}>
              <Text style={styles.modalSubmitText}>Submission Pending Review ⏳</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            {(submissionsMap[selectedQuest?.id || '']?.status === 'rejected' || submissionsMap[selectedQuest?.id || '']?.status === 'denied') && (
              <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', borderColor: 'rgba(239, 68, 68, 0.3)', borderWidth: 1, padding: 14, borderRadius: 10, marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Ionicons name="alert-circle" size={18} color="#EF4444" />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#EF4444' }}>Previous Submission Rejected</Text>
                </View>
                <Text style={{ fontSize: 13, color: colors.text, lineHeight: 18 }}>
                  {submissionsMap[selectedQuest?.id || '']?.reviewer_note ? `Reason: "${submissionsMap[selectedQuest?.id || '']?.reviewer_note}"` : 'Please check your proof details and submit again for leader review.'}
                </Text>
              </View>
            )}

            {/* 1. Attachment */}
            <Text style={[styles.inputLabel, { color: colors.textMuted, marginTop: 4, textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, fontWeight: '700' }]}>
              Attachment (Optional)
            </Text>
            {proofImageUrl ? (
              <TouchableOpacity
                style={{ height: 110, width: '100%', marginBottom: 16, position: 'relative', borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}
                onPress={() => setFullscreenImageUri(proofImageUrl)}
                activeOpacity={0.9}>
                <Image source={{ uri: proofImageUrl }} style={{ width: '100%', height: 110, resizeMode: 'cover' }} />
                <View style={{ position: 'absolute', bottom: 8, left: 10, backgroundColor: 'rgba(15, 23, 42, 0.75)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="expand" size={12} color="#FFFFFF" />
                  <Text style={{ fontSize: 11, color: '#FFFFFF', fontWeight: '600' }}>Tap to view fullscreen & zoom</Text>
                </View>
                <TouchableOpacity
                  style={{ position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(15, 23, 42, 0.75)', padding: 6, borderRadius: 10 }}
                  onPress={(e) => {
                    e.stopPropagation();
                    setProofImageUrl('');
                  }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Ionicons name="close" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={{
                  height: 110,
                  width: '100%',
                  marginBottom: 16,
                  borderWidth: 1.5,
                  borderStyle: 'dashed',
                  borderColor: colors.border,
                  borderRadius: 10,
                  backgroundColor: colors.inputBackground,
                  justifyContent: 'center',
                  alignItems: 'center',
                  flexDirection: 'row',
                  gap: 12,
                  paddingHorizontal: 16,
                }}
                onPress={handlePickProofImage}
                activeOpacity={0.75}>
                <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: 'rgba(16, 185, 129, 0.12)', justifyContent: 'center', alignItems: 'center' }}>
                  <Ionicons name="images-outline" size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 2 }}>Upload Photo</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>Tap to choose from photo library</Text>
                </View>
                <Ionicons name="add-circle" size={22} color={colors.primary} />
              </TouchableOpacity>
            )}

            {/* 2. Description */}
            <Text style={[styles.inputLabel, { color: colors.textMuted, textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, fontWeight: '700' }]}>
              Description
            </Text>
            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.border,
                  color: colors.text,
                  marginBottom: 16,
                },
              ]}
              placeholder="Describe your completion (e.g., 'Attended Friday Youth Night with Marcus')"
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
                <Text style={styles.modalSubmitText}>
                  {(submissionsMap[selectedQuest?.id || '']?.status === 'rejected' || submissionsMap[selectedQuest?.id || '']?.status === 'denied')
                    ? 'Resubmit Proof for Approval'
                    : 'Submit for Leader Approval'}
                </Text>
              )}
            </TouchableOpacity>
          </>
        )}

        {/* Fullscreen Zoomable Image Preview Modal inside active drawer */}
        <Modal
          visible={!!fullscreenImageUri}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setFullscreenImageUri(null)}>
          <View style={{ flex: 1, backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
            <TouchableOpacity
              style={{ position: 'absolute', top: 50, right: 20, zIndex: 100000, backgroundColor: 'rgba(255, 255, 255, 0.3)', padding: 10, borderRadius: 10 }}
              onPress={() => setFullscreenImageUri(null)}
              hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>
            {fullscreenImageUri ? (
              <ScrollView
                maximumZoomScale={5.0}
                minimumZoomScale={1.0}
                zoomScale={1.0}
                pinchGestureEnabled={true}
                scrollEnabled={true}
                centerContent={true}
                bouncesZoom={true}
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
                style={{ width: Dimensions.get('window').width, height: Dimensions.get('window').height }}
                contentContainerStyle={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Image
                  source={{ uri: fullscreenImageUri }}
                  style={{ width: Dimensions.get('window').width, height: Dimensions.get('window').height * 0.85, resizeMode: 'contain' }}
                />
              </ScrollView>
            ) : null}
          </View>
        </Modal>
      </BottomSheetDrawer>

      {/* Staff Verification Instructions Modal Drawer */}
      <BottomSheetDrawer
        visible={!!selectedStaffQuest}
        onClose={() => setSelectedStaffQuest(null)}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted }}>Staff Verification</Text>
          <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setSelectedStaffQuest(null)}>
            <Ionicons name="close" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 6, letterSpacing: -0.3 }}>
          {selectedStaffQuest?.title}
        </Text>

        {/* Description */}
        {selectedStaffQuest?.description ? (
          <Text style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 12, lineHeight: 20 }}>
            {selectedStaffQuest.description}
          </Text>
        ) : null}

        {/* Expire Pill Badge */}
        <View style={{ flexDirection: 'row', marginBottom: 20 }}>
          <View style={{ backgroundColor: colors.inputBackground, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>
              {selectedStaffQuest?.expires_at
                ? `Expire on ${new Date(selectedStaffQuest.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
                : 'No Expiry Date'}
            </Text>
          </View>
        </View>

        {/* How to get? instructions list */}
        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 16 }}>
          How to get?
        </Text>

        <View style={{ gap: 14, marginBottom: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.inputBackground, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>1</Text>
            </View>
            <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: colors.text, paddingTop: 2 }}>
              Perform the task to any available staff member
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.inputBackground, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>2</Text>
            </View>
            <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: colors.text, paddingTop: 2 }}>
              Show the barcode to the staff member
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.inputBackground, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>3</Text>
            </View>
            <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: colors.text, paddingTop: 2 }}>
              Get +{selectedStaffQuest?.points_reward} points credited instantly upon scanning
            </Text>
          </View>
        </View>

        {/* Barcode Display Card */}
        <View style={{ alignItems: 'center', paddingVertical: 24, paddingHorizontal: 8, backgroundColor: '#FFFFFF', borderRadius: 6, borderWidth: 1, borderColor: colors.border, marginBottom: 12, width: '100%', overflow: 'hidden' }}>
          <Barcode
            value={`QST-${(selectedStaffQuest?.id || '12345').slice(0, 8)}`}
            height={120}
            barWidth={2.5}
            color="#000000"
          />
        </View>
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
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  mainHeaderTitle: {
    fontSize: 28,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: -0.5,
  },
  historyHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  historyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  historyBadge: {
    backgroundColor: '#10B981',
    borderRadius: 6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 2,
  },
  historyBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'Inter_700Bold',
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    gap: 10,
  
    marginBottom: 16,
},
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
    padding: 0,
  },
  categoryList: {
    marginBottom: 8,
  },
  categoryTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    marginRight: 10,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  loaderContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  listContent: {
    paddingBottom: 40,
  },  emptyCard: {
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
    borderRadius: 4,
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
  rejectionBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 8,
  },
  rejectionText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: '600',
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
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  ptsPillText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: '#F59E0B',
  },
  lockStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  drawerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  drawerContent: {
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
    padding: 24,
    paddingBottom: 36,
  },
  drawerHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(148, 163, 184, 0.4)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: 'rgba(148, 163, 184, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalQuestName: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  modalPtsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    marginBottom: 18,
  },
  modalQuestPts: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: '#F59E0B',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 8,
  },
  textArea: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
    fontSize: 14,
    textAlignVertical: 'top',
    height: 100,
    marginBottom: 20,
  },
  modalSubmitBtn: {
    borderRadius: 12,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSubmitText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
});

