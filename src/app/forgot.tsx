import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { useLanguage } from '../i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

export default function ForgotScreen() {
  const { t, markWelcomed } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t('errEmail'));
    setError('');
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    if (err) return setError(err.message);
    setCodeSent(true);
    setMessage(t('codeSentMsg'));
  }

  async function resetPassword() {
    if (code.trim().length < 6) return setError(t('errCode'));
    if (password.length < 8) return setError(t('errPassword'));
    setError('');
    setBusy(true);
    const { error: verifyErr } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'recovery',
    });
    if (verifyErr) {
      setBusy(false);
      return setError(verifyErr.message);
    }
    const { error: updateErr } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateErr) return setError(updateErr.message);
    markWelcomed();
    router.replace('/trail');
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
      <Text style={styles.title}>{t('forgotTitle')}</Text>
      <Text style={styles.intro}>{t('forgotIntro')}</Text>

      <FormField
        label={t('email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        editable={!codeSent}
      />

      {codeSent ? (
        <>
          {message ? <Text style={styles.success}>{message}</Text> : null}
          <FormField
            label={t('codeLabel')}
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoCapitalize="none"
          />
          <FormField
            label={t('newPassword')}
            hint={t('passwordHint')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
          />
        </>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.primary, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={codeSent ? resetPassword : sendCode}>
        <Text style={styles.primaryText}>
          {busy ? t('working') : codeSent ? t('resetPasswordBtn') : t('sendCode')}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 8 },
  intro: { color: colors.muted, lineHeight: 22, marginBottom: 20 },
  success: { color: colors.forest, fontWeight: '600', lineHeight: 20, marginBottom: 16 },
  error: { color: '#B3261E', marginBottom: 8, lineHeight: 20 },
  primary: {
    backgroundColor: colors.forest,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});