"use client";

import { type ReactNode, useState } from "react";
import {
  PBTN_BILLING_THRESHOLDS,
  PBTN_PSP_SUCCESS,
  PBTN_SOURCES,
  PBTN_WIDGETS as W,
  type PbtnPeriod,
} from "@/config/pagopa-numbers";
import {
  enteId,
  findEnteRank,
  fmtCount,
  fmtEuro,
  fmtNumber,
  fmtPct,
  fmtPctSmall,
  formatValue,
  kpiValue,
  monthLabel,
  monthKey,
  monthlySeries,
  rankRows,
  resolveId,
  rowsOf,
  scalar,
  shareRows,
  successRate,
  toNumber,
} from "@/lib/pagopa-numbers";
import type { PbtnSnapshot } from "@/types/pagopa-numbers";
import { usePositionData } from "./Posizioni";
import {
  Card,
  Drawer,
  HBars,
  KpiCard,
  Legend,
  LineChart,
  PageHeader,
  PeriodBand,
  Pending,
  Pill,
  SERIES,
  Sparkline,
  categoryColor,
  Src,
  Stack100,
  StackChart,
  TodayBand,
  cx,
  pn,
} from "../ui";

export type PbtnSectionKey =
  | "panoramica"
  | "transazioni"
  | "posizioni"
  | "fatturazione"
  | "qualita-psp"
  | "rendicontazione";

export interface SectionProps {
  data: PbtnSnapshot | undefined;
  period: PbtnPeriod;
  periodLabel: string;
  /** Period picker, shown in the "Nel periodo" band of the section. */
  periodPicker: ReactNode;
  /** Freshness of the snapshot, shown in the "Situazione ad oggi" band. */
  asOf: string;
  go: (section: PbtnSectionKey) => void;
}

/** Everything the two transaction pages read, for the selected period. */
export function useTransactionData(data: PbtnSnapshot | undefined, period: PbtnPeriod) {
  const positive = kpiValue(data, W.kpiPositive, period);
  const negative = kpiValue(data, W.kpiNegative, period);
  const months = monthlySeries(data);
  return {
    transato: kpiValue(data, W.kpiTransato, period),
    positive,
    negative,
    ticket: kpiValue(data, W.kpiTicket, period),
    // the job writes the rate in "panoramica"; computed from the counts when it is missing
    success: kpiValue(data, W.kpiSuccess, period) ?? successRate(positive, negative),
    months,
    monthSuccess: months
      .map((m) => successRate(m.positive, m.negative))
      .filter((v): v is number => v !== null),
    touchpoint: shareRows(data, W.touchpoint, period),
    metodo: shareRows(data, W.metodo, period),
    errori: shareRows(data, W.errori, period),
    psp: rowsOf(data, resolveId(W.topPsp, period)),
  };
}

function shareParts(rows: { label: string; count: number; share: number | null }[], colors?: Map<string, string>) {
  const total = rows.reduce((a, r) => a + r.count, 0) || 1;
  let k = 0;
  return rows.map((r) => {
    const fixed = categoryColor(r.label, 0);
    const color = colors?.get(r.label) ?? (fixed === SERIES[0] ? SERIES[k++ % 4] : fixed);
    const share = r.share ?? (r.count / total) * 100;
    return { label: r.label, share: share / 100, color, hint: `${r.label}: ${fmtPct(share)} · ${fmtCount(r.count)}` };
  });
}

/** Rows grouped in at most `max` slices, like the mockup (the rest goes in "Altro", grey). */
export function topParts(
  rows: { label: string; count: number; share: number | null }[],
  max = 4,
  colors?: Map<string, string>,
) {
  if (rows.length <= max) return shareParts(rows, colors);
  const head = rows.slice(0, max - 1);
  const rest = rows.slice(max - 1);
  const other = {
    label: "Altro",
    count: rest.reduce((a, r) => a + r.count, 0),
    share: rest.every((r) => r.share !== null) ? rest.reduce((a, r) => a + (r.share ?? 0), 0) : null,
  };
  return shareParts([...head, other], colors);
}

function successTone(v: number | null): "good" | "warn" | "bad" | "neutral" {
  if (v === null) return "neutral";
  return v >= PBTN_PSP_SUCCESS.good ? "good" : v >= PBTN_PSP_SUCCESS.warn ? "warn" : "bad";
}

/** Overview numbers that come from the other domains (billing, PSP quality). */
function useOverviewData(data: PbtnSnapshot | undefined, period: PbtnPeriod) {
  const pspOk = kpiValue(data, W.kpiPspOk, period);
  const pspTotal = scalar(data, PBTN_SOURCES.pspOkTotal.query, PBTN_SOURCES.pspOkTotal.column);
  return {
    anomalie: kpiValue(data, W.kpiAnomalie, period),
    anomalieN: scalar(data, PBTN_SOURCES.anomalieTotal.query, PBTN_SOURCES.anomalieTotal.count),
    pspOk,
    pspTotal,
  };
}

function Signals({
  t,
  pos,
  ov,
  go,
  scope,
}: {
  t: ReturnType<typeof useTransactionData>;
  pos: ReturnType<typeof usePositionData>;
  ov: ReturnType<typeof useOverviewData>;
  go: SectionProps["go"];
  /** "today": signals on snapshots; "period": signals on the figures of the selected period. */
  scope: "today" | "period";
}) {
  const all: { tone: string; title: string; text: string; to: PbtnSectionKey; scope: "today" | "period" }[] = [];
  const signals = { push: (s: (typeof all)[number]) => all.push(s) };
  const toneVar = (tone: string) =>
    tone === "good" ? "var(--pn-good)" : tone === "warn" ? "var(--pn-warn)" : "var(--pn-bad)";
  if (ov.pspOk !== null && ov.pspTotal !== null) {
    const ko = ov.pspTotal - ov.pspOk;
    signals.push({
      tone: ko > 0 ? "var(--pn-bad)" : "var(--pn-good)",
      title: `${fmtNumber(ko)} PSP non rispettano tutti i KPI QI`,
      text: `Conformi su tutti gli 8 KPI: ${fmtNumber(ov.pspOk)} su ${fmtNumber(ov.pspTotal)}.`,
      to: "qualita-psp",
      scope: "today",
    });
  }
  if (t.success !== null) {
    signals.push({
      tone: toneVar(successTone(t.success)),
      title: `Tasso di successo al ${fmtPct(t.success)}`,
      text: `${fmtCount(t.negative)} transazioni negative nel periodo.`,
      to: "transazioni",
      scope: "period",
    });
  }
  if (pos.scadenza30 !== null) {
    signals.push({
      tone: "var(--pn-warn)",
      title: `${fmtCount(pos.scadenza30)} posizioni in scadenza entro 30 giorni`,
      text: "Posizioni debitorie pagabili con scadenza vicina.",
      to: "posizioni",
      scope: "today",
    });
  }
  if (ov.anomalie !== null) {
    const tone =
      ov.anomalie < PBTN_BILLING_THRESHOLDS.good ? "good" : ov.anomalie < PBTN_BILLING_THRESHOLDS.warn ? "warn" : "bad";
    signals.push({
      tone: toneVar(tone),
      title: `Anomalie di fatturazione al ${fmtPctSmall(ov.anomalie)}`,
      text: `${fmtCount(ov.anomalieN)} transazioni duplicate o incomplete nell'ultimo trimestre.`,
      to: "fatturazione",
      scope: "today",
    });
  }
  const tp = t.touchpoint[0];
  if (tp) {
    signals.push({
      tone: "var(--accent)",
      title: `${tp.label} al ${fmtPct(tp.share)} delle transazioni`,
      text: "Primo touchpoint per volume nel periodo.",
      to: "transazioni",
      scope: "period",
    });
  }
  const err = t.errori[0];
  if (err) {
    signals.push({
      tone: "var(--pn-warn)",
      title: "Prima causa di fallimento",
      text: `${err.label} · ${fmtPct(err.share)} delle negative.`,
      to: "transazioni",
      scope: "period",
    });
  }
  const shown = all.filter((s) => s.scope === scope);
  if (shown.length === 0) return <Pending text="I segnali compaiono quando arrivano i dati" height={180} />;
  return (
    <div className={pn.signals}>
      {shown.slice(0, 4).map((sg) => (
        <button key={sg.title} type="button" className={pn.signal} onClick={() => go(sg.to)}>
          <span className={pn.bar} style={{ background: sg.tone }} />
          <div>
            <b>{sg.title}</b>
            <span>{sg.text}</span>
          </div>
        </button>
      ))}
    </div>
  );
}

/** Drawer of the N-th entity of "Top 10 enti per transato" (1-based rank, same period). */
function EnteTransatoDrawer({
  data,
  period,
  periodLabel,
  rank,
  name,
  onClose,
}: {
  data: PbtnSnapshot | undefined;
  period: PbtnPeriod;
  periodLabel: string;
  rank: number | null;
  name: string;
  onClose: () => void;
}) {
  const src = PBTN_SOURCES.entePanoramica;
  if (rank === null) {
    return (
      <Drawer title={name} sub="Transazioni dell’ente." onClose={onClose}>
        <Pending text="Il job non ha scritto il dettaglio di questo ente per il periodo" height={120} />
      </Drawer>
    );
  }
  const transato = scalar(data, enteId(src.transato.query, rank, period), src.transato.column);
  const ticket = scalar(data, enteId(src.ticket.query, rank, period), src.ticket.column);
  const months = rowsOf(data, enteId(src.perMese.query, rank))
    .map((row) => ({ key: monthKey(row[src.perMese.monthColumn]), value: toNumber(row[src.perMese.column]) }))
    .filter((r): r is { key: string; value: number } => r.key !== null && r.value !== null)
    .sort((a, b) => a.key.localeCompare(b.key));
  const platformTicket = kpiValue(data, W.kpiTicket, period);
  return (
    <Drawer eyebrow={`Top 10 enti per transato · ${periodLabel}`} title={name} sub="Transazioni dell’ente." onClose={onClose}>
      <div className={pn.mini}>
        <div className={cx(pn.card, pn.kpi)}>
          <span className={pn.label}>Transato · {periodLabel}</span>
          <span className={pn.val}>{fmtEuro(transato)}</span>
        </div>
        <div className={cx(pn.card, pn.kpi)}>
          <span className={pn.label}>Ticket medio</span>
          <span className={pn.val}>{formatValue(ticket, "euro2")}</span>
          {platformTicket !== null && <span className={pn.foot}>media piattaforma {formatValue(platformTicket, "euro2")}</span>}
        </div>
      </div>
      <section>
        <div className={pn.cardH}>
          <h2>Transazioni per mese</h2>
          <span className={pn.sub}>ultimi 13 mesi</span>
        </div>
        {months.length < 2 ? (
          <Pending queries={[enteId(src.perMese.query, rank)]} height={160} />
        ) : (
          <LineChart
            label={`Transazioni per mese di ${name}`}
            labels={months.map((m) => monthLabel(m.key))}
            series={[{ name: "Transazioni", color: "var(--s1)", area: true, values: months.map((m) => m.value) }]}
            fmtV={(v) => fmtCount(v)}
            yfmt={(v) => fmtCount(v)}
            h={180}
          />
        )}
      </section>
    </Drawer>
  );
}

export function Panoramica({ data, period, periodLabel, periodPicker, asOf, go }: SectionProps) {
  const t = useTransactionData(data, period);
  const pos = usePositionData(data, period);
  const ov = useOverviewData(data, period);
  const [ente, setEnte] = useState<number | null>(null);
  const tpParts = topParts(t.touchpoint);
  const tpColors = new Map(tpParts.map((p) => [p.label, p.color]));
  const tpPrev = shareRows(data, W.touchpointPrev, period);
  const tpPrevParts = topParts(tpPrev, 4, tpColors);
  const tpPrevCount = tpPrev.reduce((a, r) => a + r.count, 0);
  const tpCount = t.touchpoint.reduce((a, r) => a + r.count, 0);
  const metParts = topParts(t.metodo);
  // two series of 13 months each (the previous one shifted by a year): aligned by position
  const [curSeries, prevSeries] = W.transatoMensile.series.map((sr) =>
    rowsOf(data, sr.query)
      .map((r) => ({ key: monthKey(r[W.transatoMensile.monthColumn]), value: toNumber(r[sr.column]) }))
      .filter((r): r is { key: string; value: number } => r.key !== null && r.value !== null)
      .sort((a, b) => a.key.localeCompare(b.key)),
  );
  const hasMensile = curSeries.length >= 2;
  const topEnti = rankRows(data, W.topEntiTransato, period).slice(0, 10);
  return (
    <>
      <PageHeader eyebrow="Vista direzione" title="pagoPA in sintesi">
        I numeri chiave della piattaforma: in alto la situazione di oggi, sotto l’andamento nel periodo scelto. Apri una tessera per vedere il dettaglio.
      </PageHeader>

      <TodayBand asOf={asOf}>
        <div className={cx(pn.grid, pn.gKpi, pn.three)}>
          <KpiCard
            id={W.posAperte.sectionId}
            label="Posizioni pagabili (Valid + Partially Paid)"
            value={fmtCount(pos.aperte)}
            pending={pos.aperte === null}
            foot={<span>{pos.aperte === null ? "in arrivo" : pos.importo !== null ? `${formatValue(pos.importo, W.posImporto.format)} da incassare` : ""}</span>}
            onClick={() => go("posizioni")}
          />
          <KpiCard
            id={W.kpiAnomalie.sectionId}
            label="Anomalie fatturazione"
            value={fmtPctSmall(ov.anomalie)}
            pending={ov.anomalie === null}
            foot={<span>{ov.anomalie === null ? "in arrivo" : `${fmtCount(ov.anomalieN)} transazioni duplicate o incomplete`}</span>}
            onClick={() => go("fatturazione")}
          />
          <KpiCard
            id={W.kpiPspOk.sectionId}
            label="PSP conformi QI"
            value={
              ov.pspOk === null ? (
                "—"
              ) : (
                <>
                  {fmtNumber(ov.pspOk)}
                  {ov.pspTotal !== null && <small>/ {fmtNumber(ov.pspTotal)}</small>}
                </>
              )
            }
            pending={ov.pspOk === null}
            foot={<span>{ov.pspOk === null ? "in arrivo" : "conformi su tutti gli 8 KPI"}</span>}
            onClick={() => go("qualita-psp")}
          />
        </div>

        <div className={cx(pn.grid, pn.g2)}>
          <Card
            id={W.transatoMensile.sectionId}
            title={W.transatoMensile.title}
            sub={W.transatoMensile.sub}
            right={
              <Legend
                items={[
                  { label: W.transatoMensile.series[0].label, color: "var(--s1)", line: true },
                  { label: W.transatoMensile.series[1].label, color: "var(--s-prev)", line: true, dash: true },
                ]}
              />
            }
            src={W.transatoMensile.source}
          >
            {!hasMensile ? (
              <Pending height={240} queries={W.transatoMensile.series.map((sr) => sr.query)} />
            ) : (
              <LineChart
                label="Transato mensile, ultimi 13 mesi e stesso mese dell'anno precedente"
                labels={curSeries.map((m) => monthLabel(m.key))}
                series={[
                  { name: "Transato", color: "var(--s1)", area: true, values: curSeries.map((m) => m.value / 1e9) },
                  ...(prevSeries.length === curSeries.length
                    ? [{ name: "Un anno prima", color: "var(--s-prev)", dash: true, values: prevSeries.map((m) => m.value / 1e9) }]
                    : []),
                ]}
                fmtV={(v) => `${fmtNumber(v, 1)} mld €`}
                yfmt={(v) => fmtNumber(v, 0)}
              />
            )}
          </Card>
          <Card id="pn-da-guardare" title="Da guardare" sub="segnali sulla situazione di oggi">
            <Signals t={t} pos={pos} ov={ov} go={go} scope="today" />
          </Card>
        </div>
      </TodayBand>

      <PeriodBand picker={periodPicker} periodLabel={periodLabel}>
        <div className={cx(pn.grid, pn.gKpi, pn.three)}>
          <KpiCard id={W.kpiTransato.sectionId} label="Transato" value={formatValue(t.transato, W.kpiTransato.format)} pending={t.transato === null} onClick={() => go("transazioni")} />
          <KpiCard
            id={W.kpiPositive.sectionId}
            label="Transazioni"
            value={fmtCount(t.positive)}
            pending={t.positive === null}
            spark={<Sparkline values={t.months.map((m) => m.positive)} color="var(--s1)" />}
            onClick={() => go("transazioni")}
          />
          <KpiCard
            id={W.kpiSuccess.sectionId}
            label="Tasso di successo"
            value={fmtPct(t.success)}
            pending={t.success === null}
            spark={<Sparkline values={t.monthSuccess} color="var(--s3)" />}
            onClick={() => go("transazioni")}
          />
        </div>

        <div className={cx(pn.grid, pn.g2)}>
          <Card id={W.topEntiTransato.sectionId} title={W.topEntiTransato.title} sub={`${periodLabel} · clic per il dettaglio dell’ente`} src={W.topEntiTransato.source}>
            {topEnti.length === 0 ? (
              <Pending height={260} queries={[resolveId(W.topEntiTransato, period)]} />
            ) : (
              <HBars items={topEnti.map((r) => ({ label: r.label, value: r.value }))} fmtV={(v) => fmtEuro(v)} onSelect={(i) => setEnte(i)} />
            )}
          </Card>
          <Card id="pn-da-guardare-periodo" title="Da guardare" sub={`segnali del periodo · ${periodLabel}`}>
            <Signals t={t} pos={pos} ov={ov} go={go} scope="period" />
          </Card>
        </div>
        <Card id="pn-da-dove-pagano" title="Da dove pagano i cittadini" sub="quota di transazioni per touchpoint">
          {tpParts.length === 0 ? (
            <Pending height={90} queries={[resolveId(W.touchpoint, period)]} />
          ) : (
            <div className={pn.mixrows}>
              <div className={pn.mixrow}>
                <div className={pn.lab}>
                  <span>{periodLabel}</span>
                  <span>{fmtCount(tpCount)}</span>
                </div>
                <Stack100 parts={tpParts} />
              </div>
              {tpPrevParts.length > 0 && (
                <div className={pn.mixrow}>
                  <div className={pn.lab}>
                    <span>stesso periodo dell’anno precedente</span>
                    <span>{fmtCount(tpPrevCount)}</span>
                  </div>
                  <Stack100 parts={tpPrevParts} />
                </div>
              )}
              <Legend items={tpParts.map((p) => ({ label: p.label, color: p.color }))} />
            </div>
          )}
          <div style={{ height: 18 }} />
          <div className={pn.cardH}>
            <h2>Come pagano</h2>
            <span className={pn.sub}>metodo di pagamento</span>
          </div>
          {metParts.length === 0 ? (
            <Pending height={90} queries={[resolveId(W.metodo, period)]} />
          ) : (
            <div className={pn.mixrows}>
              <Stack100 parts={metParts} />
              <Legend items={metParts.map((p) => ({ label: p.label, color: p.color }))} />
            </div>
          )}
          <Src>F_TRANSAZIONE × DIM_TOUCHPOINT, DIM_METODO</Src>
        </Card>
      </PeriodBand>

      {ente !== null && topEnti[ente] && (
        <EnteTransatoDrawer
          data={data}
          period={period}
          periodLabel={periodLabel}
          rank={findEnteRank(
            data,
            [
              { query: PBTN_SOURCES.entePanoramica.transato.query, period },
              { query: PBTN_SOURCES.entePanoramica.ticket.query, period },
            ],
            topEnti[ente].label,
          )}
          name={topEnti[ente].label}
          onClose={() => setEnte(null)}
        />
      )}
    </>
  );
}

export function Transazioni({ data, period, periodLabel, periodPicker, asOf }: SectionProps) {
  const t = useTransactionData(data, period);
  const tpColors = new Map(topParts(t.touchpoint).map((p) => [p.label, p.color]));
  return (
    <>
      <PageHeader eyebrow="Fatto F_TRANSAZIONE" title="Transazioni">
        Ogni tentativo di pagamento concluso, positivo o negativo. Lette per touchpoint, metodo, esito e PSP, come chiede la lavagna.
      </PageHeader>

      <TodayBand asOf={asOf}>
        <Card
          id={W.mensile.sectionId}
          title={W.mensile.title}
          sub="milioni di transazioni"
          right={<Legend items={W.mensile.series.map((sr, i) => ({ label: sr.label, color: SERIES[i] }))} />}
          src={W.mensile.source}
        >
          {t.months.length === 0 ? (
            <Pending height={240} queries={W.mensile.series.map((sr) => sr.query)} />
          ) : (
            <StackChart
              label="Transazioni positive e negative per mese"
              labels={t.months.map((m) => m.label)}
              fmtV={(v) => `${fmtCount(v)}`}
              yfmt={(v) => (v / 1e6).toLocaleString("it-IT", { maximumFractionDigits: 0 })}
              series={[
                { name: W.mensile.series[0].label, color: SERIES[0], values: t.months.map((m) => m.positive) },
                { name: W.mensile.series[1].label, color: SERIES[1], values: t.months.map((m) => m.negative) },
              ]}
            />
          )}
        </Card>
      </TodayBand>

      <PeriodBand picker={periodPicker} periodLabel={periodLabel}>
        <div className={cx(pn.grid, pn.gKpi)}>
          <KpiCard id={W.kpiTransato.sectionId} label={W.kpiTransato.label} value={formatValue(t.transato, W.kpiTransato.format)} pending={t.transato === null} />
          <KpiCard id={W.kpiPositive.sectionId} label={W.kpiPositive.label} value={formatValue(t.positive, W.kpiPositive.format)} pending={t.positive === null} />
          <KpiCard
            id={W.kpiNegative.sectionId}
            label={W.kpiNegative.label}
            value={formatValue(t.negative, W.kpiNegative.format)}
            pending={t.negative === null}
            foot={t.success !== null && <span>{fmtPct(100 - t.success)} dei tentativi</span>}
          />
          <KpiCard id={W.kpiTicket.sectionId} label={W.kpiTicket.label} value={formatValue(t.ticket, W.kpiTicket.format)} pending={t.ticket === null} />
        </div>

        <div className={cx(pn.grid, pn.g2e)}>
          <Card id={W.touchpoint.sectionId} title={W.touchpoint.title} sub="volume" src={W.touchpoint.source}>
            {t.touchpoint.length === 0 ? (
              <Pending queries={[resolveId(W.touchpoint, period)]} />
            ) : (
              <div className={pn.tblWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Touchpoint</th>
                      <th className={pn.n}>Transazioni</th>
                      <th className={pn.n}>Transato</th>
                      <th className={pn.n}>Quota</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.touchpoint.map((row) => (
                      <tr key={`${row.group}-${row.label}`}>
                        <td>
                          <span className={pn.legend}>
                            <span>
                              <i style={{ background: tpColors.get(row.label) ?? tpColors.get("Altro") ?? "var(--s-prev)" }} />
                              {row.label}
                            </span>
                          </span>
                        </td>
                        <td className={pn.n}>{fmtCount(row.count)}</td>
                        <td className={pn.n}>{fmtEuro(row.amount ?? null)}</td>
                        <td className={pn.n}>{fmtPct(row.share)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card id={W.metodo.sectionId} title={W.metodo.title} sub="metodo di pagamento" src={W.metodo.source}>
            {t.metodo.length === 0 ? (
              <Pending queries={[resolveId(W.metodo, period)]} />
            ) : (
              <div className={pn.tblWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Metodo</th>
                      <th className={pn.n}>Transazioni</th>
                      <th className={pn.n}>Quota</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.metodo.map((row) => (
                      <tr key={row.label}>
                        <td>{row.label}</td>
                        <td className={pn.n}>{fmtCount(row.count)}</td>
                        <td className={pn.n}>{fmtPct(row.share)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className={cx(pn.grid, pn.g2e)}>
          <Card id={W.errori.sectionId} title={W.errori.title} sub={W.errori.sub} src={W.errori.source}>
            {t.errori.length === 0 ? (
              <Pending queries={[resolveId(W.errori, period)]} />
            ) : (
              <HBars
                color="var(--s2)"
                fmtV={(v) => fmtCount(v)}
                items={t.errori.map((r) => ({ label: r.label, value: r.count, hint: `${r.label}: ${fmtCount(r.count)} · ${fmtPct(r.share)}` }))}
              />
            )}
          </Card>
          <Card id={W.topPsp.sectionId} title={W.topPsp.title} sub={W.topPsp.sub} src={W.topPsp.source}>
            {t.psp.length === 0 ? (
              <Pending queries={[resolveId(W.topPsp, period)]} />
            ) : (
              <div className={pn.tblWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>PSP</th>
                      <th className={pn.n}>Transazioni</th>
                      <th className={pn.n}>Transato</th>
                      <th className={pn.n}>Successo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.psp.map((row, i) => {
                      const c = W.topPsp.columns;
                      const success = toNumber(row[c.success]);
                      return (
                        <tr key={String(row[c.key] ?? i)}>
                          <td>{String(row[c.name] ?? row[c.key] ?? "—")}</td>
                          <td className={pn.n}>{fmtCount(toNumber(row[c.count]))}</td>
                          <td className={pn.n}>{fmtEuro(toNumber(row[c.amount]))}</td>
                          <td className={pn.n}>
                            <Pill tone={successTone(success)}>{fmtPct(success)}</Pill>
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
      </PeriodBand>
    </>
  );
}
