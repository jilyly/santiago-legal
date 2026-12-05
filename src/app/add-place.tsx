import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Redirect, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { PLACE_CATEGORIES, uploadPlacePhoto } from '../discover/store';
import { useLanguage } from '../i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

export default function AddPlaceScreen() {
  const { t } = useLanguage();
  const { session } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;
  const mapRef = useRef<MapView>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('restaurant');
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!session) return <Redirect href="/" />;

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
      mapRef.current?.animateToRegion({ ...here, latitudeDelta: 0.01, longitudeDelta: 0.01 });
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
    if (name.trim().length < 2) return setError(t('errPlaceName'));
    if (!pin) return setError(t('errPlacePin'));
    if (rating < 1) return setError(t('errRating'));
    setError('');
    setBusy(true);
    try {
      const id = Crypto.randomUUID();
      const photoPath = photo ? await uploadPlacePhoto(userId, id, photo) : null;
      const { data, error: err } = await supabase.rpc('submit_place', {
        p_id: id,
        p_name: name.trim(),
        p_category: category,
        p_address: address.trim() || null,
        p_lat: pin.latitude,
        p_lng: pin.longitude,
        p_photo_path: photoPath,
        p_rating: rating,
        p_body: body.trim(),
      });
      setBusy(false);
      if (err) return setError(`${err.message} (${t('needConnection')})`);
      const result = data as { status: string; place_id: string };
      if (result.status === 'duplicate') {
        Alert.alert(t('placeDuplicate'), undefined, [
          {
            text: t('viewPlace'),
            onPress: () =>
              router.replace({ pathname: '/place', params: { id: result.place_id } }),
          },
          { text: t('cancel'), style: 'cancel' },
        ]);
        return;
      }
      Alert.alert(t('placeSubmitted'), undefined, [
        { text: 'OK', onPress: () => router.replace('/discover') },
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
      <Text style={styles.title}>{t('discoverAddPlace')}</Text>

      <FormField label={t('placeName')} value={name} onChangeText={setName} maxLength={80} />

      <View style={styles.chips}>
        {PLACE_CATEGORIES.map((c) => (
          <Pressable
            key={c.value}
            onPress={() => setCategory(c.value)}
            style={[styles.chip, category === c.value && styles.chipOn]}>
            <Text style={[styles.chipText, category === c.value && styles.chipTextOn]}>
              {t(c.key)}
            </Text>
          </Pressable>
        ))}
      </View>

      <FormField
        label={t('placeAddress')}
        value={address}
        onChangeText={setAddress}
        maxLength={150}
      />

      <Text style={styles.note}>{t('placePinHint')}</Text>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude: 42.8,
          longitude: -5.0,
          latitudeDelta: 6,
          longitudeDelta: 8,
        }}
        onPress={(e) => setPin(e.nativeEvent.coordinate)}>
        {pin ? <Marker coordinate={pin} /> : null}
      </MapView>
      <Pressable style={[styles.outline, { marginTop: 10 }]} onPress={useMyLocation}>
        <Text style={styles.outlineText}>📍 {t('useMyLocation')}</Text>
      </Pressable>

      <Text style={styles.label}>{t('ratingLabel')}</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setRating(n)}>
            <Text style={styles.star}>{n <= rating ? '★' : '☆'}</Text>
          </Pressable>
        ))}
      </View>

      <FormField
        label={t('reviewLabel')}
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={500}
        style={{ minHeight: 90, textAlignVertical: 'top' }}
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
        <Text style={styles.primaryText}>{busy ? t('working') : t('submitPlace')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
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
  note: { color: colors.muted, marginBottom: 8, lineHeight: 20, fontSize: 13 },
  map: { height: 240, borderRadius: 16 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 18, marginBottom: 6 },
  stars: { flexDirection: 'row', gap: 6, marginBottom: 16 },
  star: { fontSize: 38, color: colors.terracotta },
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