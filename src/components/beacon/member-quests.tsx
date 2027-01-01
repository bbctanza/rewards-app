import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BeaconButton, BeaconField } from '@/components/beacon/beacon-controls';
import { BeaconIcon } from '@/components/beacon/beacon-icons';
import { MemberBody, MemberEmpty, MemberModal, MemberPage, MemberSectionTitle, memberPageStyles, useMemberPalette } from '@/components/beacon/member-page';
import { MemberHeading, MemberHero, MemberRow, memberType } from '@/components/beacon/member-ui';
import { memberTabClearance } from '@/components/beacon/member-tab-spacing';
import { TimedToast } from '@/components/beacon/timed-toast';
import { MemberSkeleton } from '@/components/beacon/member-skeleton';
import { Barcode } from '@/components/ui/barcode';
import { BottomSheetDrawer } from '@/components/ui/bottom-sheet-drawer';
import { WebPullToRefresh } from '@/components/ui/web-pull-to-refresh';
import { useAuth } from '@/context/AuthContext';
import { useMemberData } from '@/hooks/use-member-data';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { getMemberPhotoType } from '@/utils/member-photo';
import type { Database } from '@/types/database';

type Quest = Database['public']['Tables']['quests']['Row'];
type Submission = Database['public']['Tables']['proof_submissions']['Row'];
type SubmissionWithQuest = Submission & { quest: Pick<Quest, 'title' | 'description' | 'claim_type' | 'points_reward'> | null };
type Mode = 'details' | 'submit' | 'status' | 'handoff' | 'photo';
type ViewMode = 'available' | 'review' | 'completed';
type ClaimType = 'all' | Quest['claim_type'];
type Sort = 'newest' | 'oldest' | 'az' | 'za';
type Attachment = { uri: string; base64: string; mime: string; extension: string };

const claimTypes = [
  ['all', 'All'],
  ['staff_grant', 'Staff verification'],
  ['proof_submission', 'Proof required'],
  ['auto', 'Points request'],
] as const;
const viewModes = [['available', 'Available'], ['review', 'In review'], ['completed', 'Completed']] as const;
const sorts = [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['az', 'Title A–Z'], ['za', 'Title Z–A']] as const;

function isAvailable(quest: Quest) {
  return quest.is_active && !quest.is_deleted && (!quest.expires_at || Date.parse(quest.expires_at) > Date.now());
}

function questMethod(quest: Quest) {
  return claimTypes.find(([type]) => type === quest.claim_type)?.[1] ?? 'Activity';
}

export function MemberQuestsScreen({ more = false }: { more?: boolean }) {
  const router = useRouter();
  const { spotlight, view } = useLocalSearchParams<{ spotlight?: string; view?: string }>();
  const profileId = useAuth().profile?.id;
  const { showError } = useToast();
  const palette = useMemberPalette();
  const { top, bottom } = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('details');
  const [selected, setSelected] = useState<Quest | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>(view === 'review' || view === 'completed' ? view : 'available');
  const [claimType, setClaimType] = useState<ClaimType>('all');
  const [sort, setSort] = useState<Sort>('newest');
  const [query, setQuery] = useState('');
  const [filterSheet, setFilterSheet] = useState<'filters' | 'sort' | null>(null);
  const [draftType, setDraftType] = useState<ClaimType>('all');
  const [draftMode, setDraftMode] = useState<ViewMode>('available');
  const [selectedSubmission, setSelectedSubmission] = useState<SubmissionWithQuest | null>(null);
  const [draftQuery, setDraftQuery] = useState('');
  const [note, setNote] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [missingProof, setMissingProof] = useState(false);
  const [proofToast, setProofToast] = useState(0);
  const dismissProofToast = useCallback(() => setProofToast(0), []);
  const inFlight = useRef(false);

  const load = useCallback(async (signal: AbortSignal) => {
    if (!profileId) throw new Error('Member unavailable');
    const [quests, submissions] = await Promise.all([
      supabase.from('quests').select('*').order('created_at', { ascending: false }).abortSignal(signal),
      supabase.from('proof_submissions').select('*, quest:quests(title, description, claim_type, points_reward)').eq('student_id', profileId).order('created_at', { ascending: false }).abortSignal(signal),
    ]);
    if (quests.error || submissions.error) throw new Error('Couldn’t load quests');
    const latest: Record<string, Submission> = {};
    for (const entry of submissions.data as Submission[]) {
      if (!latest[entry.quest_id]) latest[entry.quest_id] = entry;
    }
    return { quests: quests.data as Quest[], submissions: submissions.data as SubmissionWithQuest[], latest };
  }, [profileId]);
  const { data, error, loading, refresh } = useMemberData(load);

  useEffect(() => {
    if (!profileId) return;
    // A stacked overview can remain mounted while More quests opens. Supabase
    // reuses channels by topic, so each effect needs its own unused topic,
    // including while a previous channel is still unsubscribing.
    const topic = `quests_audit_logs_${profileId}`;
    const existingTopics = new Set(supabase.getChannels().map((channel) => channel.topic));
    let suffix = 0;
    while (existingTopics.has(`realtime:${topic}_${suffix}`)) suffix += 1;
    const channel = supabase.channel(`${topic}_${suffix}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'audit_logs', filter: `recipient_id=eq.${profileId}` }, () => refresh())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profileId, refresh]);

  const openQuest = useCallback((quest: Quest, submission?: Submission) => {
    setNote('');
    setAttachment(null);
    setMissingProof(false);
    setProofToast(0);
    setJustSubmitted(false);
    setMode(submission?.status === 'pending' ? 'status' : 'details');
    setSelected(quest);
  }, []);

  useEffect(() => {
    if (!spotlight || !data) return;
    const frame = requestAnimationFrame(() => {
      const quest = data.quests.find((entry) => entry.id === spotlight);
      const submission = data.latest[spotlight];
      if (quest && (isAvailable(quest) || submission?.status === 'pending')) openQuest(quest, submission);
      else if (submission) router.push('/student/quests/completed');
      router.setParams({ spotlight: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [spotlight, data, router, openQuest]);

  const list = useMemo(() => {
    const search = query.trim().toLowerCase();
    return (data?.quests ?? []).filter((quest) => {
      const status = data?.latest[quest.id]?.status;
      const matchesView = viewMode === 'review' ? status === 'pending' : isAvailable(quest) && status !== 'pending' && status !== 'approved';
      return matchesView && (claimType === 'all' || quest.claim_type === claimType) &&
        (quest.title.toLowerCase().includes(search) || !!quest.description?.toLowerCase().includes(search));
    }).sort((a, b) => {
      if (sort === 'az' || sort === 'za') return (sort === 'az' ? 1 : -1) * a.title.localeCompare(b.title);
      return (sort === 'oldest' ? 1 : -1) * (Date.parse(a.created_at) - Date.parse(b.created_at));
    });
  }, [data, query, claimType, sort, viewMode]);

  const completed = useMemo(() => {
    const search = query.trim().toLowerCase();
    return (data?.submissions ?? []).filter((entry) => entry.status === 'approved' &&
      (claimType === 'all' || entry.quest?.claim_type === claimType) &&
      (!search || !!entry.quest?.title.toLowerCase().includes(search) || !!entry.quest?.description?.toLowerCase().includes(search)))
      .sort((a, b) => {
        if (sort === 'az' || sort === 'za') return (sort === 'az' ? 1 : -1) * (a.quest?.title ?? '').localeCompare(b.quest?.title ?? '');
        return (sort === 'oldest' ? 1 : -1) * (Date.parse(a.created_at) - Date.parse(b.created_at));
      });
  }, [data, query, claimType, sort]);

  function chooseView(value: ViewMode) { setViewMode(value); }

  function closeQuest() {
    if (!inFlight.current) setSelected(null);
  }

  function backWithinQuest() {
    if (inFlight.current || submitting) return;
    if (mode === 'photo') setMode('submit');
    else if (mode === 'submit' || mode === 'handoff') setMode('details');
    else closeQuest();
  }

  function applyPickedPhoto(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !result.assets[0]?.base64) return;
    const { uri, base64 } = result.assets[0];
    const type = getMemberPhotoType(base64);
    if (!type || base64.length > 10_000_000) {
      showError('Couldn’t attach photo', 'Choose a smaller JPEG, PNG, GIF, or WebP image.');
      return;
    }
    setAttachment({ uri, base64, ...type });
    setMissingProof(false);
    setProofToast(0);
  }

  async function capturePhoto() {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        showError('Camera permission needed', 'Allow camera access in your device settings to take a photo.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'], allowsEditing: true, quality: 0.55, base64: true,
      });
      applyPickedPhoto(result);
    } catch {
      showError('Couldn’t take photo', 'Please try again.');
    }
  }

  async function choosePhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, quality: 0.55, base64: true,
      });
      applyPickedPhoto(result);
    } catch {
      showError('Couldn’t attach photo', 'Choose a photo from your library and try again.');
    }
  }

  async function submit() {
    if (!selected || !profileId || inFlight.current || selected.claim_type === 'staff_grant') return;
    if (selected.claim_type === 'proof_submission' && !note.trim() && !attachment) {
      setMissingProof(true);
      setProofToast((current) => current + 1);
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setMissingProof(false);
    setProofToast(0);
    try {
      let proofImage: string | null = null;
      if (attachment) {
        const bytes = Uint8Array.from(atob(attachment.base64), (character) => character.charCodeAt(0));
        const path = `${profileId}/${Date.now()}.${attachment.extension}`;
        const { data, error } = await supabase.storage.from('proofs').upload(path, bytes, { contentType: attachment.mime });
        if (error) throw error;
        proofImage = supabase.storage.from('proofs').getPublicUrl(data.path).data.publicUrl;
      }

      const { error } = await supabase.from('proof_submissions').insert({
        quest_id: selected.id, student_id: profileId, status: 'pending',
        proof_text: note.trim() || (selected.claim_type === 'auto' ? 'Points requested' : null),
        proof_image_url: proofImage,
      } as never);
      if (error) throw error;

      setJustSubmitted(true);
      setMode('status');
      refresh();
    } catch (cause) {
      showError('Submission not confirmed', cause && typeof cause === 'object' && 'message' in cause ? String(cause.message) : 'Please try again.');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  const current = selected && data?.latest[selected.id];
  const featured = !more && viewMode === 'available' && list[0];
  const rows = featured ? list.slice(1) : list;
  const cards = viewMode === 'completed'
    ? completed.map((entry) => ({ id: entry.id, title: entry.quest?.title ?? 'Quest submission',
      description: 'Completed', image: null, icon: 'checkmark-circle-outline' as const, onPress: () => setSelectedSubmission(entry) }))
    : rows.map((quest) => ({ id: quest.id, title: quest.title,
      description: viewMode === 'review' ? 'Awaiting review' : `${quest.points_reward.toLocaleString()} points · ${questMethod(quest)}`,
      image: quest.image_url, icon: quest.claim_type === 'staff_grant' ? 'calendar-outline' as const : 'book-outline' as const,
      onPress: () => openQuest(quest, data?.latest[quest.id]) }));
  const visibleCards = more ? cards : cards.slice(0, 4);
  const cardRows = [];
  for (let i = 0; i < visibleCards.length; i += 2) cardRows.push(visibleCards.slice(i, i + 2));

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: palette.surface }}>
      <WebPullToRefresh onRefresh={refresh} refreshing={loading && !!data} tintColor={palette.link}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: Math.max(24, 70 - top), paddingBottom: memberTabClearance(bottom) }]} refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={refresh} tintColor={palette.link} colors={[palette.link]} />}>
        {more ? <View style={styles.moreHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/student/quests')}
            style={[styles.toolbarButton, { backgroundColor: palette.field }]}>
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </Pressable>
          <MemberHeading title="More quests" />
        </View> : <MemberHeading title="Quests" description="Discover activities from your youth group." action={
          <Pressable accessibilityRole="button" accessibilityLabel="All submissions" hitSlop={8}
            onPress={() => router.push({ pathname: '/student/quests/completed', params: { all: '1' } })}
            style={({ pressed }) => [styles.toolbarButton, { backgroundColor: palette.field, opacity: pressed ? 0.75 : 1 }]}>
            <Ionicons name="time-outline" size={22} color={palette.link} />
          </Pressable>
        } />}
        <View style={styles.statusTabs}>
          {viewModes.map(([id, title]) => (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ selected: id === viewMode }}
              style={[styles.chip, { backgroundColor: id === viewMode ? palette.soft : palette.field }]} onPress={() => chooseView(id)}>
              <Text style={[styles.chipLabel, { color: id === viewMode ? palette.link : palette.muted }]}>{title}</Text>
            </Pressable>
          ))}
        </View>
        {featured && (
          <MemberHero home style={styles.questHero}>
            <View style={styles.heroRow}>
              <Text style={styles.heroLabel}>{questMethod(featured)}</Text>
              <View style={[styles.iconCircle, styles.featuredIcon, { backgroundColor: '#D6F0DE' }]}><BeaconIcon name="calendar" tint="#006844" /></View>
            </View>
            <Text style={styles.heroTitle}>{featured.title}</Text>
            <Text style={styles.heroLabel}>{featured.points_reward.toLocaleString()} points</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="View quest" style={styles.heroAction}
              onPress={() => openQuest(featured, data?.latest[featured.id])}>
              <Text style={[styles.chipLabel, { color: '#006844' }]}>View quest  ›</Text>
            </Pressable>
          </MemberHero>
        )}
        <View style={styles.listHeader}>
          <View style={{ flex: 1 }}>
            {!!(viewMode === 'completed' ? completed.length : rows.length || featured) && <MemberSectionTitle>{viewMode === 'completed' ? 'Completed quests' : viewMode === 'review' ? 'In review' : more ? 'Available quests' : 'More quests'}</MemberSectionTitle>}
          </View>
          {!more && (cards.length > 0 || !!featured) && <Pressable accessibilityRole="button" accessibilityLabel="See all quests"
            onPress={() => router.push({ pathname: '/student/quests/more', params: { view: viewMode } })} hitSlop={8}>
            <Text style={[styles.seeAll, { color: palette.link }]}>See all</Text>
          </Pressable>}
          {more && <Pressable accessibilityRole="button" accessibilityLabel="Filter quests" style={styles.toolbarButton}
            onPress={() => { setDraftType(claimType); setDraftMode(viewMode); setDraftQuery(query); setFilterSheet('filters'); }}>
            <Ionicons name="options-outline" size={19} color={palette.link} />
          </Pressable>}
          {more && <Pressable accessibilityRole="button" accessibilityLabel="Sort quests" style={styles.toolbarButton} onPress={() => setFilterSheet('sort')}>
            <Ionicons name="swap-vertical-outline" size={19} color={palette.link} />
          </Pressable>}
        </View>
        {loading && !data && <MemberSkeleton hero={!more && viewMode === 'available'} label="Loading quests" />}
        {error && <MemberRow title="Couldn’t load quests" description="Tap to try again." icon="refresh-outline" onPress={refresh} />}
        {!loading && !error && (viewMode === 'completed' ? completed.length : list.length) === 0 && (
          <MemberEmpty title={query || claimType !== 'all' ? 'No matching quests' : viewMode === 'completed' ? 'No completed quests yet' : viewMode === 'review' ? 'No quests in review' : 'No quests right now'}
            description={query || claimType !== 'all' ? 'Try a different filter.' : viewMode === 'completed' ? 'Approved activities will appear here.' : viewMode === 'review' ? 'Submitted activities will appear here.' : 'New quests will appear here.'} icon="book-outline" />
        )}
        <View style={styles.cards}>
          {cardRows.map((row) => <View key={row[0].id} style={styles.cardRow}>
            {row.map((card) => <Pressable key={card.id} accessibilityRole="button" accessibilityLabel={card.title}
              accessibilityHint={card.description} onPress={card.onPress}
              style={({ pressed }) => [styles.questCard, { backgroundColor: palette.field, opacity: pressed ? 0.75 : 1 }]}>
              {card.image ? <Image source={{ uri: card.image }} style={styles.cardImage} /> :
                <Ionicons name={card.icon} size={42} color={palette.link} />}
              <Text numberOfLines={2} style={[styles.cardTitle, { color: palette.text }]}>{card.title}</Text>
              <Text numberOfLines={2} style={[styles.cardDescription, { color: palette.link }]}>{card.description}</Text>
            </Pressable>)}
            {row.length === 1 && <View style={styles.cardSpacer} />}
          </View>)}
        </View>
      </ScrollView>
      </WebPullToRefresh>

      <BottomSheetDrawer visible={!!filterSheet} onClose={() => setFilterSheet(null)} scrollable>
        <View style={memberPageStyles.form}>
          <View style={styles.listHeader}>
            <View style={{ flex: 1 }}><MemberSectionTitle>{filterSheet === 'sort' ? 'Sort by' : 'Filter quests'}</MemberSectionTitle></View>
            {filterSheet === 'filters' && <Pressable accessibilityRole="button" accessibilityLabel="Reset filters" style={styles.toolbarButton}
              onPress={() => { setDraftType('all'); setDraftMode('available'); setDraftQuery(''); }}>
              <Text style={[styles.chipLabel, { color: palette.link }]}>Reset</Text>
            </Pressable>}
            <Pressable accessibilityRole="button" accessibilityLabel="Close" style={[styles.toolbarButton, { backgroundColor: palette.field }]}
              onPress={() => setFilterSheet(null)}><Ionicons name="close" size={20} color={palette.text} /></Pressable>
          </View>
          {filterSheet === 'sort' ? sorts.map(([id, title]) => (
            <Pressable key={id} accessibilityRole="radio" accessibilityLabel={title} accessibilityState={{ checked: sort === id }}
              style={[styles.sort, sort === id && { backgroundColor: palette.soft }]} onPress={() => setSort(id)}>
              <Text style={[styles.chipLabel, { color: palette.text }]}>{title}</Text>
              <Ionicons name={sort === id ? 'radio-button-on' : 'radio-button-off'} size={22} color={palette.link} />
            </Pressable>
          )) : (
            <>
              <BeaconField label="Search quests" value={draftQuery} onChangeText={setDraftQuery} />
              <Text style={[memberType.label, { color: palette.text }]}>Activity type</Text>
              <View style={styles.filterChips}>
                {claimTypes.map(([id, title]) => (
                  <Pressable key={id} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ selected: id === draftType }}
                    style={[styles.filterChip, { backgroundColor: id === draftType ? palette.soft : palette.field }]} onPress={() => setDraftType(id)}>
                    <Text style={[styles.chipLabel, { color: id === draftType ? palette.link : palette.text }]}>{title}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={[memberType.label, { color: palette.text }]}>Status</Text>
              <View style={styles.statusTabs}>
                {viewModes.map(([id, title]) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={title}
                  accessibilityState={{ selected: id === draftMode }} onPress={() => setDraftMode(id)}
                  style={[styles.chip, { backgroundColor: id === draftMode ? palette.soft : palette.field }]}>
                  <Text style={[styles.chipLabel, { color: palette.link }]}>{title}</Text>
                </Pressable>)}
              </View>
              <BeaconButton label="Show quests" onPress={() => { setClaimType(draftType); setQuery(draftQuery); setFilterSheet(null); chooseView(draftMode); }} />
            </>
          )}
        </View>
      </BottomSheetDrawer>

      <MemberModal visible={!!selectedSubmission} onClose={() => setSelectedSubmission(null)}>
        {selectedSubmission && <MemberPage title="Submission status" onBack={() => setSelectedSubmission(null)}
          footer={<BeaconButton label="Back to quests" onPress={() => setSelectedSubmission(null)} />}>
          <MemberHero home style={styles.statusHero}>
            <Text style={styles.heroTitle}>Completed</Text>
            <Text style={styles.heroLabel}>{selectedSubmission.quest?.title ?? 'Quest submission'}</Text>
          </MemberHero>
          <MemberSectionTitle>Activity details</MemberSectionTitle>
          <MemberBody>{new Date(selectedSubmission.created_at).toLocaleDateString()}</MemberBody>
          {!!selectedSubmission.proof_text && <MemberBody>{selectedSubmission.proof_text}</MemberBody>}
          {!!selectedSubmission.proof_image_url && <Image source={{ uri: selectedSubmission.proof_image_url }} style={styles.proofPreview} />}
          {!!selectedSubmission.reviewer_note && <MemberBody>{selectedSubmission.reviewer_note}</MemberBody>}
        </MemberPage>}
      </MemberModal>

      <MemberModal visible={!!selected} onClose={backWithinQuest}>
        {selected && mode === 'details' && (
          <MemberPage title="Quest details" onBack={closeQuest}
            footer={<BeaconButton label="View activity" onPress={() => setMode(selected.claim_type === 'staff_grant' ? 'handoff' : 'submit')} />}>
            <MemberHero home style={styles.detailHero}>
              <View style={styles.detailLabel}><View style={[styles.iconCircle, { backgroundColor: '#D6F0DE' }]}><BeaconIcon name="calendar" tint="#006844" /></View>
                <Text style={styles.heroLabel}>Available</Text></View>
              <Text style={styles.heroTitle}>{selected.title}</Text>
              <Text style={styles.heroLabel}>{selected.points_reward.toLocaleString()} points</Text>
              <Text style={styles.heroLabel}>{questMethod(selected)}</Text>
            </MemberHero>
            <View style={memberPageStyles.section}>
              <MemberSectionTitle>About this quest</MemberSectionTitle>
              <MemberBody>{selected.description || 'Details available from your youth leader.'}</MemberBody>
            </View>
            <View style={memberPageStyles.section}>
              <MemberSectionTitle>Instructions</MemberSectionTitle>
              <MemberBody>{selected.claim_type === 'staff_grant' ? 'Show the quest code to a youth leader after completing the activity.' : 'Complete the activity and submit it for your youth leader to review.'}</MemberBody>
            </View>
            <MemberRow title={`${selected.points_reward.toLocaleString()} points`} description="After participation is recorded" icon="ribbon-outline" />
          </MemberPage>
        )}
        {selected && mode === 'submit' && (
          <>
          <MemberPage title="Submit activity" onBack={() => { if (!submitting) setMode('details'); }} footer={
            <>
              <View style={{ opacity: selected.claim_type === 'proof_submission' && !note.trim() && !attachment && !submitting ? 0.6 : 1 }}>
                <BeaconButton label="Submit for review" onPress={submit} busy={submitting} />
              </View>
              <BeaconButton label="Cancel" variant="soft" disabled={submitting} onPress={() => setMode('details')} />
            </>
          }>
            <View style={memberPageStyles.section}><MemberSectionTitle>{selected.title}</MemberSectionTitle><MemberBody>Submit your participation for review.</MemberBody></View>
            {current?.reviewer_note && ['denied', 'rejected'].includes(current.status) &&
              <MemberRow title="Previous submission needs attention" description={current.reviewer_note} icon="alert-circle-outline" />}
            <View style={[styles.note, { backgroundColor: palette.field, borderColor: missingProof ? (palette.isDark ? '#FFB4AB' : '#B3261E') : 'transparent' }]}>
              <Text style={[memberType.label, { color: palette.text }]}>{selected.claim_type === 'proof_submission' ? 'Note (or add a photo)' : 'Note'}</Text>
              <TextInput accessibilityLabel="Activity note" placeholder="Add a short reflection or note…" placeholderTextColor={palette.muted}
                accessibilityHint={selected.claim_type === 'proof_submission' ? 'Add a note or attach a photo to submit.' : undefined}
                value={note} onChangeText={(value) => { setNote(value); if (value.trim()) { setMissingProof(false); setProofToast(0); } }}
                multiline maxLength={1500} style={[styles.noteInput, { color: palette.text }]} />
              <Text style={{ alignSelf: 'flex-end', color: palette.muted, fontSize: 12 }}>{note.length} characters</Text>
            </View>
            <View style={[styles.attachment, { backgroundColor: palette.field, borderColor: missingProof ? (palette.isDark ? '#FFB4AB' : '#B3261E') : 'transparent' }]}>
              {attachment ? (
                <>
                  <Pressable accessibilityRole="button" accessibilityLabel="View attached photo" style={StyleSheet.absoluteFill} onPress={() => setMode('photo')}>
                    <Image source={{ uri: attachment.uri }} style={styles.attachedImage} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" style={styles.removePhoto} onPress={() => setAttachment(null)}>
                    <Ionicons name="close" size={18} color="#FFFFFF" />
                  </Pressable>
                </>
              ) : (
                <View style={styles.photoPickerSplit}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Take photo"
                    onPress={capturePhoto}
                    style={({ pressed }) => [styles.photoOption, { opacity: pressed ? 0.72 : 1 }]}
                  >
                    <Ionicons name="camera-outline" size={24} color={palette.link} />
                    <Text style={[styles.photoOptionLabel, { color: palette.text }]}>Take photo</Text>
                  </Pressable>
                  <View style={[styles.photoDivider, { backgroundColor: palette.border }]} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Choose photo from gallery"
                    onPress={choosePhoto}
                    style={({ pressed }) => [styles.photoOption, { opacity: pressed ? 0.72 : 1 }]}
                  >
                    <Ionicons name="images-outline" size={24} color={palette.link} />
                    <Text style={[styles.photoOptionLabel, { color: palette.text }]}>Gallery</Text>
                  </Pressable>
                </View>
              )}
            </View>
            <View style={memberPageStyles.section}><MemberSectionTitle>Review</MemberSectionTitle><MemberBody>Your youth leader will review the submission before confirming completion.</MemberBody></View>
          </MemberPage>
          {!!proofToast && <TimedToast key={proofToast} title="Proof required" message="Add a note or a photo to submit." onDismiss={dismissProofToast} />}
          </>
        )}
        {attachment && mode === 'photo' && (
          <MemberPage title="Attached photo" onBack={() => setMode('submit')} footer={<BeaconButton label="Done" onPress={() => setMode('submit')} />}>
            <Image source={{ uri: attachment.uri }} style={{ width: '100%', minHeight: 300, resizeMode: 'contain' }} />
          </MemberPage>
        )}
        {selected && mode === 'handoff' && (
          <MemberPage title="Staff verification" onBack={() => setMode('details')} footer={<BeaconButton label="Done" onPress={closeQuest} />}>
            <MemberHero home style={styles.detailHero}><Text style={styles.heroTitle}>{selected.title}</Text><Text style={styles.heroLabel}>{selected.points_reward.toLocaleString()} points</Text></MemberHero>
            <MemberBody>Show this quest code to a youth leader after you complete the activity.</MemberBody>
            <View style={styles.barcode}>
              <Barcode value={`QST-${selected.id.slice(0, 8)}`} height={72} barWidth={1.8} />
              <Text selectable style={[memberType.label, { color: '#182C23' }]}>QST-{selected.id.slice(0, 8).toUpperCase()}</Text>
            </View>
          </MemberPage>
        )}
        {selected && mode === 'status' && (
          <MemberPage title="Submission status" onBack={closeQuest}
            footer={<BeaconButton label="Back to quests" onPress={closeQuest} />}>
            <MemberHero home style={styles.statusHero}>
              <View style={[styles.iconCircle, styles.statusIcon]}><BeaconIcon name="check" tint="#006844" /></View>
              <Text style={styles.heroTitle}>Submitted</Text>
              <Text style={styles.heroLabel}>Awaiting review</Text>
            </MemberHero>
            <View style={memberPageStyles.section}>
              <MemberSectionTitle>{selected.title}</MemberSectionTitle>
              <MemberBody>{justSubmitted ? 'Your participation has been sent for review. You’ll see the result in your journey once it’s confirmed.' : 'Your youth leader is reviewing this activity.'}</MemberBody>
              {!justSubmitted && !!current?.proof_text && <MemberBody>{current.proof_text}</MemberBody>}
              {!justSubmitted && !!current?.proof_image_url && <Image source={{ uri: current.proof_image_url }} style={styles.proofPreview} />}
            </View>
          </MemberPage>
        )}
      </MemberModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 24, gap: 12 },
  statusTabs: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, minHeight: 40, borderRadius: 22, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  chipLabel: { ...memberType.button, fontSize: 13 },
  questHero: { borderRadius: 24, marginTop: 18, gap: 8, minHeight: 190 },
  detailHero: { borderRadius: 24, minHeight: 194 },
  heroRow: { minHeight: 20, paddingRight: 52 },
  featuredIcon: { position: 'absolute', top: 0, right: 0 },
  detailLabel: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroLabel: { color: '#E1F3E8', fontFamily: 'Inter_500Medium', fontSize: 14, lineHeight: 20 },
  heroTitle: { ...memberType.heading, fontSize: 27, color: '#FFFFFF' },
  iconCircle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  heroAction: { backgroundColor: '#FFFFFF', borderRadius: 22, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  listHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  moreHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  seeAll: { ...memberType.label, fontSize: 13, paddingHorizontal: 4 },
  cards: { gap: 12 },
  cardRow: { flexDirection: 'row', gap: 12 },
  questCard: { flex: 1, aspectRatio: 1, borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center', gap: 8 },
  cardSpacer: { flex: 1 },
  cardImage: { width: 54, height: 54, borderRadius: 10, resizeMode: 'cover' },
  cardTitle: { ...memberType.heading, fontSize: 14, textAlign: 'center' },
  cardDescription: { ...memberType.label, fontSize: 12, textAlign: 'center' },
  toolbarButton: { minWidth: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  filterChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: { alignItems: 'center', justifyContent: 'center', minHeight: 42, borderRadius: 23, paddingHorizontal: 12 },
  sort: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 14, borderRadius: 14 },
  note: { borderRadius: 20, padding: 16, gap: 12, borderWidth: 1.5 },
  noteInput: { minHeight: 105, textAlignVertical: 'top', fontSize: 15 },
  attachment: { height: 110, borderRadius: 10, overflow: 'hidden', borderWidth: 1.5 },
  attachedImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  proofPreview: { width: '100%', height: 160, borderRadius: 10, resizeMode: 'cover' },
  photoPickerSplit: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  photoOption: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 6 },
  photoOptionLabel: { ...memberType.label, fontSize: 13 },
  photoDivider: { width: 1, height: '56%' },
  removePhoto: { position: 'absolute', top: 8, right: 8, width: 34, height: 34, borderRadius: 17, backgroundColor: '#123125', alignItems: 'center', justifyContent: 'center' },
  barcode: { padding: 16, gap: 8, borderRadius: 18, alignItems: 'center', backgroundColor: '#FFFFFF' },
  statusHero: { borderRadius: 24, minHeight: 220, alignItems: 'center', justifyContent: 'center' },
  statusIcon: { width: 78, height: 78, borderRadius: 39, backgroundColor: '#D6F0DE', marginBottom: 8 },
});
