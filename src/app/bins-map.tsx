import * as Location from 'expo-location';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Callout, Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    Bin,
    BIN_TYPES,
    CONDITION_KEYS,
    loadBins,
    UnverifiedBin,
} from '../bins/store';
import BackButton from '../components/BackButton';
import { useLanguage } from '../i18n';
import { distanceKm, formatDate, formatDistance } from '../lib/geo';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

function pinFor(b: Bin) {
  if (b.condition === 'ok') return 'green';
  if (b.condition === 'full' || b.condition === 'poor') return 'orange';
  return 'red';
}

export default function BinsMapScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);

  const [view, setView] = useState<'map' | 'list'>('map');
  const [bins, setBins] = useState<Bin[]>([]);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [unverified, setUnverified] = useState<UnverifiedBin[]>([]);
  const [showUnverified, setShowUnverified] = useState(false);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);

  const load = useCallback(async () => {
    const res = await loadBins();
    setBins(res.bins);
    setSavedAt(res.savedAt);
    setOffline(res.offline);
    const u = await supabase.rpc('unverified_new_bins');
    setUnverified(u.error || !u.data ? [] : (u.data as UnverifiedBin[]));
    if (res.bins.length > 0) {
      setTimeout(() => {
        mapRef.current?.fitToCoordinates(
          res.bins.map((b) => ({ latitude: b.lat, longitude: b.lng })),
          { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true }
        );
      }, 500);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function locate() {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return;
    try {
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setMe(here);
      mapRef.current?.animateToRegion({
        latitude: here.lat,
        longitude: here.lng,
        latitudeDelta: 0.03,
        longitudeDelta: 0.03,
      });
    } catch {
      // location is optional
    }
  }

  const listed = me
    ? [...bins].sort((a, b) => distanceKm(me, a) - distanceKm(me, b))
    : bins;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <BackButton />
        <View style={styles.segment}>
          {(['map', 'list'] as const).map((k) => (
            <Pressable
              key={k}
              onPress={() => setView(k)}
              style={[styles.seg, view === k && styles.segOn]}>
              <Text style={[styles.segText, view === k && styles.segTextOn]}>
                {k === 'map' ? t('viewMap') : t('viewList')}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {savedAt ? (
        <Text style={[styles.saved, offline && { color: colors.terracotta }]}>
          {t('binsSavedAt')} {formatDate(savedAt)}
        </Text>
      ) : null}

      <View style={{ flex: 1 }}>
        {view === 'map' ? (
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            showsUserLocation={me !== null}
            initialRegion={{
              latitude: 42.8,
              longitude: -5.0,
              latitudeDelta: 6,
              longitudeDelta: 8,
            }}>
            {bins.map((b) => {
              const type = BIN_TYPES.find((x) => x.value === b.bin_type);
              return (
                <Marker
                  key={b.id}
                  coordinate={{ latitude: b.lat, longitude: b.lng }}
                  pinColor={pinFor(b)}>
                  <Callout onPress={() => router.push({ pathname: '/bin', params: { id: b.id } })}>
                    <View style={styles.callout}>
                      <Text style={styles.calloutTitle}>{type ? t(type.key) : b.bin_type}</Text>
                      <Text style={styles.calloutMeta}>
                        {t(CONDITION_KEYS[b.condition] ?? 'condOk')}
                      </Text>
                    </View>
                  </Callout>
                </Marker>
              );
            })}
            {showUnverified
              ? unverified.map((u) => (
                  <Marker
                    key={u.id}
                    coordinate={{ latitude: u.lat, longitude: u.lng }}
                    pinColor="blue">
                    <Callout>
                      <View style={styles.callout}>
                        <Text style={styles.calloutTitle}>{t('binUnverifiedLabel')}</Text>
                        {u.description ? (
                          <Text style={styles.calloutMeta}>{u.description}</Text>
                        ) : null}
                      </View>
                    </Callout>
                  </Marker>
                ))
              : null}
          </MapView>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
            {me ? <Text style={styles.saved}>{t('binsSortedNear')}</Text> : null}
            {listed.length === 0 ? <Text style={styles.empty}>{t('binsEmpty')}</Text> : null}
            {listed.map((b) => {
              const type = BIN_TYPES.find((x) => x.value === b.bin_type);
              return (
                <Pressable
                  key={b.id}
                  style={styles.card}
                  onPress={() => router.push({ pathname: '/bin', params: { id: b.id } })}>
                  <Text style={styles.cardTitle}>
                    {type ? t(type.key) : b.bin_type}
                    {me ? `  ·  ${formatDistance(distanceKm(me, b))}` : ''}
                  </Text>
                  {b.description ? <Text style={styles.cardLine}>{b.description}</Text> : null}
                  {b.route ? <Text style={styles.cardMeta}>{b.route}</Text> : null}
                  <Text style={styles.cardMeta}>{t(CONDITION_KEYS[b.condition] ?? 'condOk')}</Text>
                  <Text style={styles.cardMeta}>
                    {b.last_confirmed_at
                      ? `${t('binLastConfirmed')}: ${formatDate(b.last_confirmed_at)}`
                      : t('binNeverConfirmed')}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 8 }]}>
        <Pressable style={styles.small} onPress={locate}>
          <Text style={styles.smallText}>📍</Text>
        </Pressable>
        <Pressable
          style={[styles.small, showUnverified && styles.smallOn]}
          onPress={() => setShowUnverified((v) => !v)}>
          <Text style={[styles.smallText, showUnverified && { color: '#fff' }]}>
            {t('binsShowUnverified')}
          </Text>
        </Pressable>
        <Pressable style={styles.primary} onPress={() => router.push('/report-bin')}>
          <Text style={styles.primaryText}>＋ {t('binsReportNew')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  segment: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  seg: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sage,
    backgroundColor: '#fff',
  },
  segOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  segText: { color: colors.text, fontWeight: '600' },
  segTextOn: { color: '#fff' },
  saved: { color: colors.muted, fontSize: 12, paddingHorizontal: 16, marginBottom: 6 },
  empty: { color: colors.muted, lineHeight: 22, marginTop: 10 },
  callout: { minWidth: 160, padding: 4 },
  calloutTitle: { fontWeight: '800', fontSize: 14 },
  calloutMeta: { color: colors.muted, marginTop: 2 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.forest },
  cardLine: { color: colors.text, marginTop: 4, lineHeight: 20 },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  bottom: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: colors.cream,
  },
  small: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.sage,
    backgroundColor: '#fff',
    justifyContent: 'center',
  },
  smallOn: { backgroundColor: '#2D6CDF', borderColor: '#2D6CDF' },
  smallText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  primary: {
    flex: 1,
    backgroundColor: colors.terracotta,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});