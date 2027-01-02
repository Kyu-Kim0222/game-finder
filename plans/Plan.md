# Plan.md — 설계 및 기획

> 상태: **초안 v0.2** · "어떻게 만드는가"를 정의합니다. 근거가 되는 요구사항은 `specs/Spec.md`, 중요한 결정의 이유는 `plans/decisions/`에 있습니다.

## 1. 제품 형태
- **1차: 웹사이트** (모바일 브라우저 대응). 2차: 디스코드 봇을 같은 서버에 추가 — ADR-0001

## 2. 기술 스택 (모두 무료 범위)
| 영역 | 결정 | 근거 |
|------|------|------|
| 언어 | TypeScript | 화면·서버·수집 스크립트를 한 언어로 |
| 웹 프레임워크 | Next.js (App Router) | 화면 + 서버 API를 한 프로젝트로. API 키를 서버에만 둘 수 있음 — ADR-0001 |
| 스타일 | Tailwind CSS | 빠른 화면 작업, 모바일 대응 쉬움 |
| 배포 | Vercel Hobby (무료) | ADR-0001 |
| 데이터 저장 | **1차는 DB 없음.** 수집한 게임 목록을 JSON 파일로 저장 | ADR-0002 |
| 정기 수집 | GitHub Actions 예약 실행 (공개 저장소 무료, 비공개도 월 무료 시간 안) | ADR-0002 |
| 캐시 | Next.js 내장 fetch 캐시 (가격 6시간) | 외부 API 요청 절약 (NFR-03) |
| 테스트 | Vitest (단위), Playwright (화면, 2차) | |
| 사용자 설정 저장 | 브라우저 localStorage | 서버에 개인정보 저장 안 함 (NFR-05) |

## 3. 아키텍처 개요
```
[매일 1회 · GitHub Actions 수집 스크립트]
   PCGamingWiki(인원수) + Steam 상점(가격·분류·평가) + Steam 리뷰(전체·한국어)
        └─▶ data/games.json (멀티 게임 목록 스냅샷) ─▶ 저장소에 커밋 ─▶ Vercel 자동 재배포

[사용자 요청 시 · Vercel]
 브라우저 ─▶ Next.js 화면
          ─▶ /api/steam/profile   → Steam Web API (보유 게임)         ※ 키는 서버에만
          ─▶ /api/recommend       → games.json 필터 + 점수 계산
          ─▶ /api/prices/[appid]  → ITAD(판매처·역대 최저가), gg.deals(키 판매처), 환율  ※ 6시간 캐시
```

## 4. 외부 API 연동 계획
| API | 용도 | 키 | 호출 시점 | 관련 FR | 조사 |
|-----|------|----|---------|--------|------|
| Steam Web API `GetOwnedGames`, `ResolveVanityURL` | 보유 게임·플레이 시간, 별명→ID | 필요 | 사용자 연동 시 | FR-01, 02 | `docs/research/steam-api.md` |
| Steam 상점 `appdetails` (cc=kr, l=koreana) | 이름, 가격(원화), 분류, 장르, 한국어 지원, Metacritic | 불필요 | 매일 수집 | FR-04, 06, 07 | 〃 |
| Steam 리뷰 `GetAppReviews` (전체 / 한국어) | 평가 등급, 긍정 비율 | 선택 | 매일 수집 | FR-05, 05b | 〃 |
| PCGamingWiki API (문서 원문) | 온라인/로컬 최대 인원 | 불필요 | 매일 수집(오래된 것부터) | FR-04 | ADR-0004 |
| SteamSpy API | 멀티 게임 후보 목록, 사용자 태그 | 불필요 | 매일 수집 | FR-04 | ADR-0005 |
| IsThereAnyDeal API | 판매처별 가격, 역대 최저가 | 필요 | 상세 화면 열 때 (+캐시) | FR-08, 09 | `docs/research/itad-api.md` |
| gg.deals API | 키 판매처 가격 | 필요 | 상세 화면 열 때 (+캐시) | FR-09b | 무료 여부 확인 필요 |
| 환율 API (Frankfurter) | 달러/유로 → 원화 환산 | 불필요 | 하루 1회 캐시 | FR-09 | |

## 5. 데이터 모델
```ts
// data/games.json 의 한 항목 (수집 스크립트가 만듦)
type Game = {
  appid: number;              // Steam 앱 ID (모든 데이터를 잇는 기준 키)
  name: string;               // 한국어 이름 우선
  headerImage: string;
  genres: string[];           // Steam 장르
  singleplayer: boolean;      // Steam 분류 "싱글 플레이어"(2) (FR-13, ADR-0006)
  multiplayer: {
    onlineCoop: boolean; onlinePvp: boolean; local: boolean;   // Steam 분류
    onlineMaxPlayers: number | null;  // PCGamingWiki, 없으면 null
    localMaxPlayers: number | null;
  };
  korean: { interface: boolean; subtitles: boolean; audio: boolean };
  price: { krw: number; initialKrw: number; discountPercent: number; isFree: boolean };
  reviews: {
    all: { score: number; desc: string; positivePercent: number; total: number };
    korean: { score: number; desc: string; positivePercent: number; total: number } | null;
  };
  metacritic: number | null;
  updatedAt: string;          // 수집 시각 (NFR-04)
};

// 사용자 브라우저에만 저장
type UserProfile = { steamId: string; nickname: string; ownedAppIds: number[]; tasteVector: Record<string, number> };
type SearchFilter = { players: number; priceMin: number; priceMax: number; minReviewScore: number;
  modes: ('single'|'onlineCoop'|'onlinePvp'|'local')[];  // 'single'은 인원 조건 없이 singleplayer로 판단 koreanOnly: boolean; genres: string[];
  owned: 'notOwned'|'owned'|'all'; onSaleOnly: boolean; includeUnknownPlayers: boolean; sort: 'recommended'|'rating'|'price'|'discount' };
```

## 6. 추천 로직
1. **필터:** SearchFilter 조건으로 거름. 플레이 방식: `("single" 선택 && singleplayer) || (멀티 유형 하나라도 맞음 && 인원 조건)`. 인원: `max(onlineMaxPlayers, 선택한 유형의 최대 인원) >= players` (멀티 쪽에만 적용).
2. **취향 점수 (0~1, Steam 연동 시):**
   - 보유 게임마다 가중치 = log(1 + 총 플레이 시간(시간)) + 최근 2주 플레이 보너스
   - 장르별로 가중치를 더해 취향 벡터를 만들고 정규화
   - 후보 게임의 장르 벡터와 코사인 유사도
3. **평가 점수 (0~1):** 긍정 비율을 리뷰 수로 보정 (리뷰가 적은 게임이 과대평가되지 않도록, 예: Wilson 하한값)
4. **할인 보너스 (0~1):** 할인율, 현재가가 역대 최저가면 추가 보너스
5. **최종 점수 = 0.5 × 취향 + 0.35 × 평가 + 0.15 × 할인** (미연동 시 0.8 × 평가 + 0.2 × 할인)
   - 가중치는 실제로 써 보고 조정 → 바뀌면 ADR로 기록
6. **추천 이유 문구:** 취향 벡터에서 가장 크게 기여한 장르로 생성
7. **취향 골고루 섞기 (FR-18, ADR-0012):** 추천순일 때 3칸마다 한 칸을 "취향 줄" 게임으로 채운다. 혼자면 취향 상위 3개 종류가 줄, 여럿이면 사람마다 두드러진 종류(자기 비중 ≥ 0.12, 다른 사람 평균보다 +0.08 이상이고 2배 이상, 최대 2개)가 줄. 줄마다 최대 2개, 돌아가며 넣는다.

## 7. 데이터 수집 파이프라인 (ADR-0002)
1. SteamSpy 태그로 멀티 게임 후보(최대 1,500개)와 싱글 게임 후보("Singleplayer" 태그, 최대 1,000개)를 따로 모아 합친다 (ADR-0005, ADR-0006). 최대 인원은 PCGamingWiki 문서 원문에서 읽는다 (ADR-0004).
   - 하루 상세 수집 400개 (약 1시간). 싱글 정보가 없는 예전 데이터부터 다시 모은다.
2. 각 게임의 Steam 상점 정보(한국 지역)와 리뷰 요약(전체, 한국어)을 가져온다 (매일).
   - 요청 사이에 쉬는 시간을 둬서 Steam 요청 제한을 지킨다. 한 번에 다 못 하면 오래된 것부터 나눠서 갱신.
3. 리뷰 100개 미만, DLC, 판매 중지 게임은 뺀다.
4. `data/games.json`으로 저장하고 커밋 → Vercel이 자동 재배포.

## 8. 화면 목록
| 화면 | 주소 | 내용 |
|------|------|------|
| 메인(검색) | `/` | Steam 연동 칸, 검색 조건, 게임 찾기 버튼, 결과 목록 |
| 게임 상세(가격 비교) | `/game/[appid]` | 4번 기능 명세의 가격 비교 화면 |
| 개인정보 처리방침 | `/privacy` | Steam API 약관 요구사항 (NFR-05) |
| 소개 | `/about` | 데이터 출처 표시, Valve와 무관하다는 안내 (NFR-09) |

## 9. 폴더 구조 (구현 단계에서 생성)
```
src/
├── app/            ← 화면과 API 라우트 (Next.js)
├── lib/
│   ├── adapters/   ← 외부 API 감싸는 모듈 (steam.ts, itad.ts, ggdeals.ts, pcgw.ts, fx.ts)
│   ├── recommend/  ← 필터·점수 계산 (순수 함수 → 테스트 쉬움)
│   └── types.ts
scripts/collect/    ← 데이터 수집 스크립트 (GitHub Actions에서 실행)
data/games.json     ← 수집 결과
tests/
```

## 10. 리스크와 대응
| 리스크 | 영향 | 대응 |
|--------|------|------|
| PCGamingWiki 인원 데이터가 빠진 게임이 많음 | 추천 후보 감소 | "인원 정보 없는 게임도 보기" 옵션, Steam 분류로 최소 2인은 보장 |
| ITAD가 KR 미지원 (미지원 국가는 US 가격으로 응답한다는 사례 있음) | 원화 표시 불가 | 달러 + 원화 환산(참고용) |
| Steam 상점 API는 비공식 → 바뀌거나 막힐 수 있음 | 수집 실패 | 어댑터로 감싸 수정 범위 최소화, 수집 실패 시 이전 JSON 유지 |
| 무료 플랜 한도 초과 | 서비스 중단 | 캐시, 수집은 GitHub Actions에서 하므로 Vercel 사용량 적음 |
| 공개 서비스·수익화 시 무료 플랜·API 약관 조건 달라짐 | 비용 발생 | 1차는 나+친구용 비상업 (Q-16), 공개 전 재검토 |

## 11. 같이 고르기 방 (FR-14~16, ADR-0007·0008)
- 화면: `/room` (방 만들기) → `/room/[code]` (방). 방장 여부는 탭의 sessionStorage에 기록.
- 연결: PeerJS. 방장 Peer ID `gamefinder-room-<code>`, 참여자는 임의 ID로 방장에게 접속. 방장 브라우저가 상태의 기준.
- 상태(`src/lib/room/state.ts`, 순수 함수 reducer): `members`, `phase`(setup → picking → spinning → done), `query`, `candidates`(최대 20개, 카드에 필요한 값만), `picks`(참여자 ID → appid, 혼자일 땐 여러 개), `spin`(seed, 구슬 목록), `result`(도착 순서).
- 메시지: 참여자 → 방장 `hello{name}`, `pick{appid}`; 방장 → 모두 `state{...}`. 상태 전체를 보내도 20개 후보라 작다.
- Steam(FR-11, ADR-0009): 참여자 → 방장 `steam{nickname, owned}`. 보유 목록은 방장 브라우저(useRoom 안, sessionStorage)에만, 상태에는 요약(`members[].steam = {nickname, games}`)만. 방장이 찾을 때 `/api/recommend`에 `group[{name, owned}]`, `groupOwnership`을 보내면 `recommendGroup`이 각자 취향 벡터를 같은 무게로 평균 내서 점수를 매기고, 후보마다 `owners`·`reason`을 붙인다.
- 미니게임(`src/lib/minigames/`, FR-17, ADR-0010): `wheel.ts`(당첨 칸을 시드로 정하고 회전량은 거꾸로 계산), `ladder.ts`(시드로 다리 생성, 경로 추적), `oldMaid.ts`(카드 나누기·짝 버리기·뽑기 규칙, 순수 함수). 상태 `spin.kind`, `oldMaid`, 메시지 참여자 → 방장 `om{index}`.
- 추첨(`src/lib/roulette/`): 시드 난수(mulberry32) + 고정 시간 간격 물리, 원(구슬·핀)과 선분(벽·경사로) 충돌만. 삼각함수를 쓰지 않아 브라우저마다 결과가 같다. 결승선에 먼저 닿은 순서 = 순위.
- 화면 디자인(ADR-0013, ADR-0011 대체): 흑연색 바탕 + 민트 강조색의 다크 대시보드. 검색 화면은 왼쪽 조건 막대 + 오른쪽 결과 표(`src/components/GameRow.tsx`). 공통 클래스 `panel`, `btn-primary`, `btn-ghost`, `field`는 `src/app/globals.css`, 상단 막대는 `src/components/SiteHeader.tsx`.

## 변경 이력
- 2026-12-10: 뼈대 작성
- 2026-12-10: v0.2 — 스택·아키텍처·데이터 모델·추천 로직·수집 파이프라인·화면 목록 작성
- 2026-12-10: 수집 파이프라인에 SteamSpy 후보 목록 반영 (ADR-0005)
- 2026-12-10: 싱글 게임 추천 반영 — 데이터 모델·필터·수집 (ADR-0006)
- 2026-12-10: 같이 고르기 방(11절) 추가 (ADR-0007, ADR-0008)
- 2026-12-10: 방에서 각자 Steam 연결 + 취향 합치기 (FR-11, ADR-0009)
- 2026-12-10: 미니게임(룰렛·사다리·도둑잡기) 추가 (FR-17, ADR-0010)
- 2026-12-15: 화면 디자인 다크 테마로 통일 (ADR-0011)
- 2026-12-15: 6절에 취향 골고루 섞기 추가 (FR-18, ADR-0012)
- 2026-12-17: 화면 디자인을 다크 대시보드(왼쪽 조건 막대 + 결과 표)로 변경 (ADR-0013)
