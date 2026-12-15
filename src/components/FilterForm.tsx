"use client";
// 검색 조건 (기능 명세 02)
import type { PlayMode, SearchFilter, SortOrder } from "@/lib/types";
import { REVIEW_LEVELS } from "@/lib/recommend/constants";
import { DEFAULT_FILTER, PRICE_CAP, isValidFilter } from "@/lib/recommend/query";

const MODES: { value: PlayMode; label: string }[] = [
  { value: "single", label: "혼자 하기(싱글)" },
  { value: "onlineCoop", label: "온라인 협동" },
  { value: "onlinePvp", label: "온라인 대전" },
  { value: "local", label: "로컬(한 화면)" },
];
const SORTS: { value: SortOrder; label: string }[] = [
  { value: "recommended", label: "추천순" },
  { value: "rating", label: "평가순" },
  { value: "price", label: "가격 낮은순" },
  { value: "discount", label: "할인율 높은순" },
];

type Props = {
  filter: SearchFilter;
  genres: string[];
  linked: boolean;
  busy: boolean;
  onChange: (f: SearchFilter) => void;
  onSearch: () => void;
};

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const priceLabel = (n: number) => (n >= PRICE_CAP ? "상한 없음" : `${n.toLocaleString("ko-KR")}원`);
const chip = (on: boolean) =>
  `rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
    on
      ? "border-transparent bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md shadow-fuchsia-900/40"
      : "border-white/10 bg-white/5 text-zinc-300 hover:border-violet-400/50 hover:text-white"
  }`;
const label = "text-xs font-bold uppercase tracking-wider text-zinc-400";
const smallSelect = "field px-2 py-1 text-sm";

export function FilterForm({ filter: f, genres, linked, busy, onChange, onSearch }: Props) {
  const set = (patch: Partial<SearchFilter>) => onChange({ ...f, ...patch });
  const valid = isValidFilter(f);
  // 혼자 하기만 고르면 인원수는 보지 않는다 (FR-13)
  const soloOnly = f.modes.length > 0 && f.modes.every((m) => m === "single");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSearch();
      }}
      className="panel flex flex-col gap-6 p-5 sm:p-6"
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <label className={`flex flex-col gap-2 text-sm ${soloOnly ? "opacity-40" : ""}`}>
          <span className={label}>인원수</span>
          <span className="text-2xl font-black text-white">
            {soloOnly ? "혼자" : f.players >= 16 ? "16명 이상" : `${f.players}명`}
            {soloOnly && <span className="ml-2 text-xs font-normal text-zinc-400">혼자 하기만 고르면 인원수는 보지 않아요</span>}
          </span>
          <input
            type="range"
            min={2}
            max={16}
            value={f.players}
            disabled={soloOnly}
            onChange={(e) => set({ players: Number(e.target.value) })}
          />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          <span className={label}>최소 평가</span>
          <select
            value={f.minReviewScore}
            onChange={(e) => set({ minReviewScore: Number(e.target.value) })}
            className="field px-3 py-2.5"
          >
            {REVIEW_LEVELS.map((r) => (
              <option key={r.score} value={r.score}>
                {r.score === 0 ? r.label : `${r.label} 이상`}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="flex flex-col gap-2 text-sm sm:col-span-2">
          <legend className={`${label} mb-2`}>
            가격 <span className="normal-case tracking-normal font-normal text-zinc-500">(현재 Steam 가격)</span>
          </legend>
          <span className="text-lg font-bold text-white">
            {priceLabel(f.priceMin)} ~ {priceLabel(f.priceMax)}
          </span>
          <div className="flex items-center gap-3">
            <input
              aria-label="최소 가격"
              type="number"
              min={0}
              step={1000}
              value={f.priceMin}
              onChange={(e) => set({ priceMin: Math.max(0, Number(e.target.value) || 0) })}
              className="field w-28 px-3 py-1.5"
            />
            <span className="text-zinc-500">~</span>
            <input
              aria-label="최대 가격"
              type="range"
              min={0}
              max={PRICE_CAP}
              step={5000}
              value={Math.min(f.priceMax, PRICE_CAP)}
              onChange={(e) => set({ priceMax: Number(e.target.value) })}
              className="flex-1"
            />
          </div>
          {!valid && f.priceMin > f.priceMax && <p className="text-rose-400">가격 범위를 확인해 주세요</p>}
        </fieldset>
        <fieldset className="flex flex-col gap-2 text-sm sm:col-span-2">
          <legend className={`${label} mb-2`}>
            플레이 방식 <span className="normal-case tracking-normal font-normal text-zinc-500">(하나라도 맞으면 보여줘요)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {MODES.map((m) => (
              <button type="button" key={m.value} className={chip(f.modes.includes(m.value))} onClick={() => set({ modes: toggle(f.modes, m.value) })}>
                {m.label}
              </button>
            ))}
          </div>
          {f.modes.length === 0 && <p className="text-rose-400">플레이 방식을 하나 이상 골라 주세요</p>}
        </fieldset>
        {genres.length > 0 && (
          <fieldset className="flex flex-col gap-2 text-sm sm:col-span-2">
            <legend className={`${label} mb-2`}>
              장르 <span className="normal-case tracking-normal font-normal text-zinc-500">(안 고르면 전체)</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {genres.slice(0, 14).map((g) => (
                <button type="button" key={g} className={chip(f.genres.includes(g))} onClick={() => set({ genres: toggle(f.genres, g) })}>
                  {g}
                </button>
              ))}
            </div>
          </fieldset>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-white/10 pt-5 text-sm text-zinc-300">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={f.koreanOnly} onChange={(e) => set({ koreanOnly: e.target.checked })} /> 한국어 지원만
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={f.onSaleOnly} onChange={(e) => set({ onSaleOnly: e.target.checked })} /> 할인 중만
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={f.includeUnknownPlayers} onChange={(e) => set({ includeUnknownPlayers: e.target.checked })} />
          인원 정보 없는 게임도 보기
        </label>
        {linked && (
          <label className="flex items-center gap-2">
            보유 게임
            <select
              value={f.owned}
              onChange={(e) => set({ owned: e.target.value as SearchFilter["owned"] })}
              className={smallSelect}
            >
              <option value="notOwned">안 가진 게임만</option>
              <option value="owned">가진 게임만</option>
              <option value="all">모두</option>
            </select>
          </label>
        )}
        <label className="flex items-center gap-2">
          정렬
          <select
            value={f.sort}
            onChange={(e) => set({ sort: e.target.value as SortOrder })}
            className={smallSelect}
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex gap-2">
        <button disabled={!valid || busy} className="btn-primary flex-1 py-3.5 text-lg">
          {busy ? "찾는 중…" : "🎮 게임 찾기"}
        </button>
        <button type="button" onClick={() => onChange(DEFAULT_FILTER)} className="btn-ghost px-5 text-sm">
          초기화
        </button>
      </div>
    </form>
  );
}
