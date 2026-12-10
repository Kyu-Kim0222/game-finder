// PCGamingWiki 어댑터: MediaWiki 공식 API로 문서 원문을 읽어 멀티 인원을 구한다 (ADR-0004)
import { fetchJson, sleep } from "./http";

const API = "https://www.pcgamingwiki.com/w/api.php";

export type PcgwMultiplayer = {
  title: string;
  onlineMaxPlayers: number | null;
  localMaxPlayers: number | null;
  onlineCoop: boolean;
  onlinePvp: boolean;
  local: boolean;
};

function field(text: string, name: string): string {
  const m = text.match(new RegExp(`\\|\\s*${name}\\s*=\\s*([^\\n|]*)`, "i"));
  return m ? m[1].trim() : "";
}

/** "2-4", "8", "up to 16" → 가장 큰 숫자 */
export function maxNumber(value: string): number | null {
  const nums = (value.match(/\d+/g) ?? []).map(Number).filter((n) => n > 0);
  return nums.length ? Math.max(...nums) : null;
}

export function steamAppIds(text: string): string[] {
  const main = text.match(/\|\s*steam appid\s*=\s*([^\n|]*)/i)?.[1] ?? "";
  const side = text.match(/\|\s*steam appid side\s*=\s*([^\n|]*)/i)?.[1] ?? "";
  return `${main},${side}`
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** 문서 원문에서 멀티 정보 읽기. `hackable`(모드로만 가능)은 지원 안 함으로 본다 */
export function parseMultiplayer(title: string, text: string): PcgwMultiplayer {
  const online = field(text, "online play").toLowerCase() === "true";
  const local = field(text, "local play").toLowerCase() === "true";
  const onlineModes = field(text, "online play modes").toLowerCase();
  return {
    title,
    onlineMaxPlayers: online ? maxNumber(field(text, "online play players")) : null,
    localMaxPlayers: local ? maxNumber(field(text, "local play players")) : null,
    onlineCoop: online && /co-?op/.test(onlineModes),
    onlinePvp: online && /versus|pvp/.test(onlineModes),
    local,
  };
}

/** "HELLDIVERS™ 2" → "HELLDIVERS 2", "Sea of Thieves: 2026 Edition" → "Sea of Thieves" */
export function nameVariants(name: string): string[] {
  const clean = name.replace(/[™®©]/g, "").replace(/\s+/g, " ").trim();
  const noEdition = clean.replace(/[:\-–]\s*[^:]*\b(edition|remastered|definitive)\b.*$/i, "").trim();
  return [...new Set([name, clean, noEdition].filter(Boolean))];
}

async function wikitext(page: string) {
  const p = new URLSearchParams({
    action: "parse",
    page,
    prop: "wikitext",
    redirects: "1",
    format: "json",
    formatversion: "2",
  });
  const json = await fetchJson<{ parse?: { title: string; wikitext: string } }>(`${API}?${p}`);
  return json.parse ?? null;
}

async function search(name: string) {
  const p = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: name,
    srlimit: "3",
    format: "json",
    formatversion: "2",
  });
  const json = await fetchJson<{ query?: { search?: { title: string }[] } }>(`${API}?${p}`);
  return (json.query?.search ?? []).map((s) => s.title);
}

/** Steam 영어 이름과 appid로 문서를 찾아 멀티 정보를 돌려준다. 요청 사이 delayMs만큼 쉰다 */
export async function findMultiplayer(
  englishName: string,
  appid: number,
  delayMs = 1500,
): Promise<PcgwMultiplayer | null> {
  const tried = new Set<string>();
  const tryPage = async (title: string) => {
    if (tried.has(title)) return null;
    tried.add(title);
    const page = await wikitext(title);
    await sleep(delayMs);
    if (page && steamAppIds(page.wikitext).includes(String(appid))) {
      return parseMultiplayer(page.title, page.wikitext);
    }
    return null;
  };
  for (const v of nameVariants(englishName)) {
    const r = await tryPage(v);
    if (r) return r;
  }
  const results = await search(nameVariants(englishName).at(-1) ?? englishName);
  await sleep(delayMs);
  for (const t of results) {
    const r = await tryPage(t);
    if (r) return r;
  }
  return null;
}
