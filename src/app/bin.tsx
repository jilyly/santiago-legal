import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import {
    Bin,
    BIN_TYPES,
    CONDITION_KEYS,
    discardBinReport,
    enqueueBinReport,
    loadBinOutbox,
    loadCachedBins,
} from '../bins/store';
import BackButton from '../components/BackButton';
import { useLanguage } from '../i18n';
import { formatDate } from '../lib/geo';
import { openInMaps } from '../lib/maps';
import { useSync } from '../offline/SyncProvider';
import { colors } from '../theme';

export default function BinScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { session } = useAuth();
  const { syncNow } = useSync();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;

  const [bin, setBin] = useState<Bin | null | undefined>(undefined);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadCachedBins().then(({ bins }) => setBin(bins.find((b) => b.id === id) ?? null));
  }, [id]);

  async function stillHere() {
    if (!userId) return router.push('/');
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const reportId = Crypto.randomUUID();
      await enqueueBinReport({
        id: reportId,
        userId,
        binId: id,
        category: 'still_here',
        lat: null,
        lng: null,
        binType: null,
        description: '',
        photoUri: null,
      });
      await syncNow();
      const draft = (await loadBinOutbox(userId)).find((d) => d.id === reportId);
      if (draft?.error && !/network|fetch|timeout|offline/i.test(draft.error)) {
        await discardBinReport(reportId);
        setError(draft.error);
      } else {
        setMessage(draft ? t('savedOffline') : t('confirmThanks'));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  }

  if (bin === null) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 24, paddingTop: insets.top + 16 }}>
        <BackButton />
        <Text style={styles.note}>{t('placeUnavailable')}</Text>
      </ScrollView>
    );
  }
  if (!bin) return null;

  const type = BIN_TYPES.find((x) => x.value === bin.bin_type);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 48,
      }}>
      <BackButton />
      <Text style={styles.title}>{type ? t(type.key) : bin.bin_type}</Text>
      {bin.description ? <Text style={styles.body}>{bin.description}</Text> : null}
      {bin.route ? <Text style={styles.meta}>{bin.route}</Text> : null}

      <View style={styles.card}>
        <Text style={styles.verified}>✓ {t('binVerified')}</Text>
        <Text style={styles.line}>
          {t(CONDITION_KEYS[bin.condition] ?? 'condOk')}
          {bin.condition !== 'ok' && bin.condition_updated_at
            ? ` (${formatDate(bin.condition_updated_at)})`
            : ''}
        </Text>
        <Text style={styles.line}>
          {bin.last_confirmed_at
            ? `${t('binLastConfirmed')}: ${formatDate(bin.last_confirmed_at)}`
            : t('binNeverConfirmed')}
        </Text>
        {bin.confirmations > 0 ? (
          <Text style={styles.meta}>
            {bin.confirmations} {t('binConfirmations')}
          </Text>
        ) : null}
      </View>

      <Pressable style={styles.primary} onPress={() => openInMaps(type ? t(type.key) : 'Bin', bin.lat, bin.lng)}>
        <Text style={styles.primaryText}>🧭 {t('binNavigate')}</Text>
      </Pressable>
      <Pressable
        style={[styles.outline, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={stillHere}>
        <Text style={styles.outlineText}>✓ {t('binStillHere')}</Text>
      </Pressable>
      <Pressable
        style={styles.outline}
        onPress={() =>
          userId
            ? router.push({ pathname: '/report-bin', params: { binId: bin.id } })
            : router.push('/')
        }>
        <Text style={styles.outlineText}>⚠️ {t('binReportProblem')}</Text>
      </Pressable>

      {message ? <Text style={styles.success}>{message}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest },
  body: { color: colors.text, lineHeight: 22, marginTop: 8 },
  meta: { color: colors.muted, marginTop: 6, fontSize: 13, lineHeight: 19 },
  note: { color: colors.muted, marginTop: 12 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginVertical: 16,
  },
  verified: { color: colors.forest, fontWeight: '700', marginBottom: 8 },
  line: { color: colors.text, lineHeight: 22, marginTop: 4 },
  primary: {
    backgroundColor: colors.forest,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 10,
  },
  outlineText: { color: colors.forest, fontSize: 16, fontWeight: '700' },
  success: { color: colors.forest, fontWeight: '700', marginTop: 14 },
  error: { color: '#B3261E', marginTop: 14, lineHeight: 20 },
});