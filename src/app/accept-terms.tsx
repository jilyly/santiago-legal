import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import CheckRow from '../components/CheckRow';
import { useLanguage } from '../i18n';
import { legalByLang, legalEn, PRIVACY_VERSION, TERMS_VERSION } from '../i18n/legal';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

export default function AcceptTermsScreen() {
  const { t, lang } = useLanguage();
  const { session, signOut } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!session) return <Redirect href="/" />;

  const translated = Boolean(legalByLang[lang]);
  const doc = legalByLang[lang] ?? legalEn;

  async function accept() {
    if (!terms || !privacy) return setError(t('errConsent'));
    setError('');
    setBusy(true);
    const { error: err } = await supabase.rpc('accept_terms', {
      p_terms: TERMS_VERSION,
      p_privacy: PRIVACY_VERSION,
    });
    setBusy(false);
    if (err) return setError(`${err.message} (${t('needConnection')})`);
    router.replace('/trail');
  }

  async function decline() {
    await signOut();
    router.replace('/');
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 24,
        paddingBottom: insets.bottom + 48,
      }}>
      <Text style={styles.title}>{t('termsUpdatedTitle')}</Text>
      <Text style={styles.intro}>{t('termsUpdatedIntro')}</Text>

      <View style={styles.draft}>
        <Text style={styles.draftText}>{doc.draftNote}</Text>
      </View>
      {!translated ? <Text style={styles.note}>{t('legalFallbackNote')}</Text> : null}

      {doc.sections.map((s, i) => (
        <View key={s.title} style={styles.card}>
          <Text style={styles.cardTitle}>
            {i + 1}. {s.title}
          </Text>
          <Text style={styles.cardBody}>{s.body}</Text>
        </View>
      ))}

      <CheckRow required checked={terms} onChange={setTerms} label={t('agreeTerms')} />
      <CheckRow required checked={privacy} onChange={setPrivacy} label={t('agreePrivacy')} />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable style={[styles.primary, busy && { opacity: 0.6 }]} disabled={busy} onPress={accept}>
        <Text style={styles.primaryText}>{busy ? t('working') : t('continueBtn')}</Text>
      </Pressable>
      <Pressable style={styles.link} onPress={decline}>
        <Text style={styles.linkText}>{t('signOut')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 26, fontWeight: '800', color: colors.forest },
  intro: { color: colors.muted, lineHeight: 22, marginTop: 6, marginBottom: 14 },
  draft: { backgroundColor: '#FBE9DF', padding: 12, borderRadius: 12, marginBottom: 12 },
  draftText: { color: colors.text, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  note: { color: colors.muted, fontSize: 13, marginBottom: 10 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.forest, marginBottom: 6 },
  cardBody: { fontSize: 14, lineHeight: 22, color: colors.text },
  error: { color: '#B3261E', marginTop: 12, lineHeight: 20 },
  primary: {
    backgroundColor: colors.forest,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 18,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  link: { alignItems: 'center', padding: 14 },
  linkText: { color: colors.terracotta, fontWeight: '700' },
});