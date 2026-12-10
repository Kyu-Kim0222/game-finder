// Steam 사용자 API 어댑터 (키 필요, 서버에서만 — NFR-02). 기능 명세 01
import type { OwnedGame } from "@/lib/types";
import { fetchJson } from "./http";

const API = "https://api.steampowered.com";

function key(): string {
  const k = process.env.STEAM_API_KEY;
  if (!k) throw new Error("STEAM_API_KEY가 설정되지 않았어요");
  return k;
}

export async function resolveVanity(vanity: string): Promise<string | null> {
  const json = await fetchJson<{ response?: { success: number; steamid?: string } }>(
    `${API}/ISteamUser/ResolveVanityURL/v1/?key=${key()}&vanityurl=${encodeURIComponent(vanity)}`,
  );
  return json.response?.success === 1 ? (json.response.steamid ?? null) : null;
}

type RawOwned = { response?: { game_count?: number; games?: { appid: number; playtime_forever: number; playtime_2weeks?: number }[] } };

export function parseOwnedGames(json: RawOwned): OwnedGame[] | null {
  const games = json.response?.games;
  if (!games) return null; // 비공개 프로필이면 response가 비어 있다
  return games.map((g) => ({ appid: g.appid, minutes: g.playtime_forever, minutes2w: g.playtime_2weeks ?? 0 }));
}

/** 비공개(게임 세부 정보 비공개)면 null */
export async function getOwnedGames(steamId: string): Promise<OwnedGame[] | null> {
  const json = await fetchJson<RawOwned>(
    `${API}/IPlayerService/GetOwnedGames/v1/?key=${key()}&steamid=${steamId}&include_played_free_games=1`,
  );
  return parseOwnedGames(json);
}

export async function getPlayerSummary(steamId: string): Promise<{ nickname: string; avatar: string } | null> {
  const json = await fetchJson<{ response?: { players?: { personaname: string; avatarmedium: string }[] } }>(
    `${API}/ISteamUser/GetPlayerSummaries/v2/?key=${key()}&steamids=${steamId}`,
  );
  const p = json.response?.players?.[0];
  return p ? { nickname: p.personaname, avatar: p.avatarmedium } : null;
}
