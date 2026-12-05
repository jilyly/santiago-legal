import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import { useProfile } from '../auth/useProfile';
import BackButton from '../components/BackButton';
import CheckRow from '../components/CheckRow';
import FormField from '../components/FormField';
import LanguagePicker from '../components/LanguagePicker';
import { useLanguage } from '../i18n';
import { RESEARCH_VERSION } from '../i18n/legal';
import { deleteMyPhotos } from '../lib/deleteMyPhotos';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

export default function SettingsScreen() {
  const { t } = useLanguage();
  const { session } = useAuth();
  const { profile, reload } = useProfile();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;

  const [research, setResearch] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return;
    supabase
      .from('consents')
      .select('granted')
      .eq('consent_type', 'research')
      .order('id', { ascending: false })
      .limit(1)
      .then(({ data }) => setResearch(Boolean(data && data[0]?.granted)));
  }, [userId]);

  if (!session) return <Redirect href="/" />;

  async function saveFlag(column: 'show_name_publicly' | 'allow_location', value: boolean) {
    if (!userId) return;
    setError('');
    const { error: err } = await supabase
      .from('profiles')
      .update({ [column]: value })
      .eq('id', userId);
    if (err) return setError(err.message);
    setStatus(t('savedMsg'));
    reload();
  }

  async function toggleResearch(value: boolean) {
    setError('');
    setResearch(value);
    const { error: err } = await supabase.rpc('set_research_consent', {
      p_granted: value,
      p_version: RESEARCH_VERSION,
    });
    if (err) {
      setResearch(!value);
      return setError(err.message);
    }
    setStatus(t('savedMsg'));
  }

  async function changePassword() {
    if (newPassword.length < 8) return setError(t('errPassword'));
    setError('');
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    if (err) return setError(err.message);
    setNewPassword('');
    setStatus(t('passwordChanged'));
  }

  async function downloadData() {
    if (!userId) return;
    const [p, c] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId),
      supabase
        .from('consents')
        .select('consent_type, version, granted, created_at')
        .order('id'),
    ]);
    const payload = { email: session?.user.email, profile: p.data, consents: c.data };
    await Share.share({ message: JSON.stringify(payload, null, 2) });
  }

  async function deleteAccount() {
    setBusy(true);
    setError('');
    if (userId) await deleteMyPhotos(userId);
    const { error: err } = await supabase.rpc('delete_my_account');
    if (err) {
      setBusy(false);
      return setError(err.message);
    }
    await supabase.auth.signOut({ scope: 'local' });
    setBusy(false);
    router.replace('/');
  }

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
      <Text style={styles.title}>{t('settingsTitle')}</Text>

      {status ? <Text style={styles.success}>{status}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.section}>{t('language')}</Text>
      <LanguagePicker />

      <Text style={styles.section}>{t('privacyTitle')}</Text>
      <CheckRow
        checked={profile?.show_name_publicly ?? false}
        onChange={(v) => saveFlag('show_name_publicly', v)}
        label={t('optNamePublic')}
      />
      <CheckRow
        checked={profile?.allow_location ?? false}
        onChange={(v) => saveFlag('allow_location', v)}
        label={t('optLocation')}
      />
      <CheckRow checked={research} onChange={toggleResearch} label={t('optResearch')} />

      <Text style={styles.section}>{t('changePasswordBtn')}</Text>
      <FormField
        label={t('newPassword')}
        hint={t('passwordHint')}
        value={newPassword}
        onChangeText={setNewPassword}
        secureTextEntry
        autoCapitalize="none"
      />
      <Pressable
        style={[styles.outline, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={changePassword}>
        <Text style={styles.outlineText}>{t('changePasswordBtn')}</Text>
      </Pressable>

      <Text style={styles.section}>{t('downloadData')}</Text>
      <Text style={styles.note}>{t('downloadNote')}</Text>
      <Pressable style={styles.outline} onPress={downloadData}>
        <Text style={styles.outlineText}>{t('downloadData')}</Text>
      </Pressable>

      <Pressable onPress={() => router.push('/legal')}>
        <Text style={styles.link}>{t('readLegal')}</Text>
      </Pressable>

      <View style={styles.danger}>
        <Text style={styles.dangerTitle}>{t('deleteAccount')}</Text>
        {!confirmDelete ? (
          <Pressable style={styles.dangerBtn} onPress={() => setConfirmDelete(true)}>
            <Text style={styles.dangerBtnText}>{t('deleteAccount')}</Text>
          </Pressable>
        ) : (
          <>
            <Text style={styles.note}>{t('deleteWarn')}</Text>
            <Pressable
              style={[styles.dangerBtn, busy && { opacity: 0.6 }]}
              disabled={busy}
              onPress={deleteAccount}>
              <Text style={styles.dangerBtnText}>
                {busy ? t('working') : t('deleteConfirm')}
              </Text>
            </Pressable>
            <Pressable style={styles.cancel} onPress={() => setConfirmDelete(false)}>
              <Text style={styles.link}>{t('cancel')}</Text>
            </Pressable>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 12 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 26, marginBottom: 8 },
  note: { color: colors.muted, lineHeight: 20, marginBottom: 10 },
  success: { color: colors.forest, fontWeight: '700', marginBottom: 6 },
  error: { color: '#B3261E', lineHeight: 20, marginBottom: 6 },
  link: { color: colors.terracotta, textDecorationLine: 'underline', fontSize: 15, paddingVertical: 8 },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  outlineText: { color: colors.forest, fontSize: 16, fontWeight: '700' },
  danger: {
    marginTop: 32,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E7B9B4',
    backgroundColor: '#FBEFEE',
  },
  dangerTitle: { fontSize: 16, fontWeight: '700', color: '#B3261E', marginBottom: 10 },
  dangerBtn: {
    backgroundColor: '#B3261E',
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  dangerBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  cancel: { alignItems: 'center', marginTop: 8 },
});