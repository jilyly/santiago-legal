import * as Crypto from 'expo-crypto';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import { TKey, useLanguage } from '../i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type Msg = {
  id: string;
  body: string;
  created_at: string;
  mine: boolean;
  removed: boolean;
  pending?: boolean;
  failed?: boolean;
  error?: string;
};

const REASONS: { value: string; key: TKey }[] = [
  { value: 'spam', key: 'reasonSpam' },
  { value: 'unkind or unsafe', key: 'reasonUnkind' },
  { value: 'private information', key: 'reasonPrivate' },
  { value: 'other', key: 'reasonOther' },
];

export default function ChatScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { t } = useLanguage();
  const { session } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;
  const scroll = useRef<any>(null);

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [problem, setProblem] = useState('');
  const [note, setNote] = useState('');
  const [reporting, setReporting] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const { data, error } = await supabase.rpc('get_messages', {
      p_friendship_id: id,
      p_limit: 60,
    });
    if (error) {
      setProblem(error.message);
      return;
    }
    setProblem('');
    const server = (data as Msg[]).slice().reverse();
    setMsgs((prev) => {
      const ids = new Set(server.map((s) => s.id));
      const local = prev.filter((p) => (p.pending || p.failed) && !ids.has(p.id));
      return [...server, ...local];
    });
    await supabase.rpc('mark_read', { p_friendship_id: id });
  }, [id]);

  useEffect(() => {
    if (!id || !userId) return;
    load();
    const channel = supabase
      .channel(`chat-${id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `friendship_id=eq.${id}` },
        (payload) => {
          const m = payload.new as {
            id: string;
            body: string;
            sender: string;
            created_at: string;
            removed: boolean;
          };
          setMsgs((prev) =>
            prev.some((x) => x.id === m.id)
              ? prev.map((x) => (x.id === m.id ? { ...x, pending: false, failed: false } : x))
              : [
                  ...prev,
                  {
                    id: m.id,
                    body: m.body,
                    created_at: m.created_at,
                    mine: m.sender === userId,
                    removed: m.removed,
                  },
                ]
          );
          if (m.sender !== userId) {
            supabase.rpc('mark_read', { p_friendship_id: id }).then(() => undefined);
          }
        }
      )
      .subscribe();
    const timer = setInterval(load, 10000);
    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [id, userId, load]);

  if (!session) return <Redirect href="/" />;

  async function trySend(msgId: string, text: string) {
    const { error } = await supabase.rpc('send_message', {
      p_id: msgId,
      p_friendship_id: id,
      p_body: text,
    });
    setMsgs((m) =>
      m.map((x) =>
        x.id === msgId ? { ...x, pending: false, failed: Boolean(error), error: error?.message } : x
      )
    );
  }

  async function send() {
    const text = draft.trim();
    if (!text) return;
    const msgId = Crypto.randomUUID();
    setDraft('');
    setMsgs((m) => [
      ...m,
      { id: msgId, body: text, created_at: new Date().toISOString(), mine: true, removed: false, pending: true },
    ]);
    await trySend(msgId, text);
  }

  function retry(m: Msg) {
    setMsgs((list) => list.map((x) => (x.id === m.id ? { ...x, pending: true, failed: false } : x)));
    trySend(m.id, m.body);
  }

  async function sendReport(msgId: string, reason: string) {
    setReporting(null);
    const { error } = await supabase.rpc('report_content', {
      p_type: 'message',
      p_id: msgId,
      p_reason: reason,
    });
    setNote(error ? error.message : t('reportThanks'));
  }

  function block() {
    Alert.alert(t('blockConfirm'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('blockUser'),
        style: 'destructive',
        onPress: async () => {
          await supabase.rpc('block_friend', { p_id: id });
          router.back();
        },
      },
    ]);
  }

  function removeFriend() {
    Alert.alert(t('removeConfirm'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('removeFriend'),
        style: 'destructive',
        onPress: async () => {
          await supabase.rpc('remove_friend', { p_id: id });
          router.back();
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <BackButton />
        <Text style={styles.title} numberOfLines={1}>
          {name ?? t('friendsTitle')}
        </Text>
        <View style={styles.headerLinks}>
          <Pressable onPress={block}>
            <Text style={styles.danger}>{t('blockUser')}</Text>
          </Pressable>
          <Pressable onPress={removeFriend}>
            <Text style={styles.danger}>{t('removeFriend')}</Text>
          </Pressable>
        </View>
        <Text style={styles.rules}>{t('chatRules')}</Text>
      </View>

      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {problem ? <Text style={styles.err}>{problem}</Text> : null}
        {note ? <Text style={styles.note}>{note}</Text> : null}
        {msgs.length === 0 && !problem ? <Text style={styles.empty}>{t('chatEmpty')}</Text> : null}

        {msgs.map((m) => (
          <View key={m.id} style={[styles.wrap, m.mine ? styles.wrapMine : styles.wrapTheirs]}>
            <Pressable
              disabled={m.mine || m.removed}
              onPress={() => setReporting(reporting === m.id ? null : m.id)}
              style={[styles.bubble, m.mine ? styles.mine : styles.theirs, m.pending && { opacity: 0.6 }]}>
              <Text style={[styles.body, m.mine && { color: '#fff' }]}>
                {m.removed ? t('messageRemoved') : m.body}
              </Text>
            </Pressable>
            <Text style={styles.time}>
              {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
            {m.failed ? (
              <Pressable onPress={() => retry(m)}>
                <Text style={styles.danger}>
                  {t('notSent')}: {m.error ?? ''} · {t('retry')}
                </Text>
              </Pressable>
            ) : null}
            {reporting === m.id ? (
              <View style={styles.reasons}>
                <Text style={styles.time}>{t('reportMessage')}</Text>
                <View style={styles.chips}>
                  {REASONS.map((r) => (
                    <Pressable key={r.value} style={styles.chip} onPress={() => sendReport(m.id, r.value)}>
                      <Text style={styles.chipText}>{t(r.key)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        ))}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: insets.bottom + 10 }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={t('messagePlaceholder')}
          placeholderTextColor={colors.muted}
          multiline
          maxLength={1000}
          style={styles.input}
        />
        <Pressable
          style={[styles.sendBtn, !draft.trim() && { opacity: 0.4 }]}
          disabled={!draft.trim()}
          onPress={send}>
          <Text style={styles.sendText}>{t('sendBtn')}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  header: { paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 10 },
  title: { fontSize: 22, fontWeight: '800', color: colors.forest },
  headerLinks: { flexDirection: 'row', gap: 20, marginTop: 6 },
  rules: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 8 },
  danger: { color: '#B3261E', fontWeight: '700', fontSize: 13 },
  err: { color: '#B3261E', marginBottom: 8 },
  note: { color: colors.forest, fontWeight: '700', marginBottom: 8 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 30 },
  wrap: { marginBottom: 10, maxWidth: '82%' },
  wrapMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  wrapTheirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18 },
  mine: { backgroundColor: colors.forest },
  theirs: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  body: { color: colors.text, fontSize: 16, lineHeight: 22 },
  time: { color: colors.muted, fontSize: 10, marginTop: 3 },
  reasons: { marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sage,
    backgroundColor: '#fff',
  },
  chipText: { color: colors.text, fontSize: 12 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.cream,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    borderWidth: 1.5,
    borderColor: colors.sage,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: '#fff',
    color: colors.text,
  },
  sendBtn: { backgroundColor: colors.terracotta, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 18 },
  sendText: { color: '#fff', fontWeight: '800' },
});