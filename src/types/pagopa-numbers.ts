/** One query result of "pagoPA in numeri", keyed by its query-data-id. */
export interface PbtnDataset {
  query_data_id: string;
  domain: string;
  sql: string | null;
  rows: Record<string, unknown>[];
  has_data: boolean;
}

export interface PbtnDomainStatus {
  domain: string;
  ok: boolean;
  /** true when the last read failed and the previous copy is served */
  stale: boolean;
  data_updated_at: string | null;
  error: string | null;
  /** The data file is not in the container yet: shown as "in arrivo", not as an error. */
  missing?: boolean;
  /** Year of the file read, for the domains written once per year (fatturazione). */
  year?: number | null;
}

export interface PbtnSnapshot {
  fetched_at: string;
  domains: PbtnDomainStatus[];
  datasets: Record<string, PbtnDataset>;
  /** Years with a data file, newest first, for the domains written once per year. */
  years?: Record<string, number[]>;
}
