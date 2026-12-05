import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import { useProfile } from '../auth/useProfile';
import BackButton from '../components/BackButton';
import CheckRow from '../components/CheckRow';
import FormField from '../components/FormField';
import { useLanguage } from '../i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

export default function EditProfileScreen() {
  const { t } = useLanguage();
  const { session } = useAuth();
  const { profile } = useProfile();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState('');
  const [showCountry, setShowCountry] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setName(profile.display_name);
    setBio(profile.bio ?? '');
    setCountry(profile.country ?? '');
    setShowCountry(profile.show_country_publicly);
  }, [profile]);

  if (!session) return <Redirect href="/" />;

  async function save() {
    if (!userId) return;
    if (name.trim().length < 2) return setError(t('errName'));
    setError('');
    setBusy(true);
    const { error: err } = await supabase
      .from('profiles')
      .update({
        display_name: name.trim().slice(0, 40),
        bio: bio.trim() || null,
        country: country.trim() || null,
        show_country_publicly: showCountry,
      })
      .eq('id', userId);
    setBusy(false);
    if (err) return setError(err.message);
    router.back();
  }

  return (
    <ScrollView
      style={styles.screen}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 40,
      }}>
      <BackButton />
      <Text style={styles.title}>{t('editProfile')}</Text>

      <FormField
        label={t('displayName')}
        hint={t('displayNameHint')}
        value={name}
        onChangeText={setName}
        maxLength={40}
        autoCapitalize="words"
      />
      <FormField
        label={t('bio')}
        value={bio}
        onChangeText={setBio}
        maxLength={280}
        multiline
      />
      <FormField
        label={t('country')}
        hint={t('countryHint')}
        value={country}
        onChangeText={setCountry}
        maxLength={60}
      />
      <CheckRow checked={showCountry} onChange={setShowCountry} label={t('optCountryPublic')} />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.primary, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={save}>
        <Text style={styles.primaryText}>{busy ? t('working') : t('saveBtn')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 20 },
  error: { color: '#B3261E', marginTop: 8, lineHeight: 20 },
  primary: {
    backgroundColor: colors.forest,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});