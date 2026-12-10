// T-007b 조사 스크립트 (기능 코드 아님): PCGamingWiki 문서 원문에서 멀티 인원수를 읽을 수 있는지 시험.
// 공식 MediaWiki API(action=parse, action=query)만 사용하고, 요청마다 1.5초 쉰다.
// 실행: node scripts/research/check-pcgw.mjs

const UA = "game-finder-research/0.1 (personal non-commercial project; https://github.com/Kyu-Kim0222/game-finder)";
const API = "https://www.pcgamingwiki.com/w/api.php";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// [appid, 비교용 기대 온라인 최대 인원(대략, 모르면 null)]
const SAMPLE = [
  [1426210, 2], [892970, 10], [548430, 4], [1966720, 4], [413150, 8], [550, 8], [739630, 4],
  [648800, null], [322330, 6], [105600, 8], [728880, 4], [620, 2], [632360, 4], [945360, 15],
  [578080, 100], [1172620, 4], [962130, 4], [553850, 4], [49520, 4], [582010, 4], [2881650, 4],
  [3241660, null], [1623730, 4], [1621690, 8], [1016920, 4], [431240, 12], [880940, 8],
  [477160, 8], [381210, 5], [602960, 16],
];

async function json(url) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch (e) {
    return { status: "ERROR", body: String(e) };
  }
}

async function steamName(appid) {
  const r = await json(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=english&filters=basic`);
  return r.body?.[appid]?.data?.name ?? null;
}

async function wikitext(title) {
  const p = new URLSearchParams({ action: "parse", page: title, prop: "wikitext", redirects: "1", format: "json", formatversion: "2" });
  const r = await json(`${API}?${p}`);
  return { status: r.status, title: r.body?.parse?.title ?? null, text: r.body?.parse?.wikitext ?? null, error: r.body?.error?.code ?? null };
}

async function search(name) {
  const p = new URLSearchParams({ action: "query", list: "search", srsearch: name, srlimit: "3", format: "json", formatversion: "2" });
  const r = await json(`${API}?${p}`);
  return (r.body?.query?.search ?? []).map((s) => s.title);
}

// {{Network/Multiplayer ... |online play players = 4 ...}} 에서 값 읽기
function field(text, name) {
  const m = text.match(new RegExp(`\\|\\s*${name}\\s*=\\s*([^\\n|]*)`, "i"));
  return m ? m[1].trim() : null;
}
function steamIds(text) {
  const m = text.match(/\|\s*steam appid\s*=\s*([^\n|]*)/i);
  const side = text.match(/\|\s*steam appid side\s*=\s*([^\n|]*)/i);
  return `${m?.[1] ?? ""},${side?.[1] ?? ""}`.split(",").map((s) => s.trim()).filter(Boolean);
}

const rows = [];
for (const [appid, expected] of SAMPLE) {
  const name = await steamName(appid);
  await sleep(1500);
  let page = name ? await wikitext(name) : { text: null };
  await sleep(1500);
  let via = "title";
  if (!page.text && name) {
    const titles = await search(name);
    await sleep(1500);
    for (const t of titles) {
      const cand = await wikitext(t);
      await sleep(1500);
      if (cand.text && steamIds(cand.text).includes(String(appid))) { page = cand; via = "search"; break; }
    }
  }
  const t = page.text ?? "";
  const row = {
    appid, steamName: name, pcgwTitle: page.title ?? null, via: page.text ? via : "NOT FOUND",
    appidMatches: page.text ? steamIds(t).includes(String(appid)) : null,
    hasMultiplayerTemplate: /\{\{\s*Network\/Multiplayer/i.test(t),
    online: field(t, "online play"), onlinePlayers: field(t, "online play players"), onlineModes: field(t, "online play modes"),
    local: field(t, "local play"), localPlayers: field(t, "local play players"), localModes: field(t, "local play modes"),
    lanPlayers: field(t, "lan play players"),
    expectedOnlineMax: expected,
  };
  rows.push(row);
  console.log(JSON.stringify(row));
}

const found = rows.filter((r) => r.via !== "NOT FOUND");
const withOnline = rows.filter((r) => r.onlinePlayers && /\d/.test(r.onlinePlayers));
const comparable = withOnline.filter((r) => r.expectedOnlineMax != null);
const match = comparable.filter((r) => Number.parseInt(r.onlinePlayers, 10) === r.expectedOnlineMax);
console.log("\n=== 요약 ===");
console.log(JSON.stringify({
  total: rows.length, pageFound: found.length, appidMatches: rows.filter((r) => r.appidMatches).length,
  hasOnlinePlayerCount: withOnline.length, comparedWithExpected: comparable.length, exactMatch: match.length,
  mismatches: comparable.filter((r) => !match.includes(r)).map((r) => ({ appid: r.appid, name: r.steamName, pcgw: r.onlinePlayers, expected: r.expectedOnlineMax })),
  missingOnlineCount: rows.filter((r) => !withOnline.includes(r)).map((r) => ({ appid: r.appid, name: r.steamName, via: r.via, online: r.online })),
}, null, 2));
