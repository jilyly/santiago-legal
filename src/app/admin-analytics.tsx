import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buildCsv } from '../admin/exportCsv';
import FilterBar, { analyticsParams, datesOk, defaultFilters, describeFilters, Filters } from '../admin/filters';
import { Analytics, periodLabel } from '../admin/types';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import { BarChart, HBarList } from '../components/Charts';
import { openInMaps } from '../lib/maps';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

export default function AdminAnalyticsScreen() {
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [applied, setApplied] = useState<Filters>(defaultFilters);
  const [data, setData] = useState<Analytics | null>(null);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = useCallback(async (f: Filters) => {
    setBusy(true);
    setError('');
    const { data: res, error: err } = await supabase.rpc('admin_analytics', analyticsParams(f));
    setBusy(false);
    if (err) {
      if (err.message.includes('not allowed')) return setDenied(true);
      return setError(err.message);
    }
    setData(res as Analytics);
    setApplied(f);
  }, []);

  useEffect(() => {
    if (session) run(defaultFilters);
  }, [session, run]);

  function apply() {
    if (!datesOk(filters)) return setError('Dates must look like 2026-11-28, or be left empty.');
    run(filters);
  }

  async function exportData() {
    try {
      await Share.share({ message: await buildCsv(applied), title: 'santiaGo! litter data' });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (loading) return null;
  if (!session || denied) return <Redirect href="/trail" />;

  const bucket = applied.bucket;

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
      <Text style={styles.title}>Analytics</Text>

      <FilterBar filters={filters} onChange={setFilters} routes={data?.routes_available ?? []} />
      <Pressable style={[styles.primary, busy && { opacity: 0.6 }]} disabled={busy} onPress={apply}>
        <Text style={styles.primaryText}>{busy ? 'Working…' : 'Apply filters'}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {data ? (
        <>
          <Text style={styles.note}>Showing: {describeFilters(applied)}</Text>

          <View style={styles.grid}>
            <View style={styles.card}>
              <Text style={styles.value}>{data.totals.items}</Text>
              <Text style={styles.label}>Items</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.value}>{data.totals.collections}</Text>
              <Text style={styles.label}>Collections</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.value}>{data.totals.participants}</Text>
              <Text style={styles.label}>Participants</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.value}>{data.totals.avg_items_per_collection ?? '—'}</Text>
              <Text style={styles.label}>Average items per collection</Text>
            </View>
          </View>

          <Text style={styles.section}>Items collected by {bucket}</Text>
          <BarChart
            data={data.by_period.map((p) => ({ label: periodLabel(p.period, bucket), value: Number(p.items) }))}
          />
          <Text style={styles.note}>
            Only periods with submissions are shown. A missing period means no data, not zero litter.
          </Text>

          <Text style={styles.section}>Participants by {bucket}</Text>
          <BarChart
            color={colors.terracotta}
            data={data.by_period.map((p) => ({ label: periodLabel(p.period, bucket), value: Number(p.participants) }))}
          />

          <Text style={styles.section}>Items by category</Text>
          <HBarList data={data.by_category.map((c) => ({ label: c.category, value: Number(c.items) }))} />

          <Text style={styles.section}>Items by route</Text>
          <HBarList
            color={colors.terracotta}
            data={data.by_route.map((r) => ({ label: r.route, value: Number(r.items) }))}
          />
          <Text style={styles.note}>
            Collections are linked to the route name pilgrims chose, not to route sections yet.
          </Text>

          <Text style={styles.section}>Data quality (selected dates and route)</Text>
          <View style={styles.box}>
            <Text style={styles.line}>Verified: {data.data_quality.verified}</Text>
            <Text style={styles.line}>Rejected: {data.data_quality.rejected}</Text>
            <Text style={styles.line}>Waiting for review: {data.data_quality.pending}</Text>
            <Text style={styles.line}>
              Verification rate:{' '}
              {data.data_quality.verification_rate !== null
                ? `${data.data_quality.verification_rate}%`
                : 'not available'}
            </Text>
            <Text style={styles.line}>
              Oldest waiting submission:{' '}
              {data.data_quality.oldest_pending_days !== null
                ? `${data.data_quality.oldest_pending_days} days`
                : 'none waiting'}
            </Text>
          </View>

          <Text style={styles.section}>Bins</Text>
          <View style={styles.box}>
            <Text style={styles.line}>Active bins on the map: {data.bins.active}</Text>
            <Text style={styles.line}>
              “Still here” confirmations in this period: {data.bins.confirmations} (unverified)
            </Text>
          </View>
          <Text style={styles.sub}>Reports by category</Text>
          <HBarList
            color="#B8860B"
            data={data.bins.reports_by_category.map((b) => ({ label: b.category, value: Number(b.reports) }))}
          />
          <Text style={styles.sub}>Condition of bins now</Text>
          <HBarList
            data={data.bins.condition_now.map((b) => ({ label: b.condition, value: Number(b.bins) }))}
          />
          <Text style={styles.sub}>Approved condition changes by month</Text>
          {data.bins.condition_changes.length === 0 ? <Text style={styles.note}>No data.</Text> : null}
          {data.bins.condition_changes.map((c) => (
            <Text key={`${c.month}-${c.action}`} style={styles.line}>
              {c.month} · {c.action.replace('condition: ', '')}: {c.changes}
            </Text>
          ))}
          <Text style={styles.sub}>Problem hotspots (most reports)</Text>
          {data.bins.hotspots.length === 0 ? <Text style={styles.note}>No data.</Text> : null}
          {data.bins.hotspots.map((h) => (
            <View key={h.bin_id} style={styles.hot}>
              <Text style={styles.line}>
                {h.problem_reports} reports · {h.description ?? 'Bin'} {h.route ? `· ${h.route}` : ''}
              </Text>
              <Pressable onPress={() => openInMaps('Bin', h.lat, h.lng)}>
                <Text style={styles.link}>Open in Maps</Text>
              </Pressable>
            </View>
          ))}

          <Text style={styles.warn}>
            These figures only describe what pilgrims reported and what you verified. They do not
            represent all litter on the Camino, and one period compared with another can be
            affected by how many people took part.
          </Text>

          <Pressable style={styles.outline} onPress={exportData}>
            <Text style={styles.outlineText}>Export these records as CSV</Text>
          </Pressable>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 14 },
  primary: { backgroundColor: colors.forest, padding: 14, borderRadius: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  error: { color: '#B3261E', marginTop: 10, lineHeight: 20 },
  note: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6 },
  warn: { color: colors.terracotta, fontSize: 13, lineHeight: 19, marginTop: 22, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  card: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  value: { fontSize: 28, fontWeight: '800', color: colors.text },
  label: { fontSize: 12, color: colors.muted, marginTop: 4 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 26, marginBottom: 8 },
  sub: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 14, marginBottom: 6 },
  box: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  line: { color: colors.text, lineHeight: 22, fontSize: 14 },
  hot: { marginBottom: 8 },
  link: { color: colors.terracotta, textDecorationLine: 'underline', fontSize: 13 },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  outlineText: { color: colors.forest, fontSize: 16, fontWeight: '700' },
});