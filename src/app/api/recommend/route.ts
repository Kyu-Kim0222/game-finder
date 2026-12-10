// POST /api/recommend — 검색 조건과 (선택) 보유 게임으로 추천 결과를 돌려준다 (FR-04)
import { games } from "@/lib/data";
import { recommend, recommendGroup, type GroupOwnership } from "@/lib/recommend/recommend";
import { filterFromParams, isValidFilter } from "@/lib/recommend/query";
import type { OwnedGame } from "@/lib/types";

type Body = {
  query?: string;
  owned?: OwnedGame[];
  offset?: number;
  /** 여럿이 함께 찾기 (FR-11): 사람별 이름과 보유 게임 */
  group?: { name?: string; owned?: OwnedGame[] }[];
  groupOwnership?: GroupOwnership;
};

const OWNERSHIPS: GroupOwnership[] = ["any", "nobodyOwns", "everyoneOwns"];

function cleanOwned(list: unknown): OwnedGame[] {
  return Array.isArray(list)
    ? (list as OwnedGame[])
        .filter((o) => Number.isInteger(o?.appid))
        .slice(0, 20_000)
        .map((o) => ({ appid: o.appid, minutes: Number(o.minutes) || 0, minutes2w: Number(o.minutes2w) || 0 }))
    : [];
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }
  const filter = filterFromParams(new URLSearchParams(body.query ?? ""));
  if (!isValidFilter(filter)) return Response.json({ error: "검색 조건을 확인해 주세요" }, { status: 400 });
  const offset = Math.max(0, Number(body.offset) || 0);
  if (Array.isArray(body.group) && body.group.length > 0) {
    const members = body.group.slice(0, 8).map((m, i) => ({ name: String(m?.name ?? `친구${i + 1}`).slice(0, 12), owned: cleanOwned(m?.owned) }));
    const ownership = OWNERSHIPS.includes(body.groupOwnership as GroupOwnership) ? (body.groupOwnership as GroupOwnership) : "any";
    return Response.json(recommendGroup(games, filter, members, ownership, offset));
  }
  const owned = cleanOwned(body.owned);
  return Response.json(recommend(games, filter, owned, offset));
}
