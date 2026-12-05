import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { TKey, useLanguage } from '../i18n';
import { CATEGORIES, CATEGORY_KEYS } from '../lib/categories';
import { Disposal, enqueueCollection, loadQueue } from '../offline/queue';
import { useSync } from '../offline/SyncProvider';
import { colors } from '../theme';

const ROUTES = [
  'Camino Francés',
  'Camino Portugués',
  'Camino del Norte',
  'Camino Primitivo',
  'Camino Inglés',
  'Vía de la Plata',
];

const DISPOSALS: { value: Disposal; key: TKey }[] = [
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

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export default function LogLitterScreen() {
  const { t } = useLanguage();
  const { session } = useAuth();
  const { refresh, syncNow } = useSync();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;

  const [when, setWhen] = useState(formatWhen(new Date()));
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [notice, setNotice] = useState('');
  const [locationText, setLocationText] = useState('');
  const [route, setRoute] = useState('');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [disposal, setDisposal] = useState<Disposal>('bin');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!session) return <Redirect href="/" />;

  function change(category: string, delta: number) {
    setQty((q) => ({
      ...q,
      [category]: Math.max(0, Math.min(500, (q[category] ?? 0) + delta)),
    }));
  }

  async function useMyLocation() {
    setNotice('');
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return setNotice(t('locationDenied'));
    try {
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setCoords({
        lat: Number(pos.coords.latitude.toFixed(5)),
        lng: Number(pos.coords.longitude.toFixed(5)),
      });
      setNotice(t('locationSet'));
    } catch {
      setNotice(t('locationDenied'));
    }
  }

  async function takePhoto() {
    setError('');
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setError(t('errCamera'));
    const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!res.canceled) setPhotos((p) => [...p, res.assets[0].uri].slice(0, 5));
  }

  async function choosePhoto() {
    setError('');
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled) setPhotos((p) => [...p, res.assets[0].uri].slice(0, 5));
  }

  async function submit() {
    if (!userId) return;
    const date = parseWhen(when);
    if (!date) return setError(t('errDate'));
    const items = CATEGORIES.filter((c) => (qty[c] ?? 0) > 0).map((c) => ({
      category: c as string,
      quantity: qty[c],
    }));
    if (items.length === 0) return setError(t('errItems'));
    if (photos.length === 0) return setError(t('errPhoto'));

    setError('');
    setBusy(true);
    try {
      const id = Crypto.randomUUID();
      await enqueueCollection({
        id,
        userId,
        collectedAt: date.toISOString(),
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        locationText: locationText.trim(),
        route,
        disposal,
        notes: notes.trim(),
        items,
        photoUris: photos,
      });
      await refresh();
      await syncNow();
      const stillQueued = (await loadQueue()).some((e) => e.id === id);
      setBusy(false);
      Alert.alert(stillQueued ? t('savedOffline') : t('submittedOk'), undefined, [
        { text: 'OK', onPress: () => router.replace('/impact') },
      ]);
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : String(e));
    }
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
      <Text style={styles.title}>{t('logTitle')}</Text>

      <View style={styles.safety}>
        <Text style={styles.safetyTitle}>⚠️ {t('safetyTitle')}</Text>
        <Text style={styles.safetyText}>{t('safetyText')}</Text>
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
      <Text style={styles.note}>{t('photosNote')}</Text>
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
      <View style={styles.btnRow}>
        <Pressable style={styles.outline} onPress={takePhoto}>
          <Text style={styles.outlineText}>📷 {t('takePhoto')}</Text>
        </Pressable>
        <Pressable style={styles.outline} onPress={choosePhoto}>
          <Text style={styles.outlineText}>🖼️ {t('choosePhoto')}</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>{t('whereLabel')}</Text>
      <Pressable style={styles.outline} onPress={useMyLocation}>
        <Text style={styles.outlineText}>📍 {t('useMyLocation')}</Text>
      </Pressable>
      {coords ? (
        <Text style={styles.note}>
          {coords.lat}, {coords.lng}
        </Text>
      ) : null}
      {notice ? <Text style={styles.note}>{notice}</Text> : null}
      <View style={{ height: 12 }} />
      <FormField
        label={t('locationText')}
        value={locationText}
        onChangeText={setLocationText}
        maxLength={200}
      />
      <Text style={styles.label}>{t('routeLabel')}</Text>
      <View style={styles.chips}>
        {ROUTES.map((r) => (
          <Chip
            key={r}
            label={r}
            selected={route === r}
            onPress={() => setRoute(route === r ? '' : r)}
          />
        ))}
      </View>

      <View style={{ height: 16 }} />
      <FormField
        label={t('whenLabel')}
        hint={t('whenHint')}
        value={when}
        onChangeText={setWhen}
        autoCapitalize="none"
      />

      <Text style={styles.label}>{t('disposalLabel')}</Text>
      <View style={styles.chips}>
        {DISPOSALS.map((d) => (
          <Chip
            key={d.value}
            label={t(d.key)}
            selected={disposal === d.value}
            onPress={() => setDisposal(d.value)}
          />
        ))}
      </View>

      <View style={{ height: 16 }} />
      <FormField
        label={t('notesLabel')}
        value={notes}
        onChangeText={setNotes}
        multiline
        maxLength={1000}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.primary, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={submit}>
        <Text style={styles.primaryText}>{busy ? t('working') : t('submitCollection')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 14 },
  safety: { backgroundColor: '#FBE9DF', borderRadius: 14, padding: 14, marginBottom: 8 },
  safetyTitle: { fontWeight: '800', color: colors.text, marginBottom: 4 },
  safetyText: { color: colors.text, lineHeight: 20, fontSize: 14 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 24, marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 8 },
  note: { color: colors.muted, lineHeight: 20, marginBottom: 8, fontSize: 13 },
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
  error: { color: '#B3261E', marginTop: 16, lineHeight: 20 },
  primary: {
    backgroundColor: colors.forest,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});