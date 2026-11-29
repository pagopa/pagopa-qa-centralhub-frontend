import { TEST_TYPES, TEST_TYPE_LABEL } from "@/lib/traceability";

/** How many requirements each kind of test covers; a type with none is shown muted. */
export function TestTypeChips({ counts }: { counts: Record<string, number> }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {TEST_TYPES.map((type) => {
        const n = counts[type] ?? 0;
        return (
          <span
            key={type}
            className="font-mono rounded-full whitespace-nowrap"
            style={{
              fontSize: 11,
              padding: "2px 8px",
              color: n > 0 ? "var(--accent)" : "var(--text-dim)",
              background: n > 0 ? "var(--accent-soft)" : "var(--neutral-soft)",
            }}
          >
            {`${TEST_TYPE_LABEL[type]} ${n}`}
          </span>
        );
      })}
    </div>
  );
}
