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
 *   When the job does not follow that naming, `query` (and a KPI's `column`) can name the id for
 *   each period explicitly: `{ mese: "...", trim: "...", anno: "..." }`.
 */

export type PbtnPeriod = "mese" | "trim" | "anno";

/** `label` "mese" is replaced by the current month in the page (e.g. "Dic 2026"). */
export const PBTN_PERIODS: { value: PbtnPeriod; label: string; suffix: string; caption: string }[] = [
  { value: "mese", label: "Mese corrente", suffix: "mese_corrente", caption: "mese corrente" },
  { value: "trim", label: "Ultimi 3 mesi", suffix: "3mesi", caption: "ultimi 3 mesi" },
  { value: "anno", label: "Anno a oggi", suffix: "anno_corrente", caption: "anno a oggi" },
];

export type PbtnFormat = "euro" | "euro2" | "count" | "pct";

export type PbtnPerPeriod = Record<PbtnPeriod, string>;

export interface PbtnQueryRef {
  query: string | PbtnPerPeriod;
  periodic: boolean;
}

/** One number from the first row of a query. */
export interface PbtnKpiWidget extends PbtnQueryRef {
  sectionId: string;
  label: string;
  column: string | PbtnPerPeriod;
  format: PbtnFormat;
}

/** Ranked bars: one label and one value per row. */
export interface PbtnRankWidget extends PbtnQueryRef {
  sectionId: string;
  title: string;
  sub?: string;
  source?: string;
  columns: { label: string; value: string };
  format: PbtnFormat;
}

/** Monthly lines with any number of series, joined on a month column. */
export interface PbtnSeriesWidget {
  sectionId: string;
  title: string;
  sub?: string;
  source?: string;
  monthColumn: string;
  series: { key: string; label: string; query: string; column: string }[];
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

  // --- Posizioni debitorie (domain gpd) ---
  posAperte: {
    sectionId: "pn-kpi-posizioni-aperte",
    label: "Posizioni aperte",
    query: "totale_posizioni_debitorie_aperte",
    periodic: false,
    column: "posizioni_aperte",
    format: "count",
  },
  posImporto: {
    sectionId: "pn-kpi-importo-da-incassare",
    label: "Importo da incassare",
    query: "importo_posizioni_debitorie_aperte",
    periodic: false,
    column: "importo_da_incassare",
    format: "euro",
  },
  posPagate: {
    sectionId: "pn-kpi-posizioni-pagate",
    label: "Pagate nel periodo",
    query: {
      mese: "posizioni_debitorie_pagate_mese_corrente",
      trim: "posizioni_debitorie_pagate_mese_3mesi",
      anno: "posizioni_debitorie_pagate_anno_corrente",
    },
    periodic: false,
    column: { mese: "posizioni_pagate_mese", trim: "posizioni_pagate_3mesi", anno: "posizioni_pagate_anno" },
    format: "count",
  },
  posNuove: {
    sectionId: "pn-kpi-posizioni-nuove",
    label: "Nuove create",
    query: {
      mese: "posizioni_debitorie_create_mese_corrente",
      trim: "posizioni_debitorie_create_mese_3mesi",
      anno: "posizioni_debitorie_create_anno_corrente",
    },
    periodic: false,
    column: { mese: "posizioni_nuove_mese", trim: "posizioni_nuove_3mesi", anno: "posizioni_nuove_anno" },
    format: "count",
  },
  posScadenza30: {
    sectionId: "pn-kpi-scadenza-30-giorni",
    label: "In scadenza entro 30 giorni",
    query: "posizioni_debitorie_scadenza_entro_30_giorni",
    periodic: false,
    column: "posizioni_in_scadenza_30gg",
    format: "count",
  },
  posStato: {
    sectionId: "pn-pagate-non-pagate",
    title: "Macro-stato",
    query: "posizioni_debitorie_pagate_e_non_pagate_con_scadenza",
    periodic: true,
    columns: { label: "macro_stato", count: "posizioni", share: "percentuale" },
  },
  posSistema: {
    sectionId: "pn-sistema-gestione",
    title: "Sistema di gestione",
    query: "posizioni_debitorie_service_type_con_scadenza",
    periodic: true,
    columns: { label: "sistema", count: "posizioni", share: "percentuale" },
  },
  posCalendario: {
    // Columns to be confirmed: the job still writes this query empty.
    sectionId: "pn-calendario-scadenze",
    title: "Calendario delle scadenze",
    query: "calendario_posizioni_debitorie_scadenza_8_settimane",
    periodic: false,
    columns: { label: "settimana", value: "posizioni" },
    format: "count",
  },
  posFlussi: {
    sectionId: "pn-stock-flussi",
    title: "Stock e flussi",
    sub: "milioni di posizioni",
    source: "F_POSIZIONE_DEBITORIA",
    monthColumn: "mese",
    series: [
      { key: "nuove", label: "Nuove nel mese", query: "andamento_mensile_posizioni_debitorie_create_mese_corrente", column: "posizioni_nuove" },
      { key: "pagate", label: "Pagate nel mese", query: "andamento_mensile_posizioni_debitorie_pagate_mese_corrente", column: "posizioni_pagate" },
    ],
  },
  posTopEnti: {
    sectionId: "pn-top-enti-posizioni",
    title: "Top 10 enti per posizioni aperte",
    source: "F_POSIZIONE_DEBITORIA × DIM_ENTE",
    query: "top_10_enti_per_posizioni_debitorie_aperte",
    periodic: false,
    columns: { label: "ente", value: "posizioni_aperte" },
    format: "count",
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
  posAperte: PbtnKpiWidget;
  posImporto: PbtnKpiWidget;
  posPagate: PbtnKpiWidget;
  posNuove: PbtnKpiWidget;
  posScadenza30: PbtnKpiWidget;
  posStato: PbtnShareWidget;
  posSistema: PbtnShareWidget;
  posCalendario: PbtnRankWidget;
  posFlussi: PbtnSeriesWidget;
  posTopEnti: PbtnRankWidget;
};

/** Which widgets each section of the page shows (also drives the "query senza dati" list). */
export const PBTN_SECTION_WIDGETS: Record<string, (keyof typeof PBTN_WIDGETS)[]> = {
  panoramica: ["kpiTransato", "kpiPositive", "kpiNegative", "kpiTicket", "mensile", "touchpoint", "metodo", "posAperte", "posStato"],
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
  posizioni: [
    "posAperte",
    "posImporto",
    "posPagate",
    "posNuove",
    "posScadenza30",
    "posStato",
    "posSistema",
    "posCalendario",
    "posFlussi",
    "posTopEnti",
  ],
};

/** Success threshold of the PSP table: green from `good`, amber from `warn`, red below. */
export const PBTN_PSP_SUCCESS = { good: 95, warn: 94 };

/**
 * Cards of the mockup that no query feeds yet, by section, with the domain expected to feed them.
 * They keep their place in the layout and show a placeholder until a widget above is wired.
 */
export const PBTN_PENDING_DOMAINS = {
  topEnti: "gpd_top_10_enti, pan_top_10_enti",
  fatturazione: "fatturazione",
  qualitaPsp: "psp_kpi",
  transatoMensile: "biz_event (query del transato per mese, anno corrente e precedente)",
} as const;
