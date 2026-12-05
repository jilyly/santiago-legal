import * as Crypto from 'expo-crypto';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../../auth';
import CheckRow from '../../components/CheckRow';
import ScreenShell from '../../components/ScreenShell';
import {
    addToOutbox,
    cacheFeed,
    discardOutgoing,
    FeedPost,
    flushOutbox,
    loadCachedFeed,
    loadOutbox,
    Outgoing,
} from '../../hearth/store';
import { TKey, useLanguage } from '../../i18n';
import { supabase } from '../../lib/supabase';
import { useSync } from '../../offline/SyncProvider';
import { colors } from '../../theme';

const KINDS: { value: string; key: TKey }[] = [
  { value: 'encouragement', key: 'kindEncouragement' },
  { value: 'wisdom', key: 'kindWisdom' },
  { value: 'lesson', key: 'kindLesson' },
  { value: 'behind', key: 'kindBehind' },
  { value: 'kindness', key: 'kindKindness' },
];

const REASONS: { value: string; key: TKey }[] = [
  { value: 'spam', key: 'reasonSpam' },
  { value: 'unkind or unsafe', key: 'reasonUnkind' },
  { value: 'private information', key: 'reasonPrivate' },
  { value: 'other', key: 'reasonOther' },
];

export default function FeedScreen() {
  const { t } = useLanguage();
  const { session } = useAuth();
  const { version } = useSync();
  const router = useRouter();
  const userId = session?.user.id;

  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [outbox, setOutbox] = useState<Outgoing[]>([]);
  const [offline, setOffline] = useState(false);
  const [kind, setKind] = useState('encouragement');
  const [body, setBody] = useState('');
  const [tag, setTag] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('hearth_feed', { p_limit: 30 });
    if (error || !data) {
      setPosts(await loadCachedFeed());
      setOffline(true);
    } else {
      setOffline(false);
      setPosts(data as FeedPost[]);
      cacheFeed(data as FeedPost[]);
    }
    setOutbox(userId ? await loadOutbox(userId) : []);
  }, [userId, version]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function publish() {
    if (!userId || !body.trim()) return;
    setBusy(true);
    setMessage('');
    await addToOutbox({
      id: Crypto.randomUUID(),
      userId,
      kind,
      body: body.trim(),
      tag: tag.trim(),
      anonymous,
    });
    setBody('');
    setTag('');
    await flushOutbox(userId);
    await load();
    setBusy(false);
  }

  async function appreciate(p: FeedPost) {
    if (!userId) return router.push('/');
    const { data, error } = await supabase.rpc('toggle_appreciation', { p_post_id: p.id });
    if (error) return;
    const now = data === true;
    setPosts((list) =>
      list.map((x) =>
        x.id === p.id
          ? { ...x, appreciated: now, appreciations: x.appreciations + (now ? 1 : -1) }
          : x
      )
    );
  }

  async function sendReport(postId: string, reason: string) {
    setReporting(null);
    const { error } = await supabase.rpc('report_content', {
      p_type: 'hearth_post',
      p_id: postId,
      p_reason: reason,
    });
    setMessage(error ? error.message : t('reportThanks'));
    await load();
  }

  function remove(postId: string) {
    Alert.alert(t('deletePostConfirm'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('deletePost'),
        style: 'destructive',
        onPress: async () => {
          await supabase.rpc('delete_my_hearth_post', { p_id: postId });
          await load();
        },
      },
    ]);
  }

  return (
    <ScreenShell title={t('tabFeed')} subtitle={t('feedSubtitle')}>
      {userId ? (
        <View style={styles.composer}>
          <Text style={styles.composerTitle}>{t('feedWrite')}</Text>
          <View style={styles.chips}>
            {KINDS.map((k) => (
              <Pressable
                key={k.value}
                onPress={() => setKind(k.value)}
                style={[styles.chip, kind === k.value && styles.chipOn]}>
                <Text style={[styles.chipText, kind === k.value && styles.chipTextOn]}>
                  {t(k.key)}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder={t('feedPlaceholder')}
            placeholderTextColor={colors.muted}
            multiline
            maxLength={500}
            style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]}
          />
          <TextInput
            value={tag}
            onChangeText={setTag}
            placeholder={t('feedTag')}
            placeholderTextColor={colors.muted}
            maxLength={60}
            style={styles.input}
          />
          <CheckRow checked={anonymous} onChange={setAnonymous} label={t('feedAnonymous')} />
          <Text style={styles.rules}>{t('feedRules')}</Text>
          <Pressable
            style={[styles.primary, (busy || !body.trim()) && { opacity: 0.5 }]}
            disabled={busy || !body.trim()}
            onPress={publish}>
            <Text style={styles.primaryText}>{busy ? t('working') : t('feedPost')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.composer}>
          <Text style={styles.rules}>{t('feedSignIn')}</Text>
          <Pressable style={styles.primary} onPress={() => router.push('/')}>
            <Text style={styles.primaryText}>{t('signIn')}</Text>
          </Pressable>
        </View>
      )}

      {message ? <Text style={styles.message}>{message}</Text> : null}
      {offline ? <Text style={styles.offline}>{t('feedOffline')}</Text> : null}

      {outbox.map((o) => (
        <View key={o.id} style={[styles.card, styles.cardWaiting]}>
          <Text style={styles.waiting}>{t('feedWaiting')}</Text>
          <Text style={styles.body}>{o.body}</Text>
          {o.error ? <Text style={styles.err}>{o.error}</Text> : null}
          <Pressable
            onPress={async () => {
              await discardOutgoing(o.id);
              await load();
            }}>
            <Text style={styles.danger}>{t('discard')}</Text>
          </Pressable>
        </View>
      ))}

      {posts.length === 0 && outbox.length === 0 ? (
        <Text style={styles.rules}>{t('feedEmpty')}</Text>
      ) : null}

      {posts.map((p) => {
        const kindKey = KINDS.find((k) => k.value === p.kind)?.key ?? 'kindEncouragement';
        return (
          <View key={p.id} style={styles.card}>
            <Text style={styles.kind}>{t(kindKey)}</Text>
            <Text style={styles.body}>{p.body}</Text>
            <Text style={styles.meta}>
              {p.author ?? t('anonAuthor')}
              {p.tag ? ` · ${p.tag}` : ''} · {new Date(p.created_at).toLocaleDateString()}
            </Text>
            <View style={styles.actions}>
              <Pressable onPress={() => appreciate(p)}>
                <Text style={[styles.action, p.appreciated && { color: colors.terracotta }]}>
                  {p.appreciated ? '♥' : '♡'} {p.appreciations}
                </Text>
              </Pressable>
              {p.mine ? (
                <Pressable onPress={() => remove(p.id)}>
                  <Text style={styles.danger}>{t('deletePost')}</Text>
                </Pressable>
              ) : (
                <Pressable onPress={() => (userId ? setReporting(p.id) : router.push('/'))}>
                  <Text style={styles.action}>{t('report')}</Text>
                </Pressable>
              )}
            </View>
            {reporting === p.id ? (
              <View style={styles.reasons}>
                <Text style={styles.meta}>{t('reportWhy')}</Text>
                <View style={styles.chips}>
                  {REASONS.map((r) => (
                    <Pressable
                      key={r.value}
                      style={styles.chip}
                      onPress={() => sendReport(p.id, r.value)}>
                      <Text style={styles.chipText}>{t(r.key)}</Text>
                    </Pressable>
                  ))}
                  <Pressable style={styles.chip} onPress={() => setReporting(null)}>
                    <Text style={styles.chipText}>{t('cancel')}</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  composer: {
    backgroundColor: '#fff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 16,
  },
  composerTitle: { fontSize: 17, fontWeight: '800', color: colors.forest, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sage,
    backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextOn: { color: '#fff', fontWeight: '700' },
  input: {
    borderWidth: 1.5,
    borderColor: colors.sage,
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.cream,
    marginBottom: 10,
  },
  rules: { color: colors.muted, lineHeight: 20, fontSize: 13, marginBottom: 10 },
  primary: {
    backgroundColor: colors.forest,
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  message: { color: colors.forest, fontWeight: '600', marginBottom: 10 },
  offline: { color: colors.terracotta, marginBottom: 10, fontWeight: '600' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  cardWaiting: { borderColor: colors.terracotta },
  waiting: { color: colors.terracotta, fontWeight: '700', marginBottom: 4 },
  kind: { color: colors.terracotta, fontWeight: '800', fontSize: 12, marginBottom: 4 },
  body: { fontSize: 16, lineHeight: 24, color: colors.text },
  meta: { color: colors.muted, fontSize: 12, marginTop: 8 },
  actions: { flexDirection: 'row', gap: 22, marginTop: 10 },
  action: { color: colors.muted, fontWeight: '700', fontSize: 14 },
  danger: { color: '#B3261E', fontWeight: '700', fontSize: 14, marginTop: 6 },
  err: { color: '#B3261E', fontSize: 12, marginTop: 4 },
  reasons: { marginTop: 10 },
});