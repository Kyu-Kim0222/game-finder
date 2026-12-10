// POST /api/recommend — 검색 조건과 (선택) 보유 게임으로 추천 결과를 돌려준다 (FR-04)
import { games } from "@/lib/data";
import { recommend } from "@/lib/recommend/recommend";
import { filterFromParams, isValidFilter } from "@/lib/recommend/query";
import type { OwnedGame } from "@/lib/types";

type Body = { query?: string; owned?: OwnedGame[]; offset?: number };

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }
  const filter = filterFromParams(new URLSearchParams(body.query ?? ""));
  if (!isValidFilter(filter)) return Response.json({ error: "검색 조건을 확인해 주세요" }, { status: 400 });
  const owned = Array.isArray(body.owned)
    ? body.owned
        .filter((o) => Number.isInteger(o?.appid))
        .slice(0, 20_000)
        .map((o) => ({ appid: o.appid, minutes: Number(o.minutes) || 0, minutes2w: Number(o.minutes2w) || 0 }))
    : [];
  const offset = Math.max(0, Number(body.offset) || 0);
  return Response.json(recommend(games, filter, owned, offset));
}
