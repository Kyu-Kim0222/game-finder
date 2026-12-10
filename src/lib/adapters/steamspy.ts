// SteamSpy 어댑터: 멀티 게임 후보 목록과 태그 (ADR-0005). 요청은 초당 1회 이하.
import { fetchJson } from "./http";

const API = "https://steamspy.com/api.php";

type RawApp = { appid: number; name: string; positive: number; negative: number; tags?: Record<string, number> | [] };

export type SpyApp = { appid: number; name: string; totalReviews: number };

export function parseTagList(json: Record<string, RawApp>): SpyApp[] {
  return Object.values(json)
    .filter((a) => a.appid && a.appid !== 999999)
    .map((a) => ({ appid: a.appid, name: a.name, totalReviews: (a.positive ?? 0) + (a.negative ?? 0) }));
}

export async function getAppsByTag(tag: string): Promise<SpyApp[]> {
  const json = await fetchJson<Record<string, RawApp>>(
    `${API}?request=tag&tag=${encodeURIComponent(tag)}`,
    { timeoutMs: 60_000 },
  );
  return parseTagList(json);
}

/** 태그를 표 수가 많은 순으로 상위 n개 */
export function topTags(tags: RawApp["tags"], n = 10): string[] {
  if (!tags || Array.isArray(tags)) return [];
  return Object.entries(tags)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([t]) => t);
}

export async function getTags(appid: number): Promise<string[]> {
  const json = await fetchJson<RawApp>(`${API}?request=appdetails&appid=${appid}`);
  return topTags(json.tags);
}
