"use client";
// 🎡 룰렛 화면 (FR-17). 당첨 칸은 lib/minigames/wheel이 시드로 정하고, 여기서는 돌리기만 한다.
import { useEffect, useMemo, useRef, useState } from "react";
import type { SpinBall } from "@/lib/room/state";
import { WHEEL_SECONDS, easeOut, finalRotation, planWheel, segmentAt } from "@/lib/minigames/wheel";

const COLORS = ["#7c3aed", "#db2777", "#0891b2", "#ca8a04", "#16a34a", "#ea580c", "#2563eb", "#9333ea", "#0d9488", "#e11d48"];
const SIZE = 420;

export function WheelSpin({ balls, seed, onFinish }: { balls: SpinBall[]; seed: number; onFinish?: (order: number[]) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const plan = useMemo(() => planWheel(balls.length, seed), [balls.length, seed]);
  const [current, setCurrent] = useState<number | null>(null);
  const finishRef = useRef(onFinish);
  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const n = balls.length;
    const total = finalRotation(n, plan);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    const images = balls.map((b) => {
      const img = new Image();
      img.src = b.headerImage;
      return img;
    });
    const t0 = performance.now();
    let raf = 0;
    let done = false;
    let last = -1;

    const draw = (rot: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, SIZE, SIZE);
      const cx = SIZE / 2;
      const cy = SIZE / 2 + 10;
      const r = SIZE / 2 - 24;
      for (let i = 0; i < n; i++) {
        // 칸 i: 바늘(위쪽, -90도)에서 시계 방향으로 [i/n, (i+1)/n) + 회전량
        const a0 = -Math.PI / 2 + ((i / n + rot) % 1) * Math.PI * 2;
        const a1 = a0 + (Math.PI * 2) / n;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, a0, a1);
        ctx.closePath();
        ctx.fillStyle = COLORS[i % COLORS.length];
        ctx.fill();
        ctx.strokeStyle = "#fafafa";
        ctx.lineWidth = 2;
        ctx.stroke();
        // 칸 가운데에 게임 이미지와 이름
        const mid = (a0 + a1) / 2;
        const ix = cx + Math.cos(mid) * r * 0.62;
        const iy = cy + Math.sin(mid) * r * 0.62;
        const img = images[i];
        const s = Math.min(46, (Math.PI * r) / n);
        if (img.complete && img.naturalWidth > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(ix, iy, s / 2, 0, Math.PI * 2);
          ctx.clip();
          const sw = Math.min(img.naturalWidth, img.naturalHeight);
          ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sw) / 2, sw, sw, ix - s / 2, iy - s / 2, s, s);
          ctx.restore();
        }
        ctx.save();
        ctx.translate(cx + Math.cos(mid) * r * 0.86, cy + Math.sin(mid) * r * 0.86);
        ctx.rotate(mid + Math.PI / 2);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        const label = balls[i].name.length > 8 ? `${balls[i].name.slice(0, 7)}…` : balls[i].name;
        ctx.fillText(label, 0, 0);
        ctx.restore();
      }
      // 가운데 원과 바늘
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fillStyle = "#18181b";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 14, 4);
      ctx.lineTo(cx + 14, 4);
      ctx.lineTo(cx, 36);
      ctx.closePath();
      ctx.fillStyle = "#18181b";
      ctx.fill();
    };

    const frame = () => {
      const t = Math.min(1, (performance.now() - t0) / 1000 / WHEEL_SECONDS);
      const rot = total * easeOut(t);
      draw(rot);
      const seg = segmentAt(n, rot);
      if (seg !== last) {
        last = seg;
        setCurrent(seg);
      }
      if (t >= 1 && !done) {
        done = true;
        setCurrent(plan.winner);
        finishRef.current?.([plan.winner, ...balls.map((_, i) => i).filter((i) => i !== plan.winner)]);
      }
      if (!done) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // 다른 탭에 있어도 시간이 되면 끝난다
    const timer = setTimeout(() => {
      if (!done) frame();
    }, WHEEL_SECONDS * 1000 + 100);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [balls, plan]);

  return (
    <div className="flex flex-col items-center gap-2">
      <canvas ref={canvasRef} className="w-full max-w-[420px]" style={{ aspectRatio: "1 / 1" }} aria-label="룰렛" />
      {current !== null && balls[current] && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400" aria-live="polite">
          👉 {balls[current].name} ({balls[current].by})
        </p>
      )}
    </div>
  );
}
