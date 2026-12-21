"use client";
// 구슬 추첨 화면 (FR-16, ADR-0008, ADR-0014). 계산은 src/lib/roulette, 여기서는 그리기만 한다.
import { useEffect, useRef, useState } from "react";
import type { SpinBall, WinRule } from "@/lib/room/state";
import { DT, MAX_STEPS, ROTOR_THICK, createWorld, isDone, ranking, stepWorld, winOrder, winnerDecided, type World } from "@/lib/roulette/sim";

type Props = {
  balls: SpinBall[];
  seed: number;
  /** 당첨 규칙: 먼저 들어온 구슬(기본) / 마지막에 들어온 구슬 */
  winRule?: WinRule;
  /** 끝나면 당첨 순서(구슬 번호, 맨 앞이 당첨)를 알려준다 */
  onFinish?: (order: number[]) => void;
};

const VIEW_H = 640;
/** 출발 전 카운트다운 (초). 모두 같은 시간만큼 기다리므로 결과는 같다 */
const COUNTDOWN = 3;
const COLORS = ["#7cf29a", "#60a5fa", "#f472b6", "#fbbf24", "#a78bfa", "#fb923c", "#22d3ee", "#f87171", "#a3e635", "#e879f9", "#facc15", "#38bdf8"];
const TRAIL = 8;
const MINI_W = 46;
const MINI_H = 230;

type Standing = { index: number; finishedRank: number | null };

/** 같은 게임(배수로 늘어난 구슬)은 같은 색을 쓴다 */
function colorKeys(balls: SpinBall[]): number[] {
  const keys = new Map<string, number>();
  return balls.map((b) => {
    const k = `${b.appid}:${b.by}`;
    if (!keys.has(k)) keys.set(k, keys.size);
    return keys.get(k)!;
  });
}

export function MarbleRace({ balls, seed, winRule = "first", onFinish }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [winner, setWinner] = useState<number | null>(null);
  const [done, setDone] = useState(false);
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
    const { course } = world;
    const W = course.width;
    const images = balls.map((b) => {
      const img = new Image();
      img.src = b.headerImage;
      return img;
    });
    const trails = world.balls.map(() => [] as { x: number; y: number }[]);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = VIEW_H * dpr;
    let camY = 0;
    let raf = 0;
    let finished = false;
    let announced = false;
    const t0 = performance.now();

    const keys = colorKeys(balls);
    const color = (i: number) => COLORS[keys[i] % COLORS.length];
    const label = (i: number) => (balls[i].name.length > 9 ? `${balls[i].name.slice(0, 8)}…` : balls[i].name);

    const drawBall = (i: number) => {
      const b = world.balls[i];
      const img = images[i];
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = color(i);
      ctx.fill();
      if (img.complete && img.naturalWidth > 0) {
        ctx.clip();
        const s = b.r * 2;
        const sw = Math.min(img.naturalWidth, img.naturalHeight);
        ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sw) / 2, sw, sw, b.x - b.r, b.y - b.r, s, s);
      }
      ctx.restore();
      ctx.lineWidth = 3;
      ctx.strokeStyle = color(i);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#0e0f11";
      ctx.strokeText(label(i), b.x, b.y + b.r + 13);
      ctx.fillStyle = "#e6e7e9";
      ctx.fillText(label(i), b.x, b.y + b.r + 13);
    };

    const draw = (now: number) => {
      // 카메라: 아직 안 들어온 구슬 중 가장 아래(선두)를 따라간다
      const racing = world.balls.filter((b) => b.finishedAt === null);
      const lead = (racing.length ? racing : world.balls).reduce((a, b) => (b.y > a.y ? b : a));
      const target = Math.min(course.finishY + 160 - VIEW_H, Math.max(0, lead.y - VIEW_H * 0.55));
      camY += (target - camY) * 0.1;

      ctx.setTransform(dpr, 0, 0, dpr, 0, -camY * dpr);
      ctx.fillStyle = "#0e0f11";
      ctx.fillRect(0, camY, W, VIEW_H);
      // 바탕 눈금 (속도감)
      ctx.strokeStyle = "#16181c";
      ctx.lineWidth = 1;
      for (let gy = Math.floor(camY / 40) * 40; gy < camY + VIEW_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // 구간 이름
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.textAlign = "left";
      for (const s of course.sections) {
        if (s.y < camY - 20 || s.y > camY + VIEW_H) continue;
        ctx.fillStyle = "#26292f";
        ctx.fillRect(8, s.y - 4, ctx.measureText(s.name).width + 16, 22);
        ctx.fillStyle = "#9aa0a6";
        ctx.fillText(s.name, 16, s.y + 11);
      }

      // 결승선 (체크 무늬)
      const fy = course.finishY;
      for (let x = 0; x < W; x += 16) {
        for (let row = 0; row < 2; row++) {
          ctx.fillStyle = (x / 16 + row) % 2 === 0 ? "#e6e7e9" : "#26292f";
          ctx.fillRect(x, fy + row * 8, 16, 8);
        }
      }
      ctx.fillStyle = "#7cf29a";
      ctx.font = "700 14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("결승선", W / 2, fy - 10);

      // 핀·범퍼
      for (const p of course.pegs) {
        if (p.y < camY - 30 || p.y > camY + VIEW_H + 30) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        if (p.bumper) {
          ctx.fillStyle = "#3b2f12";
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#fbbf24";
          ctx.stroke();
        } else {
          ctx.fillStyle = "#50555c";
          ctx.fill();
        }
      }
      // 벽
      ctx.strokeStyle = "#c4c8cc";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      for (const w of course.walls) {
        if (Math.max(w.y1, w.y2) < camY - 20 || Math.min(w.y1, w.y2) > camY + VIEW_H + 20) continue;
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();
      }
      // 회전 막대
      for (const r of course.rotors) {
        if (r.cy < camY - r.half - 20 || r.cy > camY + VIEW_H + r.half + 20) continue;
        ctx.strokeStyle = "#7cf29a";
        ctx.lineWidth = ROTOR_THICK * 2;
        ctx.beginPath();
        ctx.moveTo(r.cx - r.ax * r.half, r.cy - r.ay * r.half);
        ctx.lineTo(r.cx + r.ax * r.half, r.cy + r.ay * r.half);
        ctx.stroke();
        ctx.fillStyle = "#0e0f11";
        ctx.beginPath();
        ctx.arc(r.cx, r.cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 구슬 꼬리 + 구슬
      world.balls.forEach((b, i) => {
        const t = trails[i];
        if (b.finishedAt === null) {
          t.push({ x: b.x, y: b.y });
          if (t.length > TRAIL) t.shift();
        } else t.length = 0;
        for (let k = 0; k < t.length - 1; k++) {
          ctx.globalAlpha = ((k + 1) / t.length) * 0.35;
          ctx.fillStyle = color(i);
          ctx.beginPath();
          ctx.arc(t[k].x, t[k].y, b.r * ((k + 1) / t.length) * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      });
      // 결승선을 지난 구슬은 골인한 것이므로 코스에서 뺀다 (순위는 옆 목록에)
      world.balls.forEach((b, i) => {
        if (b.finishedAt !== null || b.y < camY - 40 || b.y > camY + VIEW_H + 40) return;
        drawBall(i);
      });

      // 미니맵 (오른쪽 위): 코스 전체와 구슬 위치
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mx = W - MINI_W - 10;
      const my = 10;
      const k = MINI_H / (course.finishY + 40);
      ctx.fillStyle = "rgba(14,15,17,0.85)";
      ctx.fillRect(mx - 4, my - 4, MINI_W + 8, MINI_H + 8);
      ctx.strokeStyle = "#33373e";
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - 4, my - 4, MINI_W + 8, MINI_H + 8);
      ctx.fillStyle = "rgba(124,242,154,0.12)";
      ctx.fillRect(mx, my + Math.max(0, camY) * k, MINI_W, VIEW_H * k);
      ctx.fillStyle = "#e6e7e9";
      ctx.fillRect(mx, my + course.finishY * k, MINI_W, 2);
      world.balls.forEach((b, i) => {
        if (b.finishedAt !== null) return;
        ctx.fillStyle = color(i);
        ctx.beginPath();
        ctx.arc(mx + (b.x / W) * MINI_W, my + Math.max(0, Math.min(course.finishY + 30, b.y)) * k, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // 카운트다운
      const left = COUNTDOWN - (now - t0) / 1000;
      if (left > 0) {
        ctx.fillStyle = "rgba(14,15,17,0.55)";
        ctx.fillRect(0, 0, W, VIEW_H);
        ctx.fillStyle = "#7cf29a";
        ctx.font = "700 96px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(String(Math.ceil(left)), W / 2, VIEW_H / 2 + 32);
      }
    };

    // 프레임 수가 아니라 흐른 시간만큼 계산한다: 다른 탭에 갔다 와도 따라잡아서 친구들과 같은 때에 끝난다
    const advance = () => {
      const target = Math.min(MAX_STEPS, Math.max(0, Math.floor(((performance.now() - t0) / 1000 - COUNTDOWN) / DT)));
      while (world.step < target && !isDone(world)) stepWorld(world);
      if (!announced && world.step > 0 && winnerDecided(world, winRule)) {
        announced = true;
        setWinner(winOrder(ranking(world), winRule)[0]);
      }
      if (isDone(world) && !finished) {
        finished = true;
        setDone(true);
        finishRef.current?.(winOrder(ranking(world), winRule));
      }
    };
    const publish = () => {
      const order = ranking(world);
      let rank = 0;
      setStandings(order.map((index) => ({ index, finishedRank: world.balls[index].finishedAt !== null ? ++rank : null })));
    };
    const frame = (now: number) => {
      advance();
      draw(now);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    publish();
    // 탭이 가려지면 화면 갱신(requestAnimationFrame)이 멈추므로 타이머로도 계산을 이어 간다
    const timer = setInterval(() => {
      advance();
      publish();
    }, 250);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, [balls, seed, winRule]);

  const keys = colorKeys(balls);
  const win = winner !== null ? balls[winner] : null;
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start">
      <div className="relative mx-auto w-full max-w-[480px] shrink-0">
        <canvas
          ref={canvasRef}
          className="block w-full rounded-xl border border-zinc-800"
          style={{ aspectRatio: `480 / ${VIEW_H}` }}
          aria-label="구슬 추첨: 구슬이 코스를 굴러 내려가고 먼저 결승선에 들어온 게임이 당첨돼요"
        />
        {win && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-xl border border-mint/50 bg-zinc-950/90 p-3 backdrop-blur" aria-live="polite">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {win.headerImage && <img src={win.headerImage} alt="" className="h-11 w-24 shrink-0 rounded-md object-cover" />}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-mint">{winRule === "last" ? "마지막 구슬 · 당첨!" : "1등 도착 · 당첨!"}</p>
              <p className="truncate text-base font-bold text-white">{win.name}</p>
              <p className="text-xs text-zinc-400">{win.by}님이 고른 게임{!done && " · 나머지 구슬 도착 중…"}</p>
            </div>
          </div>
        )}
      </div>

      <ol className="flex w-full flex-col gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-3 md:w-56" aria-label="실시간 순위">
        <li className="px-1 pb-1 text-xs font-semibold text-zinc-400">실시간 순위 · {winRule === "last" ? "마지막 구슬이 당첨" : "1등이 당첨"}</li>
        {standings.map((s, pos) => {
          const b = balls[s.index];
          return (
            <li key={s.index} className={`flex items-center gap-2 rounded-md px-1.5 py-1 text-sm ${s.index === winner ? "bg-mint/10" : ""}`}>
              <span className="w-5 text-right font-mono text-xs text-zinc-500">{pos + 1}</span>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COLORS[keys[s.index] % COLORS.length] }} />
              <span className="min-w-0 flex-1 truncate text-zinc-100">{b.name}</span>
              {s.finishedRank !== null && <span className="font-mono text-[11px] text-mint">도착</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
