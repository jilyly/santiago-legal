import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import { loadRoutes, RouteInfo } from '../bins/store';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type PendingTip = { id: string; route_name: string; body: string; created_at: string };

export default function AdminRoutesScreen() {
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<'checking' | 'denied' | 'ok'>('checking');
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [tips, setTips] = useState<PendingTip[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [rName, setRName] = useState('');
  const [rSummary, setRSummary] = useState('');
  const [rSource, setRSource] = useState('');

  const [sRoute, setSRoute] = useState('');
  const [sName, setSName] = useState('');
  const [sStart, setSStart] = useState('');
  const [sEnd, setSEnd] = useState('');
  const [sDist, setSDist] = useState('');
  const [sNotes, setSNotes] = useState('');
  const [sSource, setSSource] = useState('');

  const load = useCallback(async () => {
    const t = await supabase.rpc('admin_pending_tips');
    if (t.error) {
      setState('denied');
      return;
    }
    setTips((t.data ?? []) as PendingTip[]);
    const res = await loadRoutes();
    setRoutes(res.routes);
    setState('ok');
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  async function saveRoute() {
    setError('');
    setMessage('');
    const { error: err } = await supabase.rpc('admin_save_route', {
      p_name: rName,
      p_summary: rSummary || null,
      p_source: rSource || null,
    });
    if (err) return setError(err.message);
    setMessage('Route saved.');
    setRName('');
    setRSummary('');
    setRSource('');
    await load();
  }

  async function addSection() {
    setError('');
    setMessage('');
    if (!sRoute) return setError('Choose a route first.');
    const dist = sDist.trim() ? Number(sDist.replace(',', '.')) : null;
    if (dist !== null && Number.isNaN(dist)) return setError('Distance must be a number.');
    const { error: err } = await supabase.rpc('admin_add_section', {
      p_route_id: sRoute,
      p_name: sName,
      p_start: sStart || null,
      p_end: sEnd || null,
      p_distance: dist,
      p_notes: sNotes || null,
      p_source: sSource || null,
    });
    if (err) return setError(err.message);
    setMessage('Section added.');
    setSName('');
    setSStart('');
    setSEnd('');
    setSDist('');
    setSNotes('');
    await load();
  }

  async function remove(kind: 'section' | 'route', id: string) {
    setError('');
    const { error: err } = await supabase.rpc(
      kind === 'section' ? 'admin_delete_section' : 'admin_delete_route',
      { p_id: id }
    );
    if (err) return setError(err.message);
    await load();
  }

  async function reviewTip(id: string, decision: 'approved' | 'rejected') {
    setError('');
    const { error: err } = await supabase.rpc('review_tip', { p_id: id, p_decision: decision });
    if (err) return setError(err.message);
    await load();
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
      <Text style={styles.title}>Routes and tips</Text>
      <Text style={styles.note}>
        Only enter what you can source. Leave distance empty if you do not have a reliable
        figure, and always fill in the source.
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}

      <Text style={styles.section}>Add or update a route</Text>
      <FormField label="Route name (for example: Camino Francés)" value={rName} onChangeText={setRName} maxLength={80} />
      <FormField label="Summary (optional)" value={rSummary} onChangeText={setRSummary} multiline maxLength={600} />
      <FormField label="Source (required in practice)" value={rSource} onChangeText={setRSource} maxLength={200} />
      <Pressable style={styles.primary} onPress={saveRoute}>
        <Text style={styles.primaryText}>Save route</Text>
      </Pressable>

      <Text style={styles.section}>Add a section to a route</Text>
      <View style={styles.chips}>
        {routes.map((r) => (
          <Pressable
            key={r.id}
            onPress={() => setSRoute(r.id)}
            style={[styles.chip, sRoute === r.id && styles.chipOn]}>
            <Text style={[styles.chipText, sRoute === r.id && styles.chipTextOn]}>{r.name}</Text>
          </Pressable>
        ))}
      </View>
      <FormField label="Section name" value={sName} onChangeText={setSName} maxLength={100} />
      <FormField label="Start place (optional)" value={sStart} onChangeText={setSStart} maxLength={80} />
      <FormField label="End place (optional)" value={sEnd} onChangeText={setSEnd} maxLength={80} />
      <FormField
        label="Distance in km (optional)"
        value={sDist}
        onChangeText={setSDist}
        keyboardType="decimal-pad"
      />
      <FormField label="Notes (optional)" value={sNotes} onChangeText={setSNotes} multiline maxLength={400} />
      <FormField label="Source" value={sSource} onChangeText={setSSource} maxLength={200} />
      <Pressable style={styles.primary} onPress={addSection}>
        <Text style={styles.primaryText}>Add section</Text>
      </Pressable>

      <Text style={styles.section}>Routes in the app</Text>
      {routes.length === 0 ? <Text style={styles.note}>None yet.</Text> : null}
      {routes.map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.cardTitle}>{r.name}</Text>
          {r.sections.map((s) => (
            <View key={s.id} style={styles.row}>
              <Text style={styles.line}>
                {s.name}
                {s.distance_km !== null ? ` · ${s.distance_km} km` : ''}
              </Text>
              <Pressable onPress={() => remove('section', s.id)}>
                <Text style={styles.danger}>Delete</Text>
              </Pressable>
            </View>
          ))}
          <Pressable onPress={() => remove('route', r.id)}>
            <Text style={[styles.danger, { marginTop: 10 }]}>Delete whole route</Text>
          </Pressable>
        </View>
      ))}

      <Text style={styles.section}>Tips waiting for review ({tips.length})</Text>
      {tips.map((x) => (
        <View key={x.id} style={styles.card}>
          <Text style={styles.meta}>{x.route_name}</Text>
          <Text style={styles.line}>{x.body}</Text>
          <View style={styles.btns}>
            <Pressable style={styles.keep} onPress={() => reviewTip(x.id, 'approved')}>
              <Text style={styles.btnText}>Approve</Text>
            </Pressable>
            <Pressable style={styles.reject} onPress={() => reviewTip(x.id, 'rejected')}>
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
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 6 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 26, marginBottom: 10 },
  note: { color: colors.muted, lineHeight: 20, marginBottom: 8 },
  error: { color: '#B3261E', marginBottom: 8, lineHeight: 20 },
  success: { color: colors.forest, fontWeight: '700', marginBottom: 8 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.forest },
  meta: { color: colors.muted, fontSize: 12 },
  line: { color: colors.text, lineHeight: 21, marginTop: 4, flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  danger: { color: '#B3261E', fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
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
  btns: { flexDirection: 'row', gap: 8, marginTop: 10 },
  keep: { flex: 1, backgroundColor: colors.forest, padding: 12, borderRadius: 12, alignItems: 'center' },
  reject: { flex: 1, backgroundColor: '#B3261E', padding: 12, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
});