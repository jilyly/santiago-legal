import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../auth';
import { useBadges } from '../../badges/BadgeProvider';
import Dot from '../../components/Dot';
import Leaderboard from '../../components/Leaderboard';
import ScreenShell from '../../components/ScreenShell';
import { TKey, useLanguage } from '../../i18n';
import { supabase } from '../../lib/supabase';
import { discardQueued } from '../../offline/queue';
import { useSync } from '../../offline/SyncProvider';
import { colors } from '../../theme';

type Stats = {
  points: number;
  verified_items: number;
  pending_items: number;
  verified_collections: number;
  pending_collections: number;
};
type Row = {
  id: string;
  collected_at: string;
  status: string;
  seen_status: string | null;
  review_note: string | null;
  collection_items: { quantity: number }[];
  collection_photos: { storage_path: string }[];
};

const STATUS_KEYS: Record<string, TKey> = {
  pending: 'statusPending',
  verified: 'statusVerified',
  rejected: 'statusRejected',
  needs_info: 'statusNeedsInfo',
};

const DECIDED = ['verified', 'rejected', 'needs_info'];

export default function ImpactScreen() {
  const { t } = useLanguage();
  const { session } = useAuth();
  const { queued, syncing, syncNow, refresh, version } = useSync();
  const { refresh: refreshBadges, markCollectionsSeen } = useBadges();
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const focused = useRef(false);

  const load = useCallback(async () => {
    if (!session) return;
    const [s, r] = await Promise.all([
      supabase.rpc('my_stats'),
      supabase
        .from('collections')
        .select(
          'id, collected_at, status, seen_status, review_note, collection_items(quantity), collection_photos(storage_path)'
        )
        .order('collected_at', { ascending: false })
        .limit(20),
    ]);
    if (s.data) setStats(s.data as Stats);
    setRows((r.data ?? []) as Row[]);
  }, [session, version]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      refresh();
      load();
      return () => {
        focused.current = false;
      };
    }, [refresh, load])
  );

  // Once you have had the new results on screen for a moment, they count as seen.
  useEffect(() => {
    if (!session) return;
    const hasFresh = rows.some((r) => DECIDED.includes(r.status) && r.seen_status !== r.status);
    if (!hasFresh) return;
    const timer = setTimeout(() => {
      if (!focused.current) return;
      markCollectionsSeen();
      setRows((rs) =>
        rs.map((r) => (DECIDED.includes(r.status) ? { ...r, seen_status: r.status } : r))
      );
    }, 2500);
    return () => clearTimeout(timer);
  }, [session, rows, markCollectionsSeen]);

  function confirmDiscard(id: string) {
    Alert.alert(t('discard'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('discard'),
        style: 'destructive',
        onPress: async () => {
          await discardQueued(id);
          await refresh();
        },
      },
    ]);
  }

  function confirmDelete(r: Row) {
    const verified = r.status === 'verified';
    Alert.alert(
      t('deleteCollection'),
      verified ? t('deleteCollectionVerified') : t('deleteCollectionConfirm'),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('deleteCollection'),
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.rpc('delete_my_collection', { p_id: r.id });
            if (error) {
              Alert.alert(error.message);
              return;
            }
            const paths = r.collection_photos.map((p) => p.storage_path);
            if (paths.length > 0) await supabase.storage.from('evidence').remove(paths);
            await load();
            refreshBadges();
          },
        },
      ]
    );
  }

  if (!session) {
    return (
      <ScreenShell title={t('tabImpact')} subtitle={t('impactSubtitle')}>
        <Text style={styles.note}>{t('signInToTrack')}</Text>
        <Pressable style={styles.primary} onPress={() => router.push('/')}>
          <Text style={styles.primaryText}>{t('signIn')}</Text>
        </Pressable>
      </ScreenShell>
    );
  }

  const verified = stats?.verified_items ?? 0;
  const achievements: { key: TKey; done: boolean; emoji: string }[] = [
    { key: 'achFirst', done: (stats?.verified_collections ?? 0) >= 1, emoji: '🥾' },
    { key: 'ach50', done: verified >= 50, emoji: '🌱' },
    { key: 'ach100', done: verified >= 100, emoji: '🌿' },
    { key: 'achGuardian', done: verified >= 500, emoji: '🛡️' },
  ];

  return (
    <ScreenShell title={t('tabImpact')} subtitle={t('impactSubtitle')}>
      <View style={styles.grid}>
        <View style={styles.card}>
          <Text style={styles.value}>{stats?.points ?? 0}</Text>
          <Text style={styles.label}>{t('pointsLabel')}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.value}>{verified}</Text>
          <Text style={styles.label}>{t('verifiedItemsLabel')}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.value}>{stats?.pending_items ?? 0}</Text>
          <Text style={styles.label}>{t('pendingItemsLabel')}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.value}>{stats?.verified_collections ?? 0}</Text>
          <Text style={styles.label}>{t('collectionsLabel')}</Text>
        </View>
      </View>
      <Text style={styles.note}>{t('formulaNote')}</Text>

      <Pressable style={styles.primary} onPress={() => router.push('/log-litter')}>
        <Text style={styles.primaryText}>{t('logLitter')}</Text>
      </Pressable>

      <Text style={styles.section}>{t('achievementsTitle')}</Text>
      <View style={styles.badges}>
        {achievements.map((a) => (
          <View key={a.key} style={[styles.badge, !a.done && { opacity: 0.35 }]}>
            <Text style={styles.badgeEmoji}>{a.emoji}</Text>
            <Text style={styles.badgeText}>{t(a.key)}</Text>
          </View>
        ))}
      </View>

      <Leaderboard />

      <Text style={styles.section}>{t('myCollections')}</Text>

      {queued.map((q) => (
        <View key={q.id} style={[styles.row, styles.rowQueued]}>
          <Text style={styles.rowTitle}>
            {q.items.reduce((n, i) => n + i.quantity, 0)} {t('itemsWord')} ·{' '}
            {new Date(q.collectedAt).toLocaleDateString()}
          </Text>
          <Text style={styles.queued}>{t('statusQueued')}</Text>
          {q.error ? <Text style={styles.err}>{q.error}</Text> : null}
          <View style={styles.rowButtons}>
            <Pressable onPress={syncNow} disabled={syncing}>
              <Text style={styles.link}>{syncing ? t('working') : t('syncNow')}</Text>
            </Pressable>
            <Pressable onPress={() => confirmDiscard(q.id)}>
              <Text style={styles.linkDanger}>{t('discard')}</Text>
            </Pressable>
          </View>
        </View>
      ))}

      {rows.length === 0 && queued.length === 0 ? (
        <Text style={styles.note}>{t('noCollections')}</Text>
      ) : null}

      {rows.map((r) => {
        const fresh = DECIDED.includes(r.status) && r.seen_status !== r.status;
        return (
          <View key={r.id} style={[styles.row, fresh && styles.rowFresh]}>
            <View style={styles.rowHead}>
              {fresh ? <Dot size={12} style={{ marginRight: 8 }} /> : null}
              <Text style={styles.rowTitle}>
                {r.collection_items.reduce((n, i) => n + i.quantity, 0)} {t('itemsWord')} ·{' '}
                {new Date(r.collected_at).toLocaleDateString()}
              </Text>
            </View>
            <Text style={[styles.status, r.status === 'verified' && { color: colors.forest }]}>
              {t(STATUS_KEYS[r.status] ?? 'statusPending')}
            </Text>
            {r.review_note ? <Text style={styles.noteSmall}>{r.review_note}</Text> : null}
            {r.status === 'needs_info' || r.status === 'rejected' ? (
              <Pressable
                onPress={() => router.push({ pathname: '/edit-log', params: { id: r.id } })}>
                <Text style={[styles.link, { marginTop: 10 }]}>{t('editLog')}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => confirmDelete(r)}>
              <Text style={[styles.linkDanger, { marginTop: 10 }]}>{t('deleteCollection')}</Text>
            </Pressable>
          </View>
        );
      })}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  value: { fontSize: 28, fontWeight: '800', color: colors.forest },
  label: { fontSize: 13, color: colors.muted, marginTop: 4 },
  note: { color: colors.muted, lineHeight: 20, marginTop: 12, marginBottom: 4 },
  noteSmall: { color: colors.muted, lineHeight: 18, marginTop: 4, fontSize: 13 },
  primary: {
    backgroundColor: colors.terracotta,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 14,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 26, marginBottom: 10 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badge: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    alignItems: 'center',
  },
  badgeEmoji: { fontSize: 30 },
  badgeText: { marginTop: 6, fontSize: 13, color: colors.text, textAlign: 'center', fontWeight: '600' },
  row: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  rowFresh: { borderColor: '#E53935' },
  rowQueued: { borderColor: colors.terracotta },
  rowHead: { flexDirection: 'row', alignItems: 'center' },
  rowTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  status: { marginTop: 4, color: colors.muted, fontWeight: '600' },
  queued: { marginTop: 4, color: colors.terracotta, fontWeight: '700' },
  err: { marginTop: 4, color: '#B3261E', fontSize: 13 },
  rowButtons: { flexDirection: 'row', gap: 20, marginTop: 10 },
  link: { color: colors.forest, fontWeight: '700' },
  linkDanger: { color: '#B3261E', fontWeight: '700' },
});