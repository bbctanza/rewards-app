import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database } from '@/types/database';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];

const PRESET_POINTS = [10, 25, 50, 100, 250];

export default function GivePoints() {
  const colors = useTheme();

  const [searchQuery, setSearchQuery] = useState('');
  const [students, setStudents] = useState<ProfileRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedMember, setselectedMember] = useState<ProfileRow | null>(null);

  const [points, setPoints] = useState('50');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const searchMembers = useCallback(async (query: string) => {
    try {
      setSearching(true);
      let builder = supabase.from('profiles').select('*').eq('role', 'user');

      if (query.trim()) {
        builder = builder.ilike('display_name', `%${query.trim()}%`);
      }

      const { data, error } = await builder.limit(10);
      if (!error && data) {
        setStudents(data);
      }
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    searchMembers(searchQuery);
  }, [searchQuery, searchMembers]);

  async function handleGrantPoints() {
    if (!selectedMember) {
      Alert.alert('Select a student', 'Please select a student to award points to.');
      return;
    }

    const numericPoints = parseInt(points, 10);
    if (isNaN(numericPoints) || numericPoints <= 0) {
      Alert.alert('Invalid points', 'Please enter a valid positive number of points.');
      return;
    }

    if (!reason.trim()) {
      Alert.alert(
        'Reason Required 📋',
        'Staff must provide a clear reason for manual point grants for audit logging.'
      );
      return;
    }

    try {
      setSubmitting(true);
      const { data, error } = await supabase.rpc('rpc_staff_grant_points' as any, {
        p_recipient_id: selectedMember.id,
        p_points: numericPoints,
        p_reason: reason.trim(),
      } as any);

      if (error) throw error;

      Alert.alert(
        'Points Granted! ⚡',
        `Successfully awarded +${numericPoints} points to ${selectedMember.display_name}.`,
        [
          {
            text: 'Great!',
            onPress: () => {
              setReason('');
              setselectedMember(null);
              searchMembers(searchQuery);
            },
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Point grant failed', err.message ?? 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        
        {/* Header */}
        <View style={styles.headerContainer}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Give Points ⚡</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
            Manual point override with immutable staff audit logging
          </Text>
        </View>

        {/* Step 1: Search & Select Member */}
        <Text style={[styles.stepLabel, { color: colors.text }]}>1. Select Member:</Text>
        <View style={[styles.searchWrapper, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search student by name..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {selectedMember ? (
          <View style={styles.selectedCard}>
            <View style={styles.selectedLeft}>
              <Ionicons name="checkmark-circle" size={24} color="#10B981" />
              <View>
                <Text style={styles.selectedName}>{selectedMember.display_name}</Text>
                <Text style={styles.selectedPts}>Current balance: {selectedMember.points_balance} pts</Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => setselectedMember(null)}>
              <Text style={styles.changeBtn}>Change</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.studentsListContainer}>
            {searching ? (
              <ActivityIndicator size="small" color="#F59E0B" style={{ marginVertical: 12 }} />
            ) : students.length === 0 ? (
              <Text style={[styles.noMembersText, { color: colors.textMuted }]}>
                No matching students found.
              </Text>
            ) : (
              students.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.studentRow, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
                  onPress={() => setselectedMember(item)}>
                  <View style={styles.avatarMini}>
                    <Text style={styles.avatarInitial}>{item.display_name[0].toUpperCase()}</Text>
                  </View>
                  <View style={styles.studentInfo}>
                    <Text style={[styles.studentName, { color: colors.text }]}>{item.display_name}</Text>
                    <Text style={[styles.studentBalance, { color: colors.textMuted }]}>
                      {item.points_balance} pts balance
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {/* Step 2: Points Amount */}
        <Text style={[styles.stepLabel, { color: colors.text }]}>2. Select Points Amount:</Text>
        <View style={styles.presetRow}>
          {PRESET_POINTS.map((amt) => {
            const isSelected = points === String(amt);
            return (
              <TouchableOpacity
                key={amt}
                style={[
                  styles.presetChip,
                  { backgroundColor: colors.cardBackground, borderColor: colors.border },
                  isSelected && styles.presetChipSelected,
                ]}
                onPress={() => setPoints(String(amt))}>
                <Text style={[styles.presetText, { color: colors.textMuted }, isSelected && styles.presetTextSelected]}>
                  +{amt}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TextInput
          style={[styles.customInput, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
          placeholder="Or enter custom points amount..."
          placeholderTextColor={colors.textMuted}
          keyboardType="numeric"
          value={points}
          onChangeText={setPoints}
        />

        {/* Step 3: Compulsory Audit Reason */}
        <Text style={[styles.stepLabel, { color: colors.text }]}>3. Audit Reason (Required):</Text>
        <TextInput
          style={[styles.reasonInput, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
          placeholder="Why are these points being granted? (e.g., 'Assisted setting up worship equipment')"
          placeholderTextColor={colors.textMuted}
          multiline
          numberOfLines={3}
          value={reason}
          onChangeText={setReason}
        />

        {/* Submit Button */}
        <TouchableOpacity
          style={styles.grantBtn}
          onPress={handleGrantPoints}
          disabled={submitting}
          activeOpacity={0.85}>
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="flash" size={20} color="#FFFFFF" />
              <Text style={styles.grantBtnText}>Grant Points Now</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },
  headerContainer: {
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 4,
  },
  stepLabel: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 10,
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    height: 52,
    marginBottom: 12,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  studentsListContainer: {
    marginBottom: 12,
  },
  noMembersText: {
    fontSize: 13,
    fontStyle: 'italic',
    textAlign: 'center',
    marginVertical: 8,
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  avatarMini: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#818CF8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 15,
    fontWeight: '700',
  },
  studentBalance: {
    fontSize: 12,
    marginTop: 2,
  },
  selectedCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.2,
    borderColor: '#10B981',
    marginBottom: 16,
  },
  selectedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  selectedName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  selectedPts: {
    fontSize: 12,
    color: '#A7F3D0',
    marginTop: 2,
  },
  changeBtn: {
    color: '#34D399',
    fontWeight: '700',
    fontSize: 13,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  presetChip: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  presetChipSelected: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  presetText: {
    fontSize: 14,
    fontWeight: '700',
  },
  presetTextSelected: {
    color: '#FFFFFF',
  },
  customInput: {
    borderRadius: 16,
    borderWidth: 1,
    height: 50,
    paddingHorizontal: 16,
    fontSize: 14,
    marginBottom: 16,
  },
  reasonInput: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    fontSize: 14,
    textAlignVertical: 'top',
    height: 90,
    marginBottom: 24,
  },
  grantBtn: {
    flexDirection: 'row',
    backgroundColor: '#F59E0B',
    borderRadius: 22,
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  grantBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
