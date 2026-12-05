import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BackButton from '../components/BackButton';
import { useLanguage } from '../i18n';
import { legalByLang, legalEn } from '../i18n/legal';
import { colors } from '../theme';

export default function LegalScreen() {
  const { t, lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const translated = Boolean(legalByLang[lang]);
  const doc = legalByLang[lang] ?? legalEn;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 40,
      }}>
      <BackButton />
      <Text style={styles.title}>{doc.heading}</Text>
      <View style={styles.draft}>
        <Text style={styles.draftText}>{doc.draftNote}</Text>
      </View>
      {!translated ? <Text style={styles.note}>{t('legalFallbackNote')}</Text> : null}
      {doc.sections.map((s, i) => (
        <View key={s.title} style={styles.section}>
          <Text style={styles.sectionTitle}>
            {i + 1}. {s.title}
          </Text>
          <Text style={styles.body}>{s.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 16 },
  draft: { backgroundColor: '#FBE9DF', padding: 14, borderRadius: 12, marginBottom: 16 },
  draftText: { color: colors.text, lineHeight: 20, fontWeight: '600' },
  note: { color: colors.muted, marginBottom: 16, lineHeight: 20 },
  section: { marginBottom: 18 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.forest, marginBottom: 6 },
  body: { fontSize: 15, lineHeight: 23, color: colors.text },
});