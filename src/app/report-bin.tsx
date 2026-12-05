import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import {
    BIN_REPORT_KINDS,
    BIN_TYPES,
    discardBinReport,
    enqueueBinReport,
    loadBinOutbox,
    loadCachedBins,
} from '../bins/store';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { useLanguage } from '../i18n';
import { useSync } from '../offline/SyncProvider';
import { colors } from '../theme';

export default function ReportBinScreen() {
  const { binId } = useLocalSearchParams<{ binId?: string }>();
  const { t } = useLanguage();
  const { session } = useAuth();
  const { syncNow } = useSync();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;
  const mapRef = useRef<MapView>(null);

  const kinds = BIN_REPORT_KINDS.filter((k) => (binId ? k.existing : !k.existing));
  const [kind, setKind] = useState(binId ? '' : 'new_bin');
  const [binType, setBinType] = useState('unknown');
  const [description, setDescription] = useState('');
  const [pin, setPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [center, setCenter] = useState({ latitude: 42.8, longitude: -5.0, delta: 6 });

  useEffect(() => {
    if (!binId) return;
    loadCachedBins().then(({ bins }) => {
      const b = bins.find((x) => x.id === binId);
      if (b) setCenter({ latitude: b.lat, longitude: b.lng, delta: 0.01 });
    });
  }, [binId]);

  if (!session) return <Redirect href="/" />;

  const def = BIN_REPORT_KINDS.find((k) => k.value === kind);

  async function useMyLocation() {
    setError('');
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return setError(t('locationDenied'));
    try {
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const here = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setPin(here);
      mapRef.current?.animateToRegion({ ...here, latitudeDelta: 0.005, longitudeDelta: 0.005 });
    } catch {
      setError(t('locationDenied'));
    }
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setError(t('errCamera'));
    const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!res.canceled) setPhoto(res.assets[0].uri);
  }

  async function choosePhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled) setPhoto(res.assets[0].uri);
  }

  async function submit() {
    if (!userId) return;
    if (!def) return setError(t('errRepKind'));
    if (def.pin && !pin) return setError(t('errRepPin'));
    setError('');
    setBusy(true);
    try {
      const id = Crypto.randomUUID();
      await enqueueBinReport({
        id,
        userId,
        binId: binId ?? null,
        category: def.value,
        lat: def.pin && pin ? pin.latitude : null,
        lng: def.pin && pin ? pin.longitude : null,
        binType: def.details ? binType : null,
        description: description.trim(),
        photoUri: photo,
      });
      await syncNow();
      const draft = (await loadBinOutbox(userId)).find((d) => d.id === id);
      if (draft?.error && !/network|fetch|timeout|offline/i.test(draft.error)) {
        await discardBinReport(id);
        setBusy(false);
        return setError(draft.error);
      }
      setBusy(false);
      Alert.alert(draft ? t('savedOffline') : t('repSaved'), undefined, [
        { text: 'OK', onPress: () => router.back() },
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
      <Text style={styles.title}>{t('reportBinTitle')}</Text>

      {binId ? (
        <>
          <Text style={styles.label}>{t('repWhat')}</Text>
          <View style={styles.chips}>
            {kinds.map((k) => (
              <Pressable
                key={k.value}
                onPress={() => setKind(k.value)}
                style={[styles.chip, kind === k.value && styles.chipOn]}>
                <Text style={[styles.chipText, kind === k.value && styles.chipTextOn]}>
                  {t(k.key)}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      {def?.pin ? (
        <>
          <Text style={styles.note}>{t('repPin')}</Text>
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={{
              latitude: center.latitude,
              longitude: center.longitude,
              latitudeDelta: center.delta,
              longitudeDelta: center.delta,
            }}
            onPress={(e) => setPin(e.nativeEvent.coordinate)}>
            {pin ? <Marker coordinate={pin} /> : null}
          </MapView>
          <Pressable style={[styles.outline, { marginTop: 10 }]} onPress={useMyLocation}>
            <Text style={styles.outlineText}>📍 {t('useMyLocation')}</Text>
          </Pressable>
        </>
      ) : null}

      {def?.details ? (
        <>
          <Text style={styles.label}>{t('repTypeLabel')}</Text>
          <View style={styles.chips}>
            {BIN_TYPES.map((b) => (
              <Pressable
                key={b.value}
                onPress={() => setBinType(b.value)}
                style={[styles.chip, binType === b.value && styles.chipOn]}>
                <Text style={[styles.chipText, binType === b.value && styles.chipTextOn]}>
                  {t(b.key)}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      <View style={{ height: 14 }} />
      <FormField
        label={t('repDesc')}
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={300}
        style={{ minHeight: 80, textAlignVertical: 'top' }}
      />

      {photo ? (
        <View style={styles.thumbWrap}>
          <Image source={{ uri: photo }} style={styles.thumb} />
          <Pressable onPress={() => setPhoto(null)}>
            <Text style={styles.remove}>{t('removePhoto')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.btnRow}>
          <Pressable style={styles.outline} onPress={takePhoto}>
            <Text style={styles.outlineText}>📷 {t('takePhoto')}</Text>
          </Pressable>
          <Pressable style={styles.outline} onPress={choosePhoto}>
            <Text style={styles.outlineText}>🖼️ {t('choosePhoto')}</Text>
          </Pressable>
        </View>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.primary, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={submit}>
        <Text style={styles.primaryText}>{busy ? t('working') : t('repSubmit')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 8, marginTop: 6 },
  note: { color: colors.muted, marginBottom: 8, marginTop: 12, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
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
  map: { height: 240, borderRadius: 16 },
  thumbWrap: { alignItems: 'flex-start', marginBottom: 8 },
  thumb: { width: 110, height: 110, borderRadius: 12 },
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
    marginTop: 20,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});