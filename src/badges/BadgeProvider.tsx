import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useState,
} from 'react';
import { AppState } from 'react-native';
import { useAuth } from '../auth';
import { supabase } from '../lib/supabase';
import { useSync } from '../offline/SyncProvider';

export type Counts = {
  friend_requests: number;
  unread_messages: number;
  collection_updates: number;
};

const EMPTY: Counts = { friend_requests: 0, unread_messages: 0, collection_updates: 0 };

type Ctx = { counts: Counts; refresh: () => Promise<void> };
const BadgeContext = createContext<Ctx | null>(null);

export function BadgeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { version } = useSync();
  const userId = session?.user.id;
  const [counts, setCounts] = useState<Counts>(EMPTY);

  const refresh = useCallback(async () => {
    if (!userId) {
      setCounts(EMPTY);
      return;
    }
    const { data, error } = await supabase.rpc('my_badges');
    if (!error && data) setCounts(data as Counts);
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh, version]);

  useEffect(() => {
    if (!userId) return;
    const timer = setInterval(refresh, 20000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [userId, refresh]);

  return <BadgeContext.Provider value={{ counts, refresh }}>{children}</BadgeContext.Provider>;
}

export function useBadges() {
  const ctx = useContext(BadgeContext);
  if (!ctx) throw new Error('useBadges must be used inside BadgeProvider');
  return ctx;
}