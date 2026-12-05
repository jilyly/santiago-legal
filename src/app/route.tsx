import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import { loadRoutes, RouteInfo } from '../bins/store';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { useLanguage } from '../i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type Tip = { id: string; body: string; status: string; created_at: string; mine: boolean };

export default function RouteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { session } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;

  const [route, setRoute] = useState<RouteInfo | null | undefined>(undefined);
  const [tips, setTips] = useState<Tip[]>([]);
  const [tip, setTip] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { routes } = await loadRoutes();
    setRoute(routes.find((r) => r.id === id) ?? null);
    const res = await supabase.rpc('route_tips_list', { p_route_id: id });
    if (!res.error && res.data) setTips(res.data as Tip[]);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function sendTip() {
    if (!tip.trim()) return;
    setBusy(true);
    setError('');
    const { error: err } = await supabase.rpc('submit_tip', {
      p_route_id: id,
      p_body: tip.trim(),
    });
    setBusy(false);
    if (err) return setError(err.message);
    setTip('');
    setMessage(t('tipThanks'));
    await load();
  }

  if (route === null) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 24, paddingTop: insets.top + 16 }}>
        <BackButton />
        <Text style={styles.note}>{t('placeUnavailable')}</Text>
      </ScrollView>
    );
  }
  if (!route) return null;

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
      <Text style={styles.title}>{route.name}</Text>
      {route.summary ? <Text style={styles.body}>{route.summary}</Text> : null}
      {route.source ? (
        <Text style={styles.meta}>
          {t('routeSource')}: {route.source}
        </Text>
      ) : null}
      <Text style={styles.warn}>{t('routeNoLimits')}</Text>

      <Pressable style={styles.outline} onPress={() => router.push('/bins-map')}>
        <Text style={styles.outlineText}>🗑️ {t('binsMapBtn')}</Text>
      </Pressable>

      <Text style={styles.section}>{t('sectionsTitle')}</Text>
      {route.sections.length === 0 ? <Text style={styles.note}>—</Text> : null}
      {route.sections.map((s) => (
        <View key={s.id} style={styles.card}>
          <Text style={styles.cardTitle}>{s.name}</Text>
          {s.start_place || s.end_place ? (
            <Text style={styles.line}>
              {s.start_place ?? '?'} → {s.end_place ?? '?'}
            </Text>
          ) : null}
          <Text style={styles.meta}>
            {s.distance_km !== null ? `${s.distance_km} km` : t('distanceUnknown')}
          </Text>
          {s.notes ? <Text style={styles.line}>{s.notes}</Text> : null}
          {s.source ? (
            <Text style={styles.meta}>
              {t('routeSource')}: {s.source}
            </Text>
          ) : null}
        </View>
      ))}

      <Text style={styles.section}>{t('tipsTitle')}</Text>
      {tips.length === 0 ? <Text style={styles.note}>{t('noTips')}</Text> : null}
      {tips.map((x) => (
        <View key={x.id} style={styles.card}>
          <Text style={styles.line}>{x.body}</Text>
          {x.status !== 'approved' ? (
            <Text style={styles.pending}>{t('statusPending')}</Text>
          ) : null}
        </View>
      ))}

      {userId ? (
        <View style={styles.card}>
          <FormField
            label={t('tipsTitle')}
            value={tip}
            onChangeText={setTip}
            placeholder={t('tipPlaceholder')}
            multiline
            maxLength={400}
            style={{ minHeight: 80, textAlignVertical: 'top' }}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {message ? <Text style={styles.success}>{message}</Text> : null}
          <Pressable
            style={[styles.primary, (busy || !tip.trim()) && { opacity: 0.5 }]}
            disabled={busy || !tip.trim()}
            onPress={sendTip}>
            <Text style={styles.primaryText}>{busy ? t('working') : t('tipSend')}</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.note}>{t('feedSignIn')}</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest },
  body: { color: colors.text, lineHeight: 23, marginTop: 8 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 6 },
  warn: { color: colors.terracotta, fontSize: 13, marginTop: 10, marginBottom: 14, lineHeight: 19 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 24, marginBottom: 8 },
  note: { color: colors.muted, lineHeight: 20 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.forest },
  line: { color: colors.text, lineHeight: 21, marginTop: 4 },
  pending: { color: colors.terracotta, fontSize: 12, fontWeight: '700', marginTop: 6 },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  outlineText: { color: colors.forest, fontSize: 16, fontWeight: '700' },
  primary: { backgroundColor: colors.forest, padding: 14, borderRadius: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  error: { color: '#B3261E', marginBottom: 8 },
  success: { color: colors.forest, fontWeight: '700', marginBottom: 8 },
});