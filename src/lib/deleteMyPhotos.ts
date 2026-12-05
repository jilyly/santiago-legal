import { supabase } from './supabase';

async function clearBucket(bucketName: string, userId: string) {
  const bucket = supabase.storage.from(bucketName);
  const { data: items } = await bucket.list(userId, { limit: 1000 });
  const files = (items ?? []).filter((i) => i.id).map((i) => `${userId}/${i.name}`);
  if (files.length > 0) await bucket.remove(files);
  for (const folder of (items ?? []).filter((i) => !i.id)) {
    const { data: inner } = await bucket.list(`${userId}/${folder.name}`, { limit: 1000 });
    const paths = (inner ?? []).map((f) => `${userId}/${folder.name}/${f.name}`);
    if (paths.length > 0) await bucket.remove(paths);
  }
}

export async function deleteMyPhotos(userId: string) {
  await clearBucket('evidence', userId);
  await clearBucket('journal', userId);
  await clearBucket('discover', userId);
  await clearBucket('bin-reports', userId);
}