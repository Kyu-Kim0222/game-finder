// 게임 데이터 수집 스크립트 (ADR-0002, Plan.md 7절). GitHub Actions에서 매일 실행한다.
// 실행: npm run collect -- [--limit 400] [--max-games 1500] [--max-single 1000] [--min-reviews 300]
//  1) SteamSpy 태그로 멀티 게임 후보와 싱글 게임 후보를 모은다 (ADR-0005, ADR-0006)
//  2) 상세 정보가 없거나 오래된 게임부터 limit개: Steam 상점·리뷰, PCGamingWiki 인원, SteamSpy 태그
//  3) 모든 게임의 가격을 한 번에 갱신 (+ ITAD 키가 있으면 역대 최저가)
//  4) data/games.json 저장. 실패한 게임은 이전 데이터를 유지한다.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import type { Game } from "../../src/lib/types";
import { sleep } from "../../src/lib/adapters/http";
import { getAppDetails, getPrices, modesFromCategories } from "../../src/lib/adapters/steamStore";
import { getReviewSummary } from "../../src/lib/adapters/steamReviews";
import { findMultiplayer } from "../../src/lib/adapters/pcgw";
import { getAppsByTag, getTags, type SpyApp } from "../../src/lib/adapters/steamspy";
import * as itad from "../../src/lib/adapters/itad";

const GAMES_FILE = "data/games.json";
const EXCLUDED_FILE = "data/excluded.json";
const TAGS = ["Online Co-Op", "Co-op", "Multiplayer", "PvP", "Online PvP", "Local Co-Op", "Local Multiplayer", "Party Game"];
/** 혼자 하는 게임 후보 (ADR-0006). 멀티 후보와 따로 상한을 둬서 서로 밀어내지 않게 한다 */
const SINGLE_TAGS = ["Singleplayer"];
const DETAIL_MAX_AGE_DAYS = 7;
const EXCLUDED_MAX_AGE_DAYS = 30;

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`);
  const v = i >= 0 ? Number(process.argv[i + 1]) : NaN;
  return Number.isFinite(v) ? v : fallback;
}
const LIMIT = arg("limit", 400);
const MAX_GAMES = arg("max-games", 1500);
const MAX_SINGLE = arg("max-single", 1000);
const MIN_REVIEWS = arg("min-reviews", 300);

const now = () => new Date().toISOString();
const ageDays = (iso: string) => (Date.now() - Date.parse(iso)) / 86_400_000;
const log = (...a: unknown[]) => console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...a);

function readJson<T>(file: string, fallback: T): T {
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : fallback;
}

/** 제외 기록. 예전(문자열) 기록은 "멀티가 없어서" 제외한 것일 수 있어 무시하고 다시 확인한다 (ADR-0006) */
type Excluded = Record<string, string | { at: string; reason: string }>;
const excludedAt = (e: Excluded[string] | undefined) => (e && typeof e === "object" ? e.at : null);

async function tagPool(tags: string[], max: number): Promise<SpyApp[]> {
  const byId = new Map<number, SpyApp>();
  for (const tag of tags) {
    try {
      const apps = await getAppsByTag(tag);
      for (const a of apps) byId.set(a.appid, a);
      log(`태그 "${tag}": ${apps.length}개`);
    } catch (e) {
      log(`태그 "${tag}" 실패:`, String(e));
    }
    await sleep(1500);
  }
  return [...byId.values()]
    .filter((a) => a.totalReviews >= MIN_REVIEWS)
    .sort((a, b) => b.totalReviews - a.totalReviews)
    .slice(0, max);
}

async function candidates(): Promise<SpyApp[]> {
  const multi = await tagPool(TAGS, MAX_GAMES);
  const single = await tagPool(SINGLE_TAGS, MAX_SINGLE);
  const byId = new Map<number, SpyApp>();
  for (const a of [...multi, ...single]) byId.set(a.appid, a);
  log(`멀티 후보 ${multi.length}개, 싱글 후보 ${single.length}개`);
  return [...byId.values()];
}

/** 게임 하나의 상세 정보. 게임이 아니거나 싱글·멀티 분류가 모두 없으면 "exclude" */
async function collectDetails(app: SpyApp, prev?: Game): Promise<Game | "exclude" | null> {
  const store = await getAppDetails(app.appid);
  await sleep(1500);
  if (!store) return null;
  const modes = modesFromCategories(store.categoryIds);
  if (store.type !== "game" || (!modes.anyMultiplayer && !modes.singleplayer) || !store.price) return "exclude";

  const all = await getReviewSummary(app.appid, "all");
  await sleep(1000);
  const korean = await getReviewSummary(app.appid, "koreana");
  await sleep(1000);
  if (!all) return null;

  let pcgw = null;
  try {
    pcgw = await findMultiplayer(app.name, app.appid);
  } catch (e) {
    log(`  PCGamingWiki 실패 ${app.appid}:`, String(e));
  }
  let tags = prev?.tags ?? [];
  try {
    tags = await getTags(app.appid);
  } catch {
    /* 태그는 없어도 된다 */
  }
  await sleep(1100);

  return {
    appid: app.appid,
    name: store.name,
    englishName: app.name,
    headerImage: store.headerImage,
    genres: store.genres,
    tags,
    singleplayer: modes.singleplayer,
    multiplayer: {
      onlineCoop: modes.onlineCoop || !!pcgw?.onlineCoop,
      onlinePvp: modes.onlinePvp || !!pcgw?.onlinePvp,
      local: modes.local || !!pcgw?.local,
      onlineMaxPlayers: pcgw?.onlineMaxPlayers ?? null,
      localMaxPlayers: pcgw?.localMaxPlayers ?? null,
    },
    korean: store.korean,
    price: store.price,
    reviews: { all, korean: korean && korean.total > 0 ? korean : null },
    metacritic: store.metacritic,
    itad: prev?.itad ?? null,
    pcgwTitle: pcgw?.title ?? null,
    detailsUpdatedAt: now(),
    priceUpdatedAt: now(),
  };
}

async function refreshPrices(games: Map<number, Game>) {
  const ids = [...games.keys()];
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    try {
      const prices = await getPrices(batch);
      for (const [id, p] of prices) {
        const g = games.get(id);
        if (g && p) games.set(id, { ...g, price: p, priceUpdatedAt: now() });
      }
    } catch (e) {
      log("가격 갱신 실패:", String(e));
    }
    await sleep(1500);
  }
}

async function refreshItad(games: Map<number, Game>) {
  if (!itad.hasItadKey()) {
    log("ITAD_API_KEY 없음 → 역대 최저가 수집 건너뜀");
    return;
  }
  for (const g of games.values()) {
    if (g.itad) continue;
    try {
      const id = await itad.lookupItadId(g.appid);
      if (id) games.set(g.appid, { ...g, itad: { id, historyLowKrw: null } });
    } catch (e) {
      log(`ITAD lookup 실패 ${g.appid}:`, String(e));
    }
    await sleep(400);
  }
  const withId = [...games.values()].filter((g) => g.itad);
  for (let i = 0; i < withId.length; i += 100) {
    const batch = withId.slice(i, i + 100);
    try {
      const res = await itad.getPrices(batch.map((g) => g.itad!.id));
      const byItad = new Map(res.map((r) => [r.itadId, r]));
      for (const g of batch) {
        const r = byItad.get(g.itad!.id);
        if (r) games.set(g.appid, { ...g, itad: { id: g.itad!.id, historyLowKrw: r.historyLowKrw } });
      }
    } catch (e) {
      log("ITAD 가격 실패:", String(e));
    }
    await sleep(1000);
  }
}

async function main() {
  const existing = readJson<Game[]>(GAMES_FILE, []);
  const excluded = readJson<Excluded>(EXCLUDED_FILE, {});
  const games = new Map(existing.map((g) => [g.appid, g]));
  log(`기존 ${games.size}개, 제외 ${Object.keys(excluded).length}개 / limit=${LIMIT}, max=${MAX_GAMES}+${MAX_SINGLE}, minReviews=${MIN_REVIEWS}`);

  const pool = await candidates();
  log(`후보 ${pool.length}개`);
  if (pool.length > 0) {
    const poolIds = new Set(pool.map((a) => a.appid));
    for (const id of games.keys()) if (!poolIds.has(id)) games.delete(id);
  }

  // 싱글 정보가 없는 예전 데이터는 오래된 것으로 보고 먼저 다시 모은다 (ADR-0006)
  const needsUpdate = (g: Game | undefined) =>
    !g || g.singleplayer === undefined || ageDays(g.detailsUpdatedAt) > DETAIL_MAX_AGE_DAYS;
  const order = (g: Game | undefined) => (!g || g.singleplayer === undefined ? "" : g.detailsUpdatedAt);
  const todo = pool
    .filter((a) => {
      const at = excludedAt(excluded[a.appid]);
      if (at && ageDays(at) < EXCLUDED_MAX_AGE_DAYS) return false;
      return needsUpdate(games.get(a.appid));
    })
    .sort((a, b) => {
      return order(games.get(a.appid)).localeCompare(order(games.get(b.appid))) || b.totalReviews - a.totalReviews;
    })
    .slice(0, LIMIT);
  log(`상세 수집 대상 ${todo.length}개`);

  let done = 0;
  for (const app of todo) {
    try {
      const r = await collectDetails(app, games.get(app.appid));
      if (r === "exclude") {
        excluded[app.appid] = { at: now(), reason: "notPlayable" };
        games.delete(app.appid);
      } else if (r) {
        games.set(app.appid, r);
      }
    } catch (e) {
      log(`  실패 ${app.appid} ${app.name}:`, String(e));
    }
    done++;
    if (done % 25 === 0) log(`  ${done}/${todo.length}`);
  }

  const freshlyCollected = new Set(todo.map((a) => a.appid));
  const stalePrices = new Map([...games].filter(([id]) => !freshlyCollected.has(id)));
  await refreshPrices(stalePrices);
  for (const [id, g] of stalePrices) games.set(id, g);
  await refreshItad(games);

  const out = [...games.values()].sort((a, b) => b.reviews.all.total - a.reviews.all.total);
  writeFileSync(GAMES_FILE, JSON.stringify(out) + "\n");
  writeFileSync(EXCLUDED_FILE, JSON.stringify(excluded) + "\n");
  const multi = out.filter((g) => g.multiplayer.onlineCoop || g.multiplayer.onlinePvp || g.multiplayer.local);
  log(
    `저장: 게임 ${out.length}개 (멀티 ${multi.length}개, 싱글 지원 ${out.filter((g) => g.singleplayer).length}개, ` +
      `싱글 전용 ${out.length - multi.length}개, 인원 정보 있음 ${out.filter((g) => g.multiplayer.onlineMaxPlayers).length}개)`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
