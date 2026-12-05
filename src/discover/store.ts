import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { TKey } from '../i18n';
import { supabase } from '../lib/supabase';

const OUT_KEY = 'santiago.discover.outbox.v1';
const CACHE_PREFIX = 'santiago.discover.cache.';

export type DiscoverPost = {
  id: string;
  title: string;
  caption: string;
  place_text: string | null;
  lat: number | null;
  lng: number | null;
  photo_paths: string[];
  author: string | null;
  created_at: string;
  appreciations: number;
  mine: boolean;
  appreciated: boolean;
};

export type PlaceRow = {
  id: string;
  name: string;
  category: string;
  address_text: string | null;
  lat: number;
  lng: number;
  photo_path: string | null;
  avg_rating: number | null;
  review_count: number;
};

export const PLACE_CATEGORIES: { value: string; key: TKey; color: string }[] = [
  { value: 'restaurant', key: 'catRestaurant', color: 'red' },
  { value: 'cafe', key: 'catCafe', color: 'orange' },
  { value: 'grocery', key: 'catGrocery', color: 'green' },
  { value: 'accommodation', key: 'catAccommodation', color: 'blue' },
  { value: 'service', key: 'catService', color: 'purple' },
];

export type DraftPost = {
  id: string;
  userId: string;
  title: string;
  caption: string;
  placeText: string;
  lat: number | null;
  lng: number | null;
  photos: string[];
  journalEntryId: string | null;
  error?: string;
};

async function readOutbox(): Promise<DraftPost[]> {
  try {
    const raw = await AsyncStorage.getItem(OUT_KEY);
    return raw ? (JSON.parse(raw) as DraftPost[]) : [];
  } catch {
    return [];
  }
}

let chain: Promise<unknown> = Promise.resolve();
function mutate(fn: (all: DraftPost[]) => DraftPost[]): Promise<void> {
  const run = chain.then(async () => {
    const next = fn(await readOutbox());
    await AsyncStorage.setItem(OUT_KEY, JSON.stringify(next));
  });
  chain = run.catch(() => undefined);
  return run;
}

export async function loadDiscoverOutbox(userId: string) {
  return (await readOutbox()).filter((d) => d.userId === userId);
}

export async function discardDraft(id: string) {
  await mutate((all) => all.filter((d) => d.id !== id));
  try {
    new Directory(Paths.document, 'discover', id).delete();
  } catch {
    // nothing to delete
  }
}

async function shrink(uri: string): Promise<string> {
  const rendered = await ImageManipulator.manipulate(uri)
    .resize({ width: 1200 })
    .renderAsync();
  const saved = await rendered.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  return saved.uri;
}

async function toBuffer(uri: string): Promise<ArrayBuffer> {
  const bytes = await new File(uri).bytes();
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
}

export function photoUrl(path: string) {
  return supabase.storage.from('discover').getPublicUrl(path).data.publicUrl;
}

type NewDraft = Omit<DraftPost, 'photos' | 'error'> & { photoUris: string[] };

export async function enqueuePost(input: NewDraft) {
  const dir = new Directory(Paths.document, 'discover', input.id);
  dir.create({ intermediates: true, idempotent: true });
  const saved: string[] = [];
  for (let i = 0; i < input.photoUris.length; i++) {
    const small = await shrink(input.photoUris[i]);
    const dest = new File(dir, `${i}.jpg`);
    await new File(small).copy(dest, { overwrite: true });
    saved.push(dest.uri);
  }
  const { photoUris, ...rest } = input;
  await mutate((all) => [...all, { ...rest, photos: saved }]);
}

let syncing = false;

export async function syncDiscover(userId: string) {
  if (syncing) return { posted: 0 };
  syncing = true;
  let posted = 0;
  try {
    for (const d of await loadDiscoverOutbox(userId)) {
      try {
        const paths: string[] = [];
        for (let i = 0; i < d.photos.length; i++) {
          const path = `${userId}/${d.id}/${i}.jpg`;
          const { error } = await supabase.storage
            .from('discover')
            .upload(path, await toBuffer(d.photos[i]), {
              contentType: 'image/jpeg',
              upsert: true,
            });
          if (error) throw new Error(error.message);
          paths.push(path);
        }
        const { error } = await supabase.rpc('create_discover_post', {
          p_id: d.id,
          p_title: d.title,
          p_caption: d.caption,
          p_place_text: d.placeText || null,
          p_lat: d.lat,
          p_lng: d.lng,
          p_photo_paths: paths,
          p_journal_entry_id: d.journalEntryId,
        });
        if (error) throw new Error(error.message);
        try {
          new Directory(Paths.document, 'discover', d.id).delete();
        } catch {
          // nothing to delete
        }
        await mutate((all) => all.filter((x) => x.id !== d.id));
        posted++;
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        await mutate((all) => all.map((x) => (x.id === d.id ? { ...x, error: message } : x)));
      }
    }
  } finally {
    syncing = false;
  }
  return { posted };
}

export async function uploadPlacePhoto(userId: string, placeId: string, uri: string) {
  const small = await shrink(uri);
  const path = `${userId}/place-${placeId}.jpg`;
  const { error } = await supabase.storage
    .from('discover')
    .upload(path, await toBuffer(small), { contentType: 'image/jpeg', upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

export async function cacheJson(key: string, data: unknown) {
  try {
    await AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify(data));
  } catch {
    // caching is a convenience only
  }
}

export async function loadCachedJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}