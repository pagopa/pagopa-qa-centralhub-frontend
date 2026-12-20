import type { ReactNode } from "react";

/** Accent chip for a scope linked to a traceability object; `children` can add a remove button. */
export function ScopeBadge({ label, title, children }: { label: string; title?: string; children?: ReactNode }) {
  return (
    <span
      title={title}
      className={`inline-flex max-w-full items-center gap-1 rounded-full border py-[2px] text-[12px] font-medium ${children ? "pl-3 pr-1" : "px-3"}`}
      style={{ color: "var(--accent)", background: "var(--accent-soft)", borderColor: "var(--accent)" }}
    >
      <span className="truncate">{label}</span>
      {children}
    </span>
  );
}
