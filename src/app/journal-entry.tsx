import * as ImagePicker from 'expo-image-picker';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import CaminoPicker from '../components/CaminoPicker';
import FormField from '../components/FormField';
import { useLanguage } from '../i18n';
import { deleteEntry, getEntry, JPhoto, saveEntry } from '../journal/store';
import { supabase } from '../lib/supabase';
import { useSync } from '../offline/SyncProvider';
import { colors } from '../theme';

function today() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function Thumb({ photo, onRemove }: { photo: JPhoto; onRemove: () => void }) {
  const { t } = useLanguage();
  const [uri, setUri] = useState<string | null>(photo.local ?? null);

  useEffect(() => {
    if (photo.local || !photo.remote) return;
    supabase.storage
      .from('journal')
      .createSignedUrl(photo.remote, 3600)
      .then(({ data }) => setUri(data?.signedUrl ?? null));
  }, [photo.local, photo.remote]);

  return (
    <View style={styles.thumbWrap}>
      {uri ? <Image source={{ uri }} style={styles.thumb} /> : <View style={styles.thumb} />}
      <Pressable onPress={onRemove}>
        <Text style={styles.remove}>{t('removePhoto')}</Text>
      </Pressable>
    </View>
  );
}

export default function JournalEntryScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { t } = useLanguage();
  const { session } = useAuth();
  const { syncNow } = useSync();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [place, setPlace] = useState('');
  const [date, setDate] = useState(today());
  const [kept, setKept] = useState<JPhoto[]>([]);
  const [added, setAdded] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    getEntry(id).then((e) => {
      if (!e) return;
      setTitle(e.title);
      setBody(e.body);
      setPlace(e.place);
      setDate(e.entryDate);
      setKept(e.photos);
    });
  }, [id]);

  if (!session) return <Redirect href="/" />;

  const photoCount = kept.length + added.length;

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setError(t('errCamera'));
    const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!res.canceled) setAdded((a) => [...a, res.assets[0].uri]);
  }

  async function choosePhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled) setAdded((a) => [...a, res.assets[0].uri]);
  }

  async function save() {
    if (!userId) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError(t('errJournalDate'));
    if (!title.trim() && !body.trim() && photoCount === 0) return setError(t('errJournalEmpty'));
    setError('');
    setBusy(true);
    try {
      await saveEntry({
        id,
        userId,
        title: title.trim(),
        body,
        entryDate: date,
        place: place.trim(),
        photos: kept,
        newPhotoUris: added,
      });
      syncNow();
      router.back();
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function remove() {
    if (!id) return;
    Alert.alert(t('journalDeleteConfirm'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('journalDelete'),
        style: 'destructive',
        onPress: async () => {
          await deleteEntry(id);
          syncNow();
          router.back();
        },
      },
    ]);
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
      <Text style={styles.title}>{id ? t('journalEdit') : t('journalNew')}</Text>
      <Text style={styles.note}>🔒 {t('journalPrivate')}</Text>

      <FormField label={t('journalTitleLabel')} value={title} onChangeText={setTitle} maxLength={120} />
      <FormField
        label={t('journalDateLabel')}
        value={date}
        onChangeText={setDate}
        autoCapitalize="none"
      />
      <CaminoPicker value={place} onChange={setPlace} />
      <FormField
        label={t('journalPlaceLabel')}
        value={place}
        onChangeText={setPlace}
        maxLength={120}
      />
      <FormField
        label={t('journalBodyLabel')}
        value={body}
        onChangeText={setBody}
        multiline
        style={{ minHeight: 160, textAlignVertical: 'top' }}
      />

      <Text style={styles.label}>{t('journalPhotosLabel')}</Text>
      <View style={styles.photoRow}>
        {kept.map((p, i) => (
          <Thumb
            key={p.remote ?? p.local ?? String(i)}
            photo={p}
            onRemove={() => setKept((k) => k.filter((_, j) => j !== i))}
          />
        ))}
        {added.map((uri, i) => (
          <Thumb
            key={uri}
            photo={{ local: uri }}
            onRemove={() => setAdded((a) => a.filter((_, j) => j !== i))}
          />
        ))}
      </View>
      {photoCount < 4 ? (
        <View style={styles.btnRow}>
          <Pressable style={styles.outline} onPress={takePhoto}>
            <Text style={styles.outlineText}>📷 {t('takePhoto')}</Text>
          </Pressable>
          <Pressable style={styles.outline} onPress={choosePhoto}>
            <Text style={styles.outlineText}>🖼️ {t('choosePhoto')}</Text>
          </Pressable>
        </View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.primary, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={save}>
        <Text style={styles.primaryText}>{busy ? t('working') : t('journalSave')}</Text>
      </Pressable>

      {id ? (
        <Pressable style={styles.delete} onPress={remove}>
          <Text style={styles.deleteText}>{t('journalDelete')}</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 6 },
  note: { color: colors.muted, marginBottom: 18, lineHeight: 20 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 8 },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
  thumbWrap: { alignItems: 'center' },
  thumb: { width: 90, height: 90, borderRadius: 12, backgroundColor: '#E4E6DD' },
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
    marginTop: 22,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  delete: { alignItems: 'center', marginTop: 20, padding: 10 },
  deleteText: { color: '#B3261E', fontWeight: '700' },
});