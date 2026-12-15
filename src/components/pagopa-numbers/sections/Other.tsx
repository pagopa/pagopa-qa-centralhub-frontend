"use client";

import { PBTN_PENDING_DOMAINS } from "@/config/pagopa-numbers";
import { Card, KpiCard, Legend, PageHeader, Pending, Pill, cx, pn } from "../ui";

/** Sections whose domains are not wired yet: same layout as the mockup, placeholders for the data. */

function PendingKpis({ labels, foot }: { labels: string[]; foot?: string }) {
  return (
    <div className={cx(pn.grid, pn.gKpi)}>
      {labels.map((label) => (
        <KpiCard key={label} label={label} value="—" pending foot={<span>{foot ?? "in arrivo"}</span>} />
      ))}
    </div>
  );
}

export function Posizioni() {
  const q = [PBTN_PENDING_DOMAINS.posizioni];
  return (
    <>
      <PageHeader eyebrow="Fatto F_POSIZIONE_DEBITORIA · fotografia giornaliera" title="Posizioni debitorie">
        Quanto è stato chiesto ai cittadini e quanto è stato pagato. Lo stock è una fotografia giornaliera; i flussi (nuove, pagate) seguono il periodo scelto.
      </PageHeader>
      <PendingKpis labels={["Posizioni aperte", "Importo da incassare", "Pagate nel periodo", "In scadenza entro 30 giorni"]} />
      <div className={cx(pn.grid, pn.g2e)}>
        <Card id="pn-pagate-non-pagate" title="Pagate e non pagate" sub="posizioni con scadenza nel periodo" src="DIM_STATO_POSIZIONE, DIM_ORIGINE_POSIZIONE ← gpd:payment-position">
          <Pending queries={q} />
        </Card>
        <Card id="pn-calendario-scadenze" title="Calendario delle scadenze" sub="prossime 8 settimane, milioni di posizioni" src="F_POSIZIONE_DEBITORIA, ruolo data scadenza">
          <Pending queries={q} height={220} />
        </Card>
      </div>
      <Card
        id="pn-stock-flussi"
        title="Stock e flussi"
        sub="milioni di posizioni"
        right={<Legend items={[{ label: "Nuove nel mese", color: "var(--s1)" }, { label: "Pagate nel mese", color: "var(--s3)" }]} />}
      >
        <Pending queries={q} height={220} />
      </Card>
      <Card id="pn-top-enti-posizioni" title="Top 10 enti per posizioni aperte" src="F_POSIZIONE_DEBITORIA × DIM_ENTE">
        <Pending queries={[PBTN_PENDING_DOMAINS.topEnti]} height={240} />
      </Card>
    </>
  );
}

export function Fatturazione() {
  const q = [PBTN_PENDING_DOMAINS.fatturazione];
  return (
    <>
      <PageHeader eyebrow="Fatto F_FATTURAZIONE · trimestre di competenza" title="Fatturazione">
        Le transazioni che entrano nel perimetro di fatturazione, trimestre per trimestre, con i warning della lavagna: transazioni doppie e incomplete e il loro controvalore.
      </PageHeader>
      <PendingKpis labels={["Transazioni fatturabili", "Controvalore corretto", "Transazioni doppie", "Transazioni incomplete"]} />
      <div className={cx(pn.grid, pn.g2)}>
        <Card
          id="pn-trend-trimestrale"
          title="Trend trimestrale"
          sub="milioni di transazioni fatturabili, per qualità del record"
          right={<Legend items={[{ label: "Corrette", color: "var(--s1)" }, { label: "Doppie", color: "var(--s2)" }, { label: "Incomplete", color: "var(--s4)" }]} />}
          src="AGG_FATTURAZIONE_TRIMESTRE × DIM_QUALITA_RECORD ← biz:gold:invoicing-payments"
        >
          <Pending queries={q} height={240} />
        </Card>
        <Card id="pn-semaforo-qualita" title="Semaforo qualità" sub="ultimo trimestre">
          <Pending queries={q} height={200} />
          <p className={pn.footNote}>Il controllo dei doppioni usa le regole del DQF del Hub, dominio BIZ.</p>
        </Card>
      </div>
      <Card id="pn-anomalie-psp" title="Anomalie per PSP" sub="ordinati per incidenza" src="F_FATTURAZIONE × DIM_PSP">
        <Pending queries={q} />
      </Card>
    </>
  );
}

export function QualitaPsp() {
  const q = [PBTN_PENDING_DOMAINS.qualitaPsp];
  return (
    <>
      <PageHeader eyebrow="Fatto F_KPI_PSP · fonte QI" title="Qualità dei PSP">
        I KPI di Quality Improvement per ciascun PSP, confrontati con la soglia. Verde: rispettata con margine. Giallo: rispettata di poco. Rosso: mancata.
      </PageHeader>
      <PendingKpis labels={["PSP conformi su tutti i KPI", "Disponibilità media pesata", "Tempo di risposta medio", "KPI mancati nel mese"]} />
      <Card
        id="pn-matrice-psp-kpi"
        title="Matrice PSP × KPI"
        sub="valore del mese; soglia nell’intestazione"
        right={<Legend items={[{ label: "Con margine", color: "var(--pn-good)" }, { label: "Al limite", color: "var(--pn-warn)" }, { label: "Sotto soglia", color: "var(--pn-bad)" }]} />}
        src="AGG_KPI_PSP_MESE ← observability:psp-kpi-gold"
      >
        <Pending queries={q} height={240} />
      </Card>
      <div className={cx(pn.grid, pn.g2e)}>
        <Card id="pn-psp-da-seguire" title="I 5 PSP da seguire" sub="meno KPI rispettati">
          <Pending queries={q} />
        </Card>
        <Card id="pn-esiti-positivi" title="Esiti positivi nel tempo" sub="media pesata sui volumi, %" src="F_KPI_PSP, media pesata su n_eventi">
          <Pending queries={q} height={200} />
        </Card>
      </div>
    </>
  );
}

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
