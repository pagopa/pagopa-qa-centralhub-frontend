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

export type PbtnFormat = "euro" | "euro2" | "count" | "pct" | "pctSmall";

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
    label: "Posizioni pagabili (Valid + Partially Paid)",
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
    sectionId: "pn-calendario-scadenze",
    title: "Calendario delle scadenze",
    query: "calendario_posizioni_debitorie_scadenza_8_settimane",
    periodic: false,
    // one row per week, labelled by its Monday ("2026-12-21")
    columns: { label: "lunedi_settimana", value: "posizioni" },
    format: "count",
  },
  posFlussi: {
    sectionId: "pn-stock-flussi",
    title: "Posizioni create e pagate ogni mese",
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
    title: "Top 10 enti per posizioni pagabili",
    source: "F_POSIZIONE_DEBITORIA × DIM_ENTE",
    query: "top_10_enti_per_posizioni_debitorie_aperte",
    periodic: false,
    columns: { label: "ente", value: "posizioni_aperte" },
    format: "count",
  },
  // --- Panoramica (domain panoramica) ---
  kpiSuccess: {
    sectionId: "pn-kpi-tasso-successo",
    label: "Tasso di successo",
    query: "tasso_di_successo",
    periodic: true,
    column: "tasso_successo",
    format: "pct",
  },
  kpiAnomalie: {
    sectionId: "pn-kpi-anomalie-fatturazione",
    label: "Anomalie fatturazione",
    query: "totale_anomalie_fatturazione",
    periodic: false,
    column: "pct_transazioni_anomale",
    format: "pctSmall",
  },
  kpiPspOk: {
    sectionId: "pn-kpi-psp-conformi",
    label: "PSP conformi QI",
    query: "conteggio_psp_tutti_ok",
    periodic: false,
    column: "psp_tutti_ok",
    format: "count",
  },
  topEntiTransato: {
    sectionId: "pn-top-enti-transato",
    title: "Top 10 enti per transato",
    source: "F_TRANSAZIONE × DIM_ENTE",
    query: "top_10_enti_per_transato",
    periodic: true,
    columns: { label: "ente", value: "importo_euro" },
    format: "euro",
  },
  touchpointPrev: {
    sectionId: "pn-da-dove-pagano-anno-precedente",
    title: "Stesso periodo dell'anno precedente",
    query: {
      mese: "transazioni_per_touchpoint_mese_corrente_anno_precedente",
      trim: "transazioni_per_touchpoint_3mesi_anno_precedente",
      anno: "transazioni_per_touchpoint_anno_corrente_anno_precedente",
    },
    periodic: false,
    columns: { label: "touchpoint", count: "n_transazioni", share: "percentuale", amount: "importo_euro" },
  },
  transatoMensile: {
    sectionId: "pn-transato-mensile",
    title: "Transato mensile",
    sub: "ultimi 13 mesi, miliardi di euro",
    source: "F_TRANSAZIONE, esito positivo",
    monthColumn: "mese",
    series: [
      { key: "corrente", label: "ultimi 13 mesi", query: "transato_mensile_anno_corrente", column: "importo_euro" },
      { key: "precedente", label: "anno precedente", query: "transato_mensile_anno_precedente", column: "importo_euro" },
    ],
  },

  // --- Fatturazione (domain fatturazione) ---
  fatFatturabili: {
    sectionId: "pn-kpi-fatturabili",
    label: "Transazioni fatturabili",
    query: "transazioni_fatturabili",
    periodic: false,
    column: "n_transazioni_fatturabili",
    format: "count",
  },
  fatControvalore: {
    sectionId: "pn-kpi-controvalore",
    label: "Controvalore",
    query: "controvalore_fatturabili",
    periodic: false,
    column: "controvalore_transazioni",
    format: "euro",
  },
  fatDuplicate: {
    sectionId: "pn-kpi-duplicate",
    label: "Transazioni duplicate",
    query: "transazioni_doppie",
    periodic: false,
    column: "pct_transazioni_doppie",
    format: "pctSmall",
  },
  fatDuplicateN: {
    sectionId: "pn-kpi-duplicate",
    label: "Transazioni duplicate (numero)",
    query: "transazioni_doppie",
    periodic: false,
    column: "n_transazioni_doppie",
    format: "count",
  },
  fatIncomplete: {
    sectionId: "pn-kpi-incomplete",
    label: "Transazioni incomplete",
    query: "transazioni_incomplete",
    periodic: false,
    column: "perc_transazioni_incomplete",
    format: "pctSmall",
  },
  fatIncompleteN: {
    sectionId: "pn-kpi-incomplete",
    label: "Transazioni incomplete (numero)",
    query: "transazioni_incomplete",
    periodic: false,
    column: "n_transazioni_incomplete",
    format: "count",
  },
  fatDanno: {
    sectionId: "pn-danno",
    label: "Controvalore esposto (“danno”)",
    query: "danno_controvalore_esposto",
    periodic: false,
    column: "valore_errore_eur",
    format: "euro2",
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
  kpiSuccess: PbtnKpiWidget;
  kpiAnomalie: PbtnKpiWidget;
  kpiPspOk: PbtnKpiWidget;
  topEntiTransato: PbtnRankWidget;
  touchpointPrev: PbtnShareWidget;
  transatoMensile: PbtnSeriesWidget;
  fatFatturabili: PbtnKpiWidget;
  fatControvalore: PbtnKpiWidget;
  fatDuplicate: PbtnKpiWidget;
  fatDuplicateN: PbtnKpiWidget;
  fatIncomplete: PbtnKpiWidget;
  fatIncompleteN: PbtnKpiWidget;
  fatDanno: PbtnKpiWidget;
};

/** Which widgets each section of the page shows (also drives the "query senza dati" list). */
export const PBTN_SECTION_WIDGETS: Record<string, (keyof typeof PBTN_WIDGETS)[]> = {
  panoramica: [
    "kpiTransato",
    "kpiPositive",
    "kpiSuccess",
    "posAperte",
    "kpiAnomalie",
    "kpiPspOk",
    "transatoMensile",
    "topEntiTransato",
    "touchpoint",
    "touchpointPrev",
  ],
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
  fatturazione: ["fatFatturabili", "fatControvalore", "fatDuplicate", "fatIncomplete", "fatDanno"],
  "qualita-psp": ["kpiPspOk"],
};

/** Success threshold of the PSP table: green from `good`, amber from `warn`, red below. */
export const PBTN_PSP_SUCCESS = { good: 95, warn: 94 };

/**
 * Sources whose shape does not fit the widget types above (lists read column by column).
 * Ids and columns are those of the files written by the job ("mappatura_query").
 */
export const PBTN_SOURCES = {
  /** Detail drawer of the N-th entity of "Top 10 enti per transato" (same ranking as the period). */
  entePanoramica: {
    transato: { query: "ente_pos{n}_transato", column: "importo_euro" },
    ticket: { query: "ente_pos{n}_ticket_medio", column: "ticket_medio" },
    perMese: { query: "ente_pos{n}_transazioni_per_mese", monthColumn: "mese", column: "n_transazioni" },
  },
  /** Detail drawer of the N-th entity of "Top 10 enti per posizioni pagabili". */
  entePosizioni: {
    pagate: {
      query: "ente_pos{n}_posizioni_pagate_entro_scadenza",
      share: "percentuale",
      paid: "pagate_entro_scadenza",
      total: "posizioni_totali",
    },
    sistema: {
      query: "ente_pos{n}_posizioni_aperte_per_sistema_di_gestione",
      label: "sistema",
      count: "posizioni_aperte",
      share: "quota",
    },
  },
  pspOkTotal: { query: "conteggio_psp_tutti_ok", column: "numero_psp_distinti" },
  anomalieTotal: { query: "totale_anomalie_fatturazione", count: "n_transazioni_anomale" },
  fatTrend: {
    query: "trend_trimestrale",
    label: "periodo",
    total: "n_fatturabili",
    /** Worst-case value of the duplicate and incomplete records of the quarter, in euro. */
    amount: "controvalore_eur",
    series: [
      { key: "corrette", label: "Corrette", column: "n_corrette" },
      { key: "duplicate", label: "Duplicate", column: "n_doppie" },
      { key: "incomplete", label: "Incomplete", column: "n_incomplete" },
    ],
  },
  /**
   * Anomalies of each quarter split by cluster, as defined in the PQ-745 analysis. Every cluster
   * but the third has two columns, `{key}_uguale` and `{key}_diff` (same or different amount),
   * each with its `_pct` share of the quarter's anomalies.
   */
  fatCluster: {
    query: "analisi_anomalie_cluster",
    label: "periodo",
    total: "totale_anomalie",
    amount: "controvalore_eur",
    clusters: [
      { key: "cluster_1", code: "1", label: "Duplicate nello stesso trimestre", split: true },
      { key: "cluster_2_1", code: "2.1", label: "Ricevuta in un trimestre precedente al flusso", split: true },
      { key: "cluster_2_2", code: "2.2", label: "Ricevuta in un trimestre successivo al flusso (resync)", split: true },
      { key: "cluster_2_3", code: "2.3", label: "Due flussi di rendicontazione", split: true },
      { key: "cluster_2_4", code: "2.4", label: "Due ricevute", split: true },
      { key: "cluster_2_5", code: "2.5", label: "Sorgenti non previste", split: true },
      { key: "cluster_3", code: "3", label: "Senza IUV", split: false },
    ],
  },
  fatPerPsp: {
    query: "anomalie_per_psp",
    columns: {
      key: "psp_id",
      name: "psp_name",
      fatturabili: "n_fatturabili",
      duplicate: "pct_doppie",
      incomplete: "pct_incomplete",
      totale: "pct_totale_anomalie",
    },
    rows: 10,
  },
  /**
   * PSP × KPI matrix. The month is part of the id written by the job (e.g. "_ottobre"), so it is
   * matched by prefix; the mapping calls it dettaglio_kpi_per_psp_mese_meno_2.
   */
  qiMatrix: {
    queryPrefix: "dettaglio_kpi_per_psp_",
    columns: { key: "psp_id", name: "psp_company_name", kpi: "kpi_id", value: "perc_kpi", outcome: "kpi_outcome" },
    /** Start of the evaluated month, used when the id does not name it ("..._mese_meno_2"). */
    monthStart: "start",
    okValue: "OK",
    rows: 15,
  },
  qiWorst: {
    query: "elenco_peggiori_psp",
    columns: { key: "psp_id", name: "psp_company_name", ok: "numero_ok", total: "totale_kpi" },
  },
} as const;

/** Page of the SANP on Quality Improvement: definitions, thresholds and discount rules of the KPIs. */
export const PBTN_QI_SANP_URL =
  "https://developer.pagopa.it/pago-pa/guides/sanp/prestatore-di-servizi-di-pagamento/quality-improvement";

export type PbtnQiGroup = "fdr" | "sla";

/** The two monitoring areas of the SANP, with the monthly threshold of their KPIs (% of the month's payments). */
export const PBTN_QI_GROUPS: Record<PbtnQiGroup, { label: string; threshold: number; text: string }> = {
  fdr: {
    label: "Flussi di rendicontazione",
    threshold: 1,
    text: "Come il PSP rendiconta agli enti creditori i pagamenti incassati.",
  },
  sla: {
    label: "Livelli di servizio",
    threshold: 2,
    text: "Come il PSP rispetta tempi e regole dei metodi del Nodo durante il pagamento.",
  },
};

/**
 * The 8 QI KPIs, by the kpi_id written by the job. Names and definitions follow the SANP
 * (PBTN_QI_SANP_URL, `anchor` is the section of each KPI); `label` is the short column header.
 */
export const PBTN_QI_KPIS: { id: string; group: PbtnQiGroup; label: string; full: string; text: string; anchor: string }[] = [
  {
    id: "LFDR",
    group: "fdr",
    label: "FdR in ritardo",
    full: "Flussi di rendicontazione inviati in ritardo",
    text: "Flusso inviato per la prima volta dopo D+2 (o sovrascritto dopo D+4), ma entro D+10.",
    anchor: "flussi-di-rendicontazione-inviati-in-ritardo-lfdr",
  },
  {
    id: "NRFDR",
    group: "fdr",
    label: "FdR non rendicontati",
    full: "Flussi di rendicontazione non rendicontati",
    text: "Flusso mai inviato o inviato oltre D+10, sovrascritto oltre D+10, o assente il giorno della valutazione (il 10 del mese dopo).",
    anchor: "flussi-di-rendicontazione-non-rendicontati-nrfdr",
  },
  {
    id: "WPNFDR",
    group: "fdr",
    label: "N. pagamenti errato",
    full: "Flussi di rendicontazione con numero di pagamenti errato",
    text: "Il flusso contiene più o meno pagamenti di quelli fatti nel giorno a cui si riferisce.",
    anchor: "flussi-di-rendicontazione-con-numero-di-pagamenti-errato-wpnfdr",
  },
  {
    id: "WAFDR",
    group: "fdr",
    label: "Importo errato",
    full: "Flussi di rendicontazione con importo errato",
    text: "Almeno un importo del flusso non coincide, al centesimo, con il pagamento registrato dal Nodo.",
    anchor: "flussi-di-rendicontazione-con-importo-errato-wafdr",
  },
  {
    id: "TPNP",
    group: "sla",
    label: "Risposta a pspNotifyPayment",
    full: "Tempo massimo risposta a metodo pspNotifyPayment",
    text: "Risposta alla pspNotifyPayment inviata oltre il tempo massimo previsto dalle specifiche.",
    anchor: "tempo-massimo-risposta-a-metodo-pspnotifypayment-tpnp",
  },
  {
    id: "TNSPO",
    group: "sla",
    label: "Invio dell’esito in ritardo",
    full: "Tempo massimo invio sendPaymentOutcome a fronte di pspNotifyPayment",
    text: "Esito (sendPaymentOutcome) inviato oltre il tempo massimo dopo una pspNotifyPayment andata a buon fine.",
    anchor: "tempo-massimo-invio-sendpaymentoutcome-a-fronte-di-pspnotifypayment-tnspo",
  },
  {
    id: "LSPO",
    group: "sla",
    label: "Esito a token scaduto",
    full: "Invio sendPaymentOutcome a token scaduto",
    text: "Esito inviato dopo la scadenza della sessione di pagamento: il Nodo risponde PPT_TOKEN_SCADUTO.",
    anchor: "invio-sendpaymentoutcome-a-token-scaduto-lspo",
  },
  {
    id: "DASPO",
    group: "sla",
    label: "Esito mai inviato",
    full: "Nessun invio della sendPaymentOutcome",
    text: "Pagamento attivato a cui non segue nessun esito, qualunque sia stato il risultato.",
    anchor: "nessun-invio-della-sendpaymentoutcome-daspo",
  },
];

/** Billing quality light, on duplicate + incomplete %: green below `good`, amber below `warn` (mockup values). */
export const PBTN_BILLING_THRESHOLDS = { good: 1.5, warn: 2.5 };

/** Labels drawn in grey: data not classified by the source ("Non valorizzato") and the "Altro" remainder. */
export const PBTN_NEUTRAL_LABELS = /^(non valorizzat[oa]|n\/?d|null|)$/i;
export const PBTN_REST_LABELS = /^altro$/i;
