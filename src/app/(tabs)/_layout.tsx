import { Tabs, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../auth';
import { useLanguage } from '../../i18n';
import { PRIVACY_VERSION, TERMS_VERSION } from '../../i18n/legal';
import { supabase } from '../../lib/supabase';
import { colors } from '../../theme';

function icon(emoji: string) {
  return ({ focused }: { focused: boolean }) => (
    <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.55 }}>{emoji}</Text>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { session } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!session) return;
    supabase
      .rpc('consent_status', { p_terms: TERMS_VERSION, p_privacy: PRIVACY_VERSION })
      .then(({ data, error }) => {
        if (!error && data === false) router.replace('/accept-terms');
      });
  }, [session, router]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.forest,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.cream,
          borderTopColor: colors.sage,
          height: 64 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom,
        },
        tabBarLabelStyle: { fontSize: 11, paddingBottom: 6 },
      }}>
      <Tabs.Screen name="trail" options={{ title: t('tabTrail'), tabBarIcon: icon('🥾') }} />
      <Tabs.Screen name="feed" options={{ title: t('tabFeed'), tabBarIcon: icon('🔥') }} />
      <Tabs.Screen name="discover" options={{ title: t('tabDiscover'), tabBarIcon: icon('🧭') }} />
      <Tabs.Screen name="impact" options={{ title: t('tabImpact'), tabBarIcon: icon('🌱') }} />
      <Tabs.Screen name="journal" options={{ title: t('tabJournal'), tabBarIcon: icon('📖') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabProfile'), tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}