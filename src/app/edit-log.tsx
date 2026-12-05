import * as ImagePicker from 'expo-image-picker';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { TKey, useLanguage } from '../i18n';
import { CATEGORIES, CATEGORY_KEYS } from '../lib/categories';
import { shrink, toBuffer } from '../lib/imageTools';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

const ROUTES = [
  'Camino Francés',
  'Camino Portugués',
  'Camino del Norte',
  'Camino Primitivo',
  'Camino Inglés',
  'Vía de la Plata',
];

const DISPOSALS: { value: string; key: TKey }[] = [
  { value: 'bin', key: 'disposalBin' },
  { value: 'carried', key: 'disposalCarried' },
  { value: 'unsafe', key: 'disposalUnsafe' },
];

function pad(n: number) {
  return String(n).padStart(2, '0');
}
function formatWhen(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
function parseWhen(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const date = new Date(y, mo - 1, d, h, mi);
  if (date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

export default function EditLogScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { session } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;

  const [loaded, setLoaded] = useState(false);
  const [blocked, setBlocked] = useState('');
  const [status, setStatus] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [when, setWhen] = useState('');
  const [locationText, setLocationText] = useState('');
  const [route, setRoute] = useState('');
  const [disposal, setDisposal] = useState('bin');
  const [notes, setNotes] = useState('');
  const [reply, setReply] = useState('');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [existingUrls, setExistingUrls] = useState<string[]>([]);
  const [newPhotos, setNewPhotos] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data, error: err } = await supabase
        .from('collections')
        .select(
          'id, collected_at, location_text, route, disposal, notes, status, review_note, resubmit_count, collection_items(category, quantity), collection_photos(storage_path)'
        )
        .eq('id', id)
        .single();
      if (err || !data) {
        setBlocked(err?.message ?? t('placeUnavailable'));
        setLoaded(true);
        return;
      }
      if (data.status !== 'needs_info' && data.status !== 'rejected') {
        setBlocked('This log cannot be edited now.');
      } else if (data.resubmit_count >= 2) {
        setBlocked('This log has already been resubmitted twice.');
      }
      setStatus(data.status);
      setReviewNote(data.review_note ?? '');
      setWhen(formatWhen(new Date(data.collected_at)));
      setLocationText(data.location_text ?? '');
      setRoute(data.route ?? '');
      setDisposal(data.disposal);
      setNotes(data.notes ?? '');
      const q: Record<string, number> = {};
      for (const it of data.collection_items as { category: string; quantity: number }[]) {
        q[it.category] = (q[it.category] ?? 0) + it.quantity;
      }
      setQty(q);
      const paths = (data.collection_photos as { storage_path: string }[]).map(
        (p) => p.storage_path
      );
      if (paths.length > 0) {
        const signed = await supabase.storage.from('evidence').createSignedUrls(paths, 3600);
        setExistingUrls(
          (signed.data ?? []).map((s) => s.signedUrl).filter((u): u is string => Boolean(u))
        );
      }
      setLoaded(true);
    })();
  }, [id]);

  if (!session) return <Redirect href="/" />;

  const photoRoom = 5 - existingUrls.length - newPhotos.length;

  function change(category: string, delta: number) {
    setQty((q) => ({
      ...q,
      [category]: Math.max(0, Math.min(500, (q[category] ?? 0) + delta)),
    }));
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setError(t('errCamera'));
    const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!res.canceled) setNewPhotos((p) => [...p, res.assets[0].uri]);
  }

  async function choosePhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled) setNewPhotos((p) => [...p, res.assets[0].uri]);
  }

  async function submit() {
    if (!userId || !id) return;
    const date = parseWhen(when);
    if (!date) return setError(t('errDate'));
    const items = CATEGORIES.filter((c) => (qty[c] ?? 0) > 0).map((c) => ({
      category: c as string,
      quantity: qty[c],
    }));
    if (items.length === 0) return setError(t('errItems'));

    setError('');
    setBusy(true);
    try {
      const paths: string[] = [];
      for (let i = 0; i < newPhotos.length; i++) {
        const small = await shrink(newPhotos[i]);
        const path = `${userId}/${id}/r${Date.now()}-${i}.jpg`;
        const up = await supabase.storage
          .from('evidence')
          .upload(path, await toBuffer(small), { contentType: 'image/jpeg', upsert: true });
        if (up.error) throw new Error(up.error.message);
        paths.push(path);
      }
      const { error: err } = await supabase.rpc('resubmit_collection', {
        p_id: id,
        p_collected_at: date.toISOString(),
        p_location_text: locationText.trim() || null,
        p_route: route || null,
        p_disposal: disposal,
        p_notes: notes.trim() || null,
        p_reply: reply.trim() || null,
        p_items: items,
        p_new_photo_paths: paths,
      });
      setBusy(false);
      if (err) return setError(`${err.message} (${t('needConnection')})`);
      Alert.alert(t('resubmitted'), undefined, [
        { text: 'OK', onPress: () => router.replace('/impact') },
      ]);
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (!loaded) return null;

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
      <Text style={styles.title}>{t('editLogTitle')}</Text>

      {blocked ? (
        <Text style={styles.error}>{blocked}</Text>
      ) : (
        <>
          <View style={styles.noteBox}>
            <Text style={styles.noteTitle}>
              {t('adminNote')} · {status === 'rejected' ? t('statusRejected') : t('statusNeedsInfo')}
            </Text>
            <Text style={styles.noteBody}>{reviewNote || '—'}</Text>
            <Text style={styles.noteHint}>{t('appealNote')}</Text>
          </View>

          <Text style={styles.section}>{t('itemsLabel')}</Text>
          {CATEGORIES.map((c) => (
            <View key={c} style={styles.itemRow}>
              <Text style={styles.itemLabel}>{t(CATEGORY_KEYS[c])}</Text>
              <Pressable style={styles.step} onPress={() => change(c, -1)}>
                <Text style={styles.stepText}>−</Text>
              </Pressable>
              <Text style={styles.qty}>{qty[c] ?? 0}</Text>
              <Pressable style={styles.step} onPress={() => change(c, 1)}>
                <Text style={styles.stepText}>+</Text>
              </Pressable>
            </View>
          ))}

          <Text style={styles.section}>{t('photosLabel')}</Text>
          <View style={styles.photoRow}>
            {existingUrls.map((u) => (
              <Image key={u} source={{ uri: u }} style={styles.thumb} />
            ))}
            {newPhotos.map((uri, i) => (
              <View key={uri} style={{ alignItems: 'center' }}>
                <Image source={{ uri }} style={styles.thumb} />
                <Pressable onPress={() => setNewPhotos((p) => p.filter((_, j) => j !== i))}>
                  <Text style={styles.remove}>{t('removePhoto')}</Text>
                </Pressable>
              </View>
            ))}
          </View>
          {photoRoom > 0 ? (
            <>
              <Text style={styles.note}>{t('addMorePhotos')}</Text>
              <View style={styles.btnRow}>
                <Pressable style={styles.outline} onPress={takePhoto}>
                  <Text style={styles.outlineText}>📷 {t('takePhoto')}</Text>
                </Pressable>
                <Pressable style={styles.outline} onPress={choosePhoto}>
                  <Text style={styles.outlineText}>🖼️ {t('choosePhoto')}</Text>
                </Pressable>
              </View>
            </>
          ) : null}

          <View style={{ height: 16 }} />
          <FormField label={t('whenLabel')} hint={t('whenHint')} value={when} onChangeText={setWhen} autoCapitalize="none" />
          <FormField label={t('locationText')} value={locationText} onChangeText={setLocationText} maxLength={200} />

          <Text style={styles.label}>{t('routeLabel')}</Text>
          <View style={styles.chips}>
            {ROUTES.map((r) => (
              <Pressable
                key={r}
                onPress={() => setRoute(route === r ? '' : r)}
                style={[styles.chip, route === r && styles.chipOn]}>
                <Text style={[styles.chipText, route === r && styles.chipTextOn]}>{r}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.label, { marginTop: 16 }]}>{t('disposalLabel')}</Text>
          <View style={styles.chips}>
            {DISPOSALS.map((d) => (
              <Pressable
                key={d.value}
                onPress={() => setDisposal(d.value)}
                style={[styles.chip, disposal === d.value && styles.chipOn]}>
                <Text style={[styles.chipText, disposal === d.value && styles.chipTextOn]}>
                  {t(d.key)}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={{ height: 16 }} />
          <FormField label={t('notesLabel')} value={notes} onChangeText={setNotes} multiline maxLength={1000} />
          <FormField
            label={t('yourReply')}
            value={reply}
            onChangeText={setReply}
            multiline
            maxLength={500}
            style={{ minHeight: 80, textAlignVertical: 'top' }}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={[styles.primary, busy && { opacity: 0.6 }]}
            disabled={busy}
            onPress={submit}>
            <Text style={styles.primaryText}>{busy ? t('working') : t('resubmit')}</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 14 },
  noteBox: { backgroundColor: '#FBE9DF', borderRadius: 14, padding: 14, marginBottom: 8 },
  noteTitle: { fontWeight: '800', color: colors.text, marginBottom: 6 },
  noteBody: { color: colors.text, lineHeight: 22, fontSize: 15 },
  noteHint: { color: colors.muted, marginTop: 8, fontSize: 12, lineHeight: 18 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 22, marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 8 },
  note: { color: colors.muted, marginBottom: 8, fontSize: 13 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    marginBottom: 8,
  },
  itemLabel: { flex: 1, fontSize: 16, color: colors.text },
  step: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 24, color: colors.forest, fontWeight: '700' },
  qty: { width: 44, textAlign: 'center', fontSize: 18, fontWeight: '700', color: colors.text },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sage,
    backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  chipText: { color: colors.text, fontSize: 14 },
  chipTextOn: { color: '#fff', fontWeight: '700' },
  error: { color: '#B3261E', marginTop: 14, lineHeight: 20 },
  primary: {
    backgroundColor: colors.forest,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 22,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});