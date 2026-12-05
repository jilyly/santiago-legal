import NetInfo from '@react-native-community/netinfo';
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
import { syncBinReports } from '../bins/store';
import { syncDiscover } from '../discover/store';
import { flushOutbox } from '../hearth/store';
import { syncJournal } from '../journal/store';
import { loadQueue, QueuedCollection, syncQueue } from './queue';

type Ctx = {
  queued: QueuedCollection[];
  syncing: boolean;
  version: number;
  syncNow: () => Promise<void>;
  refresh: () => Promise<void>;
};

const SyncContext = createContext<Ctx | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [queued, setQueued] = useState<QueuedCollection[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [version, setVersion] = useState(0);

  const refresh = useCallback(async () => {
    const all = await loadQueue();
    setQueued(userId ? all.filter((e) => e.userId === userId) : []);
  }, [userId]);

  const syncNow = useCallback(async () => {
    if (!userId) return;
    setSyncing(true);
    const litter = await syncQueue(userId);
    const journal = await syncJournal(userId);
    const hearth = await flushOutbox(userId);
    const discover = await syncDiscover(userId);
    const bins = await syncBinReports(userId);
    setSyncing(false);
    await refresh();
    if (
      litter.synced > 0 ||
      journal.changed ||
      hearth.posted > 0 ||
      discover.posted > 0 ||
      bins.sent > 0
    ) {
      setVersion((v) => v + 1);
    }
  }, [userId, refresh]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!userId) return;
    const unsubNet = NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) syncNow();
    });
    const appSub = AppState.addEventListener('change', (s) => {
      if (s === 'active') syncNow();
    });
    return () => {
      unsubNet();
      appSub.remove();
    };
  }, [userId, syncNow]);

  return (
    <SyncContext.Provider value={{ queued, syncing, version, syncNow, refresh }}>
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used inside SyncProvider');
  return ctx;
}