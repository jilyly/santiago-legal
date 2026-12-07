import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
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

type Raw = { ids: string[]; unread: number; updates: number };
const EMPTY_RAW: Raw = { ids: [], unread: 0, updates: 0 };

type Ctx = {
  counts: Counts;
  refresh: () => Promise<void>;
  markRequestsSeen: (ids: string[]) => void;
  markCollectionsSeen: () => Promise<void>;
};

const BadgeContext = createContext<Ctx | null>(null);
const seenKey = (userId: string) => `santiago.seenRequests.${userId}`;

export function BadgeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { version } = useSync();
  const userId = session?.user.id;
  const [raw, setRaw] = useState<Raw>(EMPTY_RAW);
  const [seen, setSeen] = useState<string[]>([]);

  useEffect(() => {
    if (!userId) {
      setSeen([]);
      return;
    }
    AsyncStorage.getItem(seenKey(userId))
      .then((v) => setSeen(v ? (JSON.parse(v) as string[]) : []))
      .catch(() => setSeen([]));
  }, [userId]);

  const refresh = useCallback(async () => {
    if (!userId) {
      setRaw(EMPTY_RAW);
      return;
    }
    const { data, error } = await supabase.rpc('my_badges');
    if (error || !data) return;
    const d = data as {
      friend_request_ids?: string[];
      unread_messages?: number;
      collection_updates?: number;
    };
    setRaw({
      ids: d.friend_request_ids ?? [],
      unread: Number(d.unread_messages ?? 0),
      updates: Number(d.collection_updates ?? 0),
    });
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

  const markRequestsSeen = useCallback(
    (ids: string[]) => {
      if (!userId) return;
      setSeen((prev) => {
        const next = Array.from(new Set([...prev, ...ids]));
        if (next.length === prev.length) return prev;
        AsyncStorage.setItem(seenKey(userId), JSON.stringify(next)).catch(() => undefined);
        return next;
      });
    },
    [userId]
  );

  const markCollectionsSeen = useCallback(async () => {
    if (!userId) return;
    setRaw((r) => ({ ...r, updates: 0 }));
    await supabase.rpc('mark_collections_seen');
    await refresh();
  }, [userId, refresh]);

  const counts = useMemo<Counts>(
    () => ({
      friend_requests: raw.ids.filter((id) => !seen.includes(id)).length,
      unread_messages: raw.unread,
      collection_updates: raw.updates,
    }),
    [raw, seen]
  );

  return (
    <BadgeContext.Provider value={{ counts, refresh, markRequestsSeen, markCollectionsSeen }}>
      {children}
    </BadgeContext.Provider>
  );
}

export function useBadges() {
  const ctx = useContext(BadgeContext);
  if (!ctx) throw new Error('useBadges must be used inside BadgeProvider');
  return ctx;
}