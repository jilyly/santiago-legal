import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from '../lib/supabase';

const KEY = 'santiago.journal.v1';

export type JPhoto = { local?: string; remote?: string };

export type JEntry = {
  id: string;
  userId: string;
  title: string;
  body: string;
  entryDate: string;
  place: string;
  photos: JPhoto[];
  updatedAt: string;
  synced: boolean;
  deleted?: boolean;
  error?: string;
};

async function loadAll(): Promise<JEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as JEntry[]) : [];
  } catch {
    return [];
  }
}

let chain: Promise<unknown> = Promise.resolve();
function mutate(fn: (all: JEntry[]) => JEntry[]): Promise<void> {
  const run = chain.then(async () => {
    const next = fn(await loadAll());
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  });
  chain = run.catch(() => undefined);
  return run;
}

export async function loadEntries(userId: string): Promise<JEntry[]> {
  const all = await loadAll();
  return all
    .filter((e) => e.userId === userId && !e.deleted)
    .sort((a, b) =>
      a.entryDate === b.entryDate
        ? b.updatedAt.localeCompare(a.updatedAt)
        : b.entryDate.localeCompare(a.entryDate)
    );
}

export async function getEntry(id: string): Promise<JEntry | undefined> {
  return (await loadAll()).find((e) => e.id === id && !e.deleted);
}

type SaveInput = {
  id?: string;
  userId: string;
  title: string;
  body: string;
  entryDate: string;
  place: string;
  photos: JPhoto[];
  newPhotoUris: string[];
};

export async function saveEntry(input: SaveInput): Promise<string> {
  const id = input.id ?? Crypto.randomUUID();
  const dir = new Directory(Paths.document, 'journal', id);
  dir.create({ intermediates: true, idempotent: true });

  const photos = [...input.photos];
  for (const uri of input.newPhotoUris) {
    const rendered = await ImageManipulator.manipulate(uri)
      .resize({ width: 1200 })
      .renderAsync();
    const small = await rendered.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
    const dest = new File(dir, `${Date.now()}-${photos.length}.jpg`);
    await new File(small.uri).copy(dest, { overwrite: true });
    photos.push({ local: dest.uri });
  }

  const entry: JEntry = {
    id,
    userId: input.userId,
    title: input.title,
    body: input.body,
    entryDate: input.entryDate,
    place: input.place,
    photos: photos.slice(0, 4),
    updatedAt: new Date().toISOString(),
    synced: false,
  };
  await mutate((all) => {
    const i = all.findIndex((e) => e.id === id);
    if (i === -1) return [...all, entry];
    const copy = [...all];
    copy[i] = entry;
    return copy;
  });
  return id;
}

export async function deleteEntry(id: string) {
  await mutate((all) =>
    all.map((e) =>
      e.id === id
        ? { ...e, deleted: true, synced: false, updatedAt: new Date().toISOString() }
        : e
    )
  );
}

async function listFolder(userId: string, id: string) {
  const { data } = await supabase.storage
    .from('journal')
    .list(`${userId}/${id}`, { limit: 100 });
  return (data ?? []).map((f) => `${userId}/${id}/${f.name}`);
}

async function removeRemoteFolder(userId: string, id: string) {
  const paths = await listFolder(userId, id);
  if (paths.length > 0) await supabase.storage.from('journal').remove(paths);
}

async function removeOrphans(userId: string, id: string, keep: string[]) {
  const orphans = (await listFolder(userId, id)).filter((p) => !keep.includes(p));
  if (orphans.length > 0) await supabase.storage.from('journal').remove(orphans);
}

let busy = false;

// Pushes this phone's changes, then pulls anything newer from the server.
export async function syncJournal(userId: string): Promise<{ changed: boolean }> {
  if (busy) return { changed: false };
  busy = true;
  let changed = false;
  try {
    const pending = (await loadAll()).filter((e) => e.userId === userId && !e.synced);

    for (const e of pending) {
      try {
        if (e.deleted) {
          await removeRemoteFolder(userId, e.id);
          const { error } = await supabase.rpc('delete_journal_entry', { p_id: e.id });
          if (error) throw new Error(error.message);
          try {
            new Directory(Paths.document, 'journal', e.id).delete();
          } catch {
            // nothing to delete
          }
          await mutate((all) => all.filter((x) => x.id !== e.id));
          changed = true;
          continue;
        }

        const photos: JPhoto[] = [];
        for (const p of e.photos) {
          if (p.remote) {
            photos.push(p);
            continue;
          }
          if (!p.local) continue;
          const name = p.local.split('/').pop() ?? `${Date.now()}.jpg`;
          const path = `${userId}/${e.id}/${name}`;
          const bytes = await new File(p.local).bytes();
          const buffer = bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength
          ) as ArrayBuffer;
          const up = await supabase.storage
            .from('journal')
            .upload(path, buffer, { contentType: 'image/jpeg', upsert: true });
          if (up.error) throw new Error(up.error.message);
          photos.push({ local: p.local, remote: path });
        }

        const remotePaths = photos.map((p) => p.remote as string);
        const { data, error } = await supabase.rpc('save_journal_entry', {
          p_id: e.id,
          p_title: e.title,
          p_body: e.body,
          p_entry_date: e.entryDate,
          p_place: e.place || null,
          p_photo_paths: remotePaths,
          p_updated_at: e.updatedAt,
        });
        if (error) throw new Error(error.message);

        if (data === 'conflict') {
          // The server has a newer version. Keep this phone's version as a separate copy.
          await mutate((all) => {
            const copy: JEntry = {
              ...e,
              id: Crypto.randomUUID(),
              title: `${e.title} (this phone)`.slice(0, 120),
              photos: e.photos.filter((p) => p.local).map((p) => ({ local: p.local })),
              synced: false,
              error: undefined,
              updatedAt: new Date().toISOString(),
            };
            return all
              .map((x) =>
                x.id === e.id
                  ? { ...x, synced: true, updatedAt: '1970-01-01T00:00:00.000Z', error: undefined }
                  : x
              )
              .concat(copy);
          });
          changed = true;
          continue;
        }

        await mutate((all) =>
          all.map((x) =>
            x.id === e.id && x.updatedAt === e.updatedAt
              ? { ...x, photos, synced: true, error: undefined }
              : x
          )
        );
        await removeOrphans(userId, e.id, remotePaths);
        changed = true;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await mutate((all) => all.map((x) => (x.id === e.id ? { ...x, error: message } : x)));
      }
    }

    const { data, error } = await supabase
      .from('journal_entries')
      .select('id, title, body, entry_date, place, photo_paths, updated_at')
      .order('entry_date', { ascending: false })
      .limit(1000);

    if (!error && data) {
      const serverIds = new Set(data.map((r) => r.id as string));
      await mutate((all) => {
        // Entries that were backed up but are gone from the server were deleted elsewhere.
        const next = all.filter(
          (e) => !(e.userId === userId && e.synced && !serverIds.has(e.id))
        );
        for (const r of data) {
          const paths = (r.photo_paths as string[]) ?? [];
          const i = next.findIndex((e) => e.id === r.id);
          if (i === -1) {
            next.push({
              id: r.id,
              userId,
              title: r.title,
              body: r.body,
              entryDate: r.entry_date,
              place: r.place ?? '',
              photos: paths.map((remote) => ({ remote })),
              updatedAt: r.updated_at,
              synced: true,
            });
            changed = true;
          } else if (
            next[i].synced &&
            new Date(r.updated_at).getTime() > new Date(next[i].updatedAt).getTime()
          ) {
            const old = next[i];
            next[i] = {
              id: r.id,
              userId,
              title: r.title,
              body: r.body,
              entryDate: r.entry_date,
              place: r.place ?? '',
              photos: paths.map((remote) => ({
                remote,
                local: old.photos.find((x) => x.remote === remote)?.local,
              })),
              updatedAt: r.updated_at,
              synced: true,
            };
            changed = true;
          }
        }
        return next;
      });
    }
  } finally {
    busy = false;
  }
  return { changed };
}