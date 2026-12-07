import { Tabs, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../auth';
import { useBadges } from '../../badges/BadgeProvider';
import Dot from '../../components/Dot';
import { useLanguage } from '../../i18n';
import { PRIVACY_VERSION, TERMS_VERSION } from '../../i18n/legal';
import { supabase } from '../../lib/supabase';
import { colors } from '../../theme';

function icon(emoji: string, dot: boolean) {
  return ({ focused }: { focused: boolean }) => (
    <View style={styles.iconWrap}>
      <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.55 }}>{emoji}</Text>
      {dot ? <Dot size={11} style={styles.tabDot} /> : null}
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { session } = useAuth();
  const { counts } = useBadges();
  const router = useRouter();

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    (async () => {
      const consent = await supabase.rpc('consent_status', {
        p_terms: TERMS_VERSION,
        p_privacy: PRIVACY_VERSION,
      });
      if (cancelled) return;
      if (!consent.error && consent.data === false) {
        router.replace('/accept-terms');
        return;
      }
      const prof = await supabase
        .from('profiles')
        .select('camino_route')
        .eq('id', session.user.id)
        .maybeSingle();
      if (!cancelled && !prof.error && prof.data && !prof.data.camino_route) {
        router.replace('/choose-route');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session, router]);

  const impactDot = counts.collection_updates > 0;
  const profileDot =
    counts.friend_requests + counts.unread_messages + counts.collection_updates > 0;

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
      <Tabs.Screen name="trail" options={{ title: t('tabTrail'), tabBarIcon: icon('🥾', false) }} />
      <Tabs.Screen name="feed" options={{ title: t('tabFeed'), tabBarIcon: icon('🔥', false) }} />
      <Tabs.Screen name="discover" options={{ title: t('tabDiscover'), tabBarIcon: icon('🧭', false) }} />
      <Tabs.Screen name="impact" options={{ title: t('tabImpact'), tabBarIcon: icon('🌱', impactDot) }} />
      <Tabs.Screen name="journal" options={{ title: t('tabJournal'), tabBarIcon: icon('📖', false) }} />
      <Tabs.Screen name="profile" options={{ title: t('tabProfile'), tabBarIcon: icon('👤', profileDot) }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: { width: 36, height: 30, alignItems: 'center', justifyContent: 'center' },
  tabDot: { position: 'absolute', top: 0, right: 2 },
});