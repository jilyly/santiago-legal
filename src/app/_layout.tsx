import { Stack } from 'expo-router';
import { AuthProvider } from '../auth';
import { LanguageProvider } from '../i18n';
import { SyncProvider } from '../offline/SyncProvider';

export default function RootLayout() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <SyncProvider>
          <Stack screenOptions={{ headerShown: false }} />
        </SyncProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}