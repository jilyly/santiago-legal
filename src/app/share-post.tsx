import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import CaminoPicker from '../components/CaminoPicker';
import CheckRow from '../components/CheckRow';
import FormField from '../components/FormField';
import { enqueuePost, loadDiscoverOutbox } from '../discover/store';
import { useLanguage } from '../i18n';
import { getEntry } from '../journal/store';
import { supabase } from '../lib/supabase';
import { useSync } from '../offline/SyncProvider';
import { colors } from '../theme';

export default function SharePostScreen() {
  const { journalId } = useLocalSearchParams<{ journalId?: string }>();
  const { t } = useLanguage();
  const { session } = useAuth();
  const { syncNow } = useSync();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;

  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [placeText, setPlaceText] = useState('');
  const [useLoc, setUseLoc] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [understand, setUnderstand] = useState(false);
  const [existing, setExisting] = useState<{ id: string; photo_paths: string[] } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!journalId) return;
    getEntry(journalId).then((e) => {
      if (!e) return;
      setTitle(e.title);
      setCaption(e.body.slice(0, 1500));
      setPlaceText(e.place);
      setPhotos(e.photos.filter((p) => p.local).map((p) => p.local as string));
    });
    supabase
      .from('discover_posts')
      .select('id, photo_paths')
      .eq('journal_entry_id', journalId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setExisting(data as { id: string; photo_paths: string[] });
      });
  }, [journalId]);

  if (!session) return <Redirect href="/" />;

  async function toggleLocation(on: boolean) {
    setError('');
    setUseLoc(on);
    if (!on) return setCoords(null);
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      setUseLoc(false);
      return setError(t('locationDenied'));
    }
    try {
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setCoords({
        lat: Number(pos.coords.latitude.toFixed(2)),
        lng: Number(pos.coords.longitude.toFixed(2)),
      });
    } catch {
      setUseLoc(false);
      setError(t('locationDenied'));
    }
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setError(t('errCamera'));
    const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!res.canceled) setPhotos((p) => [...p, res.assets[0].uri].slice(0, 6));
  }

  async function choosePhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled) setPhotos((p) => [...p, res.assets[0].uri].slice(0, 6));
  }

  async function submit() {
    if (!userId) return;
    if (!title.trim()) return setError(t('errPostTitle'));
    if (photos.length === 0) return setError(t('errPostPhotos'));
    if (!understand) return setError(t('errUnderstand'));
    setError('');
    setBusy(true);
    try {
      const id = Crypto.randomUUID();
      await enqueuePost({
        id,
        userId,
        title: title.trim(),
        caption: caption.trim().slice(0, 1500),
        placeText: placeText.trim(),
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        journalEntryId: journalId ?? null,
        photoUris: photos,
      });
      await syncNow();
      const waiting = (await loadDiscoverOutbox(userId)).some((d) => d.id === id);
      setBusy(false);
      Alert.alert(waiting ? t('savedOffline') : t('sharedOk'), undefined, [
        { text: 'OK', onPress: () => router.replace('/discover') },
      ]);
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function unpublish() {
    if (!existing) return;
    setBusy(true);
    setError('');
    await supabase.storage.from('discover').remove(existing.photo_paths);
    const { error: err } = await supabase.rpc('delete_my_discover_post', { p_id: existing.id });
    setBusy(false);
    if (err) return setError(err.message);
    setExisting(null);
  }

  return (
    <ScrollView
      style={styles.screen}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 48,
      }}>
      <BackButton />
      <Text style={styles.title}>{t('shareTitle')}</Text>

      {existing ? (
        <View style={styles.box}>
          <Text style={styles.boxText}>✓ {t('publishedNote')}</Text>
          <Pressable
            style={[styles.dangerBtn, busy && { opacity: 0.5 }]}
            disabled={busy}
            onPress={unpublish}>
            <Text style={styles.dangerText}>{busy ? t('working') : t('unpublish')}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      ) : (
        <>
          <View style={styles.box}>
            <Text style={styles.boxTitle}>{t('shareDisclosureTitle')}</Text>
            <Text style={styles.boxText}>{t('shareDisclosure')}</Text>
          </View>

          <FormField label={t('postTitleLabel')} value={title} onChangeText={setTitle} maxLength={100} />
          <FormField
            label={t('postCaptionLabel')}
            value={caption}
            onChangeText={setCaption}
            multiline
            maxLength={1500}
            style={{ minHeight: 110, textAlignVertical: 'top' }}
          />
          <CaminoPicker value={placeText} onChange={setPlaceText} />
          <FormField
            label={t('postPlaceLabel')}
            value={placeText}
            onChangeText={setPlaceText}
            maxLength={100}
          />
          <CheckRow checked={useLoc} onChange={toggleLocation} label={t('postLocationOpt')} />

          <Text style={styles.label}>{t('postPhotosLabel')}</Text>
          <View style={styles.photoRow}>
            {photos.map((uri, i) => (
              <View key={uri} style={styles.thumbWrap}>
                <Image source={{ uri }} style={styles.thumb} />
                <Pressable onPress={() => setPhotos((p) => p.filter((_, j) => j !== i))}>
                  <Text style={styles.remove}>{t('removePhoto')}</Text>
                </Pressable>
              </View>
            ))}
          </View>
          {photos.length < 6 ? (
            <View style={styles.btnRow}>
              <Pressable style={styles.outline} onPress={takePhoto}>
                <Text style={styles.outlineText}>📷 {t('takePhoto')}</Text>
              </Pressable>
              <Pressable style={styles.outline} onPress={choosePhoto}>
                <Text style={styles.outlineText}>🖼️ {t('choosePhoto')}</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={{ height: 12 }} />
          <CheckRow checked={understand} onChange={setUnderstand} label={t('shareUnderstand')} />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={[styles.primary, busy && { opacity: 0.6 }]}
            disabled={busy}
            onPress={submit}>
            <Text style={styles.primaryText}>{busy ? t('working') : t('postPublish')}</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 14 },
  box: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 18,
  },
  boxTitle: { fontWeight: '800', color: colors.forest, marginBottom: 6 },
  boxText: { color: colors.text, lineHeight: 21 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 14, marginBottom: 8 },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
  thumbWrap: { alignItems: 'center' },
  thumb: { width: 90, height: 90, borderRadius: 12 },
  remove: { color: '#B3261E', fontSize: 12, marginTop: 4 },
  btnRow: { flexDirection: 'row', gap: 10 },
  outline: {
    flex: 1,
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  outlineText: { color: colors.forest, fontSize: 15, fontWeight: '700' },
  error: { color: '#B3261E', marginTop: 14, lineHeight: 20 },
  primary: {
    backgroundColor: colors.forest,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 18,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  dangerBtn: {
    backgroundColor: '#B3261E',
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  dangerText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});