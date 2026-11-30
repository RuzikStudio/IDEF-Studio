import {
  erdCardinalities,
  erdHeaderHeight,
  erdRowHeight,
  type ErdCardinality,
} from "./erd";
import type { Arrow, Block, Point } from "./model";

export function ErdTable({ table: n }: { table: Block }) {
  const nameClip = "erd-name-" + n.id;
  const typeClip = "erd-type-" + n.id;
  const divider = n.x + n.w * 0.55;
  return (
    <g
      data-erd-table={n.id}
      fontFamily="Arial, sans-serif"
      fill="#243044"
      pointerEvents="none"
    >
      <defs>
        <clipPath id={nameClip}>
          <rect x={n.x + 8} y={n.y} width={divider - n.x - 14} height={n.h} />
        </clipPath>
        <clipPath id={typeClip}>
          <rect
            x={divider}
            y={n.y}
            width={Math.max(0, n.x + n.w - divider - 40)}
            height={n.h}
          />
        </clipPath>
      </defs>
      <svg
        x={n.x + 10}
        y={n.y + 4}
        width={n.w - 20}
        height={erdHeaderHeight - 5}
        overflow="hidden"
      >
        <text x="0" y="20" fontSize="16" fontWeight="600">
          {n.name || "Без имени"}
          <title>{n.name}</title>
        </text>
      </svg>
      <line
        x1={n.x}
        x2={n.x + n.w}
        y1={n.y + erdHeaderHeight}
        y2={n.y + erdHeaderHeight}
        stroke="#334155"
      />
      {!n.columns?.length && (
        <text x={n.x + 12} y={n.y + 52} fontSize="12">
          Нет столбцов
        </text>
      )}
      {n.columns?.map((c, index) => {
        const row = n.y + erdHeaderHeight + (index + 1) * erdRowHeight;
        const keys = [c.primary && "PK", c.reference && "FK"]
          .filter(Boolean)
          .join("/");
        return (
          <g key={c.id} data-erd-column={c.id}>
            <line
              x1={n.x + 8}
              x2={n.x + n.w - 8}
              y1={row}
              y2={row}
              stroke="#d2d9e3"
            />
            <text
              x={n.x + 12}
              y={row - 7}
              clipPath={"url(#" + nameClip + ")"}
              fontSize="12"
            >
              {keys && <tspan fontWeight="700">{keys + "  "}</tspan>}
              {c.name || "Без имени"}
            </text>
            <text
              x={divider}
              y={row - 7}
              clipPath={"url(#" + typeClip + ")"}
              fontSize="12"
            >
              {c.dataType}
            </text>
            {c.nullable && (
              <text
                x={n.x + n.w - 9}
                y={row - 7}
                fontSize="11"
                textAnchor="end"
                fill="#475569"
              >
                NULL
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export const erdEndTextSize = 17;

function endPosition(
  at: Point,
  next: Point,
  share: boolean,
): Point | undefined {
  const dx = next.x - at.x,
    dy = next.y - at.y;
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const offset = Math.min(17, length * (share ? 0.33 : 0.75));
  const vertical = Math.abs(dy) > Math.abs(dx);
  return {
    x: at.x + (dx / length) * offset + (vertical ? 11 : 0),
    y: at.y + (dy / length) * offset - (vertical ? 0 : 10),
  };
}

export function erdEndPositions(points: Point[]) {
  if (points.length < 2) return [];
  return [
    endPosition(points[0], points[1], points.length === 2),
    endPosition(points.at(-1)!, points.at(-2)!, points.length === 2),
  ];
}

function EndMark({
  point,
  value,
  ink,
  end,
}: {
  point: Point | undefined;
  value: ErdCardinality;
  ink: string;
  end: string;
}) {
  if (!point) return null;
  const many = value === "many" || value === "oneOrMore";
  return (
    <text
      data-erd-end={end}
      data-cardinality={value}
      aria-label={erdCardinalities[value]}
      x={point.x}
      y={point.y}
      fontFamily="Arial, sans-serif"
      fontSize={erdEndTextSize}
      fontWeight="700"
      textAnchor="middle"
      dominantBaseline="central"
      pointerEvents="none"
      fill={ink}
      stroke="white"
      strokeWidth="3"
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {many ? "∞" : "1"}
    </text>
  );
}

export function ErdEnds({
  points,
  arrow,
  ink,
}: {
  points: Point[];
  arrow: Arrow;
  ink: string;
}) {
  if (points.length < 2 || !arrow.sourceCardinality || !arrow.targetCardinality)
    return null;
  const [start, end] = erdEndPositions(points);
  return (
    <>
      <EndMark
        end="source"
        point={start}
        ink={ink}
        value={arrow.sourceCardinality}
      />
      <EndMark
        end="target"
        point={end}
        ink={ink}
        value={arrow.targetCardinality}
      />
    </>
  );
}
