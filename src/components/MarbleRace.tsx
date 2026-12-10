"use client";
// 구슬 추첨 화면 (FR-16, ADR-0008). 계산은 src/lib/roulette, 여기서는 그리기만 한다.
import { useEffect, useRef, useState } from "react";
import type { SpinBall } from "@/lib/room/state";
import { DT, MAX_STEPS, createWorld, isDone, ranking, stepWorld, type World } from "@/lib/roulette/sim";

type Props = {
  balls: SpinBall[];
  seed: number;
  /** 끝나면 순위(구슬 번호)를 알려준다 */
  onFinish?: (order: number[]) => void;
};

const VIEW_H = 620;
const COLORS = ["#7c3aed", "#db2777", "#0891b2", "#ca8a04", "#16a34a", "#ea580c", "#2563eb", "#9333ea"];

export function MarbleRace({ balls, seed, onFinish }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [leader, setLeader] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [firstIn, setFirstIn] = useState<number | null>(null);
  const finishRef = useRef(onFinish);

  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const world: World = createWorld(balls.length, seed);
    const W = world.course.width;
    const images = balls.map((b) => {
      const img = new Image();
      img.src = b.headerImage;
      return img;
    });
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = VIEW_H * dpr;
    let camY = 0;
    let raf = 0;
    let finished = false;
    let lastLeader = -1;
    let announced = false;

    const draw = () => {
      // 카메라: 아직 안 들어온 구슬 중 가장 아래(선두)를 따라간다
      const racing = world.balls.filter((b) => b.finishedAt === null);
      const lead = (racing.length ? racing : world.balls).reduce((a, b) => (b.y > a.y ? b : a));
      const target = Math.min(world.course.finishY + 140 - VIEW_H, Math.max(0, lead.y - VIEW_H * 0.55));
      camY += (target - camY) * 0.12;

      ctx.setTransform(dpr, 0, 0, dpr, 0, -camY * dpr);
      ctx.fillStyle = "#18181b";
      ctx.fillRect(0, camY, W, VIEW_H);

      // 결승선
      const fy = world.course.finishY;
      for (let x = 0; x < W; x += 20) {
        ctx.fillStyle = (x / 20) % 2 === 0 ? "#fafafa" : "#3f3f46";
        ctx.fillRect(x, fy, 20, 10);
        ctx.fillStyle = (x / 20) % 2 === 0 ? "#3f3f46" : "#fafafa";
        ctx.fillRect(x, fy + 10, 20, 10);
      }
      ctx.fillStyle = "#a1a1aa";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("결승선", W / 2, fy - 8);

      // 핀·벽
      ctx.fillStyle = "#a78bfa";
      for (const p of world.course.pegs) {
        if (p.y < camY - 20 || p.y > camY + VIEW_H + 20) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "#e4e4e7";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      for (const w of world.course.walls) {
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();
      }

      // 구슬: 게임 이미지를 원 안에, 이름은 아래
      world.balls.forEach((b, i) => {
        if (b.y < camY - 40 || b.y > camY + VIEW_H + 40) return;
        const img = images[i];
        ctx.save();
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = COLORS[i % COLORS.length];
        ctx.fill();
        if (img.complete && img.naturalWidth > 0) {
          ctx.clip();
          const s = b.r * 2;
          const sw = Math.min(img.naturalWidth, img.naturalHeight);
          ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sw) / 2, sw, sw, b.x - b.r, b.y - b.r, s, s);
        }
        ctx.restore();
        ctx.lineWidth = 3;
        ctx.strokeStyle = COLORS[i % COLORS.length];
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = "bold 11px sans-serif";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#18181b";
        const label = balls[i].name.length > 10 ? `${balls[i].name.slice(0, 9)}…` : balls[i].name;
        ctx.strokeText(label, b.x, b.y + b.r + 13);
        ctx.fillStyle = "#fafafa";
        ctx.fillText(label, b.x, b.y + b.r + 13);
      });

      const leadIndex = world.balls.indexOf(lead);
      if (leadIndex !== lastLeader) {
        lastLeader = leadIndex;
        setLeader(leadIndex);
      }
    };

    // 프레임 수가 아니라 흐른 시간만큼 계산한다: 다른 탭에 갔다 와도 따라잡아서 친구들과 같은 때에 끝난다
    const t0 = performance.now();
    const advance = () => {
      const target = Math.min(MAX_STEPS, Math.floor((performance.now() - t0) / 1000 / DT));
      while (world.step < target && !isDone(world)) stepWorld(world);
      if (!announced && world.balls.some((b) => b.finishedAt !== null)) {
        announced = true;
        setFirstIn(ranking(world)[0]);
      }
      if (isDone(world) && !finished) {
        finished = true;
        setDone(true);
        finishRef.current?.(ranking(world));
      }
    };
    const frame = () => {
      advance();
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // 탭이 가려지면 화면 갱신(requestAnimationFrame)이 멈추므로 타이머로도 계산을 이어 간다
    const timer = setInterval(advance, 250);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, [balls, seed]);

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={canvasRef}
        className="mx-auto w-full max-w-[480px] rounded-xl border border-zinc-800"
        style={{ aspectRatio: `480 / ${VIEW_H}` }}
        aria-label="구슬 추첨"
      />
      {firstIn !== null && balls[firstIn] ? (
        <p className="text-center text-base font-bold text-violet-700 dark:text-violet-300" aria-live="polite">
          🏁 1등 도착: {balls[firstIn].name} ({balls[firstIn].by}){!done && " · 나머지 구슬 도착 중…"}
        </p>
      ) : (
        leader !== null &&
        balls[leader] && (
        <p className="text-center text-sm text-zinc-600 dark:text-zinc-400" aria-live="polite">
          선두: <b>{balls[leader].name}</b> ({balls[leader].by})
        </p>
        )
      )}
    </div>
  );
}
