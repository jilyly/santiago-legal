import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';

const OUT_KEY = 'santiago.hearth.outbox.v1';
const CACHE_KEY = 'santiago.hearth.cache.v1';

export type FeedPost = {
  id: string;
  kind: string;
  body: string;
  tag: string | null;
  author: string | null;
  created_at: string;
  appreciations: number;
  mine: boolean;
  appreciated: boolean;
};

export type Outgoing = {
  id: string;
  userId: string;
  kind: string;
  body: string;
  tag: string;
  anonymous: boolean;
  error?: string;
};

async function readOutbox(): Promise<Outgoing[]> {
  try {
    const raw = await AsyncStorage.getItem(OUT_KEY);
    return raw ? (JSON.parse(raw) as Outgoing[]) : [];
  } catch {
    return [];
  }
}

let chain: Promise<unknown> = Promise.resolve();
function mutateOutbox(fn: (all: Outgoing[]) => Outgoing[]): Promise<void> {
  const run = chain.then(async () => {
    const next = fn(await readOutbox());
    await AsyncStorage.setItem(OUT_KEY, JSON.stringify(next));
  });
  chain = run.catch(() => undefined);
  return run;
}

export async function loadOutbox(userId: string) {
  return (await readOutbox()).filter((o) => o.userId === userId);
}

export function addToOutbox(item: Outgoing) {
  return mutateOutbox((all) => [...all, item]);
}

export function discardOutgoing(id: string) {
  return mutateOutbox((all) => all.filter((o) => o.id !== id));
}

let flushing = false;

// Publishes waiting messages. Safe to call often: each message has its own id.
export async function flushOutbox(userId: string) {
  if (flushing) return { posted: 0 };
  flushing = true;
  let posted = 0;
  try {
    for (const item of await loadOutbox(userId)) {
      const { error } = await supabase.rpc('post_hearth', {
        p_id: item.id,
        p_kind: item.kind,
        p_body: item.body,
        p_tag: item.tag || null,
        p_anonymous: item.anonymous,
      });
      if (error) {
        await mutateOutbox((all) =>
          all.map((x) => (x.id === item.id ? { ...x, error: error.message } : x))
        );
      } else {
        await mutateOutbox((all) => all.filter((x) => x.id !== item.id));
        posted++;
      }
    }
  } finally {
    flushing = false;
  }
  return { posted };
}

export async function cacheFeed(posts: FeedPost[]) {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(posts));
  } catch {
    // caching is a convenience only
  }
}

export async function loadCachedFeed(): Promise<FeedPost[]> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as FeedPost[]) : [];
  } catch {
    return [];
  }
}