import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CAMINO_ROUTES } from '../data/camino';
import { useCamino } from '../data/useCamino';
import { useLanguage } from '../i18n';
import { colors } from '../theme';

export default function ChooseRouteScreen() {
  const { t } = useLanguage();
  const { save } = useCamino();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [routeName, setRouteName] = useState<string | null>(null);
  const [custom, setCustom] = useState(false);
  const [town, setTown] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const route = CAMINO_ROUTES.find((r) => r.name === routeName);

  async function finish(name: string, start: string | null) {
    setBusy(true);
    setError('');
    try {
      await save(name, start);
      router.replace('/trail');
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 32,
        paddingBottom: insets.bottom + 48,
      }}>
      <Text style={styles.emoji}>🐚</Text>
      <Text style={styles.title}>{route ? t('chooseStartTitle') : t('chooseRouteTitle')}</Text>
      <Text style={styles.intro}>
        {route ? `${route.name}. ${t('chooseStartIntro')}` : t('chooseRouteIntro')}
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!route ? (
        <>
          {CAMINO_ROUTES.map((r) => (
            <Pressable
              key={r.id}
              style={[styles.row, busy && { opacity: 0.5 }]}
              disabled={busy}
              onPress={() => setRouteName(r.name)}>
              <Text style={styles.rowText}>{r.name}</Text>
            </Pressable>
          ))}
          <Pressable
            style={[styles.row, busy && { opacity: 0.5 }]}
            disabled={busy}
            onPress={() => finish(t('routeOther'), null)}>
            <Text style={styles.rowText}>{t('routeOther')}</Text>
          </Pressable>
        </>
      ) : (
        <>
          {route.cities.map((c) => (
            <Pressable
              key={c}
              style={[styles.row, busy && { opacity: 0.5 }]}
              disabled={busy}
              onPress={() => finish(route.name, c)}>
              <Text style={styles.rowText}>{c}</Text>
            </Pressable>
          ))}

          <Pressable style={styles.row} disabled={busy} onPress={() => setCustom(true)}>
            <Text style={styles.rowText}>{t('somewhereElse')}</Text>
          </Pressable>
          {custom ? (
            <>
              <TextInput
                value={town}
                onChangeText={setTown}
                placeholder={t('otherTownPlaceholder')}
                placeholderTextColor={colors.muted}
                maxLength={40}
                style={styles.input}
              />
              <Pressable
                style={[styles.primary, (busy || town.trim().length < 2) && { opacity: 0.5 }]}
                disabled={busy || town.trim().length < 2}
                onPress={() => finish(route.name, town.trim())}>
                <Text style={styles.primaryText}>{t('useThisPlace')}</Text>
              </Pressable>
            </>
          ) : null}

          <Pressable
            style={[styles.row, busy && { opacity: 0.5 }]}
            disabled={busy}
            onPress={() => finish(route.name, null)}>
            <Text style={styles.rowText}>{t('startNotSure')}</Text>
          </Pressable>
          <Pressable
            style={styles.link}
            onPress={() => {
              setRouteName(null);
              setCustom(false);
              setTown('');
            }}>
            <Text style={styles.linkText}>← {t('back')}</Text>
          </Pressable>
        </>
      )}

      <Text style={styles.note}>{t('caminoMajorNote')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  emoji: { fontSize: 44, marginBottom: 6 },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest },
  intro: { color: colors.muted, lineHeight: 22, marginTop: 6, marginBottom: 18 },
  error: { color: '#B3261E', marginBottom: 10, lineHeight: 20 },
  row: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    marginBottom: 10,
  },
  rowText: { fontSize: 18, color: colors.text, fontWeight: '700' },
  input: {
    borderWidth: 1.5,
    borderColor: colors.sage,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    backgroundColor: '#fff',
    color: colors.text,
    marginBottom: 10,
  },
  primary: {
    backgroundColor: colors.forest,
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  link: { alignItems: 'center', padding: 14 },
  linkText: { color: colors.terracotta, fontWeight: '700', fontSize: 16 },
  note: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 16 },
});