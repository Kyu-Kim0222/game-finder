"use client";
// 메인 검색 화면 (기능 명세 01~03): Steam 연동 + 검색 조건 + 결과
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { SearchFilter, UserProfile } from "@/lib/types";
import type { RecommendResult } from "@/lib/recommend/recommend";
import { filterFromParams, filterToParams } from "@/lib/recommend/query";
import { clearProfile, loadLastQuery, loadProfile, saveLastQuery, saveProfile } from "@/lib/profileStore";
import { FilterForm } from "./FilterForm";
import { GameCard } from "./GameCard";
import { SteamLink } from "./SteamLink";

type Props = { genres: string[]; gameCount: number };

export function Finder({ genres, gameCount }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [filter, setFilter] = useState<SearchFilter>(() => filterFromParams(params));
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [result, setResult] = useState<RecommendResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const search = useCallback(
    async (f: SearchFilter, p: UserProfile | null, offset = 0) => {
      const query = filterToParams(f).toString();
      setBusy(true);
      setError(null);
      if (offset === 0) {
        router.replace(`${pathname}?${query}`, { scroll: false });
        saveLastQuery(query);
      }
      try {
        const res = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, owned: p?.owned ?? [], offset }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        const next = body as RecommendResult;
        setResult((prev) => (offset > 0 && prev ? { ...next, items: [...prev.items, ...next.items], ownedShelf: prev.ownedShelf } : next));
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "검색에 실패했어요");
      } finally {
        setBusy(false);
      }
    },
    [pathname, router],
  );

  // 처음 열 때: 저장된 Steam 정보와 (주소에 조건이 없으면) 마지막 조건을 불러온다
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const p = loadProfile();
    let f = filter;
    if (!params.get("players")) {
      const last = loadLastQuery();
      if (last) f = filterFromParams(new URLSearchParams(last));
    }
    setProfile(p);
    setFilter(f);
    if (params.get("players")) void search(f, p);
  }, [filter, params, search]);

  const onLinked = (p: UserProfile) => {
    saveProfile(p);
    setProfile(p);
    void search(filter, p);
  };
  const onUnlink = () => {
    clearProfile();
    setProfile(null);
    setResult(null);
  };

  return (
    <div className="flex flex-col gap-6">
      <SteamLink profile={profile} tasteSummary={result?.tasteSummary ?? []} onLinked={onLinked} onUnlink={onUnlink} />
      <FilterForm filter={filter} genres={genres} linked={!!profile} busy={busy} onChange={setFilter} onSearch={() => search(filter, profile)} />

      {gameCount === 0 && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
          아직 게임 데이터를 모으는 중이에요. 잠시 후 다시 와 주세요.
        </p>
      )}
      {error && <p className="text-rose-600">{error}</p>}

      {result && (
        <section aria-live="polite" className="flex flex-col gap-6">
          {result.ownedShelf.length > 0 && (
            <div className="flex flex-col gap-2">
              <h2 className="text-lg font-bold">이미 가진 게임 중 같이 할 수 있는 게임</h2>
              <div className="flex snap-x gap-3 overflow-x-auto pb-2">
                {result.ownedShelf.map((it) => (
                  <div key={it.game.appid} className="w-60 shrink-0 snap-start">
                    <GameCard item={it} compactView />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">추천 게임 {result.total.toLocaleString("ko-KR")}개</h2>
            {result.total === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-zinc-600 dark:text-zinc-400">
                <p>조건에 맞는 게임이 없어요.</p>
                {result.hint && <p className="mt-1 text-sm">{result.hint}</p>}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {result.items.map((it) => (
                  <GameCard key={it.game.appid} item={it} />
                ))}
              </div>
            )}
            {result.items.length < result.total && (
              <button
                onClick={() => search(filter, profile, result.items.length)}
                disabled={busy}
                className="self-center rounded-lg border px-6 py-2 hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800"
              >
                {busy ? "불러오는 중…" : "더 보기"}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
