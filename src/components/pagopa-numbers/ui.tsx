"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { PBTN_NEUTRAL_LABELS, PBTN_REST_LABELS } from "@/config/pagopa-numbers";
import { fmtNumber } from "@/lib/pagopa-numbers";
import s from "./pbtn.module.css";

/** Building blocks of "pagoPA in numeri", ported from the reference mockup. */

export const SERIES = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s-prev)"];
export const NEUTRAL = "var(--s5)";

/** Series colour of the i-th category; unclassified ones ("Non valorizzato", "Altro") are grey. */
export function categoryColor(label: string, i: number): string {
  if (PBTN_NEUTRAL_LABELS.test(label.trim())) return NEUTRAL;
  if (PBTN_REST_LABELS.test(label.trim())) return "var(--s-prev)";
  return SERIES[i % 4];
}

export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className={s.pageH}>
      <div className={s.eyebrow}>{eyebrow}</div>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}

/**
 * A band of a section: what is "Situazione ad oggi" (the period filter does not apply) is kept
 * apart from what is "Nel periodo", whose band carries the period picker.
 */
export function Band({
  id,
  title,
  sub,
  right,
  children,
}: {
  id: string;
  title: string;
  sub?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={s.band} aria-labelledby={id}>
      <div className={s.bandH}>
        <h2 id={id}>{title}</h2>
        {sub && <span className={s.bandSub}>{sub}</span>}
        {right && <div className={s.right}>{right}</div>}
      </div>
      {children}
    </section>
  );
}

/** Band of the figures the period filter does not touch (snapshots, fixed windows). */
export function TodayBand({ asOf, children }: { asOf: string; children: ReactNode }) {
  return (
    <Band id={useId()} title="Situazione ad oggi" sub={`${asOf} · non dipende dal periodo scelto`}>
      {children}
    </Band>
  );
}

/** Band of the figures of the selected period, with the period picker in its header. */
export function PeriodBand({ picker, periodLabel, children }: { picker: ReactNode; periodLabel: string; children: ReactNode }) {
  return (
    <Band id={useId()} title="Nel periodo" sub={periodLabel} right={picker}>
      {children}
    </Band>
  );
}

export function Card({
  id,
  title,
  sub,
  right,
  src,
  children,
}: {
  id?: string;
  title: string;
  sub?: string;
  right?: ReactNode;
  src?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={s.card}>
      <div className={s.cardH}>
        <h2>{title}</h2>
        {sub && <span className={s.sub}>{sub}</span>}
        {right && <div className={s.right}>{right}</div>}
      </div>
      {children}
      {src && <div className={s.src}>Fonte: {src}</div>}
    </section>
  );
}

export function KpiCard({
  id,
  label,
  value,
  foot,
  spark,
  pending,
  onClick,
}: {
  id?: string;
  label: string;
  value: ReactNode;
  foot?: ReactNode;
  spark?: ReactNode;
  /** No data yet: the value is shown dimmed. */
  pending?: boolean;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className={s.label}>{label}</span>
      <span className={s.val}>{value}</span>
      <span className={s.foot}>
        {foot}
        {spark}
      </span>
    </>
  );
  const className = cx(s.card, s.kpi, onClick && s.clickable, pending && s.kpiPending);
  return onClick ? (
    <button type="button" id={id} className={className} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div id={id} className={className}>
      {body}
    </div>
  );
}

export function Delta({ value, inverse = false, suffix = "% a/a", digits = 1 }: { value: number; inverse?: boolean; suffix?: string; digits?: number }) {
  const good = inverse ? value < 0 : value > 0;
  const cls = Math.abs(value) < 0.05 ? s.flat : good ? s.up : s.down;
  return (
    <span className={cx(s.delta, cls)}>
      {value > 0 ? "+" : ""}
      {fmtNumber(value, digits)}
      {suffix}
    </span>
  );
}

export function Legend({ items }: { items: { label: string; color: string; line?: boolean; dash?: boolean }[] }) {
  return (
    <div className={s.legend}>
      {items.map((item) => (
        <span key={item.label}>
          <i className={item.line ? s.line : undefined} style={{ background: item.color, opacity: item.dash ? 0.8 : undefined }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function Src({ children }: { children: ReactNode }) {
  return <div className={s.src}>Fonte: {children}</div>;
}

export function Pill({ tone, children }: { tone: "good" | "warn" | "bad" | "neutral" | "accent"; children: ReactNode }) {
  return <span className={cx(s.pill, s[tone])}>{children}</span>;
}

/** Placeholder of a card whose query is not produced by the job yet. */
export function Pending({ queries, height = 160, text }: { queries?: string[]; height?: number; text?: string }) {
  return (
    <div className={s.pending} style={{ minHeight: height }}>
      <span>{text ?? "In attesa dei dati dal job giornaliero"}</span>
      {queries && queries.length > 0 && <code>{queries.join(", ")}</code>}
    </div>
  );
}

function useWidth<T extends HTMLElement>(fallback = 640) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w > 0) setWidth(w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, Math.max(width, 280)] as const;
}

function niceMax(value: number): number {
  if (!(value > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(value));
  // maxima that split into 4 round ticks
  const steps = [1, 1.2, 1.6, 2, 2.4, 4, 6, 8, 10];
  return (steps.find((x) => x >= value / p - 1e-9) ?? 10) * p;
}

export function Sparkline({ values, color, w = 86, h = 28 }: { values: number[]; color: string; w?: number; h?: number }) {
  if (values.length < 2) return null;
  const mn = Math.min(...values);
  const mx = Math.max(...values);
  const r = mx - mn || 1;
  const pts = values.map((v, i) => [(i * (w - 4)) / (values.length - 1) + 2, h - 3 - ((v - mn) / r) * (h - 8)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg className={s.spark} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={`${d} L${w - 2} ${h} L2 ${h}Z`} fill={color} opacity={0.1} />
      <path d={d} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={2.6} fill={color} />
    </svg>
  );
}

export interface ChartSeries {
  name: string;
  color: string;
  values: number[];
  dash?: boolean;
  area?: boolean;
}

/** Lines sharing one unit (e.g. current vs previous year). */
export function LineChart({
  labels,
  series,
  fmtV,
  yfmt,
  h = 240,
  label,
}: {
  labels: string[];
  series: ChartSeries[];
  fmtV: (v: number) => string;
  yfmt?: (v: number) => string;
  h?: number;
  label: string;
}) {
  const [ref, W] = useWidth<HTMLDivElement>();
  if (labels.length < 2) return <div ref={ref} />;
  const L = 52, R = 14, T = 12, B = 26;
  const mx = niceMax(Math.max(...series.flatMap((x) => x.values)) * 1.05);
  const x = (i: number) => L + (i * (W - L - R)) / (labels.length - 1);
  const y = (v: number) => T + (1 - v / mx) * (h - T - B);
  const step = W < 520 ? 3 : W < 760 ? 2 : 1;
  return (
    <div ref={ref} className={s.chart}>
      <svg viewBox={`0 0 ${W} ${h}`} height={h} role="img" aria-label={label}>
        {[0, 1, 2, 3, 4].map((k) => {
          const v = (mx * k) / 4;
          return (
            <g key={k}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--pn-grid)" />
              <text x={L - 8} y={y(v) + 4} textAnchor="end">{(yfmt ?? fmtV)(v)}</text>
            </g>
          );
        })}
        {labels.map((lb, i) =>
          i % step === 0 || i === labels.length - 1 ? (
            <text key={lb + i} x={x(i)} y={h - 6} textAnchor="middle">{lb}</text>
          ) : null,
        )}
        {series.map((sr) => {
          const d = sr.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
          const li = sr.values.length - 1;
          return (
            <g key={sr.name}>
              {sr.area && <path d={`${d} L${x(li)} ${y(0)} L${x(0)} ${y(0)}Z`} fill={sr.color} opacity={0.08} />}
              <path d={d} fill="none" stroke={sr.color} strokeWidth={2} strokeDasharray={sr.dash ? "4 4" : undefined} strokeLinejoin="round" strokeLinecap="round" />
              {!sr.dash && <circle cx={x(li)} cy={y(sr.values[li])} r={4} fill={sr.color} stroke="var(--surface)" strokeWidth={2} />}
            </g>
          );
        })}
        {labels.map((lb, i) => (
          <rect key={`hit-${lb}-${i}`} x={x(i) - (W - L - R) / (labels.length - 1) / 2} y={T} width={(W - L - R) / (labels.length - 1)} height={h - T - B} fill="transparent">
            <title>{`${lb}\n${series.map((sr) => `${sr.name}: ${fmtV(sr.values[i])}`).join("\n")}`}</title>
          </rect>
        ))}
      </svg>
    </div>
  );
}

/** Stacked vertical bars (same unit). */
export function StackChart({
  labels,
  series,
  fmtV,
  yfmt,
  h = 240,
  label,
}: {
  labels: string[];
  series: ChartSeries[];
  fmtV: (v: number) => string;
  yfmt?: (v: number) => string;
  h?: number;
  label: string;
}) {
  const [ref, W] = useWidth<HTMLDivElement>();
  if (labels.length === 0) return <div ref={ref} />;
  const L = 52, R = 8, T = 12, B = 26;
  const tot = labels.map((_, i) => series.reduce((a, sr) => a + (sr.values[i] ?? 0), 0));
  const mx = niceMax(Math.max(...tot) * 1.05);
  const y = (v: number) => T + (1 - v / mx) * (h - T - B);
  const bw = (W - L - R) / labels.length;
  const w = Math.max(6, bw * 0.62);
  const step = labels.length <= 8 ? 1 : W < 520 ? 3 : W < 760 ? 2 : 1;
  return (
    <div ref={ref} className={s.chart}>
      <svg viewBox={`0 0 ${W} ${h}`} height={h} role="img" aria-label={label}>
        {[0, 1, 2, 3, 4].map((k) => {
          const v = (mx * k) / 4;
          return (
            <g key={k}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--pn-grid)" />
              <text x={L - 8} y={y(v) + 4} textAnchor="end">{(yfmt ?? fmtV)(v)}</text>
            </g>
          );
        })}
        {labels.map((lb, i) => {
          const cx0 = L + bw * i + bw / 2;
          let acc = 0;
          return (
            <g key={lb + i}>
              {series.map((sr, si) => {
                const v = sr.values[i] ?? 0;
                const y0 = y(acc);
                const y1 = y(acc + v);
                acc += v;
                const hgt = Math.max(0, y0 - y1 - (si > 0 ? 2 : 0));
                const top = si === series.length - 1;
                return top ? (
                  <path key={sr.name} d={`M${cx0 - w / 2} ${y1 + hgt} V${y1 + 4} q0 -4 4 -4 H${cx0 + w / 2 - 4} q4 0 4 4 V${y1 + hgt}Z`} fill={sr.color} />
                ) : (
                  <rect key={sr.name} x={cx0 - w / 2} y={y1} width={w} height={hgt} fill={sr.color} />
                );
              })}
              <rect x={L + bw * i} y={T} width={bw} height={h - T - B} fill="transparent">
                <title>{`${lb}\n${series.map((sr) => `${sr.name}: ${fmtV(sr.values[i] ?? 0)}`).join("\n")}\nTotale: ${fmtV(tot[i])}`}</title>
              </rect>
              {(i % step === 0 || i === labels.length - 1) && (
                <text x={cx0} y={h - 6} textAnchor="middle">{lb}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function HBars({
  items,
  fmtV,
  color = "var(--s1)",
  onSelect,
}: {
  items: { label: string; value: number; sub?: string; hint?: string }[];
  fmtV: (v: number) => string;
  color?: string;
  /** Makes each bar a button (e.g. to open the entity detail); receives the bar index. */
  onSelect?: (index: number) => void;
}) {
  const mx = Math.max(...items.map((d) => d.value), 0) || 1;
  return (
    <div className={s.hbars}>
      {items.map((d, i) => {
        const Tag = onSelect ? "button" : "div";
        return (
        <Tag
          key={`${d.label}-${i}`}
          type={onSelect ? "button" : undefined}
          onClick={onSelect ? () => onSelect(i) : undefined}
          className={s.hbar}
          title={d.hint ?? `${d.label}: ${fmtV(d.value)}`}
        >
          <span className={s.rk}>{String(i + 1).padStart(2, "0")}</span>
          <span className={s.nm}>
            {d.label}
            {d.sub && <small>{d.sub}</small>}
          </span>
          <span className={s.track}>
            <span className={s.fill} style={{ width: `${((d.value / mx) * 100).toFixed(1)}%`, background: color }} />
          </span>
          <span className={s.v}>{fmtV(d.value)}</span>
        </Tag>
        );
      })}
    </div>
  );
}

/** Side panel with the detail of one entity; closes on Esc, on the backdrop and on ✕. */
export function Drawer({
  eyebrow,
  title,
  sub,
  onClose,
  children,
}: {
  eyebrow?: string;
  title: string;
  sub?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <>
      <div className={s.scrim} onClick={onClose} aria-hidden="true" />
      <aside className={s.drawer} role="dialog" aria-modal="true" aria-label={title}>
        <div className={s.drawerH}>
          <div>
            {eyebrow && <div className={s.eyebrow}>{eyebrow}</div>}
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button ref={close} type="button" className={s.xbtn} onClick={onClose} aria-label="Chiudi">
            ✕
          </button>
        </div>
        {children}
      </aside>
    </>
  );
}

/** 100% bar; `share` is 0..1. */
export function Stack100({ parts }: { parts: { label: string; share: number; color: string; hint?: string }[] }) {
  return (
    <div className={s.stack100}>
      {parts.map((p) => (
        <div key={p.label} style={{ width: `${(p.share * 100).toFixed(2)}%`, background: p.color }} title={p.hint ?? `${p.label}: ${fmtNumber(p.share * 100, 1)}%`} />
      ))}
    </div>
  );
}

export { s as pn };
