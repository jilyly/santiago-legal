import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BackButton from '../components/BackButton';
import CheckRow from '../components/CheckRow';
import Hero from '../components/Hero';
import { useLanguage } from '../i18n';
import { legalByLang, legalEn } from '../i18n/legal';
import { heroHiker } from '../images';
import { colors } from '../theme';

export default function ConsentScreen() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [showName, setShowName] = useState(false);
  const [allowLocation, setAllowLocation] = useState(false);
  const [research, setResearch] = useState(false);
  const [error, setError] = useState('');

  const translated = Boolean(legalByLang[lang]);
  const doc = legalByLang[lang] ?? legalEn;

  function next() {
    if (!agreeTerms || !agreePrivacy) return setError(t('errConsent'));
    setError('');
    router.push({
      pathname: '/signup',
      params: {
        consented: '1',
        showName: showName ? '1' : '0',
        loc: allowLocation ? '1' : '0',
        research: research ? '1' : '0',
      },
    });
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <Hero source={heroHiker} height={170 + insets.top} />
      <View style={styles.sheet}>
        <BackButton />
        <Text style={styles.title}>{t('consentTitle')}</Text>
        <Text style={styles.intro}>{t('consentIntro')}</Text>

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

        <CheckRow required checked={agreeTerms} onChange={setAgreeTerms} label={t('agreeTerms')} />
        <CheckRow required checked={agreePrivacy} onChange={setAgreePrivacy} label={t('agreePrivacy')} />

        <Text style={styles.section}>{t('optionalTitle')}</Text>
        <Text style={styles.note}>{t('optionalNote')}</Text>
        <CheckRow checked={showName} onChange={setShowName} label={t('optNamePublic')} />
        <CheckRow checked={allowLocation} onChange={setAllowLocation} label={t('optLocation')} />
        <CheckRow checked={research} onChange={setResearch} label={t('optResearch')} />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable style={styles.primary} onPress={next}>
          <Text style={styles.primaryText}>{t('continueBtn')}</Text>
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
  title: { fontSize: 26, fontWeight: '700', color: colors.text },
  intro: { fontSize: 15, color: colors.muted, marginTop: 6, marginBottom: 16, lineHeight: 22 },
  draft: { backgroundColor: '#FBE9DF', padding: 14, borderRadius: 12, marginBottom: 14 },
  draftText: { color: colors.text, lineHeight: 20, fontWeight: '600', fontSize: 13 },
  note: { color: colors.muted, marginBottom: 10, lineHeight: 20, fontSize: 13 },
  card: {
    backgroundColor: colors.cream,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.forest, marginBottom: 6 },
  cardBody: { fontSize: 14, lineHeight: 22, color: colors.text },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 20, marginBottom: 6 },
  error: { color: '#B3261E', marginTop: 12, lineHeight: 20 },
  primary: {
    backgroundColor: colors.forest,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});