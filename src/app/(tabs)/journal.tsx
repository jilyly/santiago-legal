import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../../auth';
import ScreenShell from '../../components/ScreenShell';
import { useLanguage } from '../../i18n';
import { JEntry, loadEntries } from '../../journal/store';
import { useSync } from '../../offline/SyncProvider';
import { colors } from '../../theme';

export default function JournalScreen() {
  const { t } = useLanguage();
  const { session } = useAuth();
  const { version } = useSync();
  const router = useRouter();
  const [entries, setEntries] = useState<JEntry[]>([]);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    if (!session) return;
    setEntries(await loadEntries(session.user.id));
  }, [session, version]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (!session) {
    return (
      <ScreenShell title={t('tabJournal')} subtitle={t('journalSubtitle')}>
        <Text style={styles.note}>{t('journalSignIn')}</Text>
        <Pressable style={styles.primary} onPress={() => router.push('/')}>
          <Text style={styles.primaryText}>{t('signIn')}</Text>
        </Pressable>
      </ScreenShell>
    );
  }

  const q = query.trim().toLowerCase();
  const shown = q
    ? entries.filter((e) =>
        `${e.title} ${e.body} ${e.place}`.toLowerCase().includes(q)
      )
    : entries;

  return (
    <ScreenShell title={t('tabJournal')} subtitle={t('journalSubtitle')}>
      <Text style={styles.note}>🔒 {t('journalPrivate')}</Text>

      <Pressable style={styles.primary} onPress={() => router.push('/journal-entry')}>
        <Text style={styles.primaryText}>＋ {t('journalNew')}</Text>
      </Pressable>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('journalSearch')}
        placeholderTextColor={colors.muted}
        accessibilityLabel={t('journalSearch')}
        style={styles.search}
      />

      {shown.length === 0 ? <Text style={styles.note}>{t('journalEmpty')}</Text> : null}

      {shown.map((e) => (
        <Pressable
          key={e.id}
          style={styles.card}
          onPress={() => router.push({ pathname: '/journal-entry', params: { id: e.id } })}>
          <Text style={styles.cardTitle}>{e.title || t('untitled')}</Text>
          <Text style={styles.meta}>
            {e.entryDate}
            {e.place ? ` · ${e.place}` : ''}
            {e.photos.length > 0 ? ` · 📷 ${e.photos.length}` : ''}
          </Text>
          {e.body ? (
            <Text style={styles.snippet} numberOfLines={3}>
              {e.body}
            </Text>
          ) : null}
          <View style={{ marginTop: 8 }}>
            <Text style={e.synced ? styles.ok : styles.local}>
              {e.synced ? `✓ ${t('journalBackedUp')}` : t('journalLocalOnly')}
            </Text>
            {e.error ? <Text style={styles.err}>{e.error}</Text> : null}
          </View>
        </Pressable>
      ))}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  note: { color: colors.muted, lineHeight: 20, marginBottom: 12 },
  primary: {
    backgroundColor: colors.forest,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  search: {
    marginTop: 16,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: colors.sage,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    backgroundColor: '#fff',
    color: colors.text,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 18, fontWeight: '800', color: colors.forest },
  meta: { color: colors.muted, marginTop: 2, fontSize: 13 },
  snippet: { color: colors.text, lineHeight: 21, marginTop: 8 },
  ok: { color: colors.forest, fontWeight: '600', fontSize: 13 },
  local: { color: colors.terracotta, fontWeight: '700', fontSize: 13 },
  err: { color: '#B3261E', fontSize: 12, marginTop: 2 },
});