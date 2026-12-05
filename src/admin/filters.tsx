import { Pressable, StyleSheet, Text, View } from 'react-native';
import FormField from '../components/FormField';
import { colors } from '../theme';

export type Filters = {
  from: string;
  to: string;
  route: string | null;
  status: 'verified' | 'all';
  bucket: 'day' | 'week' | 'month';
};

export const defaultFilters: Filters = {
  from: '',
  to: '',
  route: null,
  status: 'verified',
  bucket: 'week',
};

export function datesOk(f: Filters) {
  const ok = (s: string) => s === '' || /^\d{4}-\d{2}-\d{2}$/.test(s);
  return ok(f.from) && ok(f.to);
}

export function analyticsParams(f: Filters) {
  return {
    p_from: f.from || null,
    p_to: f.to || null,
    p_route: f.route,
    p_status: f.status,
    p_bucket: f.bucket,
  };
}

export function describeFilters(f: Filters) {
  return [
    f.from || f.to ? `${f.from || 'start'} to ${f.to || 'today'}` : 'all dates',
    f.route ?? 'all routes',
    f.status === 'verified' ? 'verified collections only' : 'all statuses (includes unverified)',
  ].join(' · ');
}

function Chip({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export default function FilterBar({
  filters,
  onChange,
  routes,
  showBucket = true,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  routes: string[];
  showBucket?: boolean;
}) {
  return (
    <View>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <FormField
            label="From (YYYY-MM-DD)"
            value={filters.from}
            onChangeText={(v) => onChange({ ...filters, from: v })}
            autoCapitalize="none"
          />
        </View>
        <View style={{ flex: 1 }}>
          <FormField
            label="To (YYYY-MM-DD)"
            value={filters.to}
            onChangeText={(v) => onChange({ ...filters, to: v })}
            autoCapitalize="none"
          />
        </View>
      </View>

      <View style={styles.chips}>
        <Chip label="All routes" on={filters.route === null} onPress={() => onChange({ ...filters, route: null })} />
        {routes.map((r) => (
          <Chip key={r} label={r} on={filters.route === r} onPress={() => onChange({ ...filters, route: r })} />
        ))}
      </View>

      <View style={styles.chips}>
        <Chip label="Verified only" on={filters.status === 'verified'} onPress={() => onChange({ ...filters, status: 'verified' })} />
        <Chip label="All statuses" on={filters.status === 'all'} onPress={() => onChange({ ...filters, status: 'all' })} />
      </View>

      {showBucket ? (
        <View style={styles.chips}>
          {(['day', 'week', 'month'] as const).map((b) => (
            <Chip key={b} label={`By ${b}`} on={filters.bucket === b} onPress={() => onChange({ ...filters, bucket: b })} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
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
});