/**
 * "pagoPA in numeri": configuration of every widget of the page.
 *
 * This is the only place that knows the query-data-ids written by the daily job and the columns
 * of their "valori". To wire a new query: add (or edit) a widget here; the page reads it by key.
 *
 * - `sectionId` is the id of the matching section in the reference mockup
 *   ("pagoPA in numeri – Mockup Direttore.html"); it is also set as the DOM id of the card.
 * - `query` with `periodic: true` is a base id: the selected period appends
 *   `_mese_corrente`, `_3mesi` or `_anno_corrente`. With `periodic: false` it is used as is.
 */

export type PbtnPeriod = "mese" | "trim" | "anno";

/** `label` "mese" is replaced by the current month in the page (e.g. "Dic 2026"). */
export const PBTN_PERIODS: { value: PbtnPeriod; label: string; suffix: string; caption: string }[] = [
  { value: "mese", label: "Mese corrente", suffix: "mese_corrente", caption: "mese corrente" },
  { value: "trim", label: "Ultimi 3 mesi", suffix: "3mesi", caption: "ultimi 3 mesi" },
  { value: "anno", label: "Anno a oggi", suffix: "anno_corrente", caption: "anno a oggi" },
];

export type PbtnFormat = "euro" | "euro2" | "count" | "pct";

export interface PbtnQueryRef {
  query: string;
  periodic: boolean;
}

/** One number from the first row of a query. */
export interface PbtnKpiWidget extends PbtnQueryRef {
  sectionId: string;
  label: string;
  column: string;
  format: PbtnFormat;
}

/** Rows read as label / count / share (and optionally amount and a group label). */
export interface PbtnShareWidget extends PbtnQueryRef {
  sectionId: string;
  title: string;
  sub?: string;
  source?: string;
  columns: { label: string; count: string; share?: string; amount?: string; group?: string };
}

/** Monthly series joined on a month column. */
export interface PbtnMonthlyWidget {
  sectionId: string;
  title: string;
  sub?: string;
  source?: string;
  monthColumn: string;
  series: { key: "positive" | "negative"; label: string; query: string; column: string }[];
}

/** Ranked table of PSPs. */
export interface PbtnPspWidget extends PbtnQueryRef {
  sectionId: string;
  title: string;
  sub?: string;
  source?: string;
  columns: { key: string; name: string; count: string; amount: string; success: string };
}

export const PBTN_WIDGETS = {
  kpiTransato: {
    sectionId: "pn-kpi-transato",
    label: "Transato",
    query: "totale_transato",
    periodic: true,
    column: "importo_euro",
    format: "euro",
  },
  kpiPositive: {
    sectionId: "pn-kpi-transazioni-positive",
    label: "Transazioni positive",
    query: "transazioni_positive",
    periodic: true,
    column: "n_transazioni",
    format: "count",
  },
  kpiNegative: {
    sectionId: "pn-kpi-transazioni-negative",
    label: "Transazioni negative",
    query: "transazioni_negative",
    periodic: true,
    column: "n_transazioni",
    format: "count",
  },
  kpiTicket: {
    sectionId: "pn-kpi-ticket-medio",
    label: "Ticket medio",
    query: "ticket_medio",
    periodic: true,
    column: "ticket_medio",
    format: "euro2",
  },
  mensile: {
    sectionId: "pn-transazioni-per-mese",
    title: "Positive e negative per mese",
    sub: "ultimi 12 mesi",
    source: "gold_payments, gold_payments_negative",
    monthColumn: "mese",
    series: [
      { key: "positive", label: "Positive", query: "transazioni_positive_per_mese", column: "transazioni_positive" },
      { key: "negative", label: "Negative", query: "transazioni_negative_per_mese", column: "transazioni_negative" },
    ],
  },
  touchpoint: {
    sectionId: "pn-touchpoint",
    title: "Per touchpoint",
    sub: "volume e transato",
    source: "gold_payments × gold_transactions",
    query: "transazioni_per_touchpoint",
    periodic: true,
    columns: {
      label: "touchpoint",
      group: "categoria_bi",
      count: "n_transazioni",
      share: "percentuale",
      amount: "importo_euro",
    },
  },
  metodo: {
    sectionId: "pn-metodo-pagamento",
    title: "Per metodo di pagamento",
    sub: "quota di transazioni",
    source: "gold_payments.payment_method",
    query: "transazioni_per_payment_method",
    periodic: true,
    columns: { label: "payment_method", count: "transazioni", share: "percentuale" },
  },
  errori: {
    sectionId: "pn-categorie-errore",
    title: "Perché falliscono",
    sub: "categorie di errore sulle negative",
    source: "gold_payments_negative.use_case",
    query: "categorie_errore_negative",
    periodic: true,
    columns: { label: "categoria_errore", count: "transazioni", share: "percentuale" },
  },
  topPsp: {
    sectionId: "pn-top-psp",
    title: "PSP per volume",
    sub: "primi 10",
    source: "gold_payments, gold_payments_negative",
    query: "top_10_psp_per_volume",
    periodic: true,
    columns: { key: "psp_id", name: "psp", count: "transazioni", amount: "importo", success: "successo" },
  },
} as const satisfies {
  kpiTransato: PbtnKpiWidget;
  kpiPositive: PbtnKpiWidget;
  kpiNegative: PbtnKpiWidget;
  kpiTicket: PbtnKpiWidget;
  mensile: PbtnMonthlyWidget;
  touchpoint: PbtnShareWidget;
  metodo: PbtnShareWidget;
  errori: PbtnShareWidget;
  topPsp: PbtnPspWidget;
};

/** Which widgets each section of the page shows (also drives the "query senza dati" list). */
export const PBTN_SECTION_WIDGETS: Record<string, (keyof typeof PBTN_WIDGETS)[]> = {
  panoramica: ["kpiTransato", "kpiPositive", "kpiNegative", "kpiTicket", "mensile", "touchpoint", "metodo"],
  transazioni: [
    "kpiTransato",
    "kpiPositive",
    "kpiNegative",
    "kpiTicket",
    "mensile",
    "touchpoint",
    "metodo",
    "errori",
    "topPsp",
  ],
};

/** Success threshold of the PSP table: green from `good`, amber from `warn`, red below. */
export const PBTN_PSP_SUCCESS = { good: 95, warn: 94 };

/**
 * Cards of the mockup that no query feeds yet, by section, with the domain expected to feed them.
 * They keep their place in the layout and show a placeholder until a widget above is wired.
 */
export const PBTN_PENDING_DOMAINS = {
  posizioni: "gpd",
  topEnti: "gpd_top_10_enti, pan_top_10_enti",
  fatturazione: "fatturazione",
  qualitaPsp: "psp_kpi",
  transatoMensile: "biz_event (query del transato per mese, anno corrente e precedente)",
} as const;
