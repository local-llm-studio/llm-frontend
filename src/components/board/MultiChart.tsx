import { Maximize2, Minimize2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { type XY, smooth } from "@/lib/board";

export interface ChartSeries {
  key: string;
  name: string;
  /** a CSS colour, e.g. var(--run-1) */
  color: string;
  points: XY[];
  /** drawn dashed: the validation line next to the training line of the same run */
  dashed?: boolean;
}

const PAD = { top: 10, right: 14, bottom: 24, left: 52 };

/** Rounded ticks from below the lowest value to above the highest (4-6 ticks). */
export function niceTicks(min: number, max: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const start = Math.floor(min / step) * step;
  const ticks = [];
  for (let v = start; v < max + step * 0.999; v += step) ticks.push(Number(v.toPrecision(6)));
  return ticks;
}

function useWidth<T extends HTMLElement>() {
  const [width, setWidth] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return; // jsdom
    observer.current = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.current.observe(el);
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);
  return [ref, width] as const;
}

/** One metric for several runs: each run's measured line faint, its smoothed line on top; the
 * pointer shows every run's value at the closest point; it can fill the screen. */
export function MultiChart({
  title,
  series,
  smoothing = 0,
  xLabel,
  format,
  height = 200,
}: {
  title: string;
  series: ChartSeries[];
  smoothing?: number;
  xLabel: (x: number) => string;
  format: (y: number) => string;
  height?: number;
}) {
  const { t } = useTranslation();
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [big, setBig] = useState(false);
  const shown = series.filter((s) => s.points.length > 0);

  useEffect(() => {
    if (!big) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setBig(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [big]);

  const h = big ? Math.max(320, Math.round(window.innerHeight * 0.7)) : height;
  const width = Math.max(measured, 240);
  const all = shown.flatMap((s) => s.points);
  const smoothed = shown.map((s) => ({ ...s, line: smooth(s.points, smoothing) }));
  const xs = all.map((p) => p.x);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const ticks = niceTicks(Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y)));
  const yMin = ticks[0];
  const yMax = ticks[ticks.length - 1];
  const plotW = width - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  const x = (v: number) => PAD.left + (xMax > xMin ? (v - xMin) / (xMax - xMin) : 0.5) * plotW;
  const y = (v: number) => PAD.top + plotH - ((v - yMin) / (yMax - yMin || 1)) * plotH;
  const path = (pts: XY[]) => pts.map((p, i) => `${i ? "L" : "M"}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join("");

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setHoverX(xMin + ((e.clientX - box.left - PAD.left) / plotW) * (xMax - xMin));
  };
  // each run's smoothed point closest to the pointer
  const near =
    hoverX == null
      ? []
      : smoothed.flatMap((s) => {
          let best: XY | null = null;
          for (const p of s.line) if (!best || Math.abs(p.x - hoverX) < Math.abs(best.x - hoverX)) best = p;
          return best ? [{ s, p: best }] : [];
        });
  const tipX = near.length ? near[0].p.x : null;

  const chart = (
    // minmax(0,1fr) and overflow-hidden: the chart follows the card's width and never widens it
    // (else a chart drawn wider once, e.g. before a scroll bar appeared, would keep the card wide)
    <figure className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 rounded-lg border border-line bg-panel p-2.5" aria-label={title}>
      <figcaption className="flex items-center gap-2">
        <span className="flex-1 font-semibold wrap-anywhere">{title}</span>
        <button
          type="button"
          className="grid size-7 place-items-center rounded text-mute hover:bg-acc-soft"
          aria-label={t(big ? "board.shrink" : "board.enlarge")}
          title={t(big ? "board.shrink" : "board.enlarge")}
          onClick={() => setBig(!big)}
        >
          {big ? <Minimize2 aria-hidden className="size-4" /> : <Maximize2 aria-hidden className="size-4" />}
        </button>
      </figcaption>
      {shown.length === 0 ? (
        <p className="text-mute wrap-anywhere">{t("board.noData")}</p>
      ) : (
        <div ref={ref} className="relative min-w-0 overflow-hidden">
          <svg width={width} height={h} role="img" aria-label={title} className="block touch-none" onPointerMove={onMove} onPointerLeave={() => setHoverX(null)}>
            {ticks.map((v) => (
              <g key={v}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
                <text x={PAD.left - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--mute)">
                  {format(v)}
                </text>
              </g>
            ))}
            <text x={PAD.left} y={h - 6} fontSize={11} fill="var(--mute)">
              {xLabel(xMin)}
            </text>
            <text x={width - PAD.right} y={h - 6} textAnchor="end" fontSize={11} fill="var(--mute)">
              {xLabel(xMax)}
            </text>
            {smoothed.map((s) => (
              <g key={s.key}>
                {smoothing > 0 && s.points.length > 1 && <path d={path(s.points)} fill="none" stroke={s.color} strokeOpacity={0.25} strokeWidth={1.5} />}
                {s.line.length > 1 ? (
                  <path d={path(s.line)} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? "6 4" : undefined} strokeLinejoin="round" strokeLinecap="round" />
                ) : (
                  <circle cx={x(s.line[0].x)} cy={y(s.line[0].y)} r={4} fill={s.color} />
                )}
              </g>
            ))}
            {tipX != null && (
              <g pointerEvents="none">
                <line x1={x(tipX)} x2={x(tipX)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--mute)" strokeWidth={1} />
                {near.map(({ s, p }) => (
                  <circle key={s.key} cx={x(p.x)} cy={y(p.y)} r={4} fill={s.color} stroke="var(--panel)" strokeWidth={2} />
                ))}
              </g>
            )}
          </svg>
          {tipX != null && (
            <div
              className="pointer-events-none absolute top-1 grid max-w-[70%] gap-0.5 rounded-md border border-line bg-panel px-2 py-1 text-xs shadow-sm"
              style={x(tipX) > width / 2 ? { right: width - x(tipX) + 8 } : { left: x(tipX) + 8 }}
            >
              <span className="font-semibold">{xLabel(tipX)}</span>
              {near.map(({ s, p }) => (
                <span key={s.key} className="flex items-center gap-1.5 wrap-anywhere">
                  <span aria-hidden className="inline-block h-0.5 w-3 shrink-0 rounded" style={{ background: s.color }} />
                  {s.name}: {format(p.y)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      {shown.length > 1 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-mute">
          {shown.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5 wrap-anywhere">
              <span aria-hidden className="inline-block h-0.5 w-3 rounded" style={{ background: s.color }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );

  if (!big) return chart;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-label={title}>
      <div className="w-full max-w-[1400px]">{chart}</div>
    </div>
  );
}
