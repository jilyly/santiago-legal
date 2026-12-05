import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LANGUAGES, useLanguage } from '../i18n';
import { colors } from '../theme';

export default function LanguagePicker() {
  const { lang, setLang } = useLanguage();
  return (
    <View style={styles.row}>
      {LANGUAGES.map((l) => {
        const selected = l.code === lang;
        return (
          <Pressable
            key={l.code}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => setLang(l.code)}
            style={[styles.pill, selected && styles.pillSelected]}>
            <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
              {l.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  pill: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sage,
    backgroundColor: '#fff',
  },
  pillSelected: { backgroundColor: colors.forest, borderColor: colors.forest },
  pillText: { fontSize: 16, color: colors.text },
  pillTextSelected: { color: '#fff', fontWeight: '700' },
});