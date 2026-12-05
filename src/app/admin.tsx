import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type Stats = {
  submitted_items: number;
  verified_items: number;
  verified_collections: number;
  pending_collections: number;
  participants: number;
  by_category: { category: string; items: number }[];
};
type Row = {
  id: string;
  collected_at: string;
  lat: number | null;
  lng: number | null;
  location_text: string | null;
  route: string | null;
  disposal: string;
  notes: string | null;
    user_reply: string | null;
  resubmit_count: number;
  collection_items: { category: string; quantity: number }[];
  collection_photos: { storage_path: string }[];
};

function csvCell(v: unknown) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function AdminScreen() {
    const router = useRouter();
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<'checking' | 'denied' | 'ok'>('checking');
  const [stats, setStats] = useState<Stats | null>(null);
  const [queue, setQueue] = useState<Row[]>([]);
  const [photos, setPhotos] = useState<Record<string, string[]>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [s, q] = await Promise.all([
      supabase.rpc('admin_env_stats'),
      supabase
        .from('collections')
        .select(
          'id, collected_at, lat, lng, location_text, route, disposal, notes, user_reply, resubmit_count, collection_items(category, quantity), collection_photos(storage_path)'
        )
        .eq('status', 'pending')
        .order('collected_at', { ascending: true })
        .limit(50),
    ]);
    if (s.error || !s.data) {
      setState('denied');
      return;
    }
    setStats(s.data as Stats);
    const rows = (q.data ?? []) as Row[];
    setQueue(rows);

    const urls: Record<string, string[]> = {};
    for (const r of rows) {
      const paths = r.collection_photos.map((p) => p.storage_path);
      if (paths.length === 0) continue;
      const { data } = await supabase.storage.from('evidence').createSignedUrls(paths, 3600);
      urls[r.id] = (data ?? [])
        .map((d) => d.signedUrl)
        .filter((u): u is string => Boolean(u));
    }
    setPhotos(urls);
    setState('ok');
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  async function review(id: string, decision: 'verified' | 'rejected' | 'needs_info') {
    setBusyId(id);
    setError('');
    const { error: err } = await supabase.rpc('review_collection', {
      p_id: id,
      p_decision: decision,
      p_note: notes[id]?.trim() || null,
    });
    setBusyId(null);
    if (err) return setError(err.message);
    await load();
  }

  async function exportCsv() {
    setError('');
    const { data, error: err } = await supabase
      .from('collections')
      .select(
        'id, collected_at, route, lat, lng, disposal, status, review_note, collection_items(category, quantity), collection_photos(id)'
      )
      .order('collected_at')
      .limit(1000);
    if (err || !data) return setError(err?.message ?? 'Export failed');

    const lines = [
      [
        'collection_id',
        'collected_at',
        'route',
        'latitude',
        'longitude',
        'category',
        'item_count',
        'verification_status',
        'disposal',
        'evidence_photos',
        'review_note',
      ].join(','),
    ];
    for (const c of data as any[]) {
      for (const it of c.collection_items) {
        lines.push(
          [
            c.id,
            c.collected_at,
            c.route,
            c.lat,
            c.lng,
            it.category,
            it.quantity,
            c.status,
            c.disposal,
            c.collection_photos.length,
            c.review_note,
          ]
            .map(csvCell)
            .join(',')
        );
      }
    }
    await Share.share({ message: lines.join('\n'), title: 'santiaGo! litter data' });
  }

  if (loading) return null;
  if (!session || state === 'denied') return <Redirect href="/trail" />;

  const maxCat = Math.max(1, ...(stats?.by_category ?? []).map((c) => Number(c.items)));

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
      <Text style={styles.title}>Admin dashboard</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {stats ? (
        <>
          <View style={styles.grid}>
            <View style={styles.card}>
              <Text style={styles.value}>{stats.submitted_items}</Text>
              <Text style={styles.label}>Items submitted</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.value}>{stats.verified_items}</Text>
              <Text style={styles.label}>Items verified</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.value}>{stats.verified_collections}</Text>
              <Text style={styles.label}>Verified collections</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.value}>{stats.pending_collections}</Text>
              <Text style={styles.label}>Pending collections</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.value}>{stats.participants}</Text>
              <Text style={styles.label}>Participants</Text>
            </View>
          </View>

          <Text style={styles.section}>Verified items by category</Text>
          {stats.by_category.length === 0 ? (
            <Text style={styles.note}>No verified records yet. This is not the same as zero litter.</Text>
          ) : (
            stats.by_category.map((c) => (
              <View key={c.category} style={styles.barRow}>
                <Text style={styles.barLabel}>{c.category}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[styles.barFill, { width: `${(Number(c.items) / maxCat) * 100}%` }]}
                  />
                </View>
                <Text style={styles.barValue}>{c.items}</Text>
              </View>
            ))
          )}
          <Text style={styles.note}>
            Figures come only from submissions that were verified. They describe what pilgrims
            reported, not all the litter on the Camino.
          </Text>
        </>
      ) : null}

            <Pressable style={styles.outline} onPress={() => router.push('/admin-analytics')}>
        <Text style={styles.outlineText}>📊 Analytics and charts</Text>
      </Pressable>
      <Pressable style={styles.outline} onPress={() => router.push('/admin-map')}>
        <Text style={styles.outlineText}>🗺️ Collection map</Text>
      </Pressable>
      <Pressable style={styles.outline} onPress={() => router.push('/admin-reports')}>
        <Text style={styles.outlineText}>📝 Report workspace</Text>
      </Pressable>
      <Pressable style={styles.outline} onPress={exportCsv}>
        <Text style={styles.outlineText}>Export data as CSV</Text>
      </Pressable>

      <Text style={styles.section}>Review queue ({queue.length})</Text>
      {queue.length === 0 ? <Text style={styles.note}>Nothing waiting for review.</Text> : null}

      {queue.map((r) => (
        <View key={r.id} style={styles.review}>
          <Text style={styles.reviewTitle}>
            {r.collection_items.reduce((n, i) => n + i.quantity, 0)} items ·{' '}
            {new Date(r.collected_at).toLocaleString()}
          </Text>
          <Text style={styles.reviewLine}>
            {r.collection_items.map((i) => `${i.category} × ${i.quantity}`).join(', ')}
          </Text>
          <Text style={styles.reviewLine}>
            {[r.route, r.location_text, r.lat !== null ? `${r.lat}, ${r.lng}` : null]
              .filter(Boolean)
              .join(' · ') || 'No location given'}
          </Text>
          <Text style={styles.reviewLine}>Disposal: {r.disposal}</Text>
          {r.notes ? <Text style={styles.reviewLine}>Notes: {r.notes}</Text> : null}
                    {r.user_reply ? (
            <Text style={[styles.reviewLine, { color: colors.terracotta, fontWeight: '700' }]}>
              Reply from the pilgrim (resubmission {r.resubmit_count}): {r.user_reply}
            </Text>
          ) : null}

          <ScrollView horizontal style={{ marginVertical: 10 }}>
            {(photos[r.id] ?? []).map((u) => (
              <Image key={u} source={{ uri: u }} style={styles.photo} />
            ))}
          </ScrollView>

          <FormField
            label="Note to the pilgrim (optional)"
            value={notes[r.id] ?? ''}
            onChangeText={(v) => setNotes((n) => ({ ...n, [r.id]: v }))}
          />
          <View style={styles.btns}>
            <Pressable
              style={[styles.verify, busyId === r.id && { opacity: 0.5 }]}
              disabled={busyId === r.id}
              onPress={() => review(r.id, 'verified')}>
              <Text style={styles.btnText}>Verify</Text>
            </Pressable>
            <Pressable
              style={[styles.info, busyId === r.id && { opacity: 0.5 }]}
              disabled={busyId === r.id}
              onPress={() => review(r.id, 'needs_info')}>
              <Text style={styles.btnText}>Needs info</Text>
            </Pressable>
            <Pressable
              style={[styles.reject, busyId === r.id && { opacity: 0.5 }]}
              disabled={busyId === r.id}
              onPress={() => review(r.id, 'rejected')}>
              <Text style={styles.btnText}>Reject</Text>
            </Pressable>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 16 },
  error: { color: '#B3261E', marginBottom: 10, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  value: { fontSize: 28, fontWeight: '800', color: colors.text },
  label: { fontSize: 13, color: colors.muted, marginTop: 4 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 26, marginBottom: 10 },
  note: { color: colors.muted, lineHeight: 20, marginTop: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  barLabel: { width: 120, fontSize: 13, color: colors.text },
  barTrack: { flex: 1, height: 14, backgroundColor: '#E4E6DD', borderRadius: 7, overflow: 'hidden' },
  barFill: { height: 14, backgroundColor: colors.forest },
  barValue: { width: 44, textAlign: 'right', fontWeight: '700', color: colors.text },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 22,
  },
  outlineText: { color: colors.forest, fontSize: 16, fontWeight: '700' },
  review: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 14,
  },
  reviewTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  reviewLine: { color: colors.text, lineHeight: 20, marginTop: 4, fontSize: 14 },
  photo: { width: 160, height: 160, borderRadius: 12, marginRight: 10 },
  btns: { flexDirection: 'row', gap: 8 },
  verify: { flex: 1, backgroundColor: colors.forest, padding: 14, borderRadius: 12, alignItems: 'center' },
  info: { flex: 1, backgroundColor: '#B8860B', padding: 14, borderRadius: 12, alignItems: 'center' },
  reject: { flex: 1, backgroundColor: '#B3261E', padding: 14, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
});