// 사용자가 붙여넣은 Steam 프로필 입력을 해석한다 (기능 명세 01 3.1)

export type SteamInput = { kind: "steamid"; steamId: string } | { kind: "vanity"; vanity: string } | { kind: "invalid" };

export function parseSteamInput(raw: string): SteamInput {
  const s = raw.trim();
  if (!s) return { kind: "invalid" };
  if (/^7656119\d{10}$/.test(s)) return { kind: "steamid", steamId: s };
  const profiles = s.match(/steamcommunity\.com\/profiles\/(7656119\d{10})/i);
  if (profiles) return { kind: "steamid", steamId: profiles[1] };
  const id = s.match(/steamcommunity\.com\/id\/([A-Za-z0-9_-]{2,32})/i);
  if (id) return { kind: "vanity", vanity: id[1] };
  if (/^[A-Za-z0-9_-]{2,32}$/.test(s)) return { kind: "vanity", vanity: s };
  return { kind: "invalid" };
}
