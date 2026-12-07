import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import { useBadges } from '../badges/BadgeProvider';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { useLanguage } from '../i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type Row = {
  friendship_id: string;
  status: string;
  direction: 'friend' | 'incoming' | 'outgoing' | 'blocked';
  name: string;
  last_message: string | null;
  last_at: string | null;
  unread: number;
};

function pretty(code: string) {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export default function FriendsScreen() {
  const { t } = useLanguage();
  const { session } = useAuth();
  const { markRequestsSeen } = useBadges();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [code, setCode] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [enter, setEnter] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [c, l] = await Promise.all([supabase.rpc('my_friend_code'), supabase.rpc('friends_list')]);
    if (!c.error && c.data) setCode(c.data as string);
    if (!l.error && l.data) setRows(l.data as Row[]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (session) load();
    }, [session, load])
  );

  useEffect(() => {
    const ids = rows.filter((r) => r.direction === 'incoming').map((r) => r.friendship_id);
    if (ids.length > 0) markRequestsSeen(ids);
  }, [rows, markRequestsSeen]);

  if (!session) return <Redirect href="/" />;

  async function sendRequest() {
    if (!enter.trim()) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { data, error: err } = await supabase.rpc('send_friend_request', { p_code: enter });
    setBusy(false);
    if (err) return setError(err.message);
    setEnter('');
    setMessage(
      data === 'sent'
        ? t('requestSent')
        : data === 'accepted'
          ? t('requestAccepted')
          : t('requestAlready')
    );
    await load();
  }

  async function respond(id: string, accept: boolean) {
    setError('');
    const { error: err } = await supabase.rpc('respond_friend_request', {
      p_id: id,
      p_accept: accept,
    });
    if (err) return setError(err.message);
    await load();
  }

  async function cancel(id: string) {
    await supabase.rpc('remove_friend', { p_id: id });
    await load();
  }

  async function unblock(id: string) {
    await supabase.rpc('unblock_friend', { p_id: id });
    await load();
  }

  async function shareCode() {
    await Share.share({
      message: `Add me on santiaGo! with my friend code: ${pretty(code)}`,
    });
  }

  function confirmCancel(id: string) {
    Alert.alert(t('cancelRequest'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('cancelRequest'), style: 'destructive', onPress: () => cancel(id) },
    ]);
  }

  const incoming = rows.filter((r) => r.direction === 'incoming');
  const outgoing = rows.filter((r) => r.direction === 'outgoing');
  const friends = rows.filter((r) => r.direction === 'friend');
  const blocked = rows.filter((r) => r.direction === 'blocked');

  return (
    <ScrollView
      style={styles.screen}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 48,
      }}>
      <BackButton />
      <Text style={styles.title}>{t('friendsTitle')}</Text>

      <View style={styles.codeBox}>
        <Text style={styles.codeLabel}>{t('myFriendCode')}</Text>
        <Text style={styles.code}>{code ? pretty(code) : '…'}</Text>
        <Text style={styles.hint}>{t('friendCodeHint')}</Text>
        <Pressable style={styles.outline} onPress={shareCode} disabled={!code}>
          <Text style={styles.outlineText}>{t('shareCode')}</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>{t('addFriendTitle')}</Text>
      <FormField
        label={t('enterFriendCode')}
        value={enter}
        onChangeText={setEnter}
        autoCapitalize="characters"
        maxLength={12}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}
      <Pressable
        style={[styles.primary, (busy || !enter.trim()) && { opacity: 0.5 }]}
        disabled={busy || !enter.trim()}
        onPress={sendRequest}>
        <Text style={styles.primaryText}>{busy ? t('working') : t('sendRequest')}</Text>
      </Pressable>

      {incoming.length > 0 ? (
        <>
          <Text style={styles.section}>{t('incomingTitle')}</Text>
          {incoming.map((r) => (
            <View key={r.friendship_id} style={styles.card}>
              <Text style={styles.name}>{r.name}</Text>
              <View style={styles.btns}>
                <Pressable style={styles.keep} onPress={() => respond(r.friendship_id, true)}>
                  <Text style={styles.btnText}>{t('accept')}</Text>
                </Pressable>
                <Pressable style={styles.reject} onPress={() => respond(r.friendship_id, false)}>
                  <Text style={styles.btnText}>{t('decline')}</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </>
      ) : null}

      <Text style={styles.section}>{t('friendsListTitle')}</Text>
      {friends.length === 0 ? <Text style={styles.hint}>{t('noFriends')}</Text> : null}
      {friends.map((r) => (
        <Pressable
          key={r.friendship_id}
          style={styles.card}
          onPress={() =>
            router.push({
              pathname: '/chat',
              params: { id: r.friendship_id, name: r.name },
            })
          }>
          <View style={styles.rowTop}>
            <Text style={styles.name}>{r.name}</Text>
            {r.unread > 0 ? (
              <Text style={styles.badge}>
                {r.unread} {t('newBadge')}
              </Text>
            ) : null}
          </View>
          {r.last_message ? (
            <Text style={styles.last} numberOfLines={1}>
              {r.last_message}
            </Text>
          ) : null}
        </Pressable>
      ))}

      {outgoing.length > 0 ? (
        <>
          <Text style={styles.section}>{t('outgoingTitle')}</Text>
          {outgoing.map((r) => (
            <View key={r.friendship_id} style={styles.card}>
              <Text style={styles.name}>{r.name}</Text>
              <Pressable onPress={() => confirmCancel(r.friendship_id)}>
                <Text style={styles.link}>{t('cancelRequest')}</Text>
              </Pressable>
            </View>
          ))}
        </>
      ) : null}

      {blocked.length > 0 ? (
        <>
          <Text style={styles.section}>{t('blockedTitle')}</Text>
          {blocked.map((r) => (
            <View key={r.friendship_id} style={styles.card}>
              <Text style={styles.name}>{r.name}</Text>
              <Pressable onPress={() => unblock(r.friendship_id)}>
                <Text style={styles.link}>{t('unblock')}</Text>
              </Pressable>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 14 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 26, marginBottom: 10 },
  codeBox: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  codeLabel: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  code: { fontSize: 32, fontWeight: '800', color: colors.forest, letterSpacing: 3, marginVertical: 6 },
  hint: { color: colors.muted, lineHeight: 19, fontSize: 13, marginBottom: 10 },
  error: { color: '#B3261E', marginBottom: 8, lineHeight: 20 },
  success: { color: colors.forest, fontWeight: '700', marginBottom: 8 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 16, fontWeight: '800', color: colors.forest },
  last: { color: colors.muted, marginTop: 4 },
  badge: {
    backgroundColor: colors.terracotta,
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  link: { color: colors.terracotta, fontWeight: '700', marginTop: 8 },
  btns: { flexDirection: 'row', gap: 8, marginTop: 10 },
  keep: { flex: 1, backgroundColor: colors.forest, padding: 12, borderRadius: 12, alignItems: 'center' },
  reject: { flex: 1, backgroundColor: '#B3261E', padding: 12, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
  primary: { backgroundColor: colors.forest, padding: 14, borderRadius: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  outlineText: { color: colors.forest, fontWeight: '700' },
});