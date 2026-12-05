import { Redirect } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Callout, Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FilterBar, { analyticsParams, datesOk, defaultFilters, Filters } from '../admin/filters';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import { CATEGORIES } from '../lib/categories';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type Point = {
  lat: number;
  lng: number;
  items: number;
  status?: string;
  collected_at?: string;
  route?: string | null;
  collections?: number;
};
type MapData = { mode: 'points' | 'grid'; total: number; data: Point[] };

const GRIDS: { label: string; value: number | null }[] = [
  { label: 'Each collection', value: null },
  { label: 'About 5 km cells', value: 0.05 },
  { label: 'About 25 km cells', value: 0.25 },
];

export default function AdminMapScreen() {
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [category, setCategory] = useState<string | null>(null);
  const [grid, setGrid] = useState<number | null>(null);
  const [routes, setRoutes] = useState<string[]>([]);
  const [result, setResult] = useState<MapData | null>(null);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(f: Filters, cat: string | null, g: number | null) {
    setBusy(true);
    setError('');
    const params = analyticsParams(f);
    const { data, error: err } = await supabase.rpc('admin_collection_map', {
      p_from: params.p_from,
      p_to: params.p_to,
      p_route: params.p_route,
      p_status: params.p_status,
      p_category: cat,
      p_grid: g,
    });
    setBusy(false);
    if (err) {
      if (err.message.includes('not allowed')) return setDenied(true);
      return setError(err.message);
    }
    const md = data as MapData;
    setResult(md);
    if (md.data.length > 0) {
      setTimeout(() => {
        mapRef.current?.fitToCoordinates(
          md.data.map((p) => ({ latitude: p.lat, longitude: p.lng })),
          { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true }
        );
      }, 400);
    }
  }

  useEffect(() => {
    if (!session) return;
    run(defaultFilters, null, null);
    supabase.rpc('admin_analytics', analyticsParams(defaultFilters)).then(({ data }) => {
      const list = (data as { routes_available?: string[] } | null)?.routes_available;
      if (list) setRoutes(list);
    });
  }, [session]);

  function apply() {
    if (!datesOk(filters)) return setError('Dates must look like 2026-11-28, or be left empty.');
    run(filters, category, grid);
  }

  if (loading) return null;
  if (!session || denied) return <Redirect href="/trail" />;

  const maxItems = Math.max(1, ...(result?.data ?? []).map((p) => Number(p.items)));

  return (
    <View style={styles.screen}>
      <ScrollView
        style={{ maxHeight: '52%' }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12 }}>
        <BackButton />
        <Text style={styles.title}>Collection map</Text>
        <FilterBar filters={filters} onChange={setFilters} routes={routes} showBucket={false} />

        <View style={styles.chips}>
          <Pressable style={[styles.chip, category === null && styles.chipOn]} onPress={() => setCategory(null)}>
            <Text style={[styles.chipText, category === null && styles.chipTextOn]}>All categories</Text>
          </Pressable>
          {CATEGORIES.map((c) => (
            <Pressable key={c} style={[styles.chip, category === c && styles.chipOn]} onPress={() => setCategory(c)}>
              <Text style={[styles.chipText, category === c && styles.chipTextOn]}>{c}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.chips}>
          {GRIDS.map((g) => (
            <Pressable key={g.label} style={[styles.chip, grid === g.value && styles.chipOn]} onPress={() => setGrid(g.value)}>
              <Text style={[styles.chipText, grid === g.value && styles.chipTextOn]}>{g.label}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable style={[styles.primary, busy && { opacity: 0.6 }]} disabled={busy} onPress={apply}>
          <Text style={styles.primaryText}>{busy ? 'Working…' : 'Apply'}</Text>
        </Pressable>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {result ? (
          <Text style={styles.note}>
            {result.total} collections with a location match.
            {result.mode === 'points' && result.total > 500 ? ' Showing the newest 500. Use cells to see all.' : ''}
            {' '}Collections without a location are not on this map.
          </Text>
        ) : null}
      </ScrollView>

      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        initialRegion={{ latitude: 42.8, longitude: -5.0, latitudeDelta: 6, longitudeDelta: 8 }}>
        {(result?.data ?? []).map((p, i) =>
          result?.mode === 'grid' ? (
            <Marker key={`g${i}`} coordinate={{ latitude: p.lat, longitude: p.lng }}>
              <View
                style={[
                  styles.bubble,
                  { width: 28 + (Number(p.items) / maxItems) * 40, height: 28 + (Number(p.items) / maxItems) * 40 },
                ]}>
                <Text style={styles.bubbleText}>{p.items}</Text>
              </View>
              <Callout>
                <Text>
                  {p.items} items in {p.collections} collections
                </Text>
              </Callout>
            </Marker>
          ) : (
            <Marker
              key={`p${i}`}
              coordinate={{ latitude: p.lat, longitude: p.lng }}
              pinColor={p.status === 'verified' ? 'green' : 'orange'}>
              <Callout>
                <View style={{ minWidth: 150 }}>
                  <Text style={{ fontWeight: '800' }}>{p.items} items</Text>
                  <Text>{p.status}</Text>
                  {p.route ? <Text>{p.route}</Text> : null}
                  {p.collected_at ? <Text>{new Date(p.collected_at).toLocaleDateString()}</Text> : null}
                </View>
              </Callout>
            </Marker>
          )
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 24, fontWeight: '800', color: colors.forest, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sage,
    backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextOn: { color: '#fff', fontWeight: '700' },
  primary: { backgroundColor: colors.forest, padding: 12, borderRadius: 12, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  error: { color: '#B3261E', marginTop: 8 },
  note: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 8 },
  bubble: {
    backgroundColor: 'rgba(200,102,75,0.85)',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  bubbleText: { color: '#fff', fontWeight: '800', fontSize: 12 },
});