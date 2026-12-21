"use client";

import { useState } from "react";
import { PBTN_SOURCES, PBTN_WIDGETS as W, type PbtnPeriod } from "@/config/pagopa-numbers";
import {
  fmtCount,
  fmtNumber,
  fmtPct,
  formatValue,
  kpiValue,
  enteId,
  findEnteRank,
  rankRows,
  resolveId,
  rowsOf,
  toNumber,
  seriesByMonth,
  shareRows,
} from "@/lib/pagopa-numbers";
import type { PbtnSnapshot } from "@/types/pagopa-numbers";
import {
  Card,
  Drawer,
  HBars,
  KpiCard,
  Legend,
  LineChart,
  NEUTRAL,
  PageHeader,
  PeriodBand,
  Pending,
  Pill,
  Src,
  Stack100,
  StackChart,
  TodayBand,
  categoryColor,
  cx,
  pn,
} from "../ui";
import type { SectionProps } from "./Transactions";

/** Colours of the macro-states, so "Pagata" is always green whatever its rank. */
const STATE_COLORS: Record<string, string> = {
  Pagata: "var(--s3)",
  "Non pagata": "var(--s2)",
  Scaduta: "var(--pn-bad)",
  Annullata: "var(--s4)",
  Altro: NEUTRAL,
};

function parts(rows: { label: string; count: number; share: number | null }[], color: (label: string, i: number) => string) {
  const total = rows.reduce((a, r) => a + r.count, 0) || 1;
  return rows.map((r, i) => {
    const share = r.share ?? (r.count / total) * 100;
    return { label: r.label, share: share / 100, color: color(r.label, i), hint: `${r.label}: ${fmtPct(share)} · ${fmtCount(r.count)}` };
  });
}

export function usePositionData(data: PbtnSnapshot | undefined, period: PbtnPeriod) {
  const stato = shareRows(data, W.posStato, period);
  const paid = stato.find((r) => r.label.toLowerCase() === "pagata");
  return {
    aperte: kpiValue(data, W.posAperte, period),
    importo: kpiValue(data, W.posImporto, period),
    pagate: kpiValue(data, W.posPagate, period),
    nuove: kpiValue(data, W.posNuove, period),
    scadenza30: kpiValue(data, W.posScadenza30, period),
    stato,
    paidShare: paid?.share ?? null,
    sistema: shareRows(data, W.posSistema, period),
  };
}

export function Posizioni({ data, period, periodLabel, periodPicker, asOf }: SectionProps) {
  const p = usePositionData(data, period);
  const statoParts = parts(p.stato, (label, i) => STATE_COLORS[label] ?? categoryColor(label, i));
  const sistemaParts = parts(p.sistema, categoryColor);
  const [ente, setEnte] = useState<number | null>(null);
  const calendario = rankRows(data, W.posCalendario, period, false);
  const flussi = seriesByMonth(data, W.posFlussi);
  const top = rankRows(data, W.posTopEnti, period).slice(0, 10);
  const mln = (v: number) => `${fmtNumber(v / 1e6, 1)} mln`;

  return (
    <>
      <PageHeader eyebrow="Fatto F_POSIZIONE_DEBITORIA" title="Posizioni debitorie">
        Quanto è stato chiesto ai cittadini e quanto è stato pagato: in alto lo stock di oggi, sotto i flussi del periodo scelto.
      </PageHeader>

      <TodayBand asOf={asOf}>
        <div className={cx(pn.grid, pn.gKpi, pn.three)}>
          <KpiCard id={W.posAperte.sectionId} label="Posizioni pagabili (Valid + Partially Paid)" value={fmtCount(p.aperte)} pending={p.aperte === null} foot={<span>fotografia giornaliera</span>} />
          <KpiCard
            id={W.posImporto.sectionId}
            label="Importo da incassare"
            value={formatValue(p.importo, W.posImporto.format)}
            pending={p.importo === null}
            foot={<span>valore delle posizioni pagabili</span>}
          />
          <KpiCard
            id={W.posScadenza30.sectionId}
            label="In scadenza entro 30 giorni"
            value={fmtCount(p.scadenza30)}
            pending={p.scadenza30 === null}
            foot={<span>ruolo “data scadenza”</span>}
          />
        </div>

        <div className={cx(pn.grid, pn.g2e)}>
          <Card id={W.posCalendario.sectionId} title="Calendario delle scadenze" sub="prossime 8 settimane, milioni di posizioni" src="F_POSIZIONE_DEBITORIA, ruolo data scadenza">
            {calendario.length === 0 ? (
              <Pending queries={[W.posCalendario.query]} height={220} />
            ) : (
              <StackChart
                label="Posizioni in scadenza per settimana"
                labels={calendario.map((r) => r.label)}
                series={[{ name: "In scadenza", color: "var(--s2)", values: calendario.map((r) => r.value / 1e6) }]}
                fmtV={(v) => `${fmtNumber(v, 1)} mln`}
                h={220}
              />
            )}
          </Card>
          <Card id={W.posTopEnti.sectionId} title={W.posTopEnti.title} sub="clic per il dettaglio dell’ente" src={W.posTopEnti.source}>
            {top.length === 0 ? (
              <Pending queries={[W.posTopEnti.query]} height={240} />
            ) : (
              <HBars items={top.map((r) => ({ label: r.label, value: r.value }))} fmtV={mln} color="var(--s2)" onSelect={(i) => setEnte(i)} />
            )}
          </Card>
        </div>

        <Card
          id={W.posFlussi.sectionId}
          title={W.posFlussi.title}
          sub={W.posFlussi.sub}
          right={<Legend items={W.posFlussi.series.map((sr, i) => ({ label: sr.label, color: i === 0 ? "var(--s1)" : "var(--s3)", line: true }))} />}
          src={W.posFlussi.source}
        >
          {flussi.keys.length === 0 ? (
            <Pending queries={W.posFlussi.series.map((sr) => sr.query)} height={220} />
          ) : (
            <LineChart
              label="Posizioni nuove e pagate per mese"
              labels={flussi.labels}
              series={W.posFlussi.series.map((sr, i) => ({
                name: sr.label,
                color: i === 0 ? "var(--s1)" : "var(--s3)",
                values: (flussi.values[sr.key] ?? []).map((v) => v / 1e6),
              }))}
              fmtV={(v) => `${fmtNumber(v, 1)} mln`}
              yfmt={(v) => fmtNumber(v, 0)}
              h={220}
            />
          )}
        </Card>
      </TodayBand>

      <PeriodBand picker={periodPicker} periodLabel={periodLabel}>
        <div className={cx(pn.grid, pn.g2e)}>
          <KpiCard
            id={W.posPagate.sectionId}
            label="Pagate nel periodo"
            value={fmtCount(p.pagate)}
            pending={p.pagate === null}
          />
          <KpiCard id={W.posNuove.sectionId} label="Nuove create nel periodo" value={fmtCount(p.nuove)} pending={p.nuove === null} />
        </div>

        <Card id={W.posStato.sectionId} title="Pagate e non pagate" sub={`posizioni con scadenza nel periodo · ${periodLabel}`}>
          {statoParts.length === 0 && sistemaParts.length === 0 ? (
            <Pending queries={[resolveId(W.posStato, period), resolveId(W.posSistema, period)]} />
          ) : (
            <div className={pn.mixrows}>
              {statoParts.length > 0 && (
                <div className={pn.mixrow}>
                  <div className={pn.lab}>
                    <span>Macro-stato</span>
                    <span>{p.paidShare !== null ? `${fmtPct(p.paidShare)} pagate` : ""}</span>
                  </div>
                  <Stack100 parts={statoParts} />
                  <Legend items={statoParts.map((x) => ({ label: x.label, color: x.color }))} />
                </div>
              )}
              {sistemaParts.length > 0 && (
                <div className={pn.mixrow}>
                  <div className={pn.lab}>
                    <span>Sistema di gestione</span>
                    <span>{p.sistema.slice(0, 2).map((r) => `${r.label} ${fmtPct(r.share, 0)}`).join(" · ")}</span>
                  </div>
                  <Stack100 parts={sistemaParts} />
                  <Legend items={sistemaParts.map((x) => ({ label: x.label, color: x.color }))} />
                </div>
              )}
            </div>
          )}
          <Src>DIM_STATO_POSIZIONE, DIM_ORIGINE_POSIZIONE ← gpd:payment-position</Src>
        </Card>
      </PeriodBand>

      {ente !== null && top[ente] && <EntePosizioniDrawer data={data} name={top[ente].label} onClose={() => setEnte(null)} />}
    </>
  );
}

/** Drawer of one entity of "Top 10 enti per posizioni pagabili", matched by name in ente_posN_*. */
function EntePosizioniDrawer({ data, name, onClose }: { data: PbtnSnapshot | undefined; name: string; onClose: () => void }) {
  const src = PBTN_SOURCES.entePosizioni;
  const rank = findEnteRank(data, [{ query: src.sistema.query }, { query: src.pagate.query }], name);
  const pagata = rank === null ? undefined : rowsOf(data, enteId(src.pagate.query, rank))[0];
  const share = toNumber(pagata?.[src.pagate.share]);
  const sistema =
    rank === null
      ? []
      : rowsOf(data, enteId(src.sistema.query, rank)).map((row) => ({
          label: String(row[src.sistema.label] ?? "—"),
          count: toNumber(row[src.sistema.count]) ?? 0,
          share: toNumber(row[src.sistema.share]),
        }));
  const sistemaParts = parts(sistema, categoryColor);
  const tone = share === null ? "neutral" : share >= 70 ? "good" : share >= 55 ? "warn" : "bad";
  return (
    <Drawer eyebrow="Top 10 enti per posizioni pagabili" title={name} sub="Posizioni debitorie dell’ente." onClose={onClose}>
      <div className={pn.mini}>
        <div className={cx(pn.card, pn.kpi)}>
          <span className={pn.label}>Pagate entro scadenza</span>
          <span className={pn.val}>{fmtPct(share)}</span>
          <span className={pn.foot}>
            {pagata ? (
              <>
                <Pill tone={tone}>{fmtCount(toNumber(pagata[src.pagate.paid]))}</Pill> su{" "}
                {fmtCount(toNumber(pagata[src.pagate.total]))} con scadenza
              </>
            ) : (
              "dato non disponibile per questo ente"
            )}
          </span>
        </div>
      </div>
      <section>
        <div className={pn.cardH}>
          <h2>Posizioni pagabili per sistema di gestione</h2>
        </div>
        {sistemaParts.length === 0 ? (
          <Pending queries={rank === null ? undefined : [enteId(src.sistema.query, rank)]} height={90} />
        ) : (
          <div className={pn.mixrows}>
            <Stack100 parts={sistemaParts} />
            <Legend items={sistemaParts.map((x) => ({ label: x.label, color: x.color }))} />
          </div>
        )}
      </section>
    </Drawer>
  );
}
