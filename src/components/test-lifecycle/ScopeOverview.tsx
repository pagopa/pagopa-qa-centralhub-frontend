"use client";

import { useMemo, useRef, useState } from "react";
import { Check, GripVertical, Pencil, Trash2 } from "lucide-react";
import { ROW_ICON_CLASS } from "@/components/ui/formStyles";
import { usePermissions } from "@/hooks/usePermissions";
import { useReorderTlScopes, useTlScopes } from "@/hooks/useTestLifecycle";
import { FEATURE_STATUS_COLOR, FEATURE_STATUS_LABEL, apiErrorMessage, formatRate } from "@/lib/test-lifecycle";
import type { TlFeatureStatus, TlScope } from "@/types/test-lifecycle";

const STATUSES = (Object.keys(FEATURE_STATUS_LABEL) as TlFeatureStatus[]).filter((s) => s !== "running");
const NO_AREA = "Senza area";
const NOT_DELETABLE_HINT = "Ambito con feature pubblicate o PR aperte: non eliminabile";

/** Marker colour of the served areas (any other area is grey). */
const AREA_TONE: Record<string, string> = { core: "violet", touchpoint: "teal" };
const areaTone = (key: string) => AREA_TONE[key] ?? "gray";

/** Colour of the NRT pass rate: green from 90%, amber from 70%, red below. */
export function nrtTone(rate: number): { color: string; bg: string } {
  if (rate >= 0.9) return { color: "var(--success)", bg: "var(--success-soft)" };
  if (rate >= 0.7) return { color: "var(--warning-ink)", bg: "var(--warning-soft)" };
  return { color: "var(--danger)", bg: "var(--danger-soft)" };
}

type Group = { key: string; label: string; items: TlScope[] };

/** `ids` with `id` moved to the place of `target`. */
function moveTo(ids: string[], id: string, target: string): string[] {
  const from = ids.indexOf(id);
  const to = ids.indexOf(target);
  if (from < 0 || to < 0 || from === to) return ids;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

const sameOrder = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

export function ScopeOverview({
  selectedScopeId,
  onSelect,
  onEditScope,
  onDeleteScope,
}: {
  selectedScopeId?: string;
  onSelect?: (scopeId: string | undefined) => void;
  onEditScope?: (scope: TlScope) => void;
  onDeleteScope?: (scope: TlScope) => void;
}) {
  const { data: scopes, isLoading, isError } = useTlScopes();
  const { can } = usePermissions();
  const reorder = useReorderTlScopes();
  const canManage = can("manage:tl_scopes") && !!(onEditScope || onDeleteScope);
  const canReorder = can("manage:tl_scopes");
  // the card being dragged and the order of its area while dragging (shown live)
  const drag = useRef<{ id: string; area: string } | null>(null);
  const [preview, setPreview] = useState<{ area: string; id: string; ids: string[] } | null>(null);
  const [reorderError, setReorderError] = useState<string | null>(null);

  const groups = useMemo<Group[]>(() => {
    // areas that differ only by case or surrounding spaces are the same group (first label wins)
    const byArea = new Map<string, Group>();
    for (const s of scopes ?? []) {
      const label = s.area?.trim() || NO_AREA;
      const key = label.toLowerCase();
      const group = byArea.get(key) ?? { key, label, items: [] };
      group.items.push(s);
      byArea.set(key, group);
    }
    for (const g of byArea.values()) {
      // stable: scopes without a position keep the order they came in, after the others
      g.items.sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity));
    }
    return [...byArea.values()].sort((a, b) =>
      a.label === NO_AREA ? 1 : b.label === NO_AREA ? -1 : a.label.localeCompare(b.label),
    );
  }, [scopes]);

  const save = (group: Group, ids: string[]) => {
    if (sameOrder(ids, group.items.map((s) => s.id))) return;
    setReorderError(null);
    reorder.mutate(ids, {
      onError: (err) => setReorderError(apiErrorMessage(err) ?? "Ordine degli ambiti non salvato."),
    });
  };

  const endDrag = () => {
    drag.current = null;
    setPreview(null);
  };

  if (isError) {
    return <p role="alert" className="text-danger text-[13px]">Impossibile caricare gli ambiti.</p>;
  }
  if (isLoading) return <p className="text-text-muted text-[13px]">Caricamento…</p>;
  if (groups.length === 0) {
    return <p className="text-text-muted text-[13px]">Nessun ambito definito</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      {reorderError && <p role="alert" className="text-danger text-[13px]">{reorderError}</p>}
      {groups.map((group) => {
        const tone = areaTone(group.key);
        const byId = new Map(group.items.map((s) => [s.id, s]));
        const ids = preview?.area === group.key ? preview.ids : group.items.map((s) => s.id);
        const items = ids.map((id) => byId.get(id)).filter((s): s is TlScope => !!s);
        const features = group.items.reduce((sum, s) => sum + s.feature_count, 0);
        return (
          <section key={group.key} className="flex flex-col gap-2" aria-label={`Area ${group.label}`}>
            <div className="flex items-baseline gap-2">
              <span aria-hidden className="inline-block size-2 rounded-full self-center" style={{ background: `var(--area-${tone})` }} />
              <h2 className="text-[11px] font-mono uppercase font-medium text-text-muted" style={{ letterSpacing: ".08em" }}>
                {group.label}
              </h2>
              <span className="font-mono text-[11px] text-text-muted">
                {group.items.length} {group.items.length === 1 ? "ambito" : "ambiti"} · {features} feature
              </span>
            </div>
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
              {items.map((s, index) => {
                const selected = s.id === selectedScopeId;
                const dragging = preview?.area === group.key && preview.id === s.id;
                const rate = s.nrt_pass_rate;
                const shown = STATUSES.filter((st) => (s.status_counts[st] ?? 0) > 0);
                const moveBy = (delta: number) => {
                  const target = ids[index + delta];
                  if (target) save(group, moveTo(ids, s.id, target));
                };
                return (
                  <div
                    key={s.id}
                    className={`relative group transition-opacity ${dragging ? "opacity-40" : ""}`}
                    onDragOver={(e) => {
                      const d = drag.current;
                      if (!d || d.area !== group.key) return; // only within the same area
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (d.id !== s.id) setPreview({ ...d, ids: moveTo(ids, d.id, s.id) });
                    }}
                    onDrop={(e) => {
                      const d = drag.current;
                      if (!d || d.area !== group.key) return;
                      e.preventDefault();
                      save(group, ids);
                      endDrag();
                    }}
                  >
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onSelect?.(selected ? undefined : s.id)}
                      className={`w-full h-full text-left rounded-[var(--radius)] border border-l-[3px] p-3 flex flex-col gap-2 shadow-sm transition-[box-shadow,transform,background-color] hover:shadow-md hover:-translate-y-px ${
                        selected ? "border-accent bg-accent-soft ring-1 ring-accent" : "border-border bg-surface hover:bg-subtle"
                      }`}
                      style={{ borderLeftColor: `var(--area-${tone})` }}
                    >
                      <div className={`flex items-baseline justify-between gap-2 ${canManage || canReorder ? "pr-20" : ""}`}>
                        <span className="flex items-center gap-1.5 min-w-0">
                          {selected && (
                            <span
                              aria-hidden
                              className="inline-flex shrink-0 items-center justify-center size-4 rounded-full bg-accent text-[var(--accent-fg)] self-center"
                            >
                              <Check size={11} strokeWidth={3} />
                            </span>
                          )}
                          <span className="font-semibold text-[13px] truncate">{s.name}</span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] text-text-dim">{s.code}</span>
                        <span className="font-mono text-[12px] text-text-muted">{s.feature_count} feature</span>
                      </div>
                      <div
                        className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--neutral-soft)]"
                        role="img"
                        aria-label={
                          s.feature_count
                            ? `Avanzamento: ${shown.map((st) => `${FEATURE_STATUS_LABEL[st]} ${s.status_counts[st]}`).join(", ")}`
                            : "Nessuna feature"
                        }
                      >
                        {shown.map((st) => (
                          <span
                            key={st}
                            className="h-full"
                            style={{
                              width: `${(100 * (s.status_counts[st] ?? 0)) / Math.max(s.feature_count, 1)}%`,
                              background: FEATURE_STATUS_COLOR[st].color,
                            }}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {shown.map((st) => (
                          <span
                            key={st}
                            className="font-mono rounded-full whitespace-nowrap"
                            style={{
                              fontSize: 11,
                              padding: "2px 8px",
                              color: FEATURE_STATUS_COLOR[st].color,
                              background: FEATURE_STATUS_COLOR[st].bg,
                            }}
                          >
                            {FEATURE_STATUS_LABEL[st]} {s.status_counts[st]}
                          </span>
                        ))}
                        {(s.running_count ?? 0) > 0 && (
                          <span
                            className="font-mono rounded-full whitespace-nowrap"
                            style={{
                              fontSize: 11,
                              padding: "2px 8px",
                              color: FEATURE_STATUS_COLOR.running.color,
                              background: FEATURE_STATUS_COLOR.running.bg,
                            }}
                          >
                            {FEATURE_STATUS_LABEL.running} {s.running_count}
                          </span>
                        )}
                        {rate != null && (
                          <span
                            className="ml-auto font-mono font-medium rounded-full whitespace-nowrap"
                            title="Pass rate NRT sulle ultime run degli scenari"
                            style={{ fontSize: 11, padding: "2px 8px", ...nrtTone(rate) }}
                          >
                            NRT {formatRate(rate)}
                          </span>
                        )}
                      </div>
                    </button>
                    {(canManage || canReorder) && (
                      <div className="absolute top-2 right-2 flex items-center gap-0.5">
                        {canReorder && items.length > 1 && (
                          <button
                            type="button"
                            draggable
                            aria-label={`Sposta ambito ${s.code}`}
                            title="Trascina per riordinare (o usa le frecce)"
                            className={`${ROW_ICON_CLASS} cursor-grab active:cursor-grabbing`}
                            onDragStart={(e) => {
                              drag.current = { id: s.id, area: group.key };
                              e.dataTransfer.setData("text/plain", s.id);
                              e.dataTransfer.effectAllowed = "move";
                              setPreview({ area: group.key, id: s.id, ids });
                            }}
                            onDragEnd={endDrag}
                            onKeyDown={(e) => {
                              if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                                e.preventDefault();
                                moveBy(-1);
                              } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                                e.preventDefault();
                                moveBy(1);
                              }
                            }}
                          >
                            <GripVertical size={16} aria-hidden />
                          </button>
                        )}
                        {canManage && onEditScope && (
                          <button
                            type="button"
                            aria-label={`Modifica ambito ${s.code}`}
                            title="Modifica"
                            className={ROW_ICON_CLASS}
                            onClick={() => onEditScope(s)}
                          >
                            <Pencil size={16} aria-hidden />
                          </button>
                        )}
                        {canManage && onDeleteScope && (
                          <button
                            type="button"
                            aria-label={`Elimina ambito ${s.code}`}
                            title={s.deletable ? "Elimina" : NOT_DELETABLE_HINT}
                            disabled={!s.deletable}
                            className={`${ROW_ICON_CLASS} hover:!text-danger disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:!text-text-muted`}
                            onClick={() => onDeleteScope(s)}
                          >
                            <Trash2 size={16} aria-hidden />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
