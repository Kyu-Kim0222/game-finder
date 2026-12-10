# IsThereAnyDeal(ITAD) API 조사 노트

> 상태: **실제 확인 완료 (2026-12-10)** · 관련: Spec Q-05, Q-09, Q-10, Q-19 · 문서: https://docs.isthereanydeal.com/

## 1. 요점
- 앱 등록 후 **무료로 API 키 발급** 확인 (Q-19 해결).
- 요청 제한: 이메일 인증 시 **5분당 1000회**. 초과 시 429. 캐시 권장.
- 약관: "선의로" 제공, 언제든 접근 취소 가능. 상업적 사용 조건은 문서에 없음 → 1차는 비상업이라 문제없음.

## 2. 쓸 기능 (실제 확인)
| 용도 | 호출 | 결과 |
|------|------|------|
| Steam appid → ITAD 게임 ID | `GET /games/lookup/v1?appid=ID` | ✅ `game.id`(UUID), `slug`, 이미지 |
| 판매처별 현재가 + 역대 최저가 | `POST /games/prices/v3?country=KR` (본문: ITAD ID 배열) | ✅ 판매처별 `price`, `regular`, `cut`(할인율), `drm`, 그리고 `historyLow.all / y1 / m3` |
| 역대 최저가 상세 | `POST /games/historylow/v1?country=KR` | ✅ 어느 판매처에서 언제 얼마였는지 (`shop`, `cut`, `timestamp`) |
| 한국 판매처 목록 | `GET /service/shops/v1?country=KR` | ✅ 35곳 |

## 3. 지역·통화 (Q-05 해결)
- **country=KR이 원화(KRW)로 동작한다.** 예: It Takes Two → Steam ₩44,000, 역대 최저가 ₩8,800 (EA Store, 80% 할인, 2024-12-11).
- `amountInt`가 원 단위 정수. 환율 환산이 필요 없음 → 환율 API는 키 판매처(gg.deals)용으로만 남음.

## 4. 판매처 종류
- KR 판매처 35곳: Steam, Epic, EA Store, Ubisoft Store, GOG, Microsoft Store, Humble Store, Fanatical, GreenManGaming, GamesPlanet, IndieGala, Nuuvem, WinGameStore 등.
- **G2A, Kinguin 같은 키 판매처는 목록에 없음** → 키 판매처 가격은 ITAD로 얻을 수 없음 (gg.deals 확인 필요, Q-22).
- **중요: `drm` 필드.** 같은 게임이라도 Epic/EA Store에서 사면 Steam이 아니라 Epic/EA 앱에서 실행된다. → 가격 비교에 **실행 플랫폼(DRM)** 을 반드시 표시해야 함 (04 기능 명세 반영).

## 5. 남은 확인 사항
- [ ] gg.deals API 무료 여부 (Q-22)
