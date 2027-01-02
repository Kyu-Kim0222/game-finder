// 화면 표시용 서식
import type { Game } from "@/lib/types";
import { MIN_KOREAN_REVIEWS, SERVER_SCALE_PLAYERS } from "@/lib/recommend/constants";

export const won = (n: number) => (n === 0 ? "무료" : `₩${n.toLocaleString("ko-KR")}`);

export const compact = (n: number) =>
  n >= 10_000 ? `${(n / 10_000).toFixed(n >= 100_000 ? 0 : 1)}만` : n.toLocaleString("ko-KR");

export const hasMultiplayer = (g: Game) => g.multiplayer.onlineCoop || g.multiplayer.onlinePvp || g.multiplayer.local;

export function playersText(g: Game): string {
  if (!hasMultiplayer(g)) return "혼자 하는 게임 (싱글 전용)";
  const parts: string[] = [];
  const on = g.multiplayer.onlineMaxPlayers;
  if (on) parts.push(on > SERVER_SCALE_PLAYERS ? `온라인 최대 ${on}명 (서버 기준)` : `온라인 최대 ${on}명`);
  if (g.multiplayer.localMaxPlayers) parts.push(`로컬 최대 ${g.multiplayer.localMaxPlayers}명`);
  return parts.length ? parts.join(" · ") : "인원 정보 없음";
}

export function koreanReviewText(g: Game): string {
  const k = g.reviews.korean;
  if (!k || k.total < MIN_KOREAN_REVIEWS) return "한국어 리뷰 부족";
  return `${k.desc} ${k.positivePercent}% (${compact(k.total)})`;
}

export function modeBadges(g: Game): string[] {
  const b: string[] = [];
  if (g.singleplayer) b.push("싱글");
  if (g.multiplayer.onlineCoop) b.push("온라인 협동");
  if (g.multiplayer.onlinePvp) b.push("온라인 대전");
  if (g.multiplayer.local) b.push("로컬");
  return b;
}

export function dateTimeKo(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** 결과 표의 인원 칸용 짧은 문구 (예: "최대 4명", "서버 200명", "싱글") */
export function playersShort(g: Game): string {
  if (!hasMultiplayer(g)) return "싱글";
  const on = g.multiplayer.onlineMaxPlayers;
  if (on) return on > SERVER_SCALE_PLAYERS ? `서버 ${on}명` : `최대 ${on}명`;
  if (g.multiplayer.localMaxPlayers) return `로컬 ${g.multiplayer.localMaxPlayers}명`;
  return "정보 없음";
}
