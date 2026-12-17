"use client";

import { Card, KpiCard, PageHeader, Pending, Pill, cx, pn } from "../ui";

/** Phase 2 section: same layout as the mockup, no data yet. */

export function Rendicontazione() {
  return (
    <>
      <PageHeader eyebrow="Fatto F_RENDICONTAZIONE · fase 2" title="Rendicontazione e differenze incassi">
        Sulla lavagna quest’area ha il punto di domanda: incassato contro rendicontato nei Flussi di Rendicontazione, per ente e per PSP.
      </PageHeader>
      <div className={pn.banner}>
        <Pill tone="accent">Fase 2</Pill>
        <div>
          <b>Da decidere insieme</b>
          <span>Serve confermare il perimetro e l’accesso ai flussi FdR (fdr:payments, fdr:overwrites).</span>
        </div>
      </div>
      <div className={cx(pn.grid, pn.phase2)}>
        <div className={cx(pn.grid, pn.gKpi)}>
          {["Incassato", "Rendicontato", "Differenza", "Ritardo medio di rendicontazione"].map((label) => (
            <KpiCard key={label} label={label} value="—" pending />
          ))}
        </div>
        <Card title="Pagamenti non riconciliati per PSP" sub="anteprima">
          <Pending text="Fase 2" height={180} />
        </Card>
      </div>
    </>
  );
}
