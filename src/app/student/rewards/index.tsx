import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Image,
  TextInput,
  Modal,
} from 'react-native';
import { Alert } from '@/utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import { Barcode } from '@/components/ui/barcode';
import { ConfettiOverlay } from '@/components/ui/confetti-overlay';
import { SkeletonRewardCard } from '@/components/ui/skeleton';
import { WebPullToRefresh } from '@/components/ui/web-pull-to-refresh';
import type { Database } from '@/types/database';

type PrizeRow = Database['public']['Tables']['prizes']['Row'];

const CATEGORIES = ['All', 'Vouchers', 'Food & Drink', 'Digital', 'Merch'];

export default function RewardsScreen() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();
  const { showError, showSuccess } = useToast();
  const colors = useTheme();

  const [prizes, setPrizes] = useState<PrizeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [selectedPrize, setSelectedPrize] = useState<PrizeRow | null>(null);
  const [redeemedVoucher, setRedeemedVoucher] = useState<PrizeRow | null>(null);

  const currentPoints = profile?.points_balance ?? 0;

  const fetchPrizes = useCallback(async () => {
    try {
      const now = new Date().toISOString();
      const { data, error } = await (supabase
        .from('prizes') as any)
        .select('*')
        .eq('is_active', true)
        .order('points_required', { ascending: true }) as {
          data: PrizeRow[] | null;
          error: Error | null;
        };

      if (!error && data) {
        const validPrizes = data.filter(
          (p) => !p.expires_at || new Date(p.expires_at).toISOString() > now
        );
        setPrizes(validPrizes);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshProfile(), fetchPrizes()]);
    setRefreshing(false);
  }, [refreshProfile, fetchPrizes]);

  useEffect(() => {
    fetchPrizes();
  }, [fetchPrizes]);

  // Filter prizes by search query and category
  const filteredPrizes = useMemo(() => {
    return prizes.filter((prize) => {
      const matchesSearch =
        prize.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (prize.description && prize.description.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCategory =
        selectedCategory === 'All' ||
        (selectedCategory === 'Vouchers' && prize.title.toLowerCase().includes('voucher')) ||
        (selectedCategory === 'Food & Drink' && (prize.title.toLowerCase().includes('coffee') || prize.title.toLowerCase().includes('drink'))) ||
        (selectedCategory === 'Digital' && (prize.title.toLowerCase().includes('spotify') || prize.title.toLowerCase().includes('amazon') || prize.title.toLowerCase().includes('card'))) ||
        (selectedCategory === 'Merch' && (prize.title.toLowerCase().includes('bestbuy') || prize.title.toLowerCase().includes('shirt') || prize.title.toLowerCase().includes('merch')));

      return matchesSearch && matchesCategory;
    });
  }, [prizes, searchQuery, selectedCategory]);

  async function handleRedeemConfirm() {
    if (!selectedPrize) return;
    if (currentPoints < selectedPrize.points_required) {
      const needed = selectedPrize.points_required - currentPoints;
      showError('Almost there!', `You need ${needed} more points to claim ${selectedPrize.title}. Keep completing quests!`);
      return;
    }

    try {
      setRedeemingId(selectedPrize.id);
      const { error } = await supabase.rpc('rpc_redeem_prize' as any, {
        p_prize_id: selectedPrize.id,
      } as any);

      if (error) throw error;

      await refreshProfile();
      const claimedItem = selectedPrize;
      setSelectedPrize(null);
      setRedeemedVoucher(claimedItem);
      setShowConfetti(true);
      showSuccess('Redemption successful! 🎉', `You redeemed ${claimedItem.title}.`);
    } catch (err: any) {
      showError('Redemption failed', err.message ?? 'Unknown error');
    } finally {
      setRedeemingId(null);
    }
  }

  // Format Expiration Timer
  const getTimeLeftString = (expiresAt: string | null) => {
    if (!expiresAt) return null;
    const diff = new Date(expiresAt).getTime() - new Date().getTime();
    if (diff <= 0) return 'Expired';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    if (days > 0) return `${days}d left`;
    return `${hours}h left`;
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ConfettiOverlay visible={showConfetti} onFinish={() => setShowConfetti(false)} />

      <WebPullToRefresh onRefresh={onRefresh} refreshing={refreshing} tintColor={colors.primary}>
        <FlatList
          data={filteredPrizes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              {/* Header Title & Top-Right History Button */}
              <View style={styles.headerTitleContainer}>
                <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>Rewards</Text>

                <TouchableOpacity
                  style={[styles.historyHeaderBtn, { backgroundColor: colors.inputBackground }]}
                  onPress={() => router.push('/student/rewards/history')}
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
                placeholder="Search rewards..."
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

            {/* Category Filter Tabs (Temporarily Disabled) */}
            {/* <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={CATEGORIES}
              keyExtractor={(cat) => cat}
              style={styles.categoryList}
              renderItem={({ item: cat }) => {
                const isActive = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    style={[
                      styles.categoryTab,
                      {
                        backgroundColor: isActive ? colors.primary : colors.inputBackground,
                        borderColor: isActive ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedCategory(cat)}>
                    <Text
                      style={[
                        styles.categoryText,
                        { color: isActive ? '#FFFFFF' : colors.text },
                      ]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            /> */}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              <SkeletonRewardCard />
              <SkeletonRewardCard />
              <SkeletonRewardCard />
              <SkeletonRewardCard />
            </View>
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="gift" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No rewards available</Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                {searchQuery ? `No rewards matching "${searchQuery}"` : 'Leaders are updating the catalog!'}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const canAfford = currentPoints >= item.points_required;
          const progress = Math.min(1, Math.max(0, currentPoints / item.points_required));
          const percentage = Math.floor(progress * 100);

          const timeLeft = getTimeLeftString(item.expires_at);
          const stockRemaining = item.stock_quantity !== null ? item.stock_quantity - item.current_stock_used : null;
          const isLimitedStock = stockRemaining !== null && stockRemaining <= 5;

          return (
            <TouchableOpacity
              style={[styles.prizeGroupCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
              onPress={() => setSelectedPrize(item)}
              activeOpacity={0.85}>
              
              {/* Left Column: Brand Logo / Icon Container */}
              <View style={[styles.leftLogoColumn, { borderRightColor: colors.border }]}>
                {item.image_url ? (
                  <Image source={{ uri: item.image_url }} style={styles.prizeLogoImage} />
                ) : (
                  <View style={[styles.prizeLogoFallback, { backgroundColor: colors.inputBackground }]}>
                    <Ionicons name="gift" size={26} color={colors.text} />
                  </View>
                )}
              </View>

              {/* Right Column: Title, Progress Bar, Points & Lock Status */}
              <View style={styles.rightInfoColumn}>
                {/* Title & Optional Badges */}
                <View style={styles.titleBadgeHeader}>
                  <Text style={[styles.prizeTitle, { color: colors.text }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  
                  {/* Timer & Stock Badges */}
                  <View style={styles.badgeCluster}>
                    {timeLeft ? (
                      <View style={styles.timerBadge}>
                        <Ionicons name="time" size={10} color="#F59E0B" />
                        <Text style={styles.timerBadgeText}>{timeLeft}</Text>
                      </View>
                    ) : null}
                    {isLimitedStock ? (
                      <View style={styles.stockBadge}>
                        <Text style={styles.stockBadgeText}>{stockRemaining} left</Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* Progress Bar */}
                <View style={[styles.trackBackground, { backgroundColor: colors.inputBackground }]}>
                  <View
                    style={[
                      styles.trackFill,
                      {
                        width: `${percentage}%`,
                        backgroundColor: canAfford ? colors.primary : '#F59E0B',
                      },
                    ]}
                  />
                </View>

                {/* Bottom Row: Required Points & Lock / Unlock Status */}
                <View style={styles.bottomPointsRow}>
                  <Text style={[styles.pointsRequiredText, { color: colors.textMuted }]}>
                    {item.points_required.toLocaleString()} Points
                  </Text>
                  
                  <Ionicons
                    name={canAfford ? 'lock-open' : 'lock-closed'}
                    size={16}
                    color={canAfford ? colors.primary : colors.textMuted}
                  />
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
      </WebPullToRefresh>

      {/* Prize Details & Redemption Bottom Sheet Drawer */}
      <Modal visible={!!selectedPrize} transparent animationType="slide" onRequestClose={() => setSelectedPrize(null)}>
        <Pressable style={styles.drawerOverlay} onPress={() => setSelectedPrize(null)}>
          <Pressable
            style={[styles.bottomSheetDrawerCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}>
            
            {/* Top Drag Handle Pill */}
            <View style={[styles.dragHandlePill, { backgroundColor: colors.border }]} />

            {/* Close Button */}
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setSelectedPrize(null)}>
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>

            {/* Top Brand Logo Banner */}
            <View style={styles.modalLogoHeader}>
              {selectedPrize?.image_url ? (
                <Image source={{ uri: selectedPrize.image_url }} style={styles.modalBrandLogo} />
              ) : (
                <View style={[styles.modalLogoFallback, { backgroundColor: colors.inputBackground }]}>
                  <Ionicons name="gift" size={38} color={colors.text} />
                </View>
              )}
            </View>

            <View style={[styles.modalDivider, { backgroundColor: colors.border }]} />

            {/* Drawer Body */}
            <View style={styles.modalBody}>
              <Text style={[styles.modalPrizeTitle, { color: colors.text }]}>
                {selectedPrize?.title}
              </Text>

              {/* Progress Line */}
              <View style={[styles.modalProgressTrack, { backgroundColor: colors.inputBackground }]}>
                <View
                  style={[
                    styles.modalProgressFill,
                    {
                      width: `${Math.min(100, Math.floor((currentPoints / (selectedPrize?.points_required || 1)) * 100))}%`,
                      backgroundColor: currentPoints >= (selectedPrize?.points_required || 0) ? colors.primary : '#F59E0B',
                    },
                  ]}
                />
              </View>

              {/* Points & Lock Icon Row */}
              <View style={styles.modalPointsLockRow}>
                <Text style={[styles.modalPointsText, { color: colors.textMuted }]}>
                  {selectedPrize?.points_required.toLocaleString()} Points
                </Text>
                <Ionicons
                  name={currentPoints >= (selectedPrize?.points_required || 0) ? 'lock-open' : 'lock-closed'}
                  size={16}
                  color={currentPoints >= (selectedPrize?.points_required || 0) ? colors.primary : colors.textMuted}
                />
              </View>

              {/* Description */}
              {selectedPrize?.description ? (
                <Text style={[styles.modalDescText, { color: colors.textMuted }]}>
                  {selectedPrize.description}
                </Text>
              ) : null}

              {/* Main Action Button */}
              {selectedPrize ? (() => {
                const canAfford = currentPoints >= selectedPrize.points_required;
                const needed = selectedPrize.points_required - currentPoints;
                return (
                  <TouchableOpacity
                    style={[
                      styles.modalRedeemBtn,
                      {
                        backgroundColor: canAfford ? colors.primary : colors.inputBackground,
                        opacity: canAfford ? 1 : 0.7,
                      },
                    ]}
                    onPress={handleRedeemConfirm}
                    disabled={!canAfford || !!redeemingId}
                    activeOpacity={0.85}>
                    {redeemingId ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={[styles.modalRedeemBtnText, { color: canAfford ? '#FFFFFF' : colors.textMuted }]}>
                        {canAfford
                          ? `Redeem for ${selectedPrize.points_required.toLocaleString()} Points`
                          : `Need ${needed.toLocaleString()} More Points`}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })() : null}

              {/* Available Points Footer */}
              <Text style={[styles.modalAvailablePtsFooter, { color: colors.textMuted }]}>
                Available Points: {currentPoints.toLocaleString()}
              </Text>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* REDEEMED VOUCHER PASS DRAWER (MATCHING USER REFERENCE DESIGN) */}
      <Modal visible={!!redeemedVoucher} transparent animationType="slide" onRequestClose={() => setRedeemedVoucher(null)}>
        <Pressable style={styles.drawerOverlay} onPress={() => setRedeemedVoucher(null)}>
          <Pressable
            style={[styles.bottomSheetDrawerCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}>
            
            <View style={[styles.dragHandlePill, { backgroundColor: colors.border }]} />

            {/* Top Brand Logo Banner */}
            <View style={styles.modalLogoHeader}>
              {redeemedVoucher?.image_url ? (
                <Image source={{ uri: redeemedVoucher.image_url }} style={styles.modalBrandLogo} />
              ) : (
                <View style={[styles.modalLogoFallback, { backgroundColor: colors.inputBackground }]}>
                  <Ionicons name="gift" size={38} color={colors.text} />
                </View>
              )}
            </View>

            <View style={[styles.modalDivider, { backgroundColor: colors.border }]} />

            {/* Voucher Header & Title */}
            <View style={styles.voucherContentBody}>
              <Text style={[styles.voucherTagText, { color: colors.textMuted }]}>Voucher Pass</Text>
              <Text style={[styles.voucherTitleText, { color: colors.text }]}>
                {redeemedVoucher?.title}
              </Text>

              {/* Scannable Barcode Pass */}
              <View style={[styles.barcodeBox, { backgroundColor: '#FFFFFF', borderColor: colors.border }]}>
                <Barcode value={`VOUCHER-${redeemedVoucher?.id.slice(0, 8).toUpperCase()}`} barWidth={1.8} height={50} />
                <Text style={styles.barcodeText}>VOUCHER-{redeemedVoucher?.id.slice(0, 8).toUpperCase()}</Text>
              </View>

              {/* Instructions Section */}
              <Text style={[styles.howToGetHeader, { color: colors.text }]}>How to claim?</Text>
              
              <View style={styles.instructionStepRow}>
                <View style={[styles.stepNumberBadge, { backgroundColor: colors.inputBackground }]}>
                  <Text style={[styles.stepNumberText, { color: colors.text }]}>1</Text>
                </View>
                <Text style={[styles.instructionStepText, { color: colors.text }]}>
                  Show this digital voucher pass or barcode to staff.
                </Text>
              </View>

              <View style={styles.instructionStepRow}>
                <View style={[styles.stepNumberBadge, { backgroundColor: colors.inputBackground }]}>
                  <Text style={[styles.stepNumberText, { color: colors.text }]}>2</Text>
                </View>
                <Text style={[styles.instructionStepText, { color: colors.text }]}>
                  Staff scans or enters the voucher code for instant verification.
                </Text>
              </View>

              <View style={styles.instructionStepRow}>
                <View style={[styles.stepNumberBadge, { backgroundColor: colors.inputBackground }]}>
                  <Text style={[styles.stepNumberText, { color: colors.text }]}>3</Text>
                </View>
                <Text style={[styles.instructionStepText, { color: colors.text }]}>
                  Receive your reward directly on the spot!
                </Text>
              </View>

              {/* Action Buttons */}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 24 }}>
                <TouchableOpacity
                  style={[styles.modalRedeemBtn, { flex: 1, backgroundColor: colors.inputBackground, borderWidth: 1, borderColor: colors.border }]}
                  onPress={() => {
                    setRedeemedVoucher(null);
                    router.push('/student/rewards/history');
                  }}
                  activeOpacity={0.85}>
                  <Text style={[styles.modalRedeemBtnText, { color: colors.text }]}>View in History</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalRedeemBtn, { flex: 1, backgroundColor: colors.primary }]}
                  onPress={() => setRedeemedVoucher(null)}
                  activeOpacity={0.85}>
                  <Text style={styles.modalRedeemBtnText}>Done</Text>
                </TouchableOpacity>
              </View>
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
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },
  headerBlock: {
    marginBottom: 16,
  },
  headerTitleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  mainHeaderTitle: {
    fontSize: 28,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
    letterSpacing: -0.5,
  },
  historyHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 15,
  },
  historyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    marginBottom: 16,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
    padding: 0,
  },
  categoryList: {
    marginBottom: 4,
  },
  categoryTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 7,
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
  emptyCard: {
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
  prizeLogoImage: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  prizeLogoFallback: {
    width: 54,
    height: 54,
    borderRadius: 27,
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
    marginBottom: 8,
  },
  prizeTitle: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    flex: 1,
    marginRight: 6,
  },
  badgeCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  timerBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: '#F59E0B',
  },
  stockBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  stockBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: '#EF4444',
  },
  trackBackground: {
    height: 6,
    borderRadius: 2,
    overflow: 'hidden',
    marginVertical: 6,
  },
  trackFill: {
    height: '100%',
    borderRadius: 2,
  },
  bottomPointsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  pointsRequiredText: {
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
  },
  drawerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  bottomSheetDrawerCard: {
    width: '100%',
    borderTopLeftRadius: 27,
    borderTopRightRadius: 27,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
    position: 'relative',
    paddingTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  dragHandlePill: {
    width: 42,
    height: 5,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalCloseBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    zIndex: 10,
    padding: 6,
  },
  modalLogoHeader: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
  },
  modalBrandLogo: {
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  modalLogoFallback: {
    width: 84,
    height: 84,
    borderRadius: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalDivider: {
    height: 1,
    opacity: 0.6,
  },
  modalBody: {
    padding: 24,
  },
  modalPrizeTitle: {
    fontSize: 22,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
    marginBottom: 14,
  },
  modalProgressTrack: {
    height: 6,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 10,
  },
  modalProgressFill: {
    height: '100%',
    borderRadius: 2,
  },
  modalPointsLockRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalPointsText: {
    fontSize: 15,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  modalDescText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    lineHeight: 20,
    marginBottom: 20,
  },
  modalRedeemBtn: {
    height: 52,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalRedeemBtnText: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  modalAvailablePtsFooter: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
  },
  voucherContentBody: {
    padding: 24,
  },
  voucherTagText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 4,
  },
  voucherTitleText: {
    fontSize: 22,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
    marginBottom: 18,
  },
  howToGetHeader: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: 'Inter_700Bold',
    marginBottom: 14,
  },
  instructionStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  stepNumberBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNumberText: {
    fontSize: 14,
    fontWeight: '800',
    fontFamily: 'Inter_700Bold',
  },
  instructionStepText: {
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
    flex: 1,
  },
  barcodeBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    marginVertical: 16,
  },
  barcodeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#000000',
    letterSpacing: 1.5,
    marginTop: 8,
  },
});
