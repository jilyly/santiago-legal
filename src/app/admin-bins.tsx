import { Redirect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import { BIN_TYPES } from '../bins/store';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { formatDate } from '../lib/geo';
import { openInMaps } from '../lib/maps';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type Rep = {
  id: string;
  bin_id: string | null;
  category: string;
  lat: number | null;
  lng: number | null;
  bin_type: string | null;
  description: string | null;
  photo_path: string | null;
  created_at: string;
  bin_lat: number | null;
  bin_lng: number | null;
  bin_description: string | null;
  independent_reports: number;
};

export default function AdminBinsScreen() {
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const [state, setState] = useState<'checking' | 'denied' | 'ok'>('checking');
  const [reports, setReports] = useState<Rep[]>([]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [forceId, setForceId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [pin, setPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [binType, setBinType] = useState('general');
  const [desc, setDesc] = useState('');
  const [routeName, setRouteName] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.rpc('admin_pending_bin_reports');
    if (err) {
      setState('denied');
      return;
    }
    const rows = (data ?? []) as Rep[];
    setReports(rows);
    const urls: Record<string, string> = {};
    for (const r of rows) {
      if (!r.photo_path) continue;
      const res = await supabase.storage.from('bin-reports').createSignedUrl(r.photo_path, 3600);
      if (res.data?.signedUrl) urls[r.id] = res.data.signedUrl;
    }
    setPhotos(urls);
    setState('ok');
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  async function decide(id: string, decision: 'approved' | 'rejected' | 'needs_info', force = false) {
    setBusy(id);
    setError('');
    setMessage('');
    const { error: err } = await supabase.rpc('review_bin_report', {
      p_report_id: id,
      p_decision: decision,
      p_note: notes[id]?.trim() || null,
      p_force: force,
    });
    setBusy(null);
    if (err) {
      if (err.message.includes('ONE_REPORT')) {
        setForceId(id);
        return setError(err.message.replace('ONE_REPORT: ', ''));
      }
      return setError(err.message);
    }
    setForceId(null);
    await load();
  }

  async function addBin() {
    if (!pin) return setError('Tap the map to place the pin first.');
    setBusy('add');
    setError('');
    setMessage('');
    const { error: err } = await supabase.rpc('admin_add_bin', {
      p_lat: pin.latitude,
      p_lng: pin.longitude,
      p_type: binType,
      p_description: desc.trim() || null,
      p_route: routeName.trim() || null,
    });
    setBusy(null);
    if (err) return setError(err.message);
    setMessage('Bin added to the map.');
    setPin(null);
    setDesc('');
  }

  if (loading) return null;
  if (!session || state === 'denied') return <Redirect href="/trail" />;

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
      <Text style={styles.title}>Bin reports</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}

      <Text style={styles.section}>Waiting for review ({reports.length})</Text>
      {reports.length === 0 && state === 'ok' ? <Text style={styles.note}>Nothing waiting.</Text> : null}

      {reports.map((r) => {
        const lat = r.lat ?? r.bin_lat;
        const lng = r.lng ?? r.bin_lng;
        return (
          <View key={r.id} style={styles.card}>
            <Text style={styles.cardTitle}>{r.category.replace('_', ' ')}</Text>
            <Text style={styles.meta}>
              {formatDate(r.created_at)} · {r.independent_reports} independent report(s) of this kind
            </Text>
            {r.bin_description ? <Text style={styles.line}>Bin: {r.bin_description}</Text> : null}
            {r.bin_type ? (
              <Text style={styles.line}>
                Type: {BIN_TYPES.find((b) => b.value === r.bin_type)?.value ?? r.bin_type}
              </Text>
            ) : null}
            {r.description ? <Text style={styles.line}>“{r.description}”</Text> : null}
            {photos[r.id] ? <Image source={{ uri: photos[r.id] }} style={styles.photo} /> : null}
            {lat !== null && lng !== null ? (
              <Pressable onPress={() => openInMaps('Report', lat, lng)}>
                <Text style={styles.link}>Check the location in Maps</Text>
              </Pressable>
            ) : null}
            <FormField
              label="Note (optional)"
              value={notes[r.id] ?? ''}
              onChangeText={(v) => setNotes((n) => ({ ...n, [r.id]: v }))}
            />
            <View style={styles.btns}>
              <Pressable
                style={[styles.keep, busy === r.id && { opacity: 0.5 }]}
                disabled={busy === r.id}
                onPress={() => decide(r.id, 'approved', forceId === r.id)}>
                <Text style={styles.btnText}>{forceId === r.id ? 'Approve anyway' : 'Approve'}</Text>
              </Pressable>
              <Pressable
                style={[styles.info, busy === r.id && { opacity: 0.5 }]}
                disabled={busy === r.id}
                onPress={() => decide(r.id, 'needs_info')}>
                <Text style={styles.btnText}>Needs info</Text>
              </Pressable>
              <Pressable
                style={[styles.reject, busy === r.id && { opacity: 0.5 }]}
                disabled={busy === r.id}
                onPress={() => decide(r.id, 'rejected')}>
                <Text style={styles.btnText}>Reject</Text>
              </Pressable>
            </View>
          </View>
        );
      })}

      <Text style={styles.section}>Add a bin you have checked</Text>
      <Text style={styles.note}>Tap the map where the bin is. Only add bins you are sure about.</Text>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{ latitude: 42.8, longitude: -5.0, latitudeDelta: 6, longitudeDelta: 8 }}
        onPress={(e) => setPin(e.nativeEvent.coordinate)}>
        {pin ? <Marker coordinate={pin} /> : null}
      </MapView>
      <View style={styles.chips}>
        {BIN_TYPES.map((b) => (
          <Pressable
            key={b.value}
            onPress={() => setBinType(b.value)}
            style={[styles.chip, binType === b.value && styles.chipOn]}>
            <Text style={[styles.chipText, binType === b.value && styles.chipTextOn]}>{b.value}</Text>
          </Pressable>
        ))}
      </View>
      <FormField label="Description (optional)" value={desc} onChangeText={setDesc} maxLength={200} />
      <FormField label="Route (optional)" value={routeName} onChangeText={setRouteName} maxLength={80} />
      <Pressable
        style={[styles.primary, busy === 'add' && { opacity: 0.5 }]}
        disabled={busy === 'add'}
        onPress={addBin}>
        <Text style={styles.primaryText}>Add bin</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 6 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 24, marginBottom: 8 },
  note: { color: colors.muted, lineHeight: 20, marginBottom: 8 },
  error: { color: '#B3261E', marginBottom: 8, lineHeight: 20 },
  success: { color: colors.forest, fontWeight: '700', marginBottom: 8 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 14,
  },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.forest, textTransform: 'capitalize' },
  meta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  line: { color: colors.text, lineHeight: 21, marginTop: 6 },
  photo: { width: '100%', height: 180, borderRadius: 12, marginTop: 10 },
  link: { color: colors.terracotta, textDecorationLine: 'underline', marginVertical: 8 },
  btns: { flexDirection: 'row', gap: 8 },
  keep: { flex: 1, backgroundColor: colors.forest, padding: 12, borderRadius: 12, alignItems: 'center' },
  info: { flex: 1, backgroundColor: '#B8860B', padding: 12, borderRadius: 12, alignItems: 'center' },
  reject: { flex: 1, backgroundColor: '#B3261E', padding: 12, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
  map: { height: 240, borderRadius: 16, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 12 },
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
  primary: { backgroundColor: colors.forest, padding: 16, borderRadius: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});