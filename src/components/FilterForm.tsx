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
  `rounded-md border px-2.5 py-1 text-[13px] font-medium transition ${
    on ? "border-mint/60 bg-mint/15 text-mint" : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600 hover:text-white"
  }`;
const section = "flex flex-col gap-3 border-b border-zinc-800 py-5";
const heading = "text-xs font-semibold tracking-wide text-zinc-400";
const check = "flex items-center gap-2.5 py-0.5 text-sm text-zinc-200";
const stepBtn = "grid h-9 w-10 place-items-center rounded-md bg-zinc-800 text-lg text-white transition hover:bg-zinc-700 disabled:opacity-30";

// 왼쪽 필터 막대 (ADR-0013). 기능은 그대로, 세로로 쌓아 보여준다.
export function FilterForm({ filter: f, genres, linked, busy, onChange, onSearch }: Props) {
  const set = (patch: Partial<SearchFilter>) => onChange({ ...f, ...patch });
  const valid = isValidFilter(f);
  // 혼자 하기만 고르면 인원수는 보지 않는다 (FR-13)
  const soloOnly = f.modes.length > 0 && f.modes.every((m) => m === "single");
  const players = (n: number) => set({ players: Math.min(16, Math.max(2, n)) });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSearch();
      }}
      className="flex flex-col rounded-xl border border-zinc-800 bg-[#131518] px-5 pb-5"
    >
      <fieldset className={`${section} ${soloOnly ? "opacity-40" : ""}`} disabled={soloOnly}>
        <legend className={`${heading} float-left mb-3`}>인원수</legend>
        <div className="clear-left flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-1">
          <button type="button" aria-label="인원 줄이기" className={stepBtn} disabled={f.players <= 2} onClick={() => players(f.players - 1)}>
            −
          </button>
          <span className="font-mono text-lg text-white" aria-live="polite">
            {soloOnly ? "혼자" : f.players >= 16 ? "16명+" : `${f.players}명`}
          </span>
          <button type="button" aria-label="인원 늘리기" className={stepBtn} disabled={f.players >= 16} onClick={() => players(f.players + 1)}>
            +
          </button>
        </div>
        {soloOnly && <p className="text-xs text-zinc-400">혼자 하기만 고르면 인원수는 보지 않아요</p>}
      </fieldset>

      <fieldset className={section}>
        <legend className={`${heading} float-left mb-3`}>
          가격 <span className="font-normal text-zinc-500">(현재 Steam 가격)</span>
        </legend>
        <div className="clear-left flex items-center gap-2 font-mono text-sm">
          <input
            aria-label="최소 가격"
            type="number"
            min={0}
            step={1000}
            value={f.priceMin}
            onChange={(e) => set({ priceMin: Math.max(0, Number(e.target.value) || 0) })}
            className="field w-0 flex-1 px-2.5 py-2"
          />
          <span className="text-zinc-500">~</span>
          <span className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-zinc-100">{priceLabel(f.priceMax)}</span>
        </div>
        <input
          aria-label="최대 가격"
          type="range"
          min={0}
          max={PRICE_CAP}
          step={5000}
          value={Math.min(f.priceMax, PRICE_CAP)}
          onChange={(e) => set({ priceMax: Number(e.target.value) })}
        />
        {!valid && f.priceMin > f.priceMax && <p className="text-xs text-rose-400">가격 범위를 확인해 주세요</p>}
      </fieldset>

      <label className={section}>
        <span className={heading}>최소 평가</span>
        <select value={f.minReviewScore} onChange={(e) => set({ minReviewScore: Number(e.target.value) })} className="field px-3 py-2 text-sm">
          {REVIEW_LEVELS.map((r) => (
            <option key={r.score} value={r.score}>
              {r.score === 0 ? r.label : `${r.label} 이상`}
            </option>
          ))}
        </select>
      </label>

      <fieldset className={section}>
        <legend className={`${heading} float-left mb-2`}>
          플레이 방식 <span className="font-normal text-zinc-500">(하나라도 맞으면)</span>
        </legend>
        <div className="clear-left flex flex-col gap-1.5">
          {MODES.map((m) => (
            <label key={m.value} className={check}>
              <input type="checkbox" checked={f.modes.includes(m.value)} onChange={() => set({ modes: toggle(f.modes, m.value) })} />
              {m.label}
            </label>
          ))}
        </div>
        {f.modes.length === 0 && <p className="text-xs text-rose-400">플레이 방식을 하나 이상 골라 주세요</p>}
      </fieldset>

      {genres.length > 0 && (
        <fieldset className={section}>
          <legend className={`${heading} float-left mb-2`}>
            장르 <span className="font-normal text-zinc-500">(안 고르면 전체)</span>
          </legend>
          <div className="clear-left flex flex-wrap gap-1.5">
            {genres.slice(0, 14).map((g) => (
              <button type="button" key={g} aria-pressed={f.genres.includes(g)} className={chip(f.genres.includes(g))} onClick={() => set({ genres: toggle(f.genres, g) })}>
                {g}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className={section}>
        <span className={heading}>기타</span>
        <div className="flex flex-col gap-1.5">
          <label className={check}>
            <input type="checkbox" checked={f.koreanOnly} onChange={(e) => set({ koreanOnly: e.target.checked })} /> 한국어 지원만
          </label>
          <label className={check}>
            <input type="checkbox" checked={f.onSaleOnly} onChange={(e) => set({ onSaleOnly: e.target.checked })} /> 할인 중만
          </label>
          <label className={check}>
            <input type="checkbox" checked={f.includeUnknownPlayers} onChange={(e) => set({ includeUnknownPlayers: e.target.checked })} />
            인원 정보 없는 게임도 보기
          </label>
        </div>
        {linked && (
          <label className="flex items-center justify-between gap-2 text-sm text-zinc-200">
            보유 게임
            <select value={f.owned} onChange={(e) => set({ owned: e.target.value as SearchFilter["owned"] })} className="field px-2 py-1.5 text-sm">
              <option value="notOwned">안 가진 게임만</option>
              <option value="owned">가진 게임만</option>
              <option value="all">모두</option>
            </select>
          </label>
        )}
        <label className="flex items-center justify-between gap-2 text-sm text-zinc-200">
          정렬
          <select value={f.sort} onChange={(e) => set({ sort: e.target.value as SortOrder })} className="field px-2 py-1.5 text-sm">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <button disabled={!valid || busy} className="btn-primary mt-5 h-12 text-base">
        {busy ? "찾는 중…" : "게임 찾기"}
      </button>
      <button type="button" onClick={() => onChange(DEFAULT_FILTER)} className="mt-1 h-10 text-[13px] text-zinc-400 transition hover:text-white">
        초기화
      </button>
    </form>
  );
}
