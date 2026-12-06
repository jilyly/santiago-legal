import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { loadRoutes, RouteInfo } from '../../bins/store';
import ScreenShell from '../../components/ScreenShell';
import { useCamino } from '../../data/useCamino';
import { useLanguage } from '../../i18n';
import { colors } from '../../theme';

export default function TrailScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const { route, start, reload } = useCamino();
  const [routes, setRoutes] = useState<RouteInfo[]>([]);

  useFocusEffect(
    useCallback(() => {
      reload();
      loadRoutes().then((r) => setRoutes(r.routes));
    }, [reload])
  );

  return (
    <ScreenShell title="santiaGo!" subtitle={t('tagline')}>
      <View style={styles.camino}>
        <Text style={styles.caminoLabel}>{t('yourCaminoTitle')}</Text>
        {route ? (
          <Text style={styles.caminoValue}>
            {route}
            {start ? `\n${t('startingAt')} ${start}` : ''}
          </Text>
        ) : (
          <Text style={styles.note}>{t('chooseRouteIntro')}</Text>
        )}
        <Pressable onPress={() => router.push('/choose-route')}>
          <Text style={styles.link}>{route ? t('changeRoute') : t('chooseYourCamino')}</Text>
        </Pressable>
      </View>

      <Pressable style={styles.button} onPress={() => router.push('/log-litter')}>
        <Text style={styles.buttonText}>{t('logLitter')}</Text>
      </Pressable>
      <Pressable style={styles.outline} onPress={() => router.push('/bins-map')}>
        <Text style={styles.outlineText}>🗑️ {t('binsMapBtn')}</Text>
      </Pressable>

      <View style={styles.safety}>
        <Text style={styles.safetyTitle}>⚠️ {t('safetyTitle')}</Text>
        <Text style={styles.safetyText}>{t('safetyText')}</Text>
      </View>

      <Text style={styles.section}>{t('routesTitle')}</Text>
      {routes.length === 0 ? <Text style={styles.note}>{t('routesEmpty')}</Text> : null}
      {routes.map((r) => (
        <Pressable
          key={r.id}
          style={styles.card}
          onPress={() => router.push({ pathname: '/route', params: { id: r.id } })}>
          <Text style={styles.cardTitle}>{r.name}</Text>
          {r.summary ? (
            <Text style={styles.cardText} numberOfLines={2}>
              {r.summary}
            </Text>
          ) : null}
          <Text style={styles.meta}>
            {r.sections.length} {t('sectionsTitle').toLowerCase()}
          </Text>
        </Pressable>
      ))}
      {routes.length > 0 ? <Text style={styles.note}>{t('routeNoLimits')}</Text> : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  camino: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 14,
  },
  caminoLabel: { fontSize: 12, fontWeight: '800', color: colors.muted },
  caminoValue: { fontSize: 18, fontWeight: '800', color: colors.forest, marginTop: 4, lineHeight: 25 },
  link: { color: colors.terracotta, fontWeight: '700', marginTop: 8 },
  button: {
    backgroundColor: colors.terracotta,
    padding: 20,
    borderRadius: 18,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 19, fontWeight: '800' },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  outlineText: { color: colors.forest, fontSize: 17, fontWeight: '700' },
  safety: { backgroundColor: '#FBE9DF', borderRadius: 14, padding: 14, marginTop: 16 },
  safetyTitle: { fontWeight: '800', color: colors.text, marginBottom: 4 },
  safetyText: { color: colors.text, lineHeight: 20, fontSize: 14 },
  section: { fontSize: 20, fontWeight: '800', color: colors.forest, marginTop: 26, marginBottom: 10 },
  note: { color: colors.muted, lineHeight: 20, marginTop: 4 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 18, fontWeight: '800', color: colors.forest },
  cardText: { color: colors.text, lineHeight: 21, marginTop: 4 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 6 },
});