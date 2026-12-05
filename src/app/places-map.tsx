import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Callout, Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BackButton from '../components/BackButton';
import { cacheJson, loadCachedJson, PLACE_CATEGORIES, PlaceRow } from '../discover/store';
import { useLanguage } from '../i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

export default function PlacesMapScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const [places, setPlaces] = useState<PlaceRow[]>([]);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.rpc('places_list');
      let rows: PlaceRow[];
      if (error || !data) {
        rows = await loadCachedJson<PlaceRow[]>('places', []);
      } else {
        rows = data as PlaceRow[];
        cacheJson('places', rows);
      }
      setPlaces(rows);
      if (rows.length > 0) {
        setTimeout(() => {
          mapRef.current?.fitToCoordinates(
            rows.map((p) => ({ latitude: p.lat, longitude: p.lng })),
            { edgePadding: { top: 120, right: 60, bottom: 60, left: 60 }, animated: true }
          );
        }, 400);
      }
    })();
  }, []);

  return (
    <View style={styles.screen}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{
          latitude: 42.8,
          longitude: -5.0,
          latitudeDelta: 6,
          longitudeDelta: 8,
        }}>
        {places.map((p) => {
          const cat = PLACE_CATEGORIES.find((c) => c.value === p.category);
          return (
            <Marker
              key={p.id}
              coordinate={{ latitude: p.lat, longitude: p.lng }}
              pinColor={cat?.color}>
              <Callout onPress={() => router.push({ pathname: '/place', params: { id: p.id } })}>
                <View style={styles.callout}>
                  <Text style={styles.calloutTitle}>{p.name}</Text>
                  <Text style={styles.calloutMeta}>
                    {cat ? t(cat.key) : p.category}
                    {p.avg_rating !== null ? `  ★ ${p.avg_rating}` : ''}
                  </Text>
                </View>
              </Callout>
            </Marker>
          );
        })}
      </MapView>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <BackButton />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  top: {
    position: 'absolute',
    left: 16,
    top: 0,
    backgroundColor: 'rgba(247,241,227,0.92)',
    borderRadius: 14,
    paddingHorizontal: 12,
    marginTop: 8,
  },
  callout: { minWidth: 150, padding: 4 },
  calloutTitle: { fontWeight: '800', fontSize: 15 },
  calloutMeta: { color: colors.muted, marginTop: 2 },
});