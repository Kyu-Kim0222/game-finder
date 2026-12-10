// T-003, T-004, T-007 확인용 1회성 조사 스크립트 (기능 코드 아님).
// 실행: node --env-file=.env.local scripts/research/check-apis.mjs [SteamID64]
// 출력에는 API 키가 절대 나오지 않도록 가린다.

const STEAM_KEY = process.env.STEAM_API_KEY ?? "";
const ITAD_KEY = process.env.ITAD_API_KEY ?? "";
const steamId = process.argv[2] ?? "";

// 협동 게임 샘플: It Takes Two, Valheim, Deep Rock Galactic, Lethal Company, Stardew Valley
const APPIDS = [1426210, 892970, 548430, 1966720, 413150];

const redact = (s) => {
  let out = String(s);
  for (const k of [STEAM_KEY, ITAD_KEY]) if (k) out = out.split(k).join("***");
  return out;
};
const log = (title, value) =>
  console.log(`\n=== ${title} ===\n` + redact(typeof value === "string" ? value : JSON.stringify(value, null, 2)));

async function get(url, init) {
  try {
    const res = await fetch(url, init);
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { body = text.slice(0, 300); }
    return { status: res.status, body };
  } catch (e) {
    return { status: "ERROR", body: String(e) };
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

log("환경", { hasSteamKey: !!STEAM_KEY, hasItadKey: !!ITAD_KEY, steamIdGiven: !!steamId });

// ---- T-003: Steam 상점 appdetails (한국 지역, 한국어) ----
for (const id of APPIDS) {
  const r = await get(`https://store.steampowered.com/api/appdetails?appids=${id}&cc=kr&l=koreana`);
  const d = r.body?.[id]?.data;
  log(`Steam appdetails ${id}`, d ? {
    status: r.status, name: d.name, type: d.type, is_free: d.is_free,
    price_overview: d.price_overview ?? null,
    metacritic: d.metacritic ?? null,
    categories: (d.categories ?? []).map((c) => `${c.id}:${c.description}`),
    genres: (d.genres ?? []).map((g) => `${g.id}:${g.description}`),
    supported_languages_has_korean: /한국어|Korean/.test(d.supported_languages ?? ""),
    supported_languages_sample: (d.supported_languages ?? "").slice(0, 200),
  } : r);
  await sleep(1500);
}

// ---- T-003: Steam 리뷰 요약 (전체 / 한국어) ----
for (const id of APPIDS.slice(0, 3)) {
  for (const lang of ["all", "koreana"]) {
    const params = new URLSearchParams({ appid: String(id), num_per_page: "0", "languages[0]": lang, display_language: "koreana" });
    const r = await get(`https://api.steampowered.com/IUserReviewsService/GetAppReviews/v1/?${params}`);
    log(`GetAppReviews ${id} (${lang})`, { status: r.status, query_summary: r.body?.response?.query_summary ?? r.body?.query_summary ?? r.body });
    // 비교용: 예전 상점 엔드포인트
    const r2 = await get(`https://store.steampowered.com/appreviews/${id}?json=1&num_per_page=0&purchase_type=all&language=${lang}&l=koreana`);
    log(`store appreviews ${id} (${lang})`, { status: r2.status, query_summary: r2.body?.query_summary ?? r2.body });
    await sleep(1000);
  }
}

// ---- T-003: 보유 게임 (테스트 프로필) ----
if (STEAM_KEY && steamId) {
  const r = await get(`https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${STEAM_KEY}&steamid=${steamId}&include_appinfo=1&include_played_free_games=1`);
  const games = r.body?.response?.games ?? [];
  log("GetOwnedGames", { status: r.status, game_count: r.body?.response?.game_count ?? null, visible: games.length > 0,
    top5_by_playtime: games.sort((a, b) => b.playtime_forever - a.playtime_forever).slice(0, 5).map((g) => ({ appid: g.appid, name: g.name, hours: Math.round(g.playtime_forever / 60) })) });
  const v = await get(`https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${STEAM_KEY}&vanityurl=gabelogannewell`);
  log("ResolveVanityURL (예시 별명)", { status: v.status, body: v.body });
}

// ---- T-004: ITAD ----
if (ITAD_KEY) {
  const ids = [];
  for (const id of APPIDS.slice(0, 3)) {
    const r = await get(`https://api.isthereanydeal.com/games/lookup/v1?key=${ITAD_KEY}&appid=${id}`);
    log(`ITAD lookup ${id}`, r);
    if (r.body?.game?.id) ids.push(r.body.game.id);
  }
  for (const country of ["KR", "US"]) {
    const p = await get(`https://api.isthereanydeal.com/games/prices/v3?key=${ITAD_KEY}&country=${country}&deals=false&vouchers=true`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ids.slice(0, 1)) });
    const deals = p.body?.[0]?.deals ?? [];
    log(`ITAD prices (${country}) 첫 게임`, { status: p.status, count: deals.length,
      sample: deals.slice(0, 8).map((d) => ({ shop: d.shop?.name, price: d.price, regular: d.regular, cut: d.cut, drm: d.drm?.map((x) => x.name) })),
      historyLow: p.body?.[0]?.historyLow ?? null, raw_if_error: deals.length ? undefined : p.body });
    const h = await get(`https://api.isthereanydeal.com/games/historylow/v1?key=${ITAD_KEY}&country=${country}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ids.slice(0, 1)) });
    log(`ITAD historylow (${country})`, h);
  }
  const shops = await get(`https://api.isthereanydeal.com/service/shops/v1?country=KR`);
  log("ITAD shops (KR)", { status: shops.status, count: Array.isArray(shops.body) ? shops.body.length : null,
    names: Array.isArray(shops.body) ? shops.body.map((s) => s.title ?? s.name) : shops.body });
}

// ---- T-007: PCGamingWiki 인원수 ----
for (const id of APPIDS) {
  const params = new URLSearchParams({
    action: "cargoquery", format: "json",
    tables: "Infobox_game,Multiplayer",
    join_on: "Infobox_game._pageID=Multiplayer._pageID",
    fields: "Infobox_game._pageName=page,Multiplayer.Local_players=local,Multiplayer.LAN_players=lan,Multiplayer.Online_players=online,Multiplayer.Online_modes=online_modes,Multiplayer.Local_modes=local_modes",
    where: `Infobox_game.Steam_AppID HOLDS "${id}"`,
  });
  const r = await get(`https://www.pcgamingwiki.com/w/api.php?${params}`);
  log(`PCGamingWiki ${id}`, { status: r.status, result: r.body?.cargoquery ?? r.body });
  await sleep(500);
}
console.log("\n완료");
