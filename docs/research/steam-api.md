# Steam API 조사 노트

> 상태: 1차 조사 완료 (2026-12-10) · 관련: Spec Q-03, Q-04, Q-06, Q-07

## 1. Steam Web API 약관 요점 — https://steamcommunity.com/dev/apiterms
- 하루 **100,000회** 호출 제한.
- 사용자가 요청한 데이터만 가져오고, 저장하는 데이터가 있으면 **개인정보 처리방침**에 알려야 함.
- Valve가 보증하거나 관계가 있는 것처럼 보이면 안 됨.
- 사용자의 Steam 비밀번호를 받거나 저장하면 안 됨 → 그래서 ID 붙여넣기나 Steam 공식 로그인(OpenID)만 사용.

## 2. 쓸 API 후보
| 용도 | API | 키 필요 | 메모 |
|------|-----|--------|------|
| 보유 게임·플레이 시간 | `IPlayerService/GetOwnedGames` | 필요 | 사용자 프로필의 "게임 세부 정보"가 **공개**여야 함 → 화면에 안내 필요 |
| 프로필 주소 → SteamID 변환 | `ISteamUser/ResolveVanityURL` | 필요 | `steamcommunity.com/id/별명` 형태 주소용 |
| 게임 정보·가격(원화)·분류 | 상점 `appdetails` (cc=kr, l=koreana) | 불필요 | 비공식 문서. 분류(온라인 협동 등), 가격, Metacritic 점수 포함 여부 **구현 전 확인** |
| 평가 등급 | `IUserReviewsService/GetAppReviews` | 선택 | 키 없이 가능(키 있으면 제한 완화). `languages`로 언어별 평가 가능, `review_score_desc`에 평가 등급 |

## 3. 한국어 평가 (FR-05b)
- Steam은 2025년 8월부터 **언어별 리뷰 점수**를 따로 계산해 보여준다. ([PC Gamer](https://www.pcgamer.com/games/steam-launches-language-specific-review-scores-because-customers-in-different-regions-of-the-world-may-have-vastly-different-experiences-from-each-other-for-the-same-game))
- `GetAppReviews`에서 언어를 한국어로 지정하면 한국 사용자 평가를 얻을 수 있다. 한국어 코드 값(`koreana`)은 구현 전 확인.

## 4. 인원수 데이터 (Q-07)
- Steam은 "온라인 협동", "로컬 멀티" 같은 **분류만** 있고 최대 인원수는 없다.
- **PCGamingWiki**는 로컬/LAN/온라인 각각 **최대 인원수**와 모드(협동/대전)를 기록한다. → 1순위 후보. API(Cargo) 사용 조건 조사 필요.

## 5. 남은 확인 사항
- [ ] `appdetails` 응답에 Metacritic 점수가 들어 있는지
- [ ] PCGamingWiki API 사용 조건과 데이터 품질
- [ ] 멀티 게임 후보 목록을 어디서 모을지 (전체 Steam 게임 중 멀티 분류만 걸러 미리 저장하는 방식 검토)
