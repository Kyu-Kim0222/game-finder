"use client";
// 🪜 사다리 타기 화면 (FR-17). 사다리와 당첨 칸은 lib/minigames/ladder가 시드로 만든다.
// 한 줄씩 차례로 타고 내려가고, 마지막에 당첨 줄을 굵게 보여준다.
import { useEffect, useMemo, useRef, useState } from "react";
import type { SpinBall } from "@/lib/room/state";
import { buildLadder, ladderWinner, trace } from "@/lib/minigames/ladder";

const COLORS = ["#7c3aed", "#db2777", "#0891b2", "#ca8a04", "#16a34a", "#ea580c", "#2563eb", "#9333ea", "#0d9488", "#e11d48"];
const PER_PATH_MS = 1400;

export function LadderGame({ balls, seed, onFinish }: { balls: SpinBall[]; seed: number; onFinish?: (order: number[]) => void }) {
  const n = balls.length;
  const ladder = useMemo(() => buildLadder(n, seed), [n, seed]);
  const winner = useMemo(() => ladderWinner(ladder), [ladder]);
  // 당첨 줄을 맨 마지막에 타서 끝까지 두근거리게
  const order = useMemo(() => [...Array.from({ length: n }, (_, i) => i).filter((i) => i !== winner), winner], [n, winner]);
  const [progress, setProgress] = useState(0); // 0 ~ n (몇 줄째까지 탔는지, 소수 = 진행 중)
  const finishRef = useRef(onFinish);
  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    let done = false;
    const tick = () => {
      const p = Math.min(n, (performance.now() - t0) / PER_PATH_MS);
      setProgress(p);
      if (p >= n && !done) {
        done = true;
        finishRef.current?.([winner, ...order.slice(0, -1)]);
      }
      if (!done) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const timer = setTimeout(tick, n * PER_PATH_MS + 100);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [n, order, winner]);

  const W = Math.max(320, n * 90);
  const colX = (c: number) => 45 + (c * (W - 90)) / Math.max(1, n - 1);
  const top = 70;
  const bottom = 70 + ladder.rows * 26 + 20;
  const rowY = (r: number) => (r < 0 ? top : top + 20 + r * 26);

  const pathPoints = (start: number, fraction: number) => {
    const { path } = trace(ladder, start);
    const pts: [number, number][] = [];
    let prev = path[0];
    pts.push([colX(prev.col), top]);
    for (const step of path.slice(1)) {
      const y = rowY(step.row);
      pts.push([colX(prev.col), y]);
      if (step.col !== prev.col) pts.push([colX(step.col), y]);
      prev = step;
    }
    pts.push([colX(prev.col), bottom]);
    // 전체 길이 중 fraction만큼만
    const lens = pts.slice(1).map((p, i) => Math.abs(p[0] - pts[i][0]) + Math.abs(p[1] - pts[i][1]));
    let left = lens.reduce((a, b) => a + b, 0) * fraction;
    const out: [number, number][] = [pts[0]];
    for (let i = 1; i < pts.length && left > 0; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const len = lens[i - 1];
      if (left >= len) out.push(pts[i]);
      else out.push([x0 + ((x1 - x0) * left) / len, y0 + ((y1 - y0) * left) / len]);
      left -= len;
    }
    return out.map(([x, y]) => `${x},${y}`).join(" ");
  };

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${bottom + 50}`} className="mx-auto w-full" style={{ maxWidth: W, minWidth: 300 }} aria-label="사다리 타기">
        {balls.map((b, c) => (
          <g key={c}>
            <text x={colX(c)} y={22} textAnchor="middle" className="fill-zinc-900 text-[11px] font-bold dark:fill-zinc-100">
              {b.name.length > 9 ? `${b.name.slice(0, 8)}…` : b.name}
            </text>
            <text x={colX(c)} y={38} textAnchor="middle" className="fill-zinc-500 text-[10px]">
              ({b.by})
            </text>
            <circle cx={colX(c)} cy={top - 12} r={8} fill={COLORS[c % COLORS.length]} />
            <line x1={colX(c)} y1={top} x2={colX(c)} y2={bottom} className="stroke-zinc-400" strokeWidth={3} />
          </g>
        ))}
        {ladder.rungs.map((row, r) =>
          row.map((c) => <line key={`${r}-${c}`} x1={colX(c)} y1={rowY(r)} x2={colX(c + 1)} y2={rowY(r)} className="stroke-zinc-400" strokeWidth={3} />),
        )}
        {order.map((start, k) => {
          const f = Math.max(0, Math.min(1, progress - k));
          if (f <= 0) return null;
          const isWin = start === winner && f >= 1;
          return (
            <polyline
              key={start}
              points={pathPoints(start, f)}
              fill="none"
              stroke={COLORS[start % COLORS.length]}
              strokeWidth={isWin ? 7 : 4}
              strokeLinejoin="round"
              opacity={isWin || f < 1 ? 1 : 0.45}
            />
          );
        })}
        {balls.map((_, c) => (
          <text key={c} x={colX(c)} y={bottom + 28} textAnchor="middle" className={c === ladder.prizeCol ? "fill-rose-600 text-[14px] font-bold" : "fill-zinc-400 text-[12px]"}>
            {c === ladder.prizeCol ? (progress >= n ? "🎉 당첨" : "❓") : progress >= n ? "꽝" : "❓"}
          </text>
        ))}
      </svg>
    </div>
  );
}
