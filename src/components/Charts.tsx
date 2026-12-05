import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

type Datum = { label: string; value: number };

export function BarChart({
  data,
  color = colors.forest,
  height = 130,
}: {
  data: Datum[];
  color?: string;
  height?: number;
}) {
  if (data.length === 0) return <Text style={styles.empty}>No data for this selection.</Text>;
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator>
      <View style={styles.cols}>
        {data.map((d) => (
          <View key={d.label} style={styles.col}>
            <Text style={styles.value}>{d.value}</Text>
            <View
              style={{
                width: 26,
                height: Math.max(3, (d.value / max) * height),
                backgroundColor: color,
                borderRadius: 4,
              }}
            />
            <Text style={styles.label} numberOfLines={1}>
              {d.label}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

export function HBarList({ data, color = colors.forest }: { data: Datum[]; color?: string }) {
  if (data.length === 0) return <Text style={styles.empty}>No data for this selection.</Text>;
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View>
      {data.map((d) => (
        <View key={d.label} style={styles.hrow}>
          <Text style={styles.hlabel} numberOfLines={1}>
            {d.label}
          </Text>
          <View style={styles.htrack}>
            <View
              style={{
                width: `${(d.value / max) * 100}%` as `${number}%`,
                height: 14,
                backgroundColor: color,
              }}
            />
          </View>
          <Text style={styles.hvalue}>{d.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { color: colors.muted, marginVertical: 8 },
  cols: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: 6 },
  col: { width: 46, alignItems: 'center' },
  value: { fontSize: 11, color: colors.text, marginBottom: 2, fontWeight: '700' },
  label: { fontSize: 10, color: colors.muted, marginTop: 4 },
  hrow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  hlabel: { width: 120, fontSize: 13, color: colors.text },
  htrack: { flex: 1, height: 14, backgroundColor: '#E4E6DD', borderRadius: 7, overflow: 'hidden' },
  hvalue: { width: 50, textAlign: 'right', fontWeight: '700', color: colors.text },
});