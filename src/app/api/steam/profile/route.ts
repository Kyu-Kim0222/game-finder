// GET /api/steam/profile?input=... — Steam 프로필 주소/ID로 보유 게임을 가져온다 (FR-01, FR-02)
// 결과는 서버에 저장하지 않는다 (NFR-05). 브라우저가 받아서 자기 저장소에 둔다.
import { parseSteamInput } from "@/lib/steam/parseInput";
import { getOwnedGames, getPlayerSummary, resolveVanity } from "@/lib/adapters/steamUser";
import type { UserProfile } from "@/lib/types";

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function GET(request: Request) {
  const input = new URL(request.url).searchParams.get("input") ?? "";
  const parsed = parseSteamInput(input);
  if (parsed.kind === "invalid") return fail("Steam 프로필 주소나 SteamID를 확인해 주세요", 400);
  if (!process.env.STEAM_API_KEY) return fail("서버에 Steam API 키가 설정되지 않았어요", 503);

  try {
    const steamId = parsed.kind === "steamid" ? parsed.steamId : await resolveVanity(parsed.vanity);
    if (!steamId) return fail("프로필을 찾을 수 없어요. 주소를 다시 확인해 주세요", 404);
    const [summary, owned] = await Promise.all([getPlayerSummary(steamId), getOwnedGames(steamId)]);
    if (!summary) return fail("프로필을 찾을 수 없어요. 주소를 다시 확인해 주세요", 404);
    if (owned === null) {
      return fail("PRIVATE", 403); // 화면에서 공개 설정 방법을 안내한다
    }
    const profile: UserProfile = {
      steamId,
      nickname: summary.nickname,
      avatar: summary.avatar,
      owned,
      linkedAt: new Date().toISOString(),
    };
    return Response.json(profile);
  } catch {
    return fail("Steam 응답이 없어요. 연동 없이 먼저 찾아볼까요?", 502);
  }
}
