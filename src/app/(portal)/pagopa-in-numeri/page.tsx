"use client";

import { useState } from "react";
import { Fatturazione, QualitaPsp } from "@/components/pagopa-numbers/sections/Quality";
import { Posizioni } from "@/components/pagopa-numbers/sections/Posizioni";
import { Panoramica, type PbtnSectionKey, Transazioni } from "@/components/pagopa-numbers/sections/Transactions";
import { cx, pn } from "@/components/pagopa-numbers/ui";
import { PBTN_PERIODS, type PbtnPeriod } from "@/config/pagopa-numbers";
import { usePagopaNumbers, usePagopaNumbersYear, useRefreshPagopaNumbers } from "@/hooks/usePagopaNumbers";
import { ApiError } from "@/lib/api";
import { missingIds, withDomainYear } from "@/lib/pagopa-numbers";
import { Gate } from "@/lib/permissions";

const SECTIONS: { value: PbtnSectionKey; label: string; tag?: string }[] = [
  { value: "panoramica", label: "Panoramica" },
  { value: "transazioni", label: "Transazioni" },
  { value: "posizioni", label: "Posizioni debitorie" },
  { value: "fatturazione", label: "Fatturazione" },
  { value: "qualita-psp", label: "Qualità PSP" },
];

/** Domain written once per year, in its own folder of the container. */
const BILLING_DOMAIN = "fatturazione";

const MONTHS_IT = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];

function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Rome",
  }).format(new Date(iso));
}

/** "Dic 2026" for the current month, the period caption otherwise. */
function periodLabel(period: PbtnPeriod, reference: Date): string {
  if (period === "mese") return `${MONTHS_IT[reference.getMonth()]} ${reference.getFullYear()}`;
  return PBTN_PERIODS.find((p) => p.value === period)?.caption ?? "";
}

export default function PagopaNumbersPage() {
  const [section, setSection] = useState<PbtnSectionKey>("panoramica");
  const [period, setPeriod] = useState<PbtnPeriod>("mese");
  const { data, isLoading, error } = usePagopaNumbers();
  const refresh = useRefreshPagopaNumbers();

  // Fatturazione: the snapshot carries the latest year; an earlier one is read on demand.
  const billingYears = data?.years?.[BILLING_DOMAIN] ?? [];
  const latestYear = billingYears[0] ?? null;
  const [chosenYear, setChosenYear] = useState<number | null>(null);
  const billingYear = chosenYear ?? latestYear;
  const earlierYear = chosenYear !== null && chosenYear !== latestYear ? chosenYear : null;
  const yearQuery = usePagopaNumbersYear(BILLING_DOMAIN, earlierYear);
  const billingData = earlierYear === null ? data : withDomainYear(data, BILLING_DOMAIN, yearQuery.data);
  const billingStatus = billingData?.domains.find((d) => d.domain === BILLING_DOMAIN);
  const yearPicker =
    billingYears.length > 0 ? (
      <div className={pn.seg} role="group" aria-label="Anno di fatturazione">
        {billingYears.map((y) => (
          <button key={y} type="button" aria-pressed={billingYear === y} onClick={() => setChosenYear(y)}>
            {y}
          </button>
        ))}
      </div>
    ) : null;

  const notConfigured = error instanceof ApiError && error.status === 503;
  // A domain whose file is not in the container yet is expected while the job is rolled out.
  const problems = data?.domains.filter((d) => !d.ok && !d.missing) ?? [];
  const awaited = data?.domains.filter((d) => !d.ok && d.missing).map((d) => d.domain) ?? [];
  const updatedAt = data?.domains
    .map((d) => d.data_updated_at)
    .filter((v): v is string => Boolean(v))
    .sort()
    .at(-1);
  const reference = updatedAt ? new Date(updatedAt) : new Date();
  const label = periodLabel(period, reference);
  const sectionData = section === "fatturazione" ? billingData : data;
  const missing = sectionData ? missingIds(sectionData, section, period) : [];
  const sectionLabel = SECTIONS.find((s) => s.value === section)?.label ?? "";
  // the picker lives in the "Nel periodo" band of each section, next to what it changes
  const periodPicker = (
    <div className={pn.seg} role="group" aria-label="Periodo">
      {PBTN_PERIODS.map((p) => (
        <button key={p.value} type="button" aria-pressed={period === p.value} onClick={() => setPeriod(p.value)}>
          {p.value === "mese" ? periodLabel("mese", reference) : p.label}
        </button>
      ))}
    </div>
  );
  const asOf = updatedAt ? `dati al ${fmtDate(updatedAt)}` : "aggiornamento giornaliero";
  const props = { data, period, periodLabel: label, periodPicker, asOf, go: setSection };

  return (
    <div className={pn.root}>
      <div className={pn.top}>
        <div className={pn.crumb}>
          pagoPA in numeri / <b>{sectionLabel}</b>
        </div>
        <div className={pn.filters}>
          <span
            className={cx(pn.fresh, problems.length > 0 && pn.warn)}
            title="Data dell'ultimo file scritto dal job giornaliero"
          >
            ● {updatedAt ? `Aggiornato al ${fmtDate(updatedAt)}` : "Aggiornamento giornaliero"}
          </span>
          <Gate action="sync:trigger">
            <button type="button" className={pn.refresh} onClick={() => refresh.mutate()} disabled={refresh.isPending}>
              {refresh.isPending ? "Rilettura…" : "↻ Rileggi i dati"}
            </button>
          </Gate>
        </div>
      </div>

      <nav className={pn.nav} aria-label="Sezioni">
        {SECTIONS.map((s) => (
          <button
            key={s.value}
            type="button"
            aria-current={section === s.value ? "page" : undefined}
            onClick={() => setSection(s.value)}
          >
            {s.label}
            {s.tag && <span className={pn.tag}>{s.tag}</span>}
          </button>
        ))}
      </nav>

      {notConfigured && (
        <div className={cx(pn.banner, pn.warn)}>
          <div>
            <b>Lettura dei dati non configurata</b>
            <span>In questo ambiente manca il SAS del container pagopa-by-the-numbers.</span>
          </div>
        </div>
      )}
      {error && !notConfigured && (
        <div className={cx(pn.banner, pn.warn)}>
          <div>
            <b>Impossibile leggere i dati</b>
            <span>Riprova più tardi.</span>
          </div>
        </div>
      )}
      {refresh.isError && (
        <div className={cx(pn.banner, pn.warn)}>
          <div>
            <b>Rilettura non riuscita</b>
          </div>
        </div>
      )}
      {awaited.length > 0 && (
        <div className={pn.banner}>
          <div>
            <b>Alcuni dati sono in arrivo</b>
            <span>
              Il job giornaliero non ha ancora scritto i file di: {awaited.join(", ")}. Le card relative restano in attesa.
            </span>
          </div>
        </div>
      )}
      {problems.length > 0 && (
        <div className={cx(pn.banner, pn.warn)}>
          <div>
            <b>Alcuni domini non sono aggiornati</b>
            <span>
              {problems
                .map((d) =>
                  d.stale
                    ? `${d.domain}: lettura non riuscita, mostro l'ultima copia valida.`
                    : `${d.domain}: dati non disponibili${d.error ? ` (${d.error})` : ""}.`,
                )
                .join(" ")}
            </span>
          </div>
        </div>
      )}

      {isLoading ? (
        <p className={pn.footNote}>Caricamento…</p>
      ) : section === "panoramica" ? (
        <Panoramica {...props} />
      ) : section === "transazioni" ? (
        <Transazioni {...props} />
      ) : section === "posizioni" ? (
        <Posizioni {...props} />
      ) : section === "fatturazione" ? (
        <Fatturazione
          {...props}
          data={billingData}
          year={billingYear}
          yearPicker={yearPicker}
          yearLoading={earlierYear !== null && yearQuery.isLoading}
          yearError={earlierYear !== null && yearQuery.isError}
          asOf={billingStatus?.data_updated_at ? `dati al ${fmtDate(billingStatus.data_updated_at)}` : asOf}
        />
      ) : (
        <QualitaPsp {...props} />
      )}

      {sectionData && missing.length > 0 && (
        <details className={pn.missing}>
          <summary>{missing.length} query senza dati per questo periodo</summary>
          <ul>
            {missing.map((id) => (
              <li key={id}>{id}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
