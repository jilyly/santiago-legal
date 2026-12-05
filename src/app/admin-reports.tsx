import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buildCsv } from '../admin/exportCsv';
import FilterBar, { analyticsParams, datesOk, defaultFilters, describeFilters, Filters } from '../admin/filters';
import { buildSummary } from '../admin/reportText';
import StatsSummary from '../admin/StatsSummary';
import { Analytics } from '../admin/types';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type ListItem = { id: string; title: string; updated_at: string };

type Draft = {
  id: string | null;
  title: string;
  filters: Filters;
  stats: Analytics | null;
  snapshotAt: string | null;
  methodology: string;
  limitations: string;
  interpretation: string;
};

const METHOD_TEMPLATE =
  'Data source: litter collections submitted by pilgrims through the santiaGo! app. Each submission has item counts by category, a date, an optional GPS location and photo evidence. Only collections whose photos were reviewed by an administrator and marked verified are included, unless the selection above says otherwise. Counts are numbers of items reported, not a survey of all litter on the route.';
const LIMITS_TEMPLATE =
  '- Taking part is voluntary and not random, so results do not represent all litter on the Camino.\n- Photos are evidence, not proof of an exact count.\n- Locations are only recorded when pilgrims allow GPS, so some collections have no coordinates.\n- A period with no submissions is missing data, not zero litter.\n- Every submission is reviewed by hand, which involves reviewer judgement.\n- Collections are linked to route names chosen by pilgrims, not to route sections.';

function newDraft(): Draft {
  return {
    id: null,
    title: '',
    filters: defaultFilters,
    stats: null,
    snapshotAt: null,
    methodology: METHOD_TEMPLATE,
    limitations: LIMITS_TEMPLATE,
    interpretation: '',
  };
}

export default function AdminReportsScreen() {
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<ListItem[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadList = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('admin_reports')
      .select('id, title, updated_at')
      .order('updated_at', { ascending: false });
    if (err) return setDenied(true);
    setList((data ?? []) as ListItem[]);
  }, []);

  useEffect(() => {
    if (session) loadList();
  }, [session, loadList]);

  async function open(id: string) {
    setError('');
    setMessage('');
    const { data, error: err } = await supabase.from('admin_reports').select('*').eq('id', id).single();
    if (err || !data) return setError(err?.message ?? 'Could not open the report.');
    setDraft({
      id: data.id,
      title: data.title,
      filters: {
        from: data.from_date ?? '',
        to: data.to_date ?? '',
        route: data.route,
        status: data.status_filter,
        bucket: 'week',
      },
      stats: (data.snapshot as Analytics | null) ?? null,
      snapshotAt: data.snapshot_at,
      methodology: data.methodology,
      limitations: data.limitations,
      interpretation: data.interpretation,
    });
  }

  function patch(p: Partial<Draft>) {
    setDraft((d) => (d ? { ...d, ...p } : d));
  }

  async function calculate() {
    if (!draft) return;
    if (!datesOk(draft.filters)) return setError('Dates must look like 2026-11-28, or be left empty.');
    setBusy(true);
    setError('');
    const { data, error: err } = await supabase.rpc('admin_analytics', analyticsParams(draft.filters));
    setBusy(false);
    if (err) return setError(err.message);
    patch({ stats: data as Analytics, snapshotAt: new Date().toISOString() });
    setMessage('Statistics calculated from the database just now. Save the draft to keep them.');
  }

  async function save() {
    if (!draft || !session) return;
    setBusy(true);
    setError('');
    const row = {
      title: draft.title.trim() || 'Untitled report',
      from_date: draft.filters.from || null,
      to_date: draft.filters.to || null,
      route: draft.filters.route,
      status_filter: draft.filters.status,
      interpretation: draft.interpretation,
      methodology: draft.methodology,
      limitations: draft.limitations,
      snapshot: draft.stats,
      snapshot_at: draft.stats ? draft.snapshotAt : null,
      updated_at: new Date().toISOString(),
    };
    if (draft.id) {
      const { error: err } = await supabase.from('admin_reports').update(row).eq('id', draft.id);
      setBusy(false);
      if (err) return setError(err.message);
    } else {
      const { data, error: err } = await supabase
        .from('admin_reports')
        .insert({ ...row, author: session.user.id })
        .select('id')
        .single();
      setBusy(false);
      if (err || !data) return setError(err?.message ?? 'Could not save.');
      patch({ id: data.id });
    }
    setMessage('Draft saved.');
    loadList();
  }

  function remove() {
    if (!draft?.id) return setDraft(null);
    const id = draft.id;
    Alert.alert('Delete this report draft?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('admin_reports').delete().eq('id', id);
          setDraft(null);
          loadList();
        },
      },
    ]);
  }

  async function exportSummary() {
    if (!draft) return;
    await Share.share({
      title: draft.title || 'santiaGo! report',
      message: buildSummary(
        draft.title,
        draft.filters,
        draft.stats,
        draft.snapshotAt,
        draft.methodology,
        draft.limitations,
        draft.interpretation
      ),
    });
  }

  async function exportData() {
    if (!draft) return;
    try {
      await Share.share({ message: await buildCsv(draft.filters), title: 'santiaGo! litter data' });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (loading) return null;
  if (!session || denied) return <Redirect href="/trail" />;

  return (
    <ScrollView
      style={styles.screen}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 60,
      }}>
      <BackButton />
      <Text style={styles.title}>Report workspace</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}

      {!draft ? (
        <>
          <Pressable style={styles.primary} onPress={() => setDraft(newDraft())}>
            <Text style={styles.primaryText}>＋ New report</Text>
          </Pressable>
          <Text style={styles.section}>Saved drafts</Text>
          {list.length === 0 ? <Text style={styles.note}>None yet.</Text> : null}
          {list.map((r) => (
            <Pressable key={r.id} style={styles.card} onPress={() => open(r.id)}>
              <Text style={styles.cardTitle}>{r.title}</Text>
              <Text style={styles.meta}>Updated {new Date(r.updated_at).toLocaleDateString()}</Text>
            </Pressable>
          ))}
        </>
      ) : (
        <>
          <FormField label="Report title" value={draft.title} onChangeText={(v) => patch({ title: v })} maxLength={120} />

          <Text style={styles.section}>1. Choose what to include</Text>
          <FilterBar
            filters={draft.filters}
            onChange={(f) => patch({ filters: f })}
            routes={draft.stats?.routes_available ?? (draft.filters.route ? [draft.filters.route] : [])}
            showBucket={false}
          />
          <Pressable style={[styles.primary, busy && { opacity: 0.6 }]} disabled={busy} onPress={calculate}>
            <Text style={styles.primaryText}>{busy ? 'Working…' : 'Calculate statistics'}</Text>
          </Pressable>

          <Text style={styles.section}>2. Calculated statistics</Text>
          {draft.stats ? (
            <>
              <Text style={styles.note}>
                Selection: {describeFilters(draft.filters)}. Calculated from the database on{' '}
                {draft.snapshotAt ? new Date(draft.snapshotAt).toLocaleString() : 'an unknown date'}. These
                numbers are not edited by hand.
              </Text>
              <StatsSummary stats={draft.stats} />
            </>
          ) : (
            <Text style={styles.note}>Not calculated yet.</Text>
          )}

          <Text style={styles.section}>3. Methodology</Text>
          <Text style={styles.note}>Starting text. Edit it so it matches how you really worked.</Text>
          <FormField
            label="Methodology"
            value={draft.methodology}
            onChangeText={(v) => patch({ methodology: v })}
            multiline
            style={{ minHeight: 140, textAlignVertical: 'top' }}
          />

          <Text style={styles.section}>4. Limitations</Text>
          <FormField
            label="Limitations"
            value={draft.limitations}
            onChangeText={(v) => patch({ limitations: v })}
            multiline
            style={{ minHeight: 160, textAlignVertical: 'top' }}
          />

          <Text style={styles.section}>5. Your interpretation</Text>
          <Text style={styles.note}>
            Written by you. Only claim a change over time if the data supports it and enough people took
            part in each period.
          </Text>
          <FormField
            label="Interpretation"
            value={draft.interpretation}
            onChangeText={(v) => patch({ interpretation: v })}
            multiline
            style={{ minHeight: 180, textAlignVertical: 'top' }}
          />

          <Pressable style={[styles.primary, busy && { opacity: 0.6 }]} disabled={busy} onPress={save}>
            <Text style={styles.primaryText}>Save draft</Text>
          </Pressable>
          <Pressable style={styles.outline} onPress={exportSummary}>
            <Text style={styles.outlineText}>Export report summary</Text>
          </Pressable>
          <Pressable style={styles.outline} onPress={exportData}>
            <Text style={styles.outlineText}>Export the underlying data (CSV)</Text>
          </Pressable>
          <Pressable
            style={styles.link}
            onPress={() => {
              setDraft(null);
              setMessage('');
            }}>
            <Text style={styles.linkText}>Back to the list</Text>
          </Pressable>
          <Pressable style={styles.link} onPress={remove}>
            <Text style={[styles.linkText, { color: '#B3261E' }]}>Delete this draft</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 12 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 26, marginBottom: 8 },
  note: { color: colors.muted, lineHeight: 19, fontSize: 13, marginBottom: 10 },
  error: { color: '#B3261E', marginBottom: 8, lineHeight: 20 },
  success: { color: colors.forest, fontWeight: '700', marginBottom: 8 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.forest },
  meta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  primary: { backgroundColor: colors.forest, padding: 14, borderRadius: 14, alignItems: 'center', marginTop: 8 },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  outlineText: { color: colors.forest, fontSize: 15, fontWeight: '700' },
  link: { alignItems: 'center', padding: 12 },
  linkText: { color: colors.terracotta, fontWeight: '700' },
});