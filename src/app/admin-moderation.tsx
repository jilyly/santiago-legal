import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import { photoUrl } from '../discover/store';
import { openInMaps } from '../lib/maps';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type Rep = {
  report_id: number;
  target_type: string;
  target_id: string;
  reason: string;
  reported_at: string;
  post_body: string | null;
  post_status: string | null;
  report_count: number;
};
type Pending = {
  id: string;
  name: string;
  category: string;
  address_text: string | null;
  lat: number;
  lng: number;
  photo_path: string | null;
  rating: number | null;
  review_body: string | null;
  created_at: string;
};

export default function ModerationScreen() {
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<'checking' | 'denied' | 'ok'>('checking');
  const [reports, setReports] = useState<Rep[]>([]);
  const [places, setPlaces] = useState<Pending[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [r, p] = await Promise.all([
      supabase.rpc('admin_open_reports'),
      supabase.rpc('admin_pending_places'),
    ]);
    if (r.error || p.error) {
      setState('denied');
      return;
    }
    setReports((r.data ?? []) as Rep[]);
    setPlaces((p.data ?? []) as Pending[]);
    setState('ok');
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  async function act(id: number, action: 'dismiss' | 'hide' | 'remove' | 'restrict') {
    setBusy(`r${id}`);
    setError('');
    const { error: err } = await supabase.rpc('resolve_report', {
      p_report_id: id,
      p_action: action,
    });
    setBusy(null);
    if (err) return setError(err.message);
    await load();
  }

  async function decide(id: string, decision: 'approved' | 'rejected') {
    setBusy(`p${id}`);
    setError('');
    const { error: err } = await supabase.rpc('review_place', {
      p_id: id,
      p_decision: decision,
    });
    setBusy(null);
    if (err) return setError(err.message);
    await load();
  }

  if (loading) return null;
  if (!session || state === 'denied') return <Redirect href="/trail" />;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 48,
      }}>
      <BackButton />
      <Text style={styles.title}>Moderation</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.section}>New places waiting ({places.length})</Text>
      {places.length === 0 && state === 'ok' ? <Text style={styles.note}>None waiting.</Text> : null}
      {places.map((p) => (
        <View key={p.id} style={styles.card}>
          {p.photo_path ? <Image source={{ uri: photoUrl(p.photo_path) }} style={styles.photo} /> : null}
          <Text style={styles.body}>{p.name}</Text>
          <Text style={styles.meta}>
            {p.category}
            {p.address_text ? ` · ${p.address_text}` : ''} · {p.lat.toFixed(4)}, {p.lng.toFixed(4)}
          </Text>
          {p.rating ? (
            <Text style={styles.meta}>
              {'★'.repeat(p.rating)} {p.review_body ?? ''}
            </Text>
          ) : null}
          <Pressable onPress={() => openInMaps(p.name, p.lat, p.lng)}>
            <Text style={styles.link}>Check the location in Maps</Text>
          </Pressable>
          <View style={styles.btns}>
            <Pressable
              style={[styles.keep, busy === `p${p.id}` && { opacity: 0.5 }]}
              disabled={busy === `p${p.id}`}
              onPress={() => decide(p.id, 'approved')}>
              <Text style={styles.btnText}>Approve</Text>
            </Pressable>
            <Pressable
              style={[styles.remove, busy === `p${p.id}` && { opacity: 0.5 }]}
              disabled={busy === `p${p.id}`}
              onPress={() => decide(p.id, 'rejected')}>
              <Text style={styles.btnText}>Reject</Text>
            </Pressable>
          </View>
        </View>
      ))}

      <Text style={styles.section}>Reports ({reports.length})</Text>
      {reports.length === 0 && state === 'ok' ? <Text style={styles.note}>No open reports.</Text> : null}
      {reports.map((r) => (
        <View key={r.report_id} style={styles.card}>
          <Text style={styles.meta}>
            {r.target_type.replace('_', ' ')} · {r.report_count} report(s) · currently{' '}
            {r.post_status ?? 'missing'}
          </Text>
          <Text style={styles.body}>{r.post_body ?? '(no longer exists)'}</Text>
          <Text style={styles.meta}>Reason: {r.reason || 'not given'}</Text>
          <View style={styles.btns}>
            <Pressable
              style={[styles.keep, busy === `r${r.report_id}` && { opacity: 0.5 }]}
              disabled={busy === `r${r.report_id}`}
              onPress={() => act(r.report_id, 'dismiss')}>
              <Text style={styles.btnText}>Keep visible</Text>
            </Pressable>
            <Pressable
              style={[styles.hide, busy === `r${r.report_id}` && { opacity: 0.5 }]}
              disabled={busy === `r${r.report_id}`}
              onPress={() => act(r.report_id, 'hide')}>
              <Text style={styles.btnText}>Hide</Text>
            </Pressable>
            <Pressable
              style={[styles.remove, busy === `r${r.report_id}` && { opacity: 0.5 }]}
              disabled={busy === `r${r.report_id}`}
              onPress={() => act(r.report_id, 'remove')}>
              <Text style={styles.btnText}>Remove</Text>
            </Pressable>
                        {r.target_type === 'message' ? (
              <Pressable
                style={[styles.hide, { flex: 1 }, busy === `r${r.report_id}` && { opacity: 0.5 }]}
                disabled={busy === `r${r.report_id}`}
                onPress={() => act(r.report_id, 'restrict')}>
                <Text style={styles.btnText}>Restrict sender</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 8 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 22, marginBottom: 10 },
  note: { color: colors.muted },
  error: { color: '#B3261E', marginBottom: 10 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 14,
  },
  photo: { width: '100%', height: 150, borderRadius: 12, marginBottom: 10 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 6 },
  body: { fontSize: 16, lineHeight: 23, color: colors.text },
  link: { color: colors.terracotta, textDecorationLine: 'underline', marginTop: 8 },
  btns: { flexDirection: 'row', gap: 8, marginTop: 12 },
  keep: { flex: 1, backgroundColor: colors.forest, padding: 12, borderRadius: 12, alignItems: 'center' },
  hide: { flex: 1, backgroundColor: '#B8860B', padding: 12, borderRadius: 12, alignItems: 'center' },
  remove: { flex: 1, backgroundColor: '#B3261E', padding: 12, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
});