// 🪜 사다리 타기 (FR-17, ADR-0010). 순수 계산.
// 위쪽 줄마다 고른 게임 하나, 아래쪽에는 "당첨" 칸 하나와 "꽝". 가로줄(다리)은 시드로 만든다.
import { mulberry32 } from "@/lib/roulette/sim";

export type Ladder = {
  cols: number;
  rows: number;
  /** rungs[r]에 c가 있으면 r번째 줄에서 c열과 c+1열이 이어져 있다 */
  rungs: number[][];
  /** 당첨 칸이 있는 아래쪽 열 */
  prizeCol: number;
};

export function buildLadder(cols: number, seed: number): Ladder {
  const rng = mulberry32(seed ^ 0x1add3e5);
  const rows = Math.max(8, cols * 3);
  const rungs: number[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < cols - 1; c++) {
      // 바로 옆 다리와 붙지 않게 (한 점에서 양쪽으로 갈라지지 않게)
      if (row.includes(c - 1)) continue;
      if (rng() < 0.45) row.push(c);
    }
    rungs.push(row);
  }
  return { cols, rows, rungs, prizeCol: Math.floor(rng() * cols) };
}

/** start열에서 내려가며 지나는 (줄, 열) 경로와 도착 열 */
export function trace(l: Ladder, start: number): { path: { row: number; col: number }[]; end: number } {
  let col = start;
  const path = [{ row: -1, col }];
  for (let r = 0; r < l.rows; r++) {
    if (l.rungs[r].includes(col)) col += 1;
    else if (l.rungs[r].includes(col - 1)) col -= 1;
    path.push({ row: r, col });
  }
  return { path, end: col };
}

/** 당첨 칸에 도착하는 위쪽 열 (항상 정확히 하나) */
export function ladderWinner(l: Ladder): number {
  for (let c = 0; c < l.cols; c++) if (trace(l, c).end === l.prizeCol) return c;
  return 0;
}
