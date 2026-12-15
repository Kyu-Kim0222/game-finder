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
// 취향 골고루 섞기 (FR-18, ADR-0012): 추천순에서 LANE_EVERY칸마다 한 칸을 취향 줄 게임으로, 줄마다 최대 LANE_PER개
export const LANE_EVERY = 3;
export const LANE_PER = 2;
/** 혼자일 때 취향 줄이 되는 상위 종류 수 */
export const SOLO_LANES = 3;
/** 여럿일 때 사람마다 두드러진 종류: 최대 개수, 자기 비중 하한, 다른 사람 평균보다 높아야 하는 차이 */
export const SIGNATURE_MAX = 2;
export const SIGNATURE_MIN_SHARE = 0.12;
export const SIGNATURE_MARGIN = 0.08;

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
  // 자주 나오는 태그 (2026-12-15 데이터 기준)
  "Rogue-like": "로그라이크",
  "Rogue-lite": "로그라이트",
  "Open World": "오픈 월드",
  "First-Person": "1인칭",
  "Third Person": "3인칭",
  "Story Rich": "스토리 중심",
  "2D": "2D",
  "3D": "3D",
  "Character Customization": "캐릭터 꾸미기",
  Realistic: "사실적",
  "Base-Building": "기지 건설",
  Anime: "애니메이션풍",
  Management: "경영",
  "Choices Matter": "선택이 중요한",
  War: "전쟁",
  Military: "밀리터리",
  "Action-Adventure": "액션 어드벤처",
  "Female Protagonist": "여성 주인공",
  "Survival Horror": "생존 호러",
  Historical: "역사",
  Relaxing: "힐링",
  Dark: "어두운",
  "Turn-Based Strategy": "턴제 전략",
  "Turn-Based": "턴제",
  "Turn-Based Combat": "턴제 전투",
  "Souls-like": "소울라이크",
  "Dark Fantasy": "다크 판타지",
  Driving: "운전",
  "Multiple Endings": "멀티 엔딩",
  "City Builder": "도시 건설",
  Arcade: "아케이드",
  "Visual Novel": "비주얼 노벨",
  "Automobile Sim": "자동차 시뮬레이션",
  Economy: "경제",
  RTS: "실시간 전략",
  "Resource Management": "자원 관리",
  Competitive: "경쟁",
  JRPG: "JRPG",
  "Family Friendly": "가족용",
  Crime: "범죄",
  "Grand Strategy": "대전략",
  Mystery: "미스터리",
  "World War II": "2차 세계대전",
  "Dating Sim": "연애 시뮬레이션",
  PvE: "PvE",
  "Replay Value": "반복 플레이",
};

export const labelOf = (feature: string) => TAG_KO[feature] ?? feature;
