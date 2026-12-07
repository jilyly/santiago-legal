import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../auth';
import { useProfile } from '../../auth/useProfile';
import { useBadges } from '../../badges/BadgeProvider';
import Dot from '../../components/Dot';
import LanguagePicker from '../../components/LanguagePicker';
import ScreenShell from '../../components/ScreenShell';
import { useLanguage } from '../../i18n';
import { supabase } from '../../lib/supabase';
import { colors } from '../../theme';

export default function ProfileScreen() {
  const { t } = useLanguage();
  const { session, signOut } = useAuth();
  const { profile, reload } = useProfile();
  const { counts, refresh } = useBadges();
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);

  useFocusEffect(
    useCallback(() => {
      reload();
      refresh();
    }, [reload, refresh])
  );

  useEffect(() => {
    if (!session) {
      setIsAdmin(false);
      return;
    }
    supabase.rpc('is_admin').then(({ data }) => setIsAdmin(data === true));
  }, [session]);

  const initial = (profile?.display_name ?? session?.user.email ?? '?')
    .trim()
    .charAt(0)
    .toUpperCase();
  const friendDot = counts.friend_requests + counts.unread_messages > 0;

  return (
    <ScreenShell title={t('tabProfile')} subtitle={t('profileSubtitle')}>
      {session ? (
        <>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <Text style={styles.name}>{profile?.display_name ?? ''}</Text>
          <Text style={styles.note}>{session.user.email}</Text>
          {profile?.country ? <Text style={styles.note}>📍 {profile.country}</Text> : null}
          {profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

          <Pressable style={styles.primary} onPress={() => router.push('/edit-profile')}>
            <Text style={styles.primaryText}>{t('editProfile')}</Text>
          </Pressable>

          <Pressable
            style={[styles.outline, styles.rowBtn]}
            onPress={() => router.push('/friends')}>
            <Text style={styles.outlineText}>💬 {t('friendsEntry')}</Text>
            {friendDot ? <Dot size={12} /> : null}
          </Pressable>

          <Pressable
          style={[styles.outline, styles.rowBtn]}
          onPress={() => router.push('/impact')}>
          <Text style={styles.outlineText}>🌱 {t('myCollections')}</Text>
          {counts.collection_updates > 0 ? <Dot size={12} /> : null}
          </Pressable>

          <Pressable style={styles.outline} onPress={() => router.push('/settings')}>
            <Text style={styles.outlineText}>{t('settingsTitle')}</Text>
          </Pressable>

          {isAdmin ? (
            <>
              <Pressable style={styles.outline} onPress={() => router.push('/admin')}>
                <Text style={styles.outlineText}>Admin dashboard</Text>
              </Pressable>
              <Pressable style={styles.outline} onPress={() => router.push('/admin-moderation')}>
                <Text style={styles.outlineText}>Moderation</Text>
              </Pressable>
              <Pressable style={styles.outline} onPress={() => router.push('/admin-bins')}>
                <Text style={styles.outlineText}>Bin reports</Text>
              </Pressable>
              <Pressable style={styles.outline} onPress={() => router.push('/admin-routes')}>
                <Text style={styles.outlineText}>Routes and tips</Text>
              </Pressable>
              <Pressable style={styles.outline} onPress={() => router.push('/admin-bin-list')}>
                <Text style={styles.outlineText}>Manage bins</Text>
              </Pressable>
            </>
          ) : null}

          <Pressable style={styles.outline} onPress={signOut}>
            <Text style={styles.outlineText}>{t('signOut')}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Pressable style={styles.primary} onPress={() => router.push('/consent')}>
            <Text style={styles.primaryText}>{t('createAccount')}</Text>
          </Pressable>
          <Pressable style={styles.outline} onPress={() => router.push('/')}>
            <Text style={styles.outlineText}>{t('signIn')}</Text>
          </Pressable>
          <Text style={styles.label}>{t('language')}</Text>
          <LanguagePicker />
        </>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: { color: '#fff', fontSize: 36, fontWeight: '800' },
  name: { fontSize: 24, fontWeight: '800', color: colors.forest },
  note: { color: colors.muted, lineHeight: 22, marginTop: 2 },
  bio: { color: colors.text, lineHeight: 22, marginTop: 10, marginBottom: 6 },
  label: { fontSize: 14, fontWeight: '700', color: colors.muted, marginTop: 24, marginBottom: 10 },
  primary: {
    backgroundColor: colors.forest,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 18,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 10,
  },
  rowBtn: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  outlineText: { color: colors.forest, fontSize: 17, fontWeight: '700' },
});