import { Stack } from 'expo-router';
import { AuthProvider } from '../auth';
import { BadgeProvider } from '../badges/BadgeProvider';
import { LanguageProvider } from '../i18n';
import { SyncProvider } from '../offline/SyncProvider';

export default function RootLayout() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <SyncProvider>
          <BadgeProvider>
            <Stack screenOptions={{ headerShown: false }} />
          </BadgeProvider>
        </SyncProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}