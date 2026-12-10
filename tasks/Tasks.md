# Tasks.md — 세부 작업 목록

> Plan을 작고 검증 가능한 단위로 쪼갭니다. 각 작업은 근거 요구사항(FR/NFR)을 적습니다.
> 상태: `[ ]` 할 일 · `[~]` 진행 중 · `[x]` 완료

## Phase 0. 명세 확정 (현재 단계)
- [x] T-001 SDD 폴더 구조와 문서 뼈대 만들기
- [x] T-002 Spec 열린 질문 Q-01 ~ Q-18 결정
- [x] T-005 기능 명세 4개(`specs/features/`) 상세 작성
- [x] T-003 Steam 상점 응답 실제 확인: Metacritic, 한국어 지원, 분류 ID, 원화 가격 (Q-20)
- [x] T-004 ITAD API 키 발급 + country=KR 동작 확인 (Q-19)
- [x] T-007 PCGamingWiki Cargo 조회 시험 → 권한 거부 (Q-21)
- [x] T-007b PCGamingWiki 문서 원문(MediaWiki API)으로 인원수 읽기 시험 + 30개 샘플 정확도 검증 (ADR-0004) → 26/30 확보
- [ ] T-008 gg.deals API 무료 여부 확인 (Q-22)
- [ ] T-009 판매처 분류표 작성 → `docs/research/판매처-분류.md` (FR-09b)
- [x] T-006 사용자 검토 후 Spec 상태를 "확정"으로 변경

## Phase 1. 프로젝트 준비
- [x] T-101 GitHub 저장소 만들기 + 이 문서들 올리기 (github.com/Kyu-Kim0222/game-finder)
- [x] T-102 Next.js(TypeScript) + Tailwind + Vitest 초기 설정 (+ GitHub Actions CI)
- [x] T-103 Vercel 연결, 환경변수(STEAM_API_KEY, ITAD_API_KEY) 등록 (NFR-02)

## Phase 2. 데이터 수집 (ADR-0002)
- [x] T-201 외부 API 어댑터: pcgw, steam 상점, steam 리뷰, steamspy, itad (+ 단위 테스트, 응답은 저장된 샘플로 모킹)
- [x] T-202 수집 스크립트 → `data/games.json` (FR-04, 05, 05b, 06, 07) — 후보 목록은 ADR-0005
- [x] T-203 GitHub Actions 매일 실행 + 실패 시 이전 데이터 유지 (`.github/workflows/collect.yml`)

## Phase 3. 추천 (MVP 핵심)
- [x] T-301 필터 함수 (FR-03) + 테스트
- [x] T-302 평가 점수·할인 보너스 + 정렬 (FR-04, FR-10) + 테스트
- [x] T-303 메인 화면: 검색 조건 + 결과 카드 (FR-03~06, 07)
- [x] T-304 조건을 주소창에 반영, 마지막 조건 저장

## Phase 4. Steam 연동
- [x] T-401 SteamID 입력 파싱 + 별명 변환 (FR-01) + 테스트
- [x] T-402 보유 게임 조회 API + 비공개 프로필 안내 (FR-02)
- [x] T-403 취향 벡터 + 취향 점수 + 추천 이유 문구 (FR-04) — 장르 + SteamSpy 태그 사용
- [x] T-404 "이미 가진 게임 중 같이 할 수 있는 게임" 목록 (Q-12)

## Phase 5. 가격 비교
- [x] T-501 ITAD 어댑터 + 캐시 (FR-08, 09) — ITAD가 원화를 줘서 환율 어댑터는 불필요
- [x] T-502 게임 상세(가격 비교) 화면 (FR-09) + 실행 플랫폼 표시
- [x] T-503 키 판매처 배지와 경고 안내 (FR-09b) — 키 판매처 가격은 Q-22 확인 전까지 안내만

## Phase 6. 공개 준비
- [x] T-601 `/privacy`, `/about` (출처 표시, Valve 무관 안내) (NFR-05, NFR-09)
- [ ] T-602 모바일 화면 점검 (NFR-08)
- [ ] T-603 친구들과 써 보고 추천 가중치 조정

## Phase 7. 추가 요청
- [x] T-701 싱글 게임 추천 (FR-13, ADR-0006): 데이터 모델 `singleplayer`, 수집 후보에 "Singleplayer" 태그, 필터 "혼자 하기", 화면·문구 + 테스트
- [ ] T-702 배포 후 싱글 게임이 실제로 추천되는지 확인 (첫 수집 이후)

## 2차 후보 (지금은 하지 않음)
Steam 로그인(FR-01b), 친구 라이브러리(FR-11), 디스코드 봇(FR-12), 할인 알림(Q-18), 크로스플레이·출시년도 필터

## 완료 기록
- 2026-12-10: T-001, T-002, T-005, T-006, T-101, T-102 완료
- 2026-12-10: T-003, T-004, T-007 완료 (실제 API 확인)
- 2026-12-10: T-007b 완료 (PCGamingWiki 인원수 확보 방법 확정)
- 2026-12-10: Phase 2~5 구현, T-601 완료 (MVP 코드 완성, 실제 데이터 수집과 배포 남음)
- 2026-12-10: T-103 완료 (https://game-finder-cyan.vercel.app 배포, Steam 연동 동작 확인)
- 2026-12-10: T-701 완료 (사용자 요청: 멀티가 아니어도 추천)
