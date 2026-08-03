import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Switch,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database } from '@/types/database';

import { useRouter } from 'expo-router';

type PrizeRow = Database['public']['Tables']['prizes']['Row'];

export default function AdminPrizesManager() {
  const router = useRouter();
  const { profile, signOut } = useAuth();
  const colors = useTheme();

  const [prizes, setPrizes] = useState<PrizeRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal Form State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPrize, setEditingPrize] = useState<PrizeRow | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [pointsRequired, setPointsRequired] = useState('100');
  const [stockQuantity, setStockQuantity] = useState('');
  const [maxClaimsPerUser, setMaxClaimsPerUser] = useState('');
  const [doesExpire, setDoesExpire] = useState(false);
  const [expiryDays, setExpiryDays] = useState('30');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchPrizes = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('prizes')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setPrizes(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPrizes();
  }, [fetchPrizes]);

  function openCreateModal() {
    setEditingPrize(null);
    setTitle('');
    setDescription('');
    setImageUrl('');
    setPointsRequired('100');
    setStockQuantity('');
    setMaxClaimsPerUser('');
    setDoesExpire(false);
    setExpiryDays('30');
    setIsActive(true);
    setModalVisible(true);
  }

  function openEditModal(prize: PrizeRow) {
    setEditingPrize(prize);
    setTitle(prize.title);
    setDescription(prize.description ?? '');
    setImageUrl(prize.image_url ?? '');
    setPointsRequired(String(prize.points_required));
    setStockQuantity(prize.stock_quantity !== null ? String(prize.stock_quantity) : '');
    setMaxClaimsPerUser(
      prize.max_claims_per_user !== null ? String(prize.max_claims_per_user) : ''
    );
    setDoesExpire(!!prize.expires_at);
    if (prize.expires_at) {
      const diffTime = new Date(prize.expires_at).getTime() - new Date().getTime();
      const diffDays = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));
      setExpiryDays(String(diffDays));
    } else {
      setExpiryDays('30');
    }
    setIsActive(prize.is_active);
    setModalVisible(true);
  }

  async function handleSavePrize() {
    if (!title.trim()) {
      Alert.alert('Missing field', 'Please enter a prize title.');
      return;
    }

    const pts = parseInt(pointsRequired, 10);
    if (isNaN(pts) || pts <= 0) {
      Alert.alert('Invalid points', 'Points required must be a positive number.');
      return;
    }

    const stock = stockQuantity.trim() ? parseInt(stockQuantity, 10) : null;
    const userLimit = maxClaimsPerUser.trim() ? parseInt(maxClaimsPerUser, 10) : null;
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
      if (editingPrize) {
        // Update
        const { error } = await (supabase as any)
          .from('prizes')
          .update({
            title: title.trim(),
            description: description.trim() || null,
            image_url: imageUrl.trim() || null,
            points_required: pts,
            stock_quantity: stock,
            max_claims_per_user: userLimit,
            expires_at: expiresAt,
            is_active: isActive,
          })
          .eq('id', editingPrize.id);

        if (error) throw error;
      } else {
        // Insert
        if (!profile?.id) return;
        const { error } = await (supabase as any).from('prizes').insert({
          title: title.trim(),
          description: description.trim() || null,
          image_url: imageUrl.trim() || null,
          points_required: pts,
          stock_quantity: stock,
          max_claims_per_user: userLimit,
          expires_at: expiresAt,
          is_active: isActive,
          created_by: profile.id,
        });

        if (error) throw error;
      }

      setModalVisible(false);
      fetchPrizes();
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
          <Text style={[styles.headerTitle, { color: colors.text }]}>Rewards Catalog</Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[styles.createBtn, { backgroundColor: '#8B5CF6' }]}
            onPress={() => router.push('/admin/redemptions')}>
            <Ionicons name="receipt-outline" size={18} color="#FFFFFF" />
            <Text style={styles.createBtnText}>Claims Log</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.createBtn} onPress={openCreateModal}>
            <Ionicons name="add" size={20} color="#FFFFFF" />
            <Text style={styles.createBtnText}>New Reward</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.signOutBtn} onPress={signOut}>
            <Ionicons name="log-out-outline" size={20} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#EF4444" />
        </View>
      ) : (
        <FlatList
          data={prizes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="gift-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No rewards created yet</Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Tap 'New Reward' above to build your rewards catalog!
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.prizeCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
              onPress={() => openEditModal(item)}
              activeOpacity={0.8}>
              <View style={styles.prizeTopRow}>
                <Text style={[styles.prizeTitle, { color: colors.text }]}>{item.title}</Text>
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

              <Text style={[styles.prizeDesc, { color: colors.textMuted }]}>
                {item.description || 'No description provided.'}
              </Text>

              <View style={styles.metaRow}>
                <View style={styles.metaBadge}>
                  <Ionicons name="sparkles" size={14} color="#F59E0B" />
                  <Text style={styles.metaText}>{item.points_required} pts</Text>
                </View>

                <View style={styles.metaBadge}>
                  <Ionicons name="cube-outline" size={14} color={colors.textMuted} />
                  <Text style={[styles.metaText, { color: colors.textMuted }]}>
                    Stock: {item.stock_quantity !== null ? `${item.current_stock_used}/${item.stock_quantity}` : 'Unlimited'}
                  </Text>
                </View>

                <View style={styles.metaBadge}>
                  <Ionicons name="person-outline" size={14} color={colors.textMuted} />
                  <Text style={[styles.metaText, { color: colors.textMuted }]}>
                    Limit: {item.max_claims_per_user ? `${item.max_claims_per_user}/user` : 'None'}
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
                  {editingPrize ? 'Edit Reward' : 'Create New Reward'}
                </Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Ionicons name="close-circle" size={26} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.label, { color: colors.textMuted }]}>Reward Title *</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="e.g. Starbucks $10 Gift Card"
                placeholderTextColor={colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />

              <Text style={[styles.label, { color: colors.textMuted }]}>Description</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="Details or redemption instructions..."
                placeholderTextColor={colors.textMuted}
                value={description}
                onChangeText={setDescription}
              />

              <Text style={[styles.label, { color: colors.textMuted }]}>Image URL (Optional)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="https://images.unsplash.com/..."
                placeholderTextColor={colors.textMuted}
                value={imageUrl}
                onChangeText={setImageUrl}
              />

              <View style={styles.rowTwo}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Points Required *</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                    placeholder="100"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    value={pointsRequired}
                    onChangeText={setPointsRequired}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Stock Quantity</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                    placeholder="Leave blank = Unlimited"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    value={stockQuantity}
                    onChangeText={setStockQuantity}
                  />
                </View>
              </View>

              <Text style={[styles.label, { color: colors.textMuted }]}>Max Claims Per Member</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="Leave blank = Unlimited claims Per Member"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={maxClaimsPerUser}
                onChangeText={setMaxClaimsPerUser}
              />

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
                <Text style={[styles.switchLabel, { color: colors.text }]}>Publish (Active in Rewards Shop)</Text>
                <Switch value={isActive} onValueChange={setIsActive} trackColor={{ false: '#374151', true: '#EF4444' }} />
              </View>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSavePrize}
                disabled={submitting}
                activeOpacity={0.85}>
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {editingPrize ? 'Update Reward' : 'Save & Publish Reward'}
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  signOutBtn: {
    padding: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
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
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
  },
  prizeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  prizeTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  prizeDesc: {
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
  emptySub: {
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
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
