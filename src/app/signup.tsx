import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import CheckRow from '../components/CheckRow';
import FormField from '../components/FormField';
import { useLanguage } from '../i18n';
import { colors } from '../theme';

export default function SignUpScreen() {
  const { t, markWelcomed } = useLanguage();
  const { signUp } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [showName, setShowName] = useState(false);
  const [allowLocation, setAllowLocation] = useState(false);
  const [research, setResearch] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (displayName.trim().length < 2) return setError(t('errName'));
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t('errEmail'));
    if (password.length < 8) return setError(t('errPassword'));
    if (!agreeTerms || !agreePrivacy) return setError(t('errConsent'));

    setError('');
    setBusy(true);
    const result = await signUp({
      email,
      password,
      displayName,
      showNamePublicly: showName,
      allowLocation,
      researchConsent: research,
    });
    setBusy(false);

    if (result.error) return setError(result.error);
    if (result.needsEmailCheck) return setDone(true);
    markWelcomed();
    router.replace('/trail');
  }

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
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 40,
      }}>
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

      <Text style={styles.section}>{t('consentTitle')}</Text>
      <CheckRow required checked={agreeTerms} onChange={setAgreeTerms} label={t('agreeTerms')} />
      <CheckRow required checked={agreePrivacy} onChange={setAgreePrivacy} label={t('agreePrivacy')} />
      <Pressable onPress={() => router.push('/legal')}>
        <Text style={styles.link}>{t('readLegal')}</Text>
      </Pressable>

      <Text style={styles.section}>{t('optionalTitle')}</Text>
      <Text style={styles.note}>{t('optionalNote')}</Text>
      <CheckRow checked={showName} onChange={setShowName} label={t('optNamePublic')} />
      <CheckRow checked={allowLocation} onChange={setAllowLocation} label={t('optLocation')} />
      <CheckRow checked={research} onChange={setResearch} label={t('optResearch')} />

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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  bigIcon: { fontSize: 64, textAlign: 'center', marginBottom: 12 },
  title: { fontSize: 30, fontWeight: '800', color: colors.forest, marginBottom: 20 },
  emailText: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: 12 },
  body: { fontSize: 16, lineHeight: 24, color: colors.text, marginBottom: 12 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 20, marginBottom: 6 },
  note: { color: colors.muted, lineHeight: 20, marginBottom: 6 },
  link: { color: colors.terracotta, textDecorationLine: 'underline', fontSize: 15, paddingVertical: 6 },
  error: { color: '#B3261E', marginTop: 16, lineHeight: 20 },
  primary: {
    backgroundColor: colors.terracotta,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  primaryText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  switch: { alignItems: 'center', marginTop: 16 },
});