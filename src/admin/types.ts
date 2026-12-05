export type Analytics = {
  totals: {
    items: number;
    collections: number;
    participants: number;
    avg_items_per_collection: number | null;
  };
  status_counts: Record<string, number>;
  data_quality: {
    pending: number;
    verified: number;
    rejected: number;
    verification_rate: number | null;
    oldest_pending_days: number | null;
  };
  by_period: { period: string; items: number; collections: number; participants: number }[];
  by_category: { category: string; items: number }[];
  by_route: { route: string; items: number; collections: number }[];
  routes_available: string[];
  bins: {
    active: number;
    reports_by_category: { category: string; reports: number }[];
    condition_now: { condition: string; bins: number }[];
    condition_changes: { month: string; action: string; changes: number }[];
    hotspots: {
      bin_id: string;
      lat: number;
      lng: number;
      description: string | null;
      route: string | null;
      problem_reports: number;
    }[];
    confirmations: number;
  };
};

export function periodLabel(period: string, bucket: 'day' | 'week' | 'month') {
  return bucket === 'month' ? period.slice(0, 7) : period.slice(5, 10);
}