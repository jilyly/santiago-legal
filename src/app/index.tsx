import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import FormField from '../components/FormField';
import Hero from '../components/Hero';
import LanguagePicker from '../components/LanguagePicker';
import { useLanguage } from '../i18n';
import { heroForest } from '../images';
import { colors } from '../theme';

export default function LoginScreen() {
  const { t, ready, markWelcomed } = useLanguage();
  const { session, loading, signIn } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!ready || loading) return null;
  if (session) return <Redirect href="/trail" />;

  async function submit() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t('errEmail'));
    if (password.length === 0) return setError(t('errPassword'));
    setError('');
    setBusy(true);
    const result = await signIn(email, password);
    setBusy(false);
    if (result.error) return setError(result.error);
    markWelcomed();
    router.replace('/trail');
  }

  return (
    <ScrollView
      style={styles.screen}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
      <Hero source={heroForest} height={170 + insets.top} />
      <View style={styles.sheet}>
        <Text style={styles.brand}>santiaGo!</Text>
        <Text style={styles.tagline}>{t('tagline')}</Text>

        <Text style={styles.title}>{t('signInTitle')}</Text>
        <Text style={styles.subtitle}>{t('signInSubtitle')}</Text>

        <FormField
          label={t('email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <FormField
          label={t('password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
        />

        

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={[styles.primary, busy && { opacity: 0.6 }]}
          disabled={busy}
          onPress={submit}>
          <Text style={styles.primaryText}>{busy ? t('working') : t('signIn')}</Text>
        </Pressable>

        <View style={styles.row}>
          <Text style={styles.rowText}>{t('noAccountQ')}</Text>
          <Pressable onPress={() => router.push('/consent')}>
            <Text style={styles.rowLink}>{t('getStarted')}</Text>
          </Pressable>
        </View>

        <Text style={styles.label}>{t('chooseLanguage')}</Text>
        <LanguagePicker />

        <Pressable
          style={styles.guest}
          onPress={() => {
            markWelcomed();
            router.replace('/trail');
          }}>
          <Text style={styles.guestText}>{t('browseGuest')}</Text>
        </Pressable>
        <Text style={styles.note}>{t('guestNote')}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.card },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -28,
    padding: 24,
    paddingTop: 28,
  },
  brand: { fontSize: 26, fontWeight: '800', color: colors.forest, textAlign: 'center' },
  tagline: { fontSize: 14, color: colors.terracotta, textAlign: 'center', marginBottom: 22 },
  title: { fontSize: 26, fontWeight: '700', color: colors.text, textAlign: 'center' },
  subtitle: {
    fontSize: 15,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 22,
    lineHeight: 22,
  },
  forgot: { alignSelf: 'flex-end', paddingVertical: 6, marginBottom: 6 },
  forgotText: { color: colors.forest, fontWeight: '700', fontSize: 14 },
  error: { color: '#B3261E', marginBottom: 8, lineHeight: 20 },
  primary: {
    backgroundColor: colors.forest,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 22,
    marginBottom: 24,
  },
  rowText: { color: colors.muted, fontSize: 15 },
  rowLink: { color: colors.forest, fontSize: 15, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 10 },
  guest: {
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 22,
    marginTop: 12,
  },
  guestText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  note: { color: colors.muted, lineHeight: 20, textAlign: 'center', marginTop: 12, fontSize: 13 },
});