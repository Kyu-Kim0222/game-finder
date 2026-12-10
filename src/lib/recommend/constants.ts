// 추천 관련 상수 (기능 명세 02, 03)

/** Steam review_score 숫자 → 최소 평가 선택지 */
export const REVIEW_LEVELS = [
  { score: 0, label: "상관없음" },
  { score: 6, label: "대체로 긍정적" },
  { score: 7, label: "긍정적" },
  { score: 8, label: "매우 긍정적" },
  { score: 9, label: "압도적으로 긍정적" },
] as const;

export const PAGE_SIZE = 20;
export const OWNED_SHELF_SIZE = 10;
/** 한국어 리뷰가 이보다 적으면 "한국어 리뷰 부족" (기능 명세 03 3.4) */
export const MIN_KOREAN_REVIEWS = 30;
/** 이보다 큰 최대 인원은 "서버 기준"으로 표시 (ADR-0004) */
export const SERVER_SCALE_PLAYERS = 16;
/** 역대 최저가가 현재가보다 이 비율 이상 싸면 "할인 기다려볼 만함" */
export const WAIT_FOR_SALE_RATIO = 0.7;

/** 최종 점수 가중치 (Plan.md 6절) */
export const WEIGHTS = {
  withTaste: { taste: 0.5, rating: 0.35, deal: 0.15 },
  noTaste: { taste: 0, rating: 0.8, deal: 0.2 },
} as const;

/** 추천 이유 문구에 쓰는 SteamSpy 태그 한국어 이름 (없으면 영어 그대로) */
export const TAG_KO: Record<string, string> = {
  Survival: "생존",
  "Open World Survival Craft": "오픈월드 생존 제작",
  Crafting: "제작",
  "Co-op": "협동",
  "Online Co-Op": "온라인 협동",
  Horror: "공포",
  "Psychological Horror": "심리 공포",
  Shooter: "슈팅",
  FPS: "FPS",
  "Third-Person Shooter": "3인칭 슈팅",
  "Battle Royale": "배틀로얄",
  "Roguelike Deckbuilder": "로그라이크 덱빌딩",
  "Card Game": "카드 게임",
  "Deckbuilding": "덱빌딩",
  Roguelike: "로그라이크",
  Roguelite: "로그라이트",
  "Action Roguelike": "액션 로그라이크",
  Strategy: "전략",
  RPG: "RPG",
  "Action RPG": "액션 RPG",
  Simulation: "시뮬레이션",
  Sandbox: "샌드박스",
  Zombies: "좀비",
  "Team-Based": "팀 기반",
  Funny: "웃긴",
  Comedy: "코미디",
  "Party Game": "파티 게임",
  Puzzle: "퍼즐",
  Platformer: "플랫포머",
  "Building": "건설",
  "Base Building": "기지 건설",
  Exploration: "탐험",
  Fantasy: "판타지",
  "Sci-fi": "SF",
  Space: "우주",
  Racing: "레이싱",
  Sports: "스포츠",
  Fighting: "격투",
  Farming: "농장",
  "Farming Sim": "농장 시뮬레이션",
  "Life Sim": "생활 시뮬레이션",
  Cute: "귀여운",
  "Hack and Slash": "핵 앤 슬래시",
  Looter: "파밍",
  "Looter Shooter": "루터 슈터",
  "Tower Defense": "타워 디펜스",
  Tactical: "전술",
  Stealth: "잠입",
  Difficult: "어려운",
  Atmospheric: "분위기 있는",
  Pixel_Graphics: "픽셀 그래픽",
  "Pixel Graphics": "픽셀 그래픽",
  Indie: "인디",
  Action: "액션",
  Adventure: "어드벤처",
  Casual: "캐주얼",
  "Physics": "물리",
  "Social Deduction": "마피아류",
  "PvP": "대전",
  "Online PvP": "온라인 대전",
  "MOBA": "MOBA",
  "Heist": "강도",
  "Dungeon Crawler": "던전 탐험",
  "Monster Hunter": "몬스터 사냥",
  "Pirates": "해적",
  "Medieval": "중세",
  "Post-apocalyptic": "포스트 아포칼립스",
};

export const labelOf = (feature: string) => TAG_KO[feature] ?? feature;
