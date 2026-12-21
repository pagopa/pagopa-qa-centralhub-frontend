"use client";

import {
  PBTN_BILLING_THRESHOLDS,
  PBTN_QI_KPIS,
  PBTN_SOURCES,
  PBTN_WIDGETS as W,
} from "@/config/pagopa-numbers";
import {
  fmtCount,
  fmtEuro,
  fmtNumber,
  fmtPctSmall,
  formatValue,
  kpiValue,
  rowsByPrefix,
  rowsOf,
  scalar,
  toNumber,
  quarterLabel,
} from "@/lib/pagopa-numbers";
import { Card, KpiCard, Legend, PageHeader, Pending, Pill, StackChart, TodayBand, cx, pn } from "../ui";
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

export function Fatturazione({ data, period, asOf }: SectionProps) {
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

      <TodayBand asOf={asOf}>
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
      </TodayBand>
    </>
  );
}

export function QualitaPsp({ data, period, asOf }: SectionProps) {
  const ok = kpiValue(data, W.kpiPspOk, period);
  const total = scalar(data, PBTN_SOURCES.pspOkTotal.query, PBTN_SOURCES.pspOkTotal.column);
  const m = PBTN_SOURCES.qiMatrix;
  const mc = m.columns;
  const raw = rowsByPrefix(data, m.queryPrefix);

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
  const cols = `minmax(160px, 1.6fr) repeat(${PBTN_QI_KPIS.length}, minmax(64px, 1fr))`;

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
        I KPI di Quality Improvement per ciascun PSP. Verde: KPI rispettato. Rosso: KPI mancato. Il valore è la percentuale di casi fuori standard.
      </PageHeader>

      <TodayBand asOf={asOf}>
        <div className={cx(pn.grid, pn.gKpi)}>
          <KpiCard
            id={W.kpiPspOk.sectionId}
            label="PSP conformi su tutti i KPI"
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
        </div>

        <Card
          id="pn-matrice-qi"
          title="Matrice PSP × KPI"
          sub={pspWithKo > matrix.length ? `i ${matrix.length} PSP con più KPI mancati, su ${pspWithKo}` : "PSP con KPI mancati"}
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
              <div className={pn.heat} style={{ gridTemplateColumns: cols, minWidth: 760 }} role="table" aria-label="Matrice PSP per KPI">
                <div className={pn.hh} style={{ textAlign: "left" }} role="columnheader">
                  PSP
                </div>
                {PBTN_QI_KPIS.map((k) => (
                  <div key={k.id} className={pn.hh} title={`${k.full} (${k.id})`} role="columnheader">
                    {k.label}
                  </div>
                ))}
                {matrix.map((p) => [
                  <div key={`${p.name}-n`} className={pn.hn} title={p.name} role="rowheader">
                    {p.name}
                  </div>,
                  ...PBTN_QI_KPIS.map((k) => {
                    const cell = p.cells.get(k.id);
                    const cls = !cell ? pn.na : cell.ok ? pn.ok : pn.ko;
                    return (
                      <div key={`${p.name}-${k.id}`} className={cx(pn.hc, cls)} title={`${p.name} · ${k.full}`} role="cell">
                        {!cell ? "—" : `${cell.ok ? "" : "✕ "}${fmtNumber(cell.value, 2)}`}
                      </div>
                    );
                  }),
                ])}
              </div>
            </div>
          )}
        </Card>

        <div className={cx(pn.grid, pn.g2e)}>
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
