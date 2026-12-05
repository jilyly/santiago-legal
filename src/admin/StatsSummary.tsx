import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { Analytics } from './types';

export default function StatsSummary({ stats }: { stats: Analytics }) {
  return (
    <View>
      <View style={styles.grid}>
        <View style={styles.card}>
          <Text style={styles.value}>{stats.totals.items}</Text>
          <Text style={styles.label}>Items</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.value}>{stats.totals.collections}</Text>
          <Text style={styles.label}>Collections</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.value}>{stats.totals.participants}</Text>
          <Text style={styles.label}>Participants</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.value}>{stats.totals.avg_items_per_collection ?? '—'}</Text>
          <Text style={styles.label}>Average items per collection</Text>
        </View>
      </View>

      <Text style={styles.head}>By category</Text>
      {stats.by_category.length === 0 ? <Text style={styles.line}>No data.</Text> : null}
      {stats.by_category.map((c) => (
        <Text key={c.category} style={styles.line}>
          {c.category}: {c.items}
        </Text>
      ))}

      <Text style={styles.head}>By route</Text>
      {stats.by_route.length === 0 ? <Text style={styles.line}>No data.</Text> : null}
      {stats.by_route.map((r) => (
        <Text key={r.route} style={styles.line}>
          {r.route}: {r.items} items, {r.collections} collections
        </Text>
      ))}

      <Text style={styles.head}>By period</Text>
      <Text style={styles.note}>Periods with no submissions are missing data, not zero.</Text>
      {stats.by_period.map((p) => (
        <Text key={p.period} style={styles.line}>
          {p.period}: {p.items} items, {p.collections} collections
        </Text>
      ))}

      <Text style={styles.head}>Data quality</Text>
      <Text style={styles.line}>
        Verified {stats.data_quality.verified} · Rejected {stats.data_quality.rejected} · Waiting{' '}
        {stats.data_quality.pending}
      </Text>
      <Text style={styles.line}>
        Verification rate:{' '}
        {stats.data_quality.verification_rate !== null
          ? `${stats.data_quality.verification_rate}%`
          : 'not available'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  value: { fontSize: 24, fontWeight: '800', color: colors.text },
  label: { fontSize: 12, color: colors.muted, marginTop: 2 },
  head: { fontSize: 15, fontWeight: '800', color: colors.forest, marginTop: 16, marginBottom: 6 },
  line: { color: colors.text, lineHeight: 21, fontSize: 14 },
  note: { color: colors.muted, fontSize: 12, marginBottom: 4 },
});