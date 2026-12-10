// 공통 타입 — plans/Plan.md 5절 "데이터 모델"을 코드로 옮긴 것.
// Plan이 바뀌면 이 파일도 함께 바꾼다.

/** 멀티 유형 (FR-03, Q-13) */
export type MultiplayerMode = "onlineCoop" | "onlinePvp" | "local";
/** 플레이 방식: 멀티 유형 + 혼자 하기 (FR-13, ADR-0006) */
export type PlayMode = MultiplayerMode | "single";

/** Steam 평가 요약 (FR-05, FR-05b) */
export type ReviewSummary = {
  /** Steam 평가 등급 숫자 (review_score) */
  score: number;
  /** Steam 평가 등급 문구 (review_score_desc), 예: "매우 긍정적" */
  desc: string;
  positivePercent: number;
  total: number;
};

/** data/games.json 의 한 항목. 수집 스크립트(scripts/collect)가 만든다. (ADR-0002) */
export type Game = {
  /** Steam 앱 ID — 모든 데이터를 잇는 기준 키 */
  appid: number;
  /** 한국어 이름 우선 */
  name: string;
  /** Steam 영어 이름 (PCGamingWiki 조회용) */
  englishName: string;
  headerImage: string;
  /** Steam 장르 (한국어) */
  genres: string[];
  /** SteamSpy 사용자 태그 상위 10개 (영어). 취향 분석용 */
  tags: string[];
  /** Steam 분류 "싱글 플레이어"(2)가 있으면 true (FR-13, ADR-0006) */
  singleplayer: boolean;
  multiplayer: {
    onlineCoop: boolean;
    onlinePvp: boolean;
    local: boolean;
    /** PCGamingWiki 기준 온라인 최대 인원, 모르면 null (ADR-0004) */
    onlineMaxPlayers: number | null;
    localMaxPlayers: number | null;
  };
  /** Steam 상점 언어 목록 기준. 인터페이스/자막 구분은 불가 (docs/research/steam-api.md) */
  korean: { supported: boolean; audio: boolean };
  /** Steam 한국 상점 가격(원화) (FR-07, NFR-07) */
  price: { krw: number; initialKrw: number; discountPercent: number; isFree: boolean };
  reviews: {
    all: ReviewSummary;
    /** 한국어 리뷰 기준, 데이터가 없으면 null */
    korean: ReviewSummary | null;
  };
  /** Metacritic 점수, 없으면 null (ADR-0003) */
  metacritic: number | null;
  /** ITAD 게임 ID와 역대 최저가(원). ITAD 키가 없으면 null */
  itad: { id: string; historyLowKrw: number | null } | null;
  /** PCGamingWiki 문서 제목 (출처 표시용) */
  pcgwTitle: string | null;
  /** 상세 정보(평가·인원 등) 수집 시각 ISO 문자열 */
  detailsUpdatedAt: string;
  /** 가격 수집 시각 ISO 문자열 (NFR-04) */
  priceUpdatedAt: string;
};

/** 보유 게임 하나와 플레이 시간(분) */
export type OwnedGame = { appid: number; minutes: number; minutes2w: number };

/** 브라우저에만 저장하는 사용자 정보 (NFR-05). 취향 벡터는 요청 때마다 서버에서 계산한다 */
export type UserProfile = {
  steamId: string;
  nickname: string;
  avatar: string;
  owned: OwnedGame[];
  linkedAt: string;
};

export type SortOrder = "recommended" | "rating" | "price" | "discount";

/** 검색 조건 (FR-03, specs/features/02-검색-조건.md) */
export type SearchFilter = {
  players: number;
  priceMin: number;
  priceMax: number;
  minReviewScore: number;
  /** 하나라도 맞으면 포함. "single"만 고르면 인원수는 보지 않는다 */
  modes: PlayMode[];
  koreanOnly: boolean;
  genres: string[];
  owned: "notOwned" | "owned" | "all";
  onSaleOnly: boolean;
  includeUnknownPlayers: boolean;
  sort: SortOrder;
};
