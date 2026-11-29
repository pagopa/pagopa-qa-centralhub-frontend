import {
  COVERAGE_LABEL,
  RESULT_LABEL,
  coverageTone,
  formatPercent,
  resultTone,
  toneColors,
  type Tone,
} from "@/lib/traceability";
import type { TlTraceRequirement } from "@/types/test-lifecycle";

interface Node {
  title: string;
  text: string;
  detail?: string;
  tone: Tone | null; // null = nothing linked: dashed placeholder
}

const NODE_W = 150;
const NODE_H = 58;
const GAP = 28;

const cut = (text: string, max = 20) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function nodesOf(r: TlTraceRequirement): Node[] {
  const own = coverageTone(r.coverage);
  const features = [...new Set(r.scenarios.map((s) => s.feature_code))];
  const linked = (codes: string[], empty: string, tone: Tone): Pick<Node, "text" | "tone"> =>
    codes.length ? { text: codes.join(", "), tone } : { text: empty, tone: null };
  return [
    {
      title: "BRD",
      ...(r.kind === "brd"
        ? { text: r.code, tone: own }
        : linked(r.brd_codes, "Nessun BRD", "info")),
    },
    {
      title: "SRS",
      ...(r.kind === "srs" ? { text: r.code, tone: own } : linked(r.srs_codes, "Nessun SRS", "info")),
    },
    {
      title: "Feature",
      ...(features.length
        ? { text: features[0], detail: features.length > 1 ? `+${features.length - 1}` : undefined, tone: "info" as Tone }
        : { text: "Nessuna feature", tone: null }),
    },
    {
      title: "Scenari",
      ...(r.scenarios.length
        ? { text: `${r.scenarios.length} ${r.scenarios.length === 1 ? "scenario" : "scenari"}`, tone: own }
        : { text: "Nessuno scenario", tone: null }),
    },
    {
      title: "Esito",
      text: formatPercent(r.result.satisfaction),
      detail: RESULT_LABEL[r.result.state],
      tone: resultTone(r.result.state),
    },
  ];
}

/** The chain BRD → SRS → feature → scenarios → result of one requirement, drawn as an SVG. */
export function ChainGraph({ requirement }: { requirement: TlTraceRequirement }) {
  const nodes = nodesOf(requirement);
  const width = nodes.length * NODE_W + (nodes.length - 1) * GAP;
  const label = `Catena di ${requirement.code}: ${COVERAGE_LABEL[requirement.coverage]}, esito ${RESULT_LABEL[requirement.result.state]}`;
  return (
    <div className="overflow-x-auto">
      <svg width={width} height={NODE_H + 8} viewBox={`0 0 ${width} ${NODE_H + 8}`} role="img" aria-label={label}>
        {nodes.map((node, i) => {
          const x = i * (NODE_W + GAP);
          const colors = node.tone ? toneColors(node.tone) : null;
          return (
            <g key={node.title}>
              {i > 0 && (
                <line
                  x1={x - GAP}
                  y1={NODE_H / 2 + 4}
                  x2={x}
                  y2={NODE_H / 2 + 4}
                  stroke="var(--border)"
                  strokeWidth={2}
                  strokeDasharray={node.tone ? undefined : "4 3"}
                />
              )}
              <rect
                x={x}
                y={4}
                width={NODE_W}
                height={NODE_H}
                rx={8}
                fill={colors ? colors.bg : "transparent"}
                stroke={colors ? colors.color : "var(--border)"}
                strokeWidth={1.5}
                strokeDasharray={node.tone ? undefined : "5 4"}
              />
              <text x={x + 10} y={20} fontSize={10} fill="var(--text-muted)" fontFamily="var(--font-mono, monospace)">
                {node.title.toUpperCase()}
              </text>
              <text
                x={x + 10}
                y={39}
                fontSize={12}
                fontWeight={600}
                fill={colors ? colors.color : "var(--text-dim)"}
              >
                {cut(node.text)}
              </text>
              {node.detail && (
                <text x={x + 10} y={53} fontSize={10} fill="var(--text-muted)">
                  {node.detail}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
