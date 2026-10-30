import { ImageDown, Maximize2, Minimize2, ZoomOut } from "lucide-react";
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

/** A marked point: e.g. the checkpoint a run's model came from. */
export interface ChartMark {
  x: number;
  y: number;
  color: string;
  label: string;
}

/** Ticks of a log scale: the powers of ten (and 2 and 5 times them when few) around the values. */
function logTicks(min: number, max: number): number[] {
  const lo = Math.floor(Math.log10(min));
  const hi = Math.ceil(Math.log10(max));
  const ticks: number[] = [];
  for (let e = lo; e <= hi; e++) for (const m of hi - lo <= 2 ? [1, 2, 5] : [1]) ticks.push(Number((m * 10 ** e).toPrecision(6)));
  return ticks.filter((v) => v >= 10 ** lo && v <= 10 ** hi);
}

/** The chart as a PNG file: CSS colours (var(--…)) written out, on the card's background. */
async function savePng(svg: SVGSVGElement, name: string) {
  const css = getComputedStyle(svg);
  const resolve = (v: string) => v.replace(/var\((--[\w-]+)\)/g, (_, k: string) => css.getPropertyValue(k).trim() || "#888");
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  for (const el of [copy, ...Array.from(copy.querySelectorAll("*"))])
    for (const attr of ["stroke", "fill"]) {
      const v = el.getAttribute(attr);
      if (v?.includes("var(")) el.setAttribute(attr, resolve(v));
    }
  const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bg.setAttribute("width", "100%");
  bg.setAttribute("height", "100%");
  bg.setAttribute("fill", resolve("var(--panel)"));
  copy.insertBefore(bg, copy.firstChild);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
  const img = new Image();
  await new Promise((done, fail) => {
    img.onload = done;
    img.onerror = fail;
    img.src = url;
  });
  const scale = 2; // sharp on a high-density screen
  const canvas = document.createElement("canvas");
  canvas.width = svg.width.baseVal.value * scale;
  canvas.height = svg.height.baseVal.value * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0);
  URL.revokeObjectURL(url);
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = `${name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "chart"}.png`;
  a.click();
}

/** One metric for several runs: each run's measured line faint, its smoothed line on top; the
 * pointer shows every run's value at the closest point; it can fill the screen. Dragging across
 * it zooms into that stretch (double-click to see all again); the value axis can be logarithmic
 * (losses near zero); it can be saved as a PNG. */
export function MultiChart({
  title,
  series,
  smoothing = 0,
  xLabel,
  format,
  height = 200,
  marks,
}: {
  title: string;
  series: ChartSeries[];
  smoothing?: number;
  xLabel: (x: number) => string;
  format: (y: number) => string;
  height?: number;
  marks?: ChartMark[];
}) {
  const { t } = useTranslation();
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [big, setBig] = useState(false);
  const [logY, setLogY] = useState(false);
  const [zoom, setZoom] = useState<[number, number] | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  // zoomed: only the points in that stretch (the lines start and end at its edges)
  const inZoom = (p: XY) => !zoom || (p.x >= zoom[0] && p.x <= zoom[1]);
  const shown = series.map((s) => ({ ...s, points: s.points.filter(inZoom) })).filter((s) => s.points.length > 0);
  const shownMarks = (marks ?? []).filter(inZoom);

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
  const lowest = Math.min(...all.map((p) => p.y));
  const highest = Math.max(...all.map((p) => p.y));
  // a log scale needs values above zero; else the chart stays linear
  const canLog = all.length > 0 && lowest > 0;
  const log = logY && canLog;
  const ticks = log ? logTicks(lowest, highest) : niceTicks(lowest, highest);
  const yMin = ticks[0];
  const yMax = ticks[ticks.length - 1];
  const plotW = width - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  const x = (v: number) => PAD.left + (xMax > xMin ? (v - xMin) / (xMax - xMin) : 0.5) * plotW;
  const scaleY = (v: number) => (log ? Math.log10(Math.max(v, Number.MIN_VALUE)) : v);
  const y = (v: number) => PAD.top + plotH - ((scaleY(v) - scaleY(yMin)) / (scaleY(yMax) - scaleY(yMin) || 1)) * plotH;
  const path = (pts: XY[]) => pts.map((p, i) => `${i ? "L" : "M"}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join("");

  const xAt = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return xMin + ((e.clientX - box.left - PAD.left) / plotW) * (xMax - xMin);
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const at = xAt(e);
    setHoverX(at);
    if (drag) setDrag({ ...drag, to: at });
  };
  const onUp = () => {
    // a drag across a real stretch zooms into it; a click (no stretch) does nothing
    if (drag && Math.abs(drag.to - drag.from) > (xMax - xMin) / 50) setZoom([Math.min(drag.from, drag.to), Math.max(drag.from, drag.to)]);
    setDrag(null);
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
      <figcaption className="flex items-center gap-1">
        <span className="flex-1 font-semibold wrap-anywhere">{title}</span>
        {zoom && (
          <button
            type="button"
            className="grid size-7 place-items-center rounded text-acc hover:bg-acc-soft"
            aria-label={t("board.zoomOut")}
            title={t("board.zoomOut")}
            onClick={() => setZoom(null)}
          >
            <ZoomOut aria-hidden className="size-4" />
          </button>
        )}
        {canLog && (
          <button
            type="button"
            aria-pressed={log}
            className="rounded px-1.5 py-0.5 text-[11px] text-mute hover:bg-acc-soft aria-pressed:text-acc"
            title={t("board.logHint")}
            onClick={() => setLogY(!logY)}
          >
            log
          </button>
        )}
        <button
          type="button"
          className="grid size-7 place-items-center rounded text-mute hover:bg-acc-soft"
          aria-label={t("board.png")}
          title={t("board.png")}
          disabled={shown.length === 0}
          onClick={() => svgRef.current && void savePng(svgRef.current, title)}
        >
          <ImageDown aria-hidden className="size-4" />
        </button>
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
          <svg
            ref={svgRef}
            width={width}
            height={h}
            role="img"
            aria-label={title}
            className="block touch-none select-none"
            onPointerMove={onMove}
            onPointerDown={(e) => setDrag({ from: xAt(e), to: xAt(e) })}
            onPointerUp={onUp}
            onPointerLeave={() => (setHoverX(null), setDrag(null))}
            onDoubleClick={() => setZoom(null)}
          >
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
            {shownMarks.map((m) => (
              // the checkpoint a run's model came from: a ring on its line
              <circle key={`${m.color}-${m.x}`} cx={x(m.x)} cy={y(m.y)} r={6} fill="none" stroke={m.color} strokeWidth={2}>
                <title>{m.label}</title>
              </circle>
            ))}
            {drag && Math.abs(drag.to - drag.from) > 0 && (
              <rect
                x={x(Math.min(drag.from, drag.to))}
                y={PAD.top}
                width={Math.abs(x(drag.to) - x(drag.from))}
                height={plotH}
                fill="var(--acc)"
                fillOpacity={0.12}
                pointerEvents="none"
              />
            )}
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
