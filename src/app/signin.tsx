import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import Hero from '../components/Hero';
import { useLanguage } from '../i18n';
import { heroHiker } from '../images';
import { colors } from '../theme';

export default function SignUpScreen() {
  const { t, markWelcomed } = useLanguage();
  const { signUp } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    consented?: string;
    showName?: string;
    loc?: string;
    research?: string;
  }>();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (displayName.trim().length < 2) return setError(t('errName'));
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t('errEmail'));
    if (password.length < 8) return setError(t('errPassword'));

    setError('');
    setBusy(true);
    const result = await signUp({
      email,
      password,
      displayName,
      showNamePublicly: params.showName === '1',
      allowLocation: params.loc === '1',
      researchConsent: params.research === '1',
    });
    setBusy(false);

    if (result.error) return setError(result.error);
    if (result.needsEmailCheck) return setDone(true);
    markWelcomed();
    router.replace('/trail');
  }

  if (params.consented !== '1') return <Redirect href="/consent" />;

  if (done) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{ padding: 24, paddingTop: insets.top + 64 }}>
        <Text style={styles.bigIcon}>✉️</Text>
        <Text style={styles.title}>{t('accountCreated')}</Text>
        <Text style={styles.emailText}>{email.trim()}</Text>
        <Text style={styles.body}>{t('checkEmail')}</Text>
        <Pressable style={styles.primary} onPress={() => router.replace('/')}>
          <Text style={styles.primaryText}>{t('goToSignIn')}</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <Hero source={heroHiker} height={150 + insets.top} />
      <View style={styles.sheet}>
        <BackButton />
        <Text style={styles.title}>{t('signUpTitle')}</Text>

        <FormField
          label={t('displayName')}
          hint={t('displayNameHint')}
          value={displayName}
          onChangeText={setDisplayName}
          autoCapitalize="words"
        />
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
          hint={t('passwordHint')}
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
          <Text style={styles.primaryText}>{busy ? t('working') : t('createAccount')}</Text>
        </Pressable>

        <Pressable style={styles.switch} onPress={() => router.replace('/')}>
          <Text style={styles.link}>{t('haveAccount')}</Text>
        </Pressable>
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
    paddingTop: 20,
  },
  bigIcon: { fontSize: 64, textAlign: 'center', marginBottom: 12 },
  title: { fontSize: 26, fontWeight: '700', color: colors.text, marginBottom: 18 },
  emailText: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: 12 },
  body: { fontSize: 16, lineHeight: 24, color: colors.text, marginBottom: 12 },
  link: { color: colors.forest, fontWeight: '700', fontSize: 15, paddingVertical: 6 },
  error: { color: '#B3261E', marginBottom: 8, lineHeight: 20 },
  primary: {
    backgroundColor: colors.forest,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  switch: { alignItems: 'center', marginTop: 16 },
});