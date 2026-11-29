import { formatPercent } from "@/lib/traceability";

/** Ring gauge of the MUST readiness: the figure is always written, the colour only reinforces it. */
export function ReadinessRing({ value, size = 72 }: { value: number | null; size?: number }) {
  const clamped = value == null ? null : Math.min(1, Math.max(0, value));
  const stroke = Math.max(6, Math.round(size / 9));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const tone =
    clamped == null ? "var(--text-dim)" : clamped >= 0.8 ? "var(--success)" : clamped >= 0.5 ? "var(--warning)" : "var(--danger)";
  const label = clamped == null ? "non disponibile" : formatPercent(clamped);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Prontezza MUST: ${label}`}
      >
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--border)" strokeWidth={stroke} />
        {clamped != null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={tone}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference * clamped} ${circumference}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      <span
        aria-hidden
        className="absolute inset-0 flex items-center justify-center font-mono font-semibold"
        style={{ fontSize: Math.round(size / 4.2) }}
      >
        {clamped == null ? "—" : formatPercent(clamped)}
      </span>
    </div>
  );
}
