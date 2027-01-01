import { useState } from 'react';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Pressable, Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BeaconButton, BeaconField } from '@/components/beacon/beacon-controls';
import { MemberPage, MemberSectionTitle, useMemberPalette, memberPageStyles } from '@/components/beacon/member-page';
import { MemberRow, memberType } from '@/components/beacon/member-ui';
import { BottomSheetDrawer } from '@/components/ui/bottom-sheet-drawer';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { getMemberPhotoType } from '@/utils/member-photo';

export default function MemberDetailsScreen() {
  const router = useRouter();
  const palette = useMemberPalette();
  const { profile, user, refreshProfile } = useAuth();
  const { showError, showSuccess } = useToast();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [photo, setPhoto] = useState(profile?.avatar_url ?? '');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/profile');
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase() || 'M';

  function applyPickedAsset(result: ImagePicker.ImagePickerResult) {
    if (result.canceled) return;
    const bytes = result.assets[0]?.base64;
    if (!bytes || bytes.length > 400_000) {
      showError('Photo too large', 'Choose or crop a smaller photo.');
      return;
    }
    const type = getMemberPhotoType(bytes);
    if (!type) {
      showError('Unsupported photo', 'Choose a JPEG, PNG, GIF, or WebP image.');
      return;
    }
    setPhoto(`data:${type.mime};base64,${bytes}`);
  }

  async function pickPhoto(source: 'camera' | 'gallery') {
    setPickerOpen(false);
    await new Promise((resolve) => setTimeout(resolve, 150));
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          showError('Camera permission needed', 'Allow camera access in your device settings to take a photo.');
          return;
        }
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.35,
          base64: true,
        });
        applyPickedAsset(result);
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.35,
        base64: true,
      });
      applyPickedAsset(result);
    } catch {
      showError(source === 'camera' ? 'Couldn’t take a photo' : 'Couldn’t choose a photo', 'Please try again.');
    }
  }

  async function save() {
    if (saving || !profile?.id || !name.trim()) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('profiles').update({
        display_name: name.trim(), avatar_url: photo || null,
      } as never).eq('id', profile.id);
      if (error) throw error;
      await refreshProfile();
      showSuccess('Profile updated');
      back();
    } catch (error) {
      showError('Couldn’t save changes', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <MemberPage title="Personal information" onBack={() => { if (!saving) back(); }} footer={
        <>
          <BeaconButton label="Save changes" onPress={save} busy={saving} disabled={!name.trim()} />
          <BeaconButton label="Cancel" variant="soft" onPress={back} disabled={saving} />
        </>
      }>
        <Pressable accessibilityRole="button" accessibilityLabel="Change profile photo" onPress={() => setPickerOpen(true)} disabled={saving}
          style={[styles.avatar, { backgroundColor: palette.soft }]}>
          {photo ? <Image source={{ uri: photo }} style={styles.image} /> : (
            <Text style={[styles.initials, { color: palette.link }]}>{initials}</Text>
          )}
          <View style={[styles.camera, { backgroundColor: palette.surface }]}><Ionicons name="camera-outline" size={14} color={palette.link} /></View>
        </Pressable>
        <View style={memberPageStyles.form}>
          <BeaconField label="Full name" value={name} onChangeText={setName} autoComplete="name" maxLength={80} editable={!saving} />
          <BeaconField label="Email address" value={user?.email ?? ''} editable={false} />
          <BeaconField label="Youth group" value="Not assigned" editable={false} />
        </View>
      </MemberPage>

      <BottomSheetDrawer visible={pickerOpen} onClose={() => setPickerOpen(false)}>
        <View style={styles.sheet}>
          <MemberSectionTitle>Profile photo</MemberSectionTitle>
          <MemberRow title="Take photo" description="Use your camera" icon="camera-outline" onPress={() => pickPhoto('camera')} />
          <MemberRow title="Choose from gallery" description="Pick an existing photo" icon="images-outline" onPress={() => pickPhoto('gallery')} />
          {!!photo && (
            <MemberRow
              title="Remove photo"
              description="Use your initials instead"
              icon="trash-outline"
              onPress={() => { setPhoto(''); setPickerOpen(false); }}
            />
          )}
          <BeaconButton label="Cancel" variant="soft" onPress={() => setPickerOpen(false)} />
        </View>
      </BottomSheetDrawer>
    </>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 88, height: 88, borderRadius: 9999, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  image: { width: 88, height: 88, borderRadius: 9999 },
  initials: { ...memberType.heading, fontSize: 26 },
  camera: { position: 'absolute', bottom: 0, right: 0, width: 25, height: 25, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  sheet: { gap: 12 },
});
