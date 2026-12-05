import { supabase } from '../lib/supabase';
import { Filters } from './filters';

function cell(v: unknown) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// One line per category per collection. No names, emails or account ids.
export async function buildCsv(f: Filters): Promise<string> {
  let q = supabase
    .from('collections')
    .select(
      'id, collected_at, route, lat, lng, disposal, status, review_note, collection_items(category, quantity), collection_photos(id)'
    )
    .order('collected_at')
    .limit(1000);
  if (f.from) q = q.gte('collected_at', `${f.from}T00:00:00Z`);
  if (f.to) q = q.lte('collected_at', `${f.to}T23:59:59Z`);
  if (f.route) q = q.eq('route', f.route);
  if (f.status === 'verified') q = q.eq('status', 'verified');

  const { data, error } = await q;
  if (error || !data) throw new Error(error?.message ?? 'Export failed');

  const lines = [
    [
      'collection_id',
      'collected_at',
      'route',
      'latitude',
      'longitude',
      'category',
      'item_count',
      'verification_status',
      'disposal',
      'evidence_photos',
      'review_note',
    ].join(','),
  ];
  for (const c of data as any[]) {
    for (const it of c.collection_items) {
      lines.push(
        [
          c.id,
          c.collected_at,
          c.route,
          c.lat,
          c.lng,
          it.category,
          it.quantity,
          c.status,
          c.disposal,
          c.collection_photos.length,
          c.review_note,
        ]
          .map(cell)
          .join(',')
      );
    }
  }
  return lines.join('\n');
}