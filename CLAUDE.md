# CLAUDE.md — 프로젝트 규칙

> 이 파일은 Claude(및 사람 개발자)가 이 저장소에서 작업할 때 **항상 먼저 읽고 지켜야 하는 규칙**입니다.
> "무엇을 만드는가"는 `specs/Spec.md`, "어떻게 만드는가"는 `plans/Plan.md`, "지금 무엇을 하는가"는 `tasks/Tasks.md`에 있습니다.

## 1. 프로젝트 한 줄 요약
친구들과 함께 할 멀티플레이/협동 게임을 찾아주고, 평가와 최저가(할인) 정보까지 알려주는 서비스. (가칭: **Game Finder / 게임 찾아줘**)

## 2. 개발 방식: SDD (Spec-Driven Development)
작업은 반드시 아래 순서를 따릅니다. 앞 단계 문서가 없거나 승인되지 않았으면 다음 단계로 넘어가지 않습니다.

1. **Spec (명세)** — `specs/` : 무엇을, 왜 만드는가. 사용자 관점의 요구사항과 수용 기준.
2. **Plan (설계/기획)** — `plans/` : 어떻게 만드는가. 아키텍처, 기술 스택, 데이터 모델, 외부 API.
3. **Tasks (세부 작업)** — `tasks/` : Plan을 작고 검증 가능한 작업 단위로 쪼갠 목록.
4. **Implement (구현)** — `src/`, `tests/` : Task 하나씩 구현하고 테스트로 검증.

### 규칙
- **명세에 없는 기능은 구현하지 않는다.** 필요하면 먼저 Spec을 수정하고 사용자 승인을 받는다.
- 모든 Task는 근거가 되는 Spec 요구사항 ID(예: `FR-03`)를 참조한다.
- 구현 중 명세와 다른 결정을 내렸다면 `plans/decisions/`에 결정 기록(ADR)을 남긴다.
- 미정 사항은 추측으로 채우지 말고 Spec의 **열린 질문(Open Questions)** 에 적는다.
- 현재 단계: **MVP 배포 완료 (https://game-finder-cyan.vercel.app), 점검 중** (남은 것: T-602 모바일 점검, T-603 가중치 조정, Q-22 gg.deals)

## 3. 문서 작성 규칙
- 모든 문서는 **한국어**로 작성한다. (코드, 식별자, API 이름은 영어 허용)
- 요구사항 ID 규칙: 기능 `FR-xx`, 비기능 `NFR-xx`, 열린 질문 `Q-xx`, 결정 기록 `ADR-xxxx`.
- 문서 상단에 상태를 표시한다: `초안` → `검토 중` → `확정`.
- 문서를 바꾸면 해당 문서 하단 **변경 이력**에 한 줄 추가한다.

## 4. 코드 규칙
- 기술 스택: **TypeScript + Next.js(App Router) + Tailwind CSS, 배포는 Vercel 무료 플랜** (ADR-0001). 1차는 DB 없이 `data/games.json` 사용 (ADR-0002).
- **운영 비용 0원**이 원칙이다. 유료 서비스·유료 API가 필요한 방법은 쓰지 않고, 필요하면 먼저 사용자에게 묻는다.
- 추천·필터 로직은 `src/lib/recommend/`에 순수 함수로 작성하고 단위 테스트(Vitest)를 붙인다.
- API 키(Steam Web API Key, ITAD API Key 등)는 **절대 저장소에 커밋하지 않는다.** `.env` 사용, `.env.example`만 커밋.
- 외부 API 호출은 `src/lib/adapters/`의 어댑터로만 한다. 테스트에서는 실제 API를 부르지 않고 저장된 샘플 응답을 쓴다.
- 새 기능은 테스트와 함께 작성한다.
- 작업을 마치기 전에 `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`가 모두 통과해야 한다.
- Next.js 16은 이전 버전과 다른 점이 많다. 코드를 쓰기 전에 `node_modules/next/dist/docs/`의 해당 안내를 확인한다 (AGENTS.md).

## 5. 외부 서비스 이용 원칙
- Steam, IsThereAnyDeal(ITAD) 등 외부 서비스의 **이용약관과 API 정책**을 따른다. 스크래핑보다 공식 API를 우선한다.
- 요청 횟수 제한(rate limit)을 지키고, 결과는 캐시한다.
- 사용자의 Steam 정보는 추천에 필요한 최소한만 사용하고, 서버에 저장하지 않는다 (브라우저에만 저장).
- Steam 비밀번호는 어떤 형태로도 받지 않는다.
- 다른 사이트를 무단 수집(스크래핑)하지 않는다. 공식 API가 없는 데이터는 쓰지 않는다.

## 6. 커밋 / 브랜치 규칙 (초안)
- 브랜치: `main`(안정), `feat/<기능>`, `docs/<문서>`, `fix/<버그>`
- 커밋 메시지: `docs: Spec에 가격 필터 요구사항 추가`, `feat: Steam 라이브러리 조회` 형식

## 7. Claude에게
- 작업 전 이 파일 → `specs/Spec.md` → 관련 `plans/`, `tasks/` 순서로 읽는다.
- 애매하면 구현하지 말고 질문하거나 열린 질문으로 기록한다.
