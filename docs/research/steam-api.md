# Steam API 조사 노트

> 상태: **실제 확인 완료 (2026-12-10)** · 관련: Spec Q-03, Q-04, Q-06, Q-20 · 확인 스크립트: `scripts/research/check-apis.mjs`

## 1. Steam Web API 약관 요점 — https://steamcommunity.com/dev/apiterms
- 하루 **100,000회** 호출 제한.
- 사용자가 요청한 데이터만 가져오고, 저장하는 데이터가 있으면 **개인정보 처리방침**에 알려야 함.
- Valve가 보증하거나 관계가 있는 것처럼 보이면 안 됨.
- 사용자의 Steam 비밀번호를 받거나 저장하면 안 됨 → ID 붙여넣기나 Steam 공식 로그인(OpenID)만 사용.

## 2. 쓸 API (실제 호출로 확인)
| 용도 | API | 키 | 확인 결과 |
|------|-----|----|----------|
| 보유 게임·플레이 시간 | `IPlayerService/GetOwnedGames/v1` (`include_appinfo=1`) | 필요 | ✅ 공개 프로필에서 게임 수, 이름, 플레이 시간(분) 반환 |
| 별명 → SteamID | `ISteamUser/ResolveVanityURL/v1` | 필요 | ✅ `{ steamid, success: 1 }` |
| 게임 정보·가격 | 상점 `api/appdetails?appids=ID&cc=kr&l=koreana` | 불필요 | ✅ 아래 3절 |
| 평가 등급 | `IUserReviewsService/GetAppReviews/v1` (`num_per_page=0`, `languages[0]=all` 또는 `koreana`, `display_language=koreana`) | 불필요 | ✅ 아래 4절 |
| ~~평가 (예전 방식)~~ | ~~`store.steampowered.com/appreviews/ID`~~ | | ❌ 로그인 HTML 페이지만 돌려줌 → **사용 안 함** |

## 3. appdetails 응답에서 쓸 값 (cc=kr, l=koreana)
- `price_overview`: `currency: "KRW"`, `initial`/`final`은 **원 × 100** (예: 4400000 = ₩44,000), `discount_percent`
- `metacritic.score`: 있는 게임은 점수 제공, 없으면 필드 없음 (예: Lethal Company) → **Q-20 해결: Metacritic 사용 가능**
- `supported_languages`: 한국어 문자열. "한국어" 포함 여부로 지원 판단, 뒤의 `*` 표시는 음성 지원. 인터페이스/자막 구분은 문자열만으로 어려움 → 1차는 "한국어 지원 / 한국어 음성"만 구분
- `genres`: 한국어 이름 + ID (1 액션, 3 RPG, 23 인디, 25 어드벤처, 28 시뮬레이션, 70 앞서 해보기 …)
- `type`: `"game"`만 후보로 사용

### 멀티 관련 분류(category) ID
| ID | 의미 | 우리 유형 |
|----|------|----------|
| 1 | 멀티플레이어 | (공통) |
| 9 | 협동 | 협동 |
| 38 | 온라인 협동 | **온라인 협동** |
| 48 | LAN 협동 | 온라인 협동에 포함 검토 |
| 36 | 온라인 PvP | **온라인 대전** (샘플에 없었음, 수집 시 확인) |
| 49 | PvP | 대전 |
| 24 | 공유 및 분할 화면 | **로컬** |
| 39 | 스크린 공유 및 분할 협동 | 로컬 |
| 44 | Remote Play Together | 참고 (한 명만 게임을 가져도 같이 할 수 있음 → 2차 배지 후보) |
| 27 | 크로스 플랫폼 멀티플레이어 | 2차 크로스플레이 필터 후보 |

## 4. GetAppReviews 결과
- `query_summary`: `review_score`(숫자, 9=압도적으로 긍정적, 8=매우 긍정적 …), `review_score_desc`(한국어 등급 문구), `total_positive`, `total_negative`, `total_reviews`
- 한국어(`koreana`)도 같은 형식. 예: It Takes Two 전체 223,868개 / 한국어 7,352개, 둘 다 "압도적으로 긍정적"
- 키 없이 호출 가능 (키가 있으면 제한 완화)

## 5. 남은 확인 사항
- [ ] appdetails 요청 제한 (수집 스크립트에서 간격 두고 측정)
- [ ] 온라인 PvP(36) 분류가 실제 대전 게임에 붙는지
