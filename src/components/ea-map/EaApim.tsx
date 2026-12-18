"use client";

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ExternalLink, X } from "lucide-react";
import type { EaGraph } from "@/lib/ea-map/graph";
import { useEaApim, useTriggerEaApimSync } from "@/hooks/useEaApim";
import {
  FLAG_LABEL,
  KIND_STYLE,
  NO_APIM_FILTERS,
  SOURCE_HELP,
  SOURCE_LABEL,
  apiLabel,
  areasOf,
  buildColumns,
  figures,
  filterApis,
  githubUrl,
  hasDiff,
  kindCounts,
  related,
  type ApimColumns,
  type ApimFilters,
  type SourceFilter,
} from "@/lib/ea-map/apim";
import type { ApimApi, ApimEnv, ApimKind, ApimSource, ApimView } from "@/types/ea-apim";
import { cx } from "./shared";
import s from "./ea-apim.module.css";

const ENVS: [ApimEnv, string][] = [
  ["prod", "Prod"],
  ["uat", "UAT"],
  ["dev", "Dev"],
];
const SOURCES: [SourceFilter, string][] = [
  ["", "Tutte le fonti"],
  ["terraform", "Nel Terraform"],
  ["helm", "Verificate su Helm"],
  ["live", "Presenti nel live"],
  ["onlylive", "Solo nel live"],
  ["onlycode", "Solo nel codice"],
  ["diff", "Con differenze codice ↔ live"],
];
const ROW = 30;
const NODE_H = 24;
/** Horizontal layout of the three columns, as fractions of the width. */
const COLS = { p: [0, 0.25], a: [0.31, 0.67], s: [0.73, 1] } as const;

function fmt(ts: string | null | undefined): string {
  if (!ts) return "mai";
  return new Date(ts).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" });
}

function Sources({ srcs }: { srcs: ApimSource[] }) {
  return (
    <span className={s.src}>
      {srcs.map((x) => (
        <b key={x} className={s[x]} title={SOURCE_HELP[x]}>
          {SOURCE_LABEL[x]}
        </b>
      ))}
    </span>
  );
}

function Kind({ kind }: { kind: ApimKind }) {
  const k = KIND_STYLE[kind] ?? KIND_STYLE.unknown;
  return (
    <span className={s.kind}>
      <span className={s.dot} style={{ "--c": k.color } as CSSProperties} aria-hidden="true" />
      {k.label}
    </span>
  );
}

function FileLink({ file }: { file: string | null | undefined }) {
  const url = githubUrl(file);
  if (!file) return null;
  if (!url) return <span className={s.mono}>{file}</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className={s.mono}>
      {file} <ExternalLink size={12} aria-hidden="true" />
    </a>
  );
}

/* ── Graph ─────────────────────────────────────────────────────── */

interface Placed {
  id: string;
  col: "p" | "a" | "s";
  y: number;
}

function ApimGraph({
  view,
  cols,
  selected,
  onSelect,
}: {
  view: ApimView;
  cols: ApimColumns;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  const [hover, setHover] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth || 1000);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const placed = useMemo(() => {
    const m = new Map<string, Placed>();
    cols.products.forEach((p, i) => m.set(`p:${p}`, { id: `p:${p}`, col: "p", y: i * ROW }));
    cols.apis.forEach((a, i) => m.set(`a:${a.id}`, { id: `a:${a.id}`, col: "a", y: i * ROW }));
    cols.services.forEach((x, i) => m.set(`s:${x}`, { id: `s:${x}`, col: "s", y: i * ROW }));
    return m;
  }, [cols]);
  const height = Math.max(cols.products.length, cols.apis.length, cols.services.length, 1) * ROW;
  const focus = hover ?? selected;
  const hl = useMemo(() => related(cols, focus), [cols, focus]);

  const x = (col: "p" | "a" | "s", edge: 0 | 1) => COLS[col][edge] * width;
  const wires = cols.links.map((l, i) => {
    const api = placed.get(`a:${l.api}`);
    const other = placed.get(l.to);
    if (!api || !other) return null;
    const left = l.to.startsWith("p:");
    const [x0, y0, x1, y1] = left
      ? [x("p", 1), other.y + NODE_H / 2, x("a", 0), api.y + NODE_H / 2]
      : [x("a", 1), api.y + NODE_H / 2, x("s", 0), other.y + NODE_H / 2];
    const m = (x0 + x1) / 2;
    const on = hl?.has(`a:${l.api}`) && hl.has(l.to);
    const color = l.kind ? KIND_STYLE[l.kind].color : "var(--text-muted)";
    return (
      <path
        key={i}
        d={`M${x0},${y0} C${m},${y0} ${m},${y1} ${x1},${y1}`}
        className={cx(s.wire, hl && (on ? s.wireOn : s.wireDim))}
        style={{ "--c": color } as CSSProperties}
      />
    );
  });

  const nodeProps = (id: string, col: "p" | "a" | "s") => {
    const p = placed.get(id);
    const style: CSSProperties = { top: p?.y ?? 0, left: `${COLS[col][0] * 100}%`, width: `${(COLS[col][1] - COLS[col][0]) * 100}%` };
    return {
      type: "button" as const,
      style,
      "aria-pressed": selected === id,
      onClick: () => onSelect(id),
      onMouseEnter: () => setHover(id),
      onMouseLeave: () => setHover(null),
      onFocus: () => setHover(id),
      onBlur: () => setHover(null),
    };
  };
  const nodeClass = (id: string, live: boolean, diff: boolean) =>
    cx(s.node, live && s.nodeLive, diff && s.nodeDiff, hl && !hl.has(id) && s.nodeDim, hl?.has(id) && s.nodeOn, selected === id && s.nodeSel);

  return (
    <div>
      <div className={s.colh}>
        <span>Prodotti APIM ({cols.products.length})</span>
        <span>API ({cols.apis.length})</span>
        <span>Servizi a valle ({cols.services.length})</span>
      </div>
      <div ref={ref} className={s.graph} style={{ height }} data-testid="apim-graph">
        <svg width={width} height={height} aria-hidden="true">
          {wires}
        </svg>
        {cols.products.map((p) => {
          const id = `p:${p}`;
          const prod = view.products[p];
          const only = prod?.srcs.length === 1 && prod.srcs[0] === "live";
          return (
            <button key={id} {...nodeProps(id, "p")} className={nodeClass(id, only, (prod?.diff.length ?? 0) > 0)} title={p}>
              <b>{prod?.title ?? p}</b>
              {prod?.area && <small>{prod.area.name}</small>}
            </button>
          );
        })}
        {cols.apis.map((a) => {
          const id = `a:${a.id}`;
          const only = !a.srcs.includes("terraform");
          return (
            <button key={id} {...nodeProps(id, "a")} className={nodeClass(id, only, hasDiff(view, a))} title={a.name}>
              <b>{apiLabel(a)}</b>
              <small>{a.title ?? a.name}</small>
            </button>
          );
        })}
        {cols.services.map((x) => {
          const id = `s:${x}`;
          const svc = view.services[x];
          const kind = svc?.kind ?? "unknown";
          const only = !!svc && !svc.srcs.includes("terraform") && !svc.srcs.includes("helm");
          return (
            <button key={id} {...nodeProps(id, "s")} className={nodeClass(id, only, (svc?.diff.length ?? 0) > 0)} title={svc?.label ?? x}>
              <span className={s.dot} style={{ "--c": KIND_STYLE[kind].color } as CSSProperties} aria-hidden="true" />
              <b>{svc?.label ?? x}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ── Table ─────────────────────────────────────────────────────── */

function ApimTable({ view, apis, onSelect }: { view: ApimView; apis: ApimApi[]; onSelect: (id: string) => void }) {
  return (
    <table className={s.table}>
      <thead>
        <tr>
          <th>API</th>
          <th>Prodotti</th>
          <th>Area</th>
          <th>Servizi a valle</th>
          <th>Fonti</th>
        </tr>
      </thead>
      <tbody>
        {apis.map((a) => (
          <tr key={a.id} className={s.row} onClick={() => onSelect(`a:${a.id}`)}>
            <td>
              <button type="button" className={s.link} onClick={(e) => { e.stopPropagation(); onSelect(`a:${a.id}`); }}>
                {apiLabel(a)}
              </button>
              <div className={s.muted}>{a.title ?? a.name}</div>
              {hasDiff(view, a) && <span className={s.flag}>differenze</span>}
            </td>
            <td>{a.products.map((p) => view.products[p]?.title ?? p).join(", ") || "—"}</td>
            <td>{a.area?.name ?? "—"}</td>
            <td>
              {[...new Set(a.targets.map((t) => t.svc))].map((x) => (
                <div key={x}>{view.services[x]?.label ?? x}</div>
              ))}
              {!a.targets.length && "—"}
            </td>
            <td>
              <Sources srcs={a.srcs} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ── Detail panel ──────────────────────────────────────────────── */

function DiffBox({ diff }: { diff: string[] }) {
  if (!diff.length) return null;
  return (
    <div className={s.diff} role="note">
      <b>Codice e live non coincidono</b>
      <ul>
        {diff.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
    </div>
  );
}

function NodeLink({ g, id, openNode }: { g: EaGraph; id: string; openNode: (id: string) => void }) {
  const n = g.byId.get(id);
  return (
    <button type="button" className={s.link} onClick={() => openNode(id)}>
      {n?.name ?? id}
    </button>
  );
}

function ApiDetail({ g, view, api, openNode, onSelect }: { g: EaGraph; view: ApimView; api: ApimApi; openNode: (id: string) => void; onSelect: (id: string) => void }) {
  return (
    <>
      <DiffBox diff={api.diff} />
      <dl className={s.dl}>
        <dt>Fonti</dt>
        <dd><Sources srcs={api.srcs} /></dd>
        <dt>Path</dt>
        <dd className={s.mono}>/{api.path ?? ""}</dd>
        {api.ver && (<><dt>Versione</dt><dd>{api.ver}</dd></>)}
        <dt>Nome</dt>
        <dd className={s.mono}>{api.name}</dd>
        <dt>Area</dt>
        <dd>{api.area ? `${api.area.name}${api.area_source === "folder" ? " (dalla cartella)" : ""}` : "—"}</dd>
        {api.file && (<><dt>Terraform</dt><dd><FileLink file={api.file} /></dd></>)}
        {api.live && (<><dt>Live</dt><dd>{api.live.ops} operazioni{api.live.rev ? ` · revisione ${api.live.rev}` : ""}</dd></>)}
      </dl>
      {api.products.length > 0 && (
        <section>
          <h4>Prodotti</h4>
          <ul className={s.list}>
            {api.products.map((p) => (
              <li key={p}>
                <button type="button" className={s.link} onClick={() => onSelect(`p:${p}`)}>{view.products[p]?.title ?? p}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {api.components.length > 0 && (
        <section>
          <h4>Componenti della mappa</h4>
          <ul className={s.list}>
            {api.components.map((c) => (
              <li key={c}><NodeLink g={g} id={c} openNode={openNode} /></li>
            ))}
          </ul>
        </section>
      )}
      {api.flags.length > 0 && (
        <div>
          {api.flags.map((f) => (
            <span key={f} className={s.flag}>{FLAG_LABEL[f] ?? f}</span>
          ))}
        </div>
      )}
      {api.policies.length > 0 && (
        <section>
          <h4>Policy</h4>
          <ul className={s.list}>
            {api.policies.map((p) => (
              <li key={p}><FileLink file={p} /></li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h4>Servizi a valle ({api.targets.length})</h4>
        {!api.targets.length && <p className={s.muted}>Nessun backend ricavato.</p>}
        {api.targets.map((t, i) => (
          <div key={i} className={s.target}>
            <Kind kind={t.kind} />
            <button type="button" className={s.link} onClick={() => onSelect(`s:${t.svc}`)}>{view.services[t.svc]?.label ?? t.svc}</button>
            {t.url && <span className={s.mono}>{t.url}</span>}
            {t.raw && t.raw !== t.url && <span className={cx(s.mono, s.muted)}>{t.raw}</span>}
            <span className={s.muted}>
              {t.scope === "operation" ? `operazione ${t.op ?? ""}` : "intera API"} · {t.src}
              {t.via ? ` · via ${t.via}` : ""}
            </span>
            <Sources srcs={t.srcs} />
          </div>
        ))}
      </section>
      {api.side.length > 0 && (
        <section>
          <h4>Chiamate laterali in policy</h4>
          <ul className={s.list}>
            {api.side.map((x) => (
              <li key={x} className={s.mono}>{x}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function ServiceDetail({ g, view, id, openNode, onSelect }: { g: EaGraph; view: ApimView; id: string; openNode: (id: string) => void; onSelect: (id: string) => void }) {
  const svc = view.services[id];
  const apis = view.apis.filter((a) => a.targets.some((t) => t.svc === id));
  if (!svc) return <p className={s.muted}>Servizio non trovato.</p>;
  const rows: [string, string | null | undefined][] = [
    ["Host", svc.host],
    ["Cluster", svc.cluster],
    ["Repository", svc.repo],
    ["Chart", svc.chart],
    ["Namespace", svc.ns],
    ["Immagine", svc.image ? `${svc.image}${svc.tag ? `:${svc.tag}` : ""}` : null],
    ["Tipo Azure", svc.rtype],
    ["Named value", svc.nv],
  ];
  return (
    <>
      <DiffBox diff={svc.diff} />
      <Kind kind={svc.kind} />
      <dl className={s.dl}>
        <dt>Fonti</dt>
        <dd><Sources srcs={svc.srcs} /></dd>
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} style={{ display: "contents" }}>
            <dt>{k}</dt>
            <dd className={s.mono}>{v}</dd>
          </div>
        ))}
        {svc.values && (<><dt>Values Helm</dt><dd><FileLink file={svc.values} /></dd></>)}
        {svc.node_id && (<><dt>Mappa</dt><dd><NodeLink g={g} id={svc.node_id} openNode={openNode} /></dd></>)}
      </dl>
      <section>
        <h4>API che lo chiamano ({apis.length})</h4>
        <ul className={s.list}>
          {apis.map((a) => (
            <li key={a.id}>
              <button type="button" className={s.link} onClick={() => onSelect(`a:${a.id}`)}>{apiLabel(a)}</button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function ProductDetail({ view, id, onSelect }: { view: ApimView; id: string; onSelect: (id: string) => void }) {
  const p = view.products[id];
  const apis = view.apis.filter((a) => a.products.includes(id));
  if (!p) return <p className={s.muted}>Prodotto non trovato.</p>;
  const yes = (v: string | boolean | null | undefined) => (v === true || v === "true" ? "sì" : v === false || v === "false" ? "no" : (v ?? "—"));
  return (
    <>
      <DiffBox diff={p.diff} />
      <dl className={s.dl}>
        <dt>Fonti</dt>
        <dd><Sources srcs={p.srcs} /></dd>
        <dt>Id</dt>
        <dd className={s.mono}>{id}</dd>
        {p.state && (<><dt>Stato</dt><dd>{p.state}</dd></>)}
        <dt>Pubblicato</dt>
        <dd>{yes(p.published)}</dd>
        <dt>Subscription</dt>
        <dd>{yes(p.sub)}</dd>
        <dt>Area</dt>
        <dd>{p.area?.name ?? "—"}</dd>
        {p.file && (<><dt>Terraform</dt><dd><FileLink file={p.file} /></dd></>)}
      </dl>
      <section>
        <h4>API ({apis.length})</h4>
        <ul className={s.list}>
          {apis.map((a) => (
            <li key={a.id}>
              <button type="button" className={s.link} onClick={() => onSelect(`a:${a.id}`)}>{apiLabel(a)}</button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function DetailPanel({
  g,
  view,
  selected,
  onSelect,
  openNode,
}: {
  g: EaGraph;
  view: ApimView;
  selected: string;
  onSelect: (id: string | null) => void;
  openNode: (id: string) => void;
}) {
  const kind = selected.slice(0, 2);
  const id = selected.slice(2);
  const api = kind === "a:" ? view.apis.find((a) => a.id === id) : undefined;
  const title =
    kind === "a:" ? (api ? apiLabel(api) : id) : kind === "p:" ? (view.products[id]?.title ?? id) : (view.services[id]?.label ?? id);
  const label = kind === "a:" ? "API" : kind === "p:" ? "Prodotto APIM" : "Servizio a valle";
  return (
    <aside className={s.panel} aria-label={`Dettaglio ${label}`}>
      <div className={s.panelHead}>
        <div className={s.panelTitle}>
          <span className={s.muted}>{label}</span>
          <h3>{title}</h3>
        </div>
        <button type="button" className={s.close} aria-label="Chiudi" onClick={() => onSelect(null)}>
          <X aria-hidden="true" />
        </button>
      </div>
      <div className={s.panelBody}>
        {kind === "a:" && (api ? <ApiDetail g={g} view={view} api={api} openNode={openNode} onSelect={onSelect} /> : <p className={s.muted}>API non presente in questo ambiente.</p>)}
        {kind === "s:" && <ServiceDetail g={g} view={view} id={id} openNode={openNode} onSelect={onSelect} />}
        {kind === "p:" && <ProductDetail view={view} id={id} onSelect={onSelect} />}
      </div>
    </aside>
  );
}

/* ── Tab ───────────────────────────────────────────────────────── */

export function EaApim({
  g,
  selected,
  onSelect,
  openNode,
}: {
  g: EaGraph;
  selected: string | null;
  onSelect: (id: string | null) => void;
  openNode: (id: string) => void;
}) {
  const [env, setEnv] = useState<ApimEnv>("prod");
  const [mode, setMode] = useState<"graph" | "table">("graph");
  const [filters, setFilters] = useState<ApimFilters>(NO_APIM_FILTERS);
  const q = useEaApim(env);
  const sync = useTriggerEaApimSync();
  const view = q.data;

  const apis = useMemo(() => (view ? filterApis(view, filters) : []), [view, filters]);
  const cols = useMemo(() => (view ? buildColumns(view, apis, filters.kinds) : null), [view, apis, filters.kinds]);
  const fig = useMemo(() => (view ? figures(view) : null), [view]);
  const areas = useMemo(() => (view ? areasOf(view) : []), [view]);
  const kinds = useMemo(() => (view ? kindCounts(view) : []), [view]);

  const toggleKind = (k: ApimKind) =>
    setFilters((f) => {
      const next = new Set(f.kinds);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return { ...f, kinds: next };
    });

  const meta = view?.meta;
  const running = (k: "code" | "live") => meta?.runs[k]?.status === "running" || (sync.isPending && sync.variables === k);

  return (
    <div className={s.apim}>
      <p className={s.intro}>
        Come le richieste entrano dall&apos;APIM e arrivano ai servizi: prodotti, API e backend ricavati dal Terraform e dai values
        Helm dei repository, confrontati con la configurazione deployata. Si aggiorna da solo: il codice ogni settimana, il live ogni
        giorno.
      </p>
      <div className={s.toolbar}>
        <div className={s.seg} role="group" aria-label="Ambiente">
          {ENVS.map(([e, l]) => (
            <button key={e} type="button" className={cx(s.segBtn, env === e && s.segOn)} aria-pressed={env === e} onClick={() => setEnv(e)}>
              {l}
            </button>
          ))}
        </div>
        <div className={s.seg} role="group" aria-label="Vista">
          <button type="button" className={cx(s.segBtn, mode === "graph" && s.segOn)} aria-pressed={mode === "graph"} onClick={() => setMode("graph")}>
            Grafo
          </button>
          <button type="button" className={cx(s.segBtn, mode === "table" && s.segOn)} aria-pressed={mode === "table"} onClick={() => setMode("table")}>
            Tabella
          </button>
        </div>
        <input
          type="search"
          className={s.search}
          placeholder="Cerca API, path, prodotto, servizio, repo…"
          aria-label="Cerca nella mappa APIM"
          value={filters.q}
          onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
        />
        <select className={s.select} aria-label="Area" value={filters.area} onChange={(e) => setFilters((f) => ({ ...f, area: e.target.value }))}>
          <option value="">Tutte le aree</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        <select
          className={s.select}
          aria-label="Fonte"
          value={filters.src}
          onChange={(e) => setFilters((f) => ({ ...f, src: e.target.value as SourceFilter }))}
        >
          {SOURCES.filter(([v]) => view?.live.available || !["live", "onlylive", "onlycode", "diff"].includes(v)).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>

      {meta && (
        <div className={s.legend}>
          <span>
            Codice: {fmt(meta.code_updated_at)}
            {meta.code_commit ? ` · pagopa-infra ${meta.code_commit.slice(0, 7)}` : ""} · {meta.repos} repository
          </span>
          <button type="button" className={s.btn} disabled={running("code")} onClick={() => sync.mutate("code")}>
            {running("code") ? "Aggiornamento…" : "Aggiorna codice"}
          </button>
          {meta.live_enabled && (
            <>
              <span>Live: {fmt(meta.live_updated_at)}</span>
              <button type="button" className={s.btn} disabled={running("live")} onClick={() => sync.mutate("live")}>
                {running("live") ? "Aggiornamento…" : "Aggiorna live"}
              </button>
            </>
          )}
          {sync.isError && <span role="alert">Aggiornamento non avviato: {(sync.error as Error).message}</span>}
        </div>
      )}

      {q.isLoading && <div className={s.empty}>Caricamento della mappa APIM…</div>}
      {q.isError && <div className={s.empty} role="alert">Impossibile caricare la mappa APIM.</div>}

      {view && !meta?.code_updated_at && (
        <div className={s.empty}>
          La mappa APIM di questo ambiente non è ancora stata calcolata. Avvia &quot;Aggiorna codice&quot; o attendi l&apos;aggiornamento
          settimanale.
        </div>
      )}

      {view && meta?.code_updated_at && fig && cols && (
        <>
          {!view.live.available && (
            <div className={s.notice} role="note">
              {meta.live_enabled
                ? "La configurazione deployata di questo ambiente non è ancora stata letta: la mappa mostra solo il codice."
                : "Il confronto con la configurazione deployata non è attivo su questa istanza: la mappa mostra solo il codice."}
            </div>
          )}
          <div className={s.stats}>
            <div className={s.stat}><b>{fig.apis}</b><span>API</span></div>
            <div className={s.stat}><b>{fig.products}</b><span>prodotti</span></div>
            <div className={s.stat}><b>{fig.services}</b><span>servizi a valle</span></div>
            <div className={s.stat}><b>{fig.linked}</b><span>API collegate a componenti</span></div>
            {fig.liveShare !== null && <div className={s.stat}><b>{fig.liveShare}%</b><span>backend confermati dal live</span></div>}
            {view.live.available && <div className={cx(s.stat, s.statKey)}><b>{fig.withDiff}</b><span>API con differenze</span></div>}
          </div>
          <div className={s.chips} role="group" aria-label="Tipi di servizio">
            {kinds.map(([k, n]) => (
              <button key={k} type="button" className={s.chip} aria-pressed={filters.kinds.has(k)} onClick={() => toggleKind(k)}>
                <span className={s.dot} style={{ "--c": KIND_STYLE[k].color } as CSSProperties} aria-hidden="true" />
                {KIND_STYLE[k].label} <span className={s.muted}>{n}</span>
              </button>
            ))}
          </div>
          {apis.length === 0 ? (
            <div className={s.empty}>Nessuna API corrisponde ai filtri.</div>
          ) : mode === "graph" ? (
            <ApimGraph view={view} cols={cols} selected={selected} onSelect={onSelect} />
          ) : (
            <ApimTable view={view} apis={cols.apis} onSelect={onSelect} />
          )}
          <div className={s.legend}>
            <span>Bordo tratteggiato: solo nel live</span>
            <span>Quadratino giallo: codice e live non coincidono</span>
            <span>I valori sensibili (IP, identificativi) sono mascherati</span>
          </div>
          {selected && <DetailPanel g={g} view={view} selected={selected} onSelect={onSelect} openNode={openNode} />}
        </>
      )}
    </div>
  );
}
