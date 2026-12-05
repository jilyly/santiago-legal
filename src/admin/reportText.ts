import { describeFilters, Filters } from './filters';
import { Analytics } from './types';

export function buildSummary(
  title: string,
  filters: Filters,
  stats: Analytics | null,
  snapshotAt: string | null,
  methodology: string,
  limitations: string,
  interpretation: string
) {
  const out: string[] = [];
  out.push(`# ${title || 'Untitled report'}`);
  out.push(`Selection: ${describeFilters(filters)}`);
  out.push('');
  out.push('## Calculated statistics');
  if (!stats) {
    out.push('Not calculated yet.');
  } else {
    out.push(`Calculated from the santiaGo! database on ${snapshotAt ? new Date(snapshotAt).toLocaleString() : 'unknown date'}.`);
    out.push(`- Items: ${stats.totals.items}`);
    out.push(`- Collections: ${stats.totals.collections}`);
    out.push(`- Participants: ${stats.totals.participants}`);
    out.push(
      `- Average items per collection: ${stats.totals.avg_items_per_collection ?? 'not available'}`
    );
    out.push('');
    out.push('Items by category:');
    for (const c of stats.by_category) out.push(`- ${c.category}: ${c.items}`);
    out.push('');
    out.push('Items by route:');
    for (const r of stats.by_route) out.push(`- ${r.route}: ${r.items} items in ${r.collections} collections`);
    out.push('');
    out.push('Items by period (periods with no submissions are missing data, not zero):');
    for (const p of stats.by_period) out.push(`- ${p.period}: ${p.items} items, ${p.collections} collections`);
    out.push('');
    out.push('Data quality:');
    out.push(`- Verified: ${stats.data_quality.verified}`);
    out.push(`- Rejected: ${stats.data_quality.rejected}`);
    out.push(`- Waiting for review: ${stats.data_quality.pending}`);
    out.push(`- Verification rate: ${stats.data_quality.verification_rate ?? 'not available'}${stats.data_quality.verification_rate !== null ? '%' : ''}`);
    out.push('');
    out.push('Bins:');
    out.push(`- Active bins on the map: ${stats.bins.active}`);
    for (const b of stats.bins.reports_by_category) out.push(`- Reports of "${b.category}": ${b.reports}`);
  }
  out.push('');
  out.push('## Methodology');
  out.push(methodology || '(not written)');
  out.push('');
  out.push('## Limitations');
  out.push(limitations || '(not written)');
  out.push('');
  out.push('## Interpretation (written by the author, not calculated)');
  out.push(interpretation || '(not written)');
  return out.join('\n');
}