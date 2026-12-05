import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from '../lib/supabase';

const KEY = 'santiago.queue.v1';

export type Disposal = 'bin' | 'carried' | 'unsafe';

export type QueuedCollection = {
  id: string;
  userId: string;
  collectedAt: string;
  lat: number | null;
  lng: number | null;
  locationText: string;
  route: string;
  disposal: Disposal;
  notes: string;
  items: { category: string; quantity: number }[];
  photos: string[];
  error?: string;
};

export async function loadQueue(): Promise<QueuedCollection[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as QueuedCollection[]) : [];
  } catch {
    return [];
  }
}

// All changes go through one line, so two changes never overwrite each other.
let chain: Promise<unknown> = Promise.resolve();
function updateQueue(
  mutator: (q: QueuedCollection[]) => QueuedCollection[]
): Promise<void> {
  const run = chain.then(async () => {
    const next = mutator(await loadQueue());
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  });
  chain = run.catch(() => undefined);
  return run;
}

type NewCollection = Omit<QueuedCollection, 'photos' | 'error'> & {
  photoUris: string[];
};

// Shrinks the photos, copies them somewhere safe on the phone, and queues the record.
export async function enqueueCollection(input: NewCollection) {
  const dir = new Directory(Paths.document, 'queue', input.id);
  dir.create({ intermediates: true, idempotent: true });

  const saved: string[] = [];
  for (let i = 0; i < input.photoUris.length; i++) {
    const rendered = await ImageManipulator.manipulate(input.photoUris[i])
      .resize({ width: 1200 })
      .renderAsync();
    const small = await rendered.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
    const dest = new File(dir, `${i}.jpg`);
    await new File(small.uri).copy(dest, { overwrite: true });
    saved.push(dest.uri);
  }

  const { photoUris, ...rest } = input;
  await updateQueue((q) => [...q, { ...rest, photos: saved }]);
}

export async function discardQueued(id: string) {
  await updateQueue((q) => q.filter((e) => e.id !== id));
  try {
    new Directory(Paths.document, 'queue', id).delete();
  } catch {
    // nothing to delete
  }
}

let syncing = false;

// Uploads queued collections. Safe to call as often as you like.
export async function syncQueue(userId: string) {
  if (syncing) return { synced: 0, failed: 0 };
  syncing = true;
  let synced = 0;
  let failed = 0;
  try {
    const queue = (await loadQueue()).filter((e) => e.userId === userId);
    for (const entry of queue) {
      try {
        const paths: string[] = [];
        for (let i = 0; i < entry.photos.length; i++) {
          const path = `${userId}/${entry.id}/${i}.jpg`;
          const bytes = await new File(entry.photos[i]).bytes();
          const buffer = bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength
          ) as ArrayBuffer;
          const { error } = await supabase.storage
            .from('evidence')
            .upload(path, buffer, { contentType: 'image/jpeg', upsert: true });
          if (error) throw new Error(error.message);
          paths.push(path);
        }

        const { error } = await supabase.rpc('submit_collection', {
          p_id: entry.id,
          p_collected_at: entry.collectedAt,
          p_lat: entry.lat,
          p_lng: entry.lng,
          p_location_text: entry.locationText || null,
          p_route: entry.route || null,
          p_disposal: entry.disposal,
          p_notes: entry.notes || null,
          p_items: entry.items,
          p_photo_paths: paths,
        });
        if (error) throw new Error(error.message);

        // Only after the server has it do we remove the local copy.
        try {
          new Directory(Paths.document, 'queue', entry.id).delete();
        } catch {
          // nothing to delete
        }
        await updateQueue((q) => q.filter((e) => e.id !== entry.id));
        synced++;
      } catch (e) {
        failed++;
        const message = e instanceof Error ? e.message : String(e);
        await updateQueue((q) =>
          q.map((x) => (x.id === entry.id ? { ...x, error: message } : x))
        );
      }
    }
  } finally {
    syncing = false;
  }
  return { synced, failed };
}