"use client";

import type { ReactNode } from "react";
import {
  PBTN_BILLING_THRESHOLDS,
  PBTN_QI_GROUPS,
  PBTN_QI_KPIS,
  PBTN_QI_SANP_URL,
  PBTN_SOURCES,
  type PbtnQiGroup,
  PBTN_WIDGETS as W,
} from "@/config/pagopa-numbers";
import {
  fmtCount,
  fmtEuro,
  fmtNumber,
  fmtPctSmall,
  formatValue,
  kpiValue,
  latestByPrefix,
  rowsOf,
  scalar,
  toNumber,
  quarterLabel,
} from "@/lib/pagopa-numbers";
import { Band, Card, KpiCard, Legend, PageHeader, Pending, Pill, StackChart, TodayBand, cx, pn } from "../ui";
import type { SectionProps } from "./Transactions";

function billingTone(pct: number | null): "good" | "warn" | "bad" | "neutral" {
  if (pct === null) return "neutral";
  return pct < PBTN_BILLING_THRESHOLDS.good ? "good" : pct < PBTN_BILLING_THRESHOLDS.warn ? "warn" : "bad";
}

const TONE_TEXT = {
  good: ["Sotto soglia", `Anomalie sotto l’${fmtNumber(PBTN_BILLING_THRESHOLDS.good, 1)}% concordato`],
  warn: ["Attenzione", `Anomalie tra ${fmtNumber(PBTN_BILLING_THRESHOLDS.good, 1)}% e ${fmtNumber(PBTN_BILLING_THRESHOLDS.warn, 1)}%`],
  bad: ["Fuori soglia", `Anomalie oltre il ${fmtNumber(PBTN_BILLING_THRESHOLDS.warn, 1)}%`],
} as const;

const PQ745_URL =
  "https://pagopa.atlassian.net/wiki/spaces/QDP/pages/3421503489/PQ-745+-+Analisi+delle+potenziali+anomalie+di+Fatturazione+Transazioni+PagoPA+legate+alla+riconciliazione+di+Flussi+e+Biz-events";

/** What "duplicate" and "incomplete" mean, from the PQ-745 analysis (Confluence, QDP space). */
function BillingExplainer() {
  return (
    <Card id="pn-fatturazione-guida" title="Duplicate e incomplete: cosa significano" sub="dall’analisi PQ-745">
      <p className={pn.explainIntro}>
        Ogni avviso pagato è una transazione da fatturare ai PSP, trimestre per trimestre. Una transazione è riconosciuta da due
        codici: lo <b>IUV</b> (il codice dell’avviso) e il <b>codice fiscale dell’ente</b> creditore. Arriva da due fonti: la{" "}
        <b>ricevuta</b>, registrata quando il cittadino paga, e il <b>flusso di rendicontazione</b> che il PSP invia entro due giorni.
        Oggi ogni record viene fatturato così com’è: un doppione rischia un doppio addebito, un record incompleto non si può verificare.
      </p>
      <div className={pn.explain}>
        <div>
          <h3>Duplicate nello stesso trimestre</h3>
          <p>
            La stessa coppia IUV + ente compare più volte nello stesso trimestre. È il caso più frequente e il più facile da
            controllare; riguarda soprattutto pagamenti con POS gestiti fuori dal Nodo e rendicontati con codice 9.
          </p>
        </div>
        <div>
          <h3>Duplicate su trimestri diversi</h3>
          <ul>
            <li>pagamento a fine trimestre e flusso arrivato nel trimestre dopo, oltre la finestra di abbinamento (± 30 giorni);</li>
            <li>ricevuta re-inviata in ritardo (resync) dopo il flusso;</li>
            <li>il PSP ripubblica o corregge lo stesso flusso;</li>
            <li>la stessa ricevuta registrata in due trimestri.</li>
          </ul>
        </div>
        <div>
          <h3>Incomplete</h3>
          <p>
            Manca lo IUV: la transazione non si può identificare né confrontare con le altre. Le regole di qualità dei dati richiedono
            lo IUV su ogni riga da fatturare.
          </p>
        </div>
      </div>
      <p className={pn.footNote}>
        Per ogni duplicato conta se l’importo è uguale (probabile doppione) o diverso (da verificare). Il controvalore esposto è il caso
        peggiore: quanto si fatturerebbe in più se tutti i record dubbi andassero esclusi. Quali casi siano davvero fatturabili è
        ancora da decidere con il Business.{" "}
        <a href={PQ745_URL} target="_blank" rel="noreferrer">
          Analisi completa su Confluence
        </a>
      </p>
    </Card>
  );
}

/** Year of the billing data, chosen in the band header; the latest one by default. */
interface BillingYearProps {
  year: number | null;
  yearPicker: ReactNode;
  yearLoading: boolean;
  yearError: boolean;
}

const fmtCents = (v: number | null) => (v === null ? "—" : `${fmtNumber(v, 2)} €`);

/** Anomalies of each quarter by cluster of the PQ-745 analysis, with same / different amount. */
function ClusterCard({ data }: { data: SectionProps["data"] }) {
  const src = PBTN_SOURCES.fatCluster;
  const rows = rowsOf(data, src.query);
  const quarters = rows.map((r) => quarterLabel(String(r[src.label] ?? "—")));
  const lines = src.clusters.flatMap((c) =>
    c.split
      ? [
          { key: `${c.key}_uguale`, code: c.code, label: c.label, note: "importo uguale", first: true },
          { key: `${c.key}_diff`, code: "", label: "", note: "importo diverso", first: false },
        ]
      : [{ key: c.key, code: c.code, label: c.label, note: "", first: true }],
  );
  const cell = (r: Record<string, unknown>, key: string) => {
    const n = toNumber(r[key]);
    const pct = toNumber(r[`${key}_pct`]);
    if (!n) return <span className={pn.sub}>0</span>;
    return (
      <>
        {fmtNumber(n)} <span className={pn.sub}>{fmtNumber(pct, 1)}%</span>
      </>
    );
  };
  return (
    <Card id="pn-anomalie-cluster" title="Anomalie per tipo" sub="cluster dell’analisi PQ-745 · numero e quota sulle anomalie del trimestre">
      {rows.length === 0 ? (
        <Pending queries={[src.query]} />
      ) : (
        <>
          <div className={pn.tblWrap}>
            <table>
              <thead>
                <tr>
                  <th>Cluster</th>
                  <th>Importo</th>
                  {quarters.map((q) => (
                    <th key={q} className={pn.n}>
                      {q}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.key}>
                    <td>
                      {l.first && (
                        <>
                          <span className={pn.code}>{l.code}</span> {l.label}
                        </>
                      )}
                    </td>
                    <td className={pn.sub}>{l.note || "—"}</td>
                    {rows.map((r, i) => (
                      <td key={quarters[i]} className={pn.n}>
                        {cell(r, l.key)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td>
                    <b>Totale anomalie</b>
                  </td>
                  <td />
                  {rows.map((r, i) => (
                    <td key={quarters[i]} className={pn.n}>
                      <b>{fmtNumber(toNumber(r[src.total]))}</b>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Controvalore esposto</td>
                  <td />
                  {rows.map((r, i) => (
                    <td key={quarters[i]} className={pn.n}>
                      {fmtCents(toNumber(r[src.amount]))}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className={pn.footNote}>
            Il cluster 1 raccoglie lo stesso avviso più volte nello stesso trimestre; i cluster 2 lo stesso avviso in trimestri diversi,
            distinti per sorgente (ricevuta o flusso di rendicontazione); il cluster 3 le transazioni senza IUV. Il controvalore esposto è
            il caso peggiore: quanto si fatturerebbe in più se tutti i record dubbi andassero esclusi.{" "}
            <a href={PQ745_URL} target="_blank" rel="noreferrer">
              Definizioni su Confluence
            </a>
          </p>
        </>
      )}
    </Card>
  );
}

export function Fatturazione({
  data,
  period,
  asOf,
  year,
  yearPicker,
  yearLoading,
  yearError,
}: SectionProps & BillingYearProps) {
  const yearStatus = data?.domains.find((d) => d.domain === "fatturazione");
  const yearMissing = Boolean(yearStatus && !yearStatus.ok && yearStatus.missing);
  const fatturabili = kpiValue(data, W.fatFatturabili, period);
  const controvalore = kpiValue(data, W.fatControvalore, period);
  const dup = kpiValue(data, W.fatDuplicate, period);
  const dupN = kpiValue(data, W.fatDuplicateN, period);
  const inc = kpiValue(data, W.fatIncomplete, period);
  const incN = kpiValue(data, W.fatIncompleteN, period);
  const danno = kpiValue(data, W.fatDanno, period);
  const dannoUnits = scalar(data, W.fatDanno.query, "n_unita_errore");
  const anomalie = dup === null && inc === null ? null : (dup ?? 0) + (inc ?? 0);
  const tone = billingTone(anomalie);

  const trendSrc = PBTN_SOURCES.fatTrend;
  const trend = rowsOf(data, trendSrc.query);
  const quarters = trend.map((r) => quarterLabel(String(r[trendSrc.label] ?? "—")));
  const lastQuarter = quarters.at(-1) ?? "ultimo trimestre";

  const perPsp = PBTN_SOURCES.fatPerPsp;
  const c = perPsp.columns;
  const pspRows = rowsOf(data, perPsp.query)
    .map((r) => ({
      key: String(r[c.key] ?? r[c.name] ?? ""),
      name: String(r[c.name] ?? r[c.key] ?? "—"),
      fatturabili: toNumber(r[c.fatturabili]),
      duplicate: toNumber(r[c.duplicate]),
      incomplete: toNumber(r[c.incomplete]),
      totale: toNumber(r[c.totale]),
    }))
    .sort((a, b) => (b.totale ?? 0) - (a.totale ?? 0))
    .slice(0, perPsp.rows);

  return (
    <>
      <PageHeader eyebrow="Trimestre di competenza" title="Fatturazione">
        Le transazioni fatturate ai PSP, trimestre per trimestre, e i record dubbi che rischiano di essere fatturati in modo sbagliato:
        duplicati e incompleti, con il loro controvalore.
      </PageHeader>

      <Band
        id="pn-fatturazione-anno"
        title={year !== null ? `Anno ${year}` : "Anno di fatturazione"}
        sub={yearLoading ? "caricamento…" : asOf}
        right={yearPicker}
      >
        {yearError && (
          <div className={cx(pn.banner, pn.warn)}>
            <div>
              <b>Impossibile leggere il {year}</b>
              <span>Riprova più tardi.</span>
            </div>
          </div>
        )}
        {yearMissing && (
          <div className={pn.banner}>
            <div>
              <b>Nessun dato per il {year}</b>
              <span>Il job non ha scritto il file di fatturazione di quest’anno.</span>
            </div>
          </div>
        )}
        <div className={cx(pn.grid, pn.gKpi)}>
          <KpiCard id={W.fatFatturabili.sectionId} label={`Transazioni fatturabili · ${lastQuarter}`} value={fmtCount(fatturabili)} pending={fatturabili === null} />
          <KpiCard id={W.fatControvalore.sectionId} label="Controvalore" value={fmtEuro(controvalore)} pending={controvalore === null} foot={<span>transazioni fatturabili</span>} />
          <KpiCard
            id={W.fatDuplicate.sectionId}
            label="Transazioni duplicate"
            value={fmtPctSmall(dup)}
            pending={dup === null}
            foot={<span>{dupN !== null ? `${fmtNumber(dupN)} · ` : ""}stesso avviso più volte</span>}
          />
          <KpiCard
            id={W.fatIncomplete.sectionId}
            label="Transazioni incomplete"
            value={fmtPctSmall(inc)}
            pending={inc === null}
            foot={<span>{incN !== null ? `${fmtNumber(incN)} · ` : ""}senza IUV</span>}
          />
        </div>

        <BillingExplainer />

        <div className={cx(pn.grid, pn.g2)}>
          <Card
            id="pn-trend-trimestrale"
            title="Trend trimestrale"
            sub="transazioni fatturabili per qualità del record"
            right={<Legend items={trendSrc.series.map((sr, i) => ({ label: sr.label, color: ["var(--s1)", "var(--s2)", "var(--s4)"][i] }))} />}
           
          >
            {trend.length === 0 ? (
              <Pending queries={[trendSrc.query]} height={240} />
            ) : (
              <>
                <StackChart
                  label="Transazioni fatturabili per trimestre"
                  labels={quarters}
                  series={trendSrc.series.map((sr, i) => ({
                    name: sr.label,
                    color: ["var(--s1)", "var(--s2)", "var(--s4)"][i],
                    values: trend.map((r) => toNumber(r[sr.column]) ?? 0),
                  }))}
                  fmtV={(v) => fmtCount(v)}
                  yfmt={(v) => fmtNumber(v / 1e6, 0)}
                />
                <div className={pn.tblWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>Trimestre</th>
                        {trendSrc.series.map((sr) => (
                          <th key={sr.key} className={pn.n}>
                            {sr.label}
                          </th>
                        ))}
                        <th className={pn.n}>Controvalore esposto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trend.map((r, i) => (
                        <tr key={quarters[i]}>
                          <td>{quarters[i]}</td>
                          {trendSrc.series.map((sr) => (
                            <td key={sr.key} className={pn.n}>
                              {fmtNumber(toNumber(r[sr.column]))}
                            </td>
                          ))}
                          <td className={pn.n}>{fmtCents(toNumber(r[trendSrc.amount]))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className={pn.footNote}>Duplicate e incomplete sono troppo poche per vedersi nel grafico: i numeri sono nella tabella.</div>
              </>
            )}
          </Card>
          <Card id="pn-semaforo" title="Semaforo qualità" sub={lastQuarter}>
            {anomalie === null ? (
              <Pending queries={[W.fatDuplicate.query, W.fatIncomplete.query]} height={120} />
            ) : (
              <div className={pn.traffic}>
                <div
                  className={pn.lamp}
                  style={{ background: `var(--pn-${tone === "neutral" ? "good" : tone}-soft)`, color: `var(--pn-${tone === "neutral" ? "good" : tone})` }}
                >
                  {tone === "good" ? "✓" : "!"}
                </div>
                <div>
                  <b>{TONE_TEXT[tone === "neutral" ? "good" : tone][0]}</b>
                  <div className={pn.sub}>
                    {TONE_TEXT[tone === "neutral" ? "good" : tone][1]}. Anomalie totali {fmtPctSmall(anomalie)}.
                  </div>
                </div>
              </div>
            )}
            <div style={{ height: 16 }} />
            <div className={cx(pn.card, pn.kpi)} id={W.fatDanno.sectionId} style={{ boxShadow: "none", background: "var(--subtle)" }}>
              <span className={pn.label}>{W.fatDanno.label}</span>
              <span className={pn.val}>{formatValue(danno, W.fatDanno.format)}</span>
              <span className={pn.foot}>
                {dannoUnits !== null ? `Valore di ${fmtNumber(dannoUnits)} record duplicati o incompleti.` : "Valore dei record duplicati o incompleti."}
              </span>
            </div>
            <p className={pn.footNote}>Il controllo dei doppioni usa le regole del DQF del Hub, dominio BIZ.</p>
          </Card>
        </div>

        <ClusterCard data={data} />

        <Card id="pn-anomalie-psp" title="Anomalie per PSP" sub={`${lastQuarter} · i ${perPsp.rows} con più anomalie`}>
          {pspRows.length === 0 ? (
            <Pending queries={[perPsp.query]} />
          ) : (
            <div className={pn.tblWrap}>
              <table>
                <thead>
                  <tr>
                    <th>PSP</th>
                    <th className={pn.n}>Fatturabili</th>
                    <th className={pn.n}>Duplicate</th>
                    <th className={pn.n}>Incomplete</th>
                    <th className={pn.n}>Totale anomalie</th>
                  </tr>
                </thead>
                <tbody>
                  {pspRows.map((r) => (
                    <tr key={r.key}>
                      <td>{r.name}</td>
                      <td className={pn.n}>{fmtNumber(r.fatturabili)}</td>
                      <td className={pn.n}>{fmtPctSmall(r.duplicate)}</td>
                      <td className={pn.n}>{fmtPctSmall(r.incomplete)}</td>
                      <td className={pn.n}>
                        <Pill tone={billingTone(r.totale)}>{fmtPctSmall(r.totale)}</Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </Band>
    </>
  );
}

const sanp = (anchor?: string) => (anchor ? `${PBTN_QI_SANP_URL}#${anchor}` : PBTN_QI_SANP_URL);
const QI_GROUPS = Object.keys(PBTN_QI_GROUPS) as PbtnQiGroup[];

function SanpLink({ anchor, children }: { anchor?: string; children: ReactNode }) {
  return (
    <a href={sanp(anchor)} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

/** The 8 KPIs as the SANP define them, by monitoring area, with the link to each section. */
function QiGuide() {
  return (
    <Card id="pn-qi-guida" title="Gli 8 KPI di Quality Improvement" sub="definizioni e soglie delle SANP">
      <div className={pn.explain} style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        {QI_GROUPS.map((g) => (
          <div key={g}>
            <h3>
              {PBTN_QI_GROUPS[g].label} · soglia {fmtNumber(PBTN_QI_GROUPS[g].threshold)}% dei pagamenti del mese
            </h3>
            <p>{PBTN_QI_GROUPS[g].text}</p>
            <dl className={pn.qiList}>
              {PBTN_QI_KPIS.filter((k) => k.group === g).map((k) => (
                <div key={k.id}>
                  <dt>
                    <SanpLink anchor={k.anchor}>{k.full}</SanpLink> <span className={pn.code}>{k.id}</span>
                  </dt>
                  <dd>{k.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
      <p className={pn.footNote}>
        D è il giorno del pagamento; D+2 è la fine del secondo giorno lavorativo successivo.{" "}
        <SanpLink>Quality Improvement nelle SANP</SanpLink>
      </p>
    </Card>
  );
}

/** How the KPIs become a discount on the quarterly invoice (SANP, "Requisiti per l'ottenimento degli sconti"). */
function QiHowTo({ month }: { month: string | null }) {
  return (
    <Card id="pn-qi-come-leggere" title="Come si legge" sub="valutazione mensile, sconto trimestrale">
      <ul className={pn.howTo}>
        <li>
          Ogni KPI conta i casi fuori regola in percentuale dei pagamenti del mese: il KPI è <b>rispettato</b> se resta sotto la
          soglia (1% per i flussi di rendicontazione, 2% per i livelli di servizio).
        </li>
        <li>
          La valutazione è <b>mensile</b>: i dati di questa pagina sono quelli di {month ? <b>{month}</b> : "l’ultimo mese elaborato"}.
          I flussi non ancora arrivati sono valutati il 10 del mese successivo.
        </li>
        <li>
          Lo <b>sconto del 4%</b> sulla fattura trimestrale spetta al PSP che rispetta <b>tutti gli 8 KPI in ognuno dei tre mesi</b>{" "}
          del trimestre (regola 2025–2026). Un PSP conforme in questo mese non ha quindi ancora diritto allo sconto.
        </li>
      </ul>
      <p className={pn.footNote}>
        Requisiti completi: <SanpLink>SANP, Quality Improvement</SanpLink>.
      </p>
    </Card>
  );
}

export function QualitaPsp({ data, period, asOf }: SectionProps) {
  const ok = kpiValue(data, W.kpiPspOk, period);
  const total = scalar(data, PBTN_SOURCES.pspOkTotal.query, PBTN_SOURCES.pspOkTotal.column);
  const m = PBTN_SOURCES.qiMatrix;
  const mc = m.columns;
  const { rows: raw, month } = latestByPrefix(data, m.queryPrefix, m.monthStart);

  // long rows (psp, kpi, value, outcome) → one row per PSP
  const byPsp = new Map<string, { name: string; cells: Map<string, { value: number | null; ok: boolean }> }>();
  for (const r of raw) {
    const key = String(r[mc.key] ?? r[mc.name] ?? "");
    const entry = byPsp.get(key) ?? { name: String(r[mc.name] ?? key), cells: new Map() };
    entry.cells.set(String(r[mc.kpi] ?? ""), { value: toNumber(r[mc.value]), ok: String(r[mc.outcome]).toUpperCase() === m.okValue });
    byPsp.set(key, entry);
  }
  const matrix = [...byPsp.values()]
    .map((p) => ({ ...p, ko: [...p.cells.values()].filter((c) => !c.ok).length }))
    .sort((a, b) => b.ko - a.ko || a.name.localeCompare(b.name))
    .slice(0, m.rows);
  const pspWithKo = [...byPsp.values()].filter((p) => [...p.cells.values()].some((c) => !c.ok)).length;
  const cols = `minmax(160px, 1.6fr) repeat(${PBTN_QI_KPIS.length}, minmax(76px, 1fr))`;
  const monthLabel = month ? `${month.charAt(0).toUpperCase()}${month.slice(1)}` : null;

  const wc = PBTN_SOURCES.qiWorst.columns;
  const worst = rowsOf(data, PBTN_SOURCES.qiWorst.query).map((r) => ({
    key: String(r[wc.key] ?? r[wc.name] ?? ""),
    name: String(r[wc.name] ?? r[wc.key] ?? "—"),
    ok: toNumber(r[wc.ok]),
    total: toNumber(r[wc.total]),
  }));

  return (
    <>
      <PageHeader eyebrow="Quality Improvement" title="Qualità dei PSP">
        Come ogni PSP rispetta gli 8 KPI di Quality Improvement definiti nelle SANP: quattro sui flussi di rendicontazione, quattro
        sui livelli di servizio. Rispettarli tutti, ogni mese del trimestre, dà diritto allo sconto sulla fattura trimestrale.
      </PageHeader>

      <TodayBand asOf={asOf}>
        <div className={cx(pn.grid, pn.g2e)}>
          <KpiCard
            id={W.kpiPspOk.sectionId}
            label={`PSP che rispettano tutti gli 8 KPI${monthLabel ? ` · ${monthLabel}` : ""}`}
            value={
              ok === null ? (
                "—"
              ) : (
                <>
                  {fmtNumber(ok)}
                  {total !== null && <small>/ {fmtNumber(total)}</small>}
                </>
              )
            }
            pending={ok === null}
            foot={total !== null && ok !== null && <span>{fmtNumber(total - ok)} con almeno un KPI mancato</span>}
          />
          <QiHowTo month={month} />
        </div>

        <Card
          id="pn-matrice-qi"
          title="Matrice PSP × KPI"
          sub={`${monthLabel ? `${monthLabel} · ` : ""}${pspWithKo > matrix.length ? `i ${matrix.length} PSP con più KPI mancati, su ${pspWithKo}` : "PSP con KPI mancati"} · % di casi fuori regola`}
          right={
            <Legend
              items={[
                { label: "Rispettato", color: "var(--pn-good)" },
                { label: "Mancato", color: "var(--pn-bad)" },
                { label: "Non misurato", color: "var(--s-prev)" },
              ]}
            />
          }
        >
          {matrix.length === 0 ? (
            <Pending queries={[`${m.queryPrefix}…`]} height={220} />
          ) : (
            <div className={pn.tblWrap}>
              <div className={pn.heat} style={{ gridTemplateColumns: cols, minWidth: 860 }} role="table" aria-label="Matrice PSP per KPI">
                <div role="row" style={{ display: "contents" }}>
                  <div className={pn.hg} aria-hidden="true" />
                  {QI_GROUPS.map((g) => (
                    <div
                      key={g}
                      className={pn.hg}
                      role="columnheader"
                      style={{ gridColumn: `span ${PBTN_QI_KPIS.filter((k) => k.group === g).length}` }}
                    >
                      {PBTN_QI_GROUPS[g].label} · soglia {fmtNumber(PBTN_QI_GROUPS[g].threshold)}%
                    </div>
                  ))}
                </div>
                <div role="row" style={{ display: "contents" }}>
                  <div className={pn.hh} style={{ textAlign: "left" }} role="columnheader">
                    PSP
                  </div>
                  {PBTN_QI_KPIS.map((k) => (
                    <div key={k.id} className={pn.hh} title={`${k.full} (${k.id}): ${k.text}`} role="columnheader">
                      <SanpLink anchor={k.anchor}>{k.label}</SanpLink>
                      <span className={pn.code}>{k.id}</span>
                    </div>
                  ))}
                </div>
                {matrix.map((p) => (
                  <div key={p.name} role="row" style={{ display: "contents" }}>
                    <div className={pn.hn} title={p.name} role="rowheader">
                      {p.name}
                    </div>
                    {PBTN_QI_KPIS.map((k) => {
                      const cell = p.cells.get(k.id);
                      const cls = !cell ? pn.na : cell.ok ? pn.ok : pn.ko;
                      const limit = PBTN_QI_GROUPS[k.group].threshold;
                      const value = cell?.value === null || cell?.value === undefined ? "—" : `${fmtNumber(cell.value, 2)}%`;
                      return (
                        <div
                          key={k.id}
                          className={cx(pn.hc, cls)}
                          title={`${p.name} · ${k.full}: ${!cell ? "non misurato" : `${value}, soglia ${fmtNumber(limit)}% · ${cell.ok ? "rispettato" : "mancato"}`}`}
                          role="cell"
                        >
                          {!cell ? "—" : `${cell.ok ? "" : "✕ "}${value}`}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <div className={cx(pn.grid, pn.g2)}>
          <QiGuide />
          <Card id="pn-psp-da-seguire" title="I 5 PSP da seguire" sub="meno KPI rispettati">
            {worst.length === 0 ? (
              <Pending queries={[PBTN_SOURCES.qiWorst.query]} />
            ) : (
              <div className={pn.tblWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>PSP</th>
                      <th className={pn.n}>KPI rispettati</th>
                    </tr>
                  </thead>
                  <tbody>
                    {worst.slice(0, 5).map((r) => {
                      const ratio = r.ok !== null && r.total ? r.ok / r.total : null;
                      const tone = ratio === null ? "neutral" : ratio === 1 ? "good" : ratio >= 0.75 ? "warn" : "bad";
                      return (
                        <tr key={r.key}>
                          <td>{r.name}</td>
                          <td className={pn.n}>
                            <Pill tone={tone}>
                              {fmtNumber(r.ok)} / {fmtNumber(r.total)}
                            </Pill>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </TodayBand>
    </>
  );
}
