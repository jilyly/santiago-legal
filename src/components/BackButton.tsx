import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useLanguage } from '../i18n';
import { colors } from '../theme';

export default function BackButton() {
  const router = useRouter();
  const { t } = useLanguage();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      style={styles.button}>
      <Text style={styles.text}>← {t('back')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingVertical: 8, marginBottom: 12, alignSelf: 'flex-start' },
  text: { fontSize: 16, color: colors.forest, fontWeight: '600' },
});