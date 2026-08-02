import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import { ConfettiOverlay } from '@/components/ui/confetti-overlay';
import type { Database } from '@/types/database';

type PrizeRow = Database['public']['Tables']['prizes']['Row'];

export default function PrizesScreen() {
  const { profile, refreshProfile } = useAuth();
  const colors = useTheme();
  const styles = makeStyles(colors);

  const [prizes, setPrizes] = useState<PrizeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  const currentPoints = profile?.points_balance ?? 0;

  const fetchPrizes = useCallback(async () => {
    try {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('prizes')
        .select('*')
        .eq('is_active', true)
        .order('points_required', { ascending: true });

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

  async function handleRedeem(prize: PrizeRow) {
    if (currentPoints < prize.points_required) {
      const needed = prize.points_required - currentPoints;
      Alert.alert(
        'Almost there! 💪',
        `You need ${needed} more points to claim ${prize.title}. Keep completing quests!`
      );
      return;
    }

    Alert.alert(
      'Confirm Redemption 🎁',
      `Redeem "${prize.title}" for ${prize.points_required} points?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Redeem Now!',
          onPress: async () => {
            try {
              setRedeemingId(prize.id);
              const { data, error } = await supabase.rpc('rpc_redeem_prize' as any, {
                p_prize_id: prize.id,
              } as any);

              if (error) throw error;

              await refreshProfile();
              setShowConfetti(true);
            } catch (err: any) {
              Alert.alert('Redemption failed', err.message ?? 'Unknown error');
            } finally {
              setRedeemingId(null);
            }
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ConfettiOverlay
        visible={showConfetti}
        onFinish={() => setShowConfetti(false)}
      />

      <View style={styles.headerContainer}>
        <Text style={styles.headerTitle}>Prize Wall 🏆</Text>
        <View style={styles.balanceBar}>
          <Text style={styles.balanceLabel}>Your Balance:</Text>
          <Text style={styles.balancePts}>{currentPoints} pts</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={colors.primaryLight} />
        </View>
      ) : (
        <FlatList
          data={prizes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primaryLight}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Ionicons name="gift-outline" size={40} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No prizes available</Text>
              <Text style={styles.emptySub}>Leaders are updating the rewards catalog!</Text>
            </View>
          }
          renderItem={({ item }) => {
            const canAfford = currentPoints >= item.points_required;
            const progress = Math.min(
              1,
              Math.max(0, currentPoints / item.points_required)
            );
            const percentage = Math.floor(progress * 100);

            return (
              <View
                style={[
                  styles.prizeCard,
                  !canAfford && styles.prizeCardLocked,
                ]}>
                {item.image_url ? (
                  <Image source={{ uri: item.image_url }} style={styles.prizeImage} />
                ) : (
                  <View style={styles.prizePlaceholderIcon}>
                    <Ionicons
                      name="gift"
                      size={36}
                      color={canAfford ? colors.primaryLight : colors.textMuted}
                    />
                  </View>
                )}

                <View style={styles.prizeInfo}>
                  <View style={styles.titleRow}>
                    <Text style={styles.prizeTitle}>{item.title}</Text>
                    <View style={styles.costBadge}>
                      <Text style={styles.costText}>{item.points_required} pts</Text>
                    </View>
                  </View>

                  {item.description ? (
                    <Text style={styles.prizeDesc}>{item.description}</Text>
                  ) : null}

                  {/* Progress Bar */}
                  <View style={styles.progressSection}>
                    <View style={styles.progressTextRow}>
                      <Text style={styles.progressLabel}>
                        {canAfford
                          ? 'Unlocked! Ready to claim 🎉'
                          : `${percentage}% of the way there`}
                      </Text>
                      <Text style={styles.progressFraction}>
                        {Math.min(currentPoints, item.points_required)}/{item.points_required}
                      </Text>
                    </View>

                    <View style={styles.trackBackground}>
                      <View
                        style={[
                          styles.trackFill,
                          { width: `${percentage}%` },
                          canAfford && styles.trackFillUnlocked,
                        ]}
                      />
                    </View>
                  </View>

                  {/* Redeem Button */}
                  <TouchableOpacity
                    style={[
                      styles.redeemButton,
                      !canAfford && styles.redeemButtonDisabled,
                    ]}
                    onPress={() => handleRedeem(item)}
                    disabled={redeemingId === item.id}
                    activeOpacity={0.8}>
                    {redeemingId === item.id ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons
                          name={canAfford ? 'sparkles' : 'lock-closed'}
                          size={16}
                          color="#FFFFFF"
                        />
                        <Text style={styles.redeemButtonText}>
                          {canAfford ? 'Redeem Reward' : 'Locked'}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    headerContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 16,
    },
    headerTitle: {
      fontSize: 26,
      fontWeight: '800',
      color: colors.text,
    },
    balanceBar: {
      backgroundColor: 'rgba(99, 102, 241, 0.15)',
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    balanceLabel: {
      fontSize: 12,
      color: colors.textMuted,
    },
    balancePts: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.primaryLight,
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
    prizeCard: {
      backgroundColor: colors.cardBackground,
      borderRadius: 24,
      padding: 18,
      marginBottom: 16,
      borderWidth: 1.2,
      borderColor: colors.border,
    },
    prizeCardLocked: {
      opacity: 0.85,
    },
    prizeImage: {
      width: '100%',
      height: 140,
      borderRadius: 16,
      marginBottom: 14,
    },
    prizePlaceholderIcon: {
      width: '100%',
      height: 100,
      borderRadius: 16,
      backgroundColor: 'rgba(255, 255, 255, 0.04)',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 14,
    },
    prizeInfo: {},
    titleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    prizeTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      flex: 1,
      marginRight: 8,
    },
    costBadge: {
      backgroundColor: 'rgba(245, 158, 11, 0.15)',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 14,
    },
    costText: {
      color: '#F59E0B',
      fontSize: 13,
      fontWeight: '800',
    },
    prizeDesc: {
      fontSize: 13,
      color: colors.textMuted,
      lineHeight: 18,
      marginBottom: 14,
    },
    progressSection: {
      marginBottom: 16,
    },
    progressTextRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    progressLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    progressFraction: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primaryLight,
    },
    trackBackground: {
      height: 8,
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      borderRadius: 4,
      overflow: 'hidden',
    },
    trackFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: 4,
    },
    trackFillUnlocked: {
      backgroundColor: '#10B981',
    },
    redeemButton: {
      flexDirection: 'row',
      backgroundColor: '#10B981',
      borderRadius: 18,
      height: 48,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
    },
    redeemButtonDisabled: {
      backgroundColor: colors.borderLight,
    },
    redeemButtonText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },
    emptyCard: {
      backgroundColor: colors.cardBackground,
      borderRadius: 20,
      padding: 40,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 20,
    },
    emptyTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
      marginTop: 12,
    },
    emptySub: {
      fontSize: 13,
      color: colors.textMuted,
      marginTop: 4,
    },
  });
}
