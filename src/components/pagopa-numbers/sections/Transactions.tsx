"use client";

import { PBTN_PENDING_DOMAINS, PBTN_PSP_SUCCESS, PBTN_WIDGETS as W, type PbtnPeriod } from "@/config/pagopa-numbers";
import {
  fmtCount,
  fmtEuro,
  fmtPct,
  formatValue,
  kpiValue,
  monthlySeries,
  resolveId,
  rowsOf,
  shareRows,
  successRate,
  toNumber,
} from "@/lib/pagopa-numbers";
import type { PbtnSnapshot } from "@/types/pagopa-numbers";
import { usePositionData } from "./Posizioni";
import {
  Card,
  HBars,
  KpiCard,
  Legend,
  PageHeader,
  Pending,
  Pill,
  SERIES,
  Sparkline,
  Src,
  Stack100,
  StackChart,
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
    success: successRate(positive, negative),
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

function shareParts(rows: { label: string; count: number; share: number | null }[]) {
  const total = rows.reduce((a, r) => a + r.count, 0) || 1;
  return rows.map((r, i) => ({
    label: r.label,
    share: (r.share ?? (r.count / total) * 100) / 100,
    color: SERIES[i % 4],
    hint: `${r.label}: ${fmtPct(r.share ?? (r.count / total) * 100)} · ${fmtCount(r.count)}`,
  }));
}

/** Touchpoint rows grouped in at most 4 slices, like the mockup (the rest goes in "Altro"). */
export function topParts(rows: { label: string; count: number; share: number | null }[], max = 4) {
  if (rows.length <= max) return shareParts(rows);
  const head = rows.slice(0, max - 1);
  const rest = rows.slice(max - 1);
  const other = {
    label: "Altro",
    count: rest.reduce((a, r) => a + r.count, 0),
    share: rest.every((r) => r.share !== null) ? rest.reduce((a, r) => a + (r.share ?? 0), 0) : null,
  };
  return shareParts([...head, other]);
}

function successTone(v: number | null): "good" | "warn" | "bad" | "neutral" {
  if (v === null) return "neutral";
  return v >= PBTN_PSP_SUCCESS.good ? "good" : v >= PBTN_PSP_SUCCESS.warn ? "warn" : "bad";
}

function Signals({
  t,
  pos,
  go,
}: {
  t: ReturnType<typeof useTransactionData>;
  pos: ReturnType<typeof usePositionData>;
  go: SectionProps["go"];
}) {
  const signals: { tone: string; title: string; text: string; to: PbtnSectionKey }[] = [];
  if (t.success !== null) {
    const tone = successTone(t.success);
    signals.push({
      tone: tone === "good" ? "var(--pn-good)" : tone === "warn" ? "var(--pn-warn)" : "var(--pn-bad)",
      title: `Tasso di successo al ${fmtPct(t.success)}`,
      text: `${fmtCount(t.negative)} transazioni negative nel periodo.`,
      to: "transazioni",
    });
  }
  if (pos.scadenza30 !== null) {
    signals.push({
      tone: "var(--pn-warn)",
      title: `${fmtCount(pos.scadenza30)} posizioni in scadenza entro 30 giorni`,
      text:
        pos.paidShare !== null
          ? `Tra quelle con scadenza nel periodo, pagate al ${fmtPct(pos.paidShare)}.`
          : "Posizioni debitorie aperte con scadenza vicina.",
      to: "posizioni",
    });
  }
  const tp = t.touchpoint[0];
  if (tp) {
    signals.push({
      tone: "var(--accent)",
      title: `${tp.label} al ${fmtPct(tp.share)} delle transazioni`,
      text: "Primo touchpoint per volume nel periodo.",
      to: "transazioni",
    });
  }
  const err = t.errori[0];
  if (err) {
    signals.push({
      tone: "var(--pn-warn)",
      title: "Prima causa di fallimento",
      text: `${err.label} · ${fmtPct(err.share)} delle negative.`,
      to: "transazioni",
    });
  }
  const worstPsp = t.psp
    .map((row) => ({ name: String(row[W.topPsp.columns.name] ?? ""), v: toNumber(row[W.topPsp.columns.success]) }))
    .filter((r): r is { name: string; v: number } => r.v !== null)
    .sort((a, b) => a.v - b.v)[0];
  if (worstPsp) {
    const tone = successTone(worstPsp.v);
    signals.push({
      tone: tone === "good" ? "var(--pn-good)" : tone === "warn" ? "var(--pn-warn)" : "var(--pn-bad)",
      title: `${worstPsp.name}: successo al ${fmtPct(worstPsp.v)}`,
      text: "Il più basso tra i primi 10 PSP per volume.",
      to: "transazioni",
    });
  }
  if (signals.length === 0) return <Pending text="I segnali compaiono quando arrivano i dati" height={180} />;
  return (
    <div className={pn.signals}>
      {signals.slice(0, 4).map((sg) => (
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

export function Panoramica({ data, period, periodLabel, go }: SectionProps) {
  const t = useTransactionData(data, period);
  const pos = usePositionData(data, period);
  const tpParts = topParts(t.touchpoint);
  const metParts = topParts(t.metodo);
  return (
    <>
      <PageHeader eyebrow={`Vista direzione · ${periodLabel}`} title="Come sta andando la piattaforma">
        Le cinque entità della lavagna “pagoPA by the numbers” in un colpo d’occhio. Ogni tessera porta alla sua sezione.
      </PageHeader>

      <div className={cx(pn.grid, pn.gKpi, pn.six)}>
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
          id="pn-kpi-tasso-successo"
          label="Tasso di successo"
          value={fmtPct(t.success)}
          pending={t.success === null}
          spark={<Sparkline values={t.monthSuccess} color="var(--s3)" />}
          onClick={() => go("transazioni")}
        />
        <KpiCard
          id={W.posAperte.sectionId}
          label="Posizioni aperte"
          value={fmtCount(pos.aperte)}
          pending={pos.aperte === null}
          foot={<span>{pos.aperte === null ? "in arrivo" : pos.paidShare !== null ? `${fmtPct(pos.paidShare)} pagate tra quelle in scadenza` : ""}</span>}
          onClick={() => go("posizioni")}
        />
        <KpiCard id="pn-kpi-anomalie-fatturazione" label="Anomalie fatturazione" value="—" pending foot={<span>in arrivo</span>} onClick={() => go("fatturazione")} />
        <KpiCard id="pn-kpi-psp-conformi" label="PSP conformi QI" value="—" pending foot={<span>in arrivo</span>} onClick={() => go("qualita-psp")} />
      </div>

      <div className={cx(pn.grid, pn.g2)}>
        <Card
          id="pn-transato-mensile"
          title="Transato mensile"
          sub="ultimi 13 mesi, miliardi di euro"
          right={<Legend items={[{ label: "anno in corso", color: "var(--s1)", line: true }, { label: "anno precedente", color: "var(--s-prev)", line: true, dash: true }]} />}
          src="F_TRANSAZIONE, esito positivo"
        >
          <Pending height={240} queries={[PBTN_PENDING_DOMAINS.transatoMensile]} />
        </Card>
        <Card id="pn-da-guardare" title="Da guardare" sub="segnali calcolati sui dati del periodo">
          <Signals t={t} pos={pos} go={go} />
        </Card>
      </div>

      <div className={cx(pn.grid, pn.g2)}>
        <Card id="pn-top-enti-transato" title="Top 10 enti per transato" sub={periodLabel} src="F_TRANSAZIONE × DIM_ENTE">
          <Pending height={260} queries={[PBTN_PENDING_DOMAINS.topEnti]} />
        </Card>
        <Card id="pn-da-dove-pagano" title="Da dove pagano i cittadini" sub="quota di transazioni per touchpoint">
          {tpParts.length === 0 ? (
            <Pending height={90} />
          ) : (
            <div className={pn.mixrows}>
              <div className={pn.mixrow}>
                <div className={pn.lab}>
                  <span>{periodLabel}</span>
                  <span>{fmtCount(t.positive)}</span>
                </div>
                <Stack100 parts={tpParts} />
              </div>
              <Legend items={tpParts.map((p) => ({ label: p.label, color: p.color }))} />
            </div>
          )}
          <div style={{ height: 18 }} />
          <div className={pn.cardH}>
            <h2>Come pagano</h2>
            <span className={pn.sub}>metodo di pagamento</span>
          </div>
          {metParts.length === 0 ? (
            <Pending height={90} />
          ) : (
            <div className={pn.mixrows}>
              <Stack100 parts={metParts} />
              <Legend items={metParts.map((p) => ({ label: p.label, color: p.color }))} />
            </div>
          )}
          <Src>F_TRANSAZIONE × DIM_TOUCHPOINT, DIM_METODO</Src>
        </Card>
      </div>
    </>
  );
}

export function Transazioni({ data, period, periodLabel }: SectionProps) {
  const t = useTransactionData(data, period);
  const tpColors = new Map(topParts(t.touchpoint).map((p) => [p.label, p.color]));
  return (
    <>
      <PageHeader eyebrow={`Fatto F_TRANSAZIONE · ${periodLabel}`} title="Transazioni">
        Ogni tentativo di pagamento concluso, positivo o negativo. Lette per touchpoint, metodo, esito e PSP, come chiede la lavagna.
      </PageHeader>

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
    </>
  );
}
