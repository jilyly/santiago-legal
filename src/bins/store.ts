import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import type { TKey } from '../i18n';
import { shrink, toBuffer } from '../lib/imageTools';
import { supabase } from '../lib/supabase';

const BINS_KEY = 'santiago.bins.v1';
const ROUTES_KEY = 'santiago.routes.v1';
const OUT_KEY = 'santiago.binreports.outbox.v1';

export type Bin = {
  id: string;
  lat: number;
  lng: number;
  bin_type: string;
  description: string | null;
  route: string | null;
  condition: string;
  condition_updated_at: string | null;
  last_confirmed_at: string | null;
  confirmations: number;
};

export type UnverifiedBin = {
  id: string;
  lat: number;
  lng: number;
  bin_type: string;
  description: string | null;
  created_at: string;
};

export type Section = {
  id: string;
  name: string;
  start_place: string | null;
  end_place: string | null;
  distance_km: number | null;
  notes: string | null;
  source: string | null;
};

export type RouteInfo = {
  id: string;
  name: string;
  summary: string | null;
  source: string | null;
  sections: Section[];
};

export const BIN_TYPES: { value: string; key: TKey }[] = [
  { value: 'general', key: 'typeGeneral' },
  { value: 'recycling', key: 'typeRecycling' },
  { value: 'glass', key: 'typeGlass' },
  { value: 'organic', key: 'typeOrganic' },
  { value: 'mixed', key: 'typeMixed' },
  { value: 'unknown', key: 'typeUnknown' },
];

export const CONDITION_KEYS: Record<string, TKey> = {
  ok: 'condOk',
  full: 'condFull',
  damaged: 'condDamaged',
  poor: 'condPoor',
  inaccessible: 'condInaccessible',
};

export const BIN_REPORT_KINDS: {
  value: string;
  key: TKey;
  existing: boolean;
  pin?: boolean;
  details?: boolean;
}[] = [
  { value: 'new_bin', key: 'repNew', existing: false, pin: true, details: true },
  { value: 'full', key: 'repFull', existing: true },
  { value: 'poor', key: 'repPoor', existing: true },
  { value: 'inaccessible', key: 'repInaccessible', existing: true },
  { value: 'damaged', key: 'repDamaged', existing: true },
  { value: 'wrong_location', key: 'repWrongLoc', existing: true, pin: true },
  { value: 'wrong_info', key: 'repWrongInfo', existing: true, details: true },
  { value: 'missing', key: 'repMissing', existing: true },
  { value: 'removed', key: 'repRemoved', existing: true },
];

export async function loadCachedBins(): Promise<{ bins: Bin[]; savedAt: string | null }> {
  try {
    const raw = await AsyncStorage.getItem(BINS_KEY);
    return raw ? JSON.parse(raw) : { bins: [], savedAt: null };
  } catch {
    return { bins: [], savedAt: null };
  }
}

// Always keeps the latest bin data on the phone so the list works offline.
export async function loadBins() {
  const { data, error } = await supabase.rpc('bins_list');
  if (error || !data) {
    return { ...(await loadCachedBins()), offline: true };
  }
  const savedAt = new Date().toISOString();
  try {
    await AsyncStorage.setItem(BINS_KEY, JSON.stringify({ bins: data, savedAt }));
  } catch {
    // saving is a convenience only
  }
  return { bins: data as Bin[], savedAt, offline: false };
}

export async function loadRoutes(): Promise<{ routes: RouteInfo[]; offline: boolean }> {
  const { data, error } = await supabase.rpc('routes_overview');
  if (error || !data) {
    try {
      const raw = await AsyncStorage.getItem(ROUTES_KEY);
      return { routes: raw ? (JSON.parse(raw) as RouteInfo[]) : [], offline: true };
    } catch {
      return { routes: [], offline: true };
    }
  }
  try {
    await AsyncStorage.setItem(ROUTES_KEY, JSON.stringify(data));
  } catch {
    // saving is a convenience only
  }
  return { routes: data as RouteInfo[], offline: false };
}

export type DraftBinReport = {
  id: string;
  userId: string;
  binId: string | null;
  category: string;
  lat: number | null;
  lng: number | null;
  binType: string | null;
  description: string;
  photo: string | null;
  error?: string;
};

async function readOutbox(): Promise<DraftBinReport[]> {
  try {
    const raw = await AsyncStorage.getItem(OUT_KEY);
    return raw ? (JSON.parse(raw) as DraftBinReport[]) : [];
  } catch {
    return [];
  }
}

let chain: Promise<unknown> = Promise.resolve();
function mutate(fn: (all: DraftBinReport[]) => DraftBinReport[]): Promise<void> {
  const run = chain.then(async () => {
    const next = fn(await readOutbox());
    await AsyncStorage.setItem(OUT_KEY, JSON.stringify(next));
  });
  chain = run.catch(() => undefined);
  return run;
}

export async function loadBinOutbox(userId: string) {
  return (await readOutbox()).filter((d) => d.userId === userId);
}

export async function discardBinReport(id: string) {
  await mutate((all) => all.filter((d) => d.id !== id));
  try {
    new File(Paths.document, 'binreports', `${id}.jpg`).delete();
  } catch {
    // nothing to delete
  }
}

type NewReport = Omit<DraftBinReport, 'photo' | 'error'> & { photoUri: string | null };

export async function enqueueBinReport(input: NewReport) {
  let photo: string | null = null;
  if (input.photoUri) {
    const dir = new Directory(Paths.document, 'binreports');
    dir.create({ intermediates: true, idempotent: true });
    const small = await shrink(input.photoUri);
    const dest = new File(dir, `${input.id}.jpg`);
    await new File(small).copy(dest, { overwrite: true });
    photo = dest.uri;
  }
  const { photoUri, ...rest } = input;
  await mutate((all) => [...all, { ...rest, photo }]);
}

let syncing = false;

export async function syncBinReports(userId: string) {
  if (syncing) return { sent: 0 };
  syncing = true;
  let sent = 0;
  try {
    for (const d of await loadBinOutbox(userId)) {
      try {
        let photoPath: string | null = null;
        if (d.photo) {
          photoPath = `${userId}/${d.id}.jpg`;
          const { error } = await supabase.storage
            .from('bin-reports')
            .upload(photoPath, await toBuffer(d.photo), {
              contentType: 'image/jpeg',
              upsert: true,
            });
          if (error) throw new Error(error.message);
        }
        const { error } = await supabase.rpc('submit_bin_report', {
          p_id: d.id,
          p_bin_id: d.binId,
          p_category: d.category,
          p_lat: d.lat,
          p_lng: d.lng,
          p_bin_type: d.binType,
          p_description: d.description || null,
          p_photo_path: photoPath,
        });
        if (error) throw new Error(error.message);
        if (d.photo) {
          try {
            new File(d.photo).delete();
          } catch {
            // nothing to delete
          }
        }
        await mutate((all) => all.filter((x) => x.id !== d.id));
        sent++;
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        await mutate((all) => all.map((x) => (x.id === d.id ? { ...x, error: message } : x)));
      }
    }
  } finally {
    syncing = false;
  }
  return { sent };
}