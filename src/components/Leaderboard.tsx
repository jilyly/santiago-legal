import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type Row = { place_no: number; display_name: string; verified_items: number };

export default function Leaderboard() {
  const { t } = useLanguage();
  const [rows, setRows] = useState<Row[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      supabase.rpc('leaderboard', { p_limit: 10 }).then(({ data, error }) => {
        setRows(error || !data ? null : (data as Row[]));
      });
    }, [])
  );

  if (rows === null) return null;

  return (
    <View>
      <Text style={styles.section}>{t('leaderboardTitle')}</Text>
      {rows.length === 0 ? <Text style={styles.note}>{t('leaderboardEmpty')}</Text> : null}
      {rows.map((r) => (
        <View key={`${r.place_no}-${r.display_name}`} style={styles.row}>
          <Text style={styles.rank}>{r.place_no}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {r.display_name}
          </Text>
          <Text style={styles.items}>
            {r.verified_items} {t('itemsWord')}
          </Text>
        </View>
      ))}
      <Text style={styles.note}>{t('leaderboardNote')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 26, marginBottom: 10 },
  note: { color: colors.muted, lineHeight: 20, fontSize: 13, marginTop: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 8,
  },
  rank: { width: 30, fontWeight: '800', color: colors.terracotta, fontSize: 16 },
  name: { flex: 1, color: colors.text, fontWeight: '600' },
  items: { color: colors.forest, fontWeight: '700' },
});