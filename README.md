# 게임 찾아줘 (Game Finder)

친구들과 함께 할 게임을 인원수·가격·평가 조건으로 추천하고, Steam 가격과 IsThereAnyDeal 기준 할인·역대 최저가까지 알려주는 서비스입니다.
이 프로젝트는 **SDD(Spec-Driven Development, 명세 주도 개발)** 방식으로 진행합니다.

## SDD 진행 순서
```
① Spec(무엇을/왜) → ② Plan(어떻게) → ③ Tasks(작업 쪼개기) → ④ 구현(src, tests)
```
앞 단계 문서가 확정되어야 다음 단계로 넘어갑니다. **현재 단계: MVP 구현·배포 완료, 점검 중** (남은 작업은 `tasks/Tasks.md` 참고).

**사이트 주소:** https://game-finder-cyan.vercel.app (Vercel 무료 플랜, main에 합치면 자동 배포)

## 폴더 구조와 역할
```
game-finder/
├── README.md                 ← 지금 이 파일. 프로젝트 소개와 폴더/파일 안내
├── CLAUDE.md                 ← 프로젝트 규칙. Claude와 개발자가 작업 전에 반드시 읽는 문서
├── .env.example              ← 필요한 환경변수(API 키) 목록. 실제 키는 .env에 (커밋 금지)
├── .gitignore                ← Git에 올리지 않을 파일 목록
│
├── specs/                    ← ① 명세: "무엇을, 왜" 만드는가
│   ├── Spec.md               ← 핵심 명세. 목표, 사용자 흐름, 요구사항(FR/NFR), 열린 질문
│   └── features/             ← 기능별 상세 명세 (Spec.md의 FR을 자세히 풀어 씀)
│       ├── _template.md      ← 새 기능 명세를 만들 때 복사해서 쓰는 양식
│       ├── 01-steam-연동.md
│       ├── 02-검색-조건.md
│       ├── 03-게임-추천.md
│       └── 04-가격-할인.md
│
├── plans/                    ← ② 설계·기획: "어떻게" 만드는가
│   ├── Plan.md               ← 제품 형태, 기술 스택, 아키텍처, 외부 API, 데이터 모델, 추천 로직
│   └── decisions/            ← 결정 기록(ADR). 중요한 선택과 그 이유를 한 파일씩 남김
│       ├── 0000-template.md
│       ├── 0001-제품-형태-웹.md          ← 웹사이트 + Next.js + Vercel 무료
│       ├── 0002-데이터-저장-JSON-스냅샷.md ← DB 없이 매일 수집한 JSON 사용
│       ├── 0003-평가-출처.md             ← Steam 전체·한국어 평가 + Metacritic
│       └── 0004-인원수-데이터-출처.md     ← PCGamingWiki
│
├── tasks/                    ← ③ 세부 작업
│   └── Tasks.md              ← Plan을 작게 쪼갠 할 일 목록. 각 작업은 근거 FR을 적음
│
├── docs/                     ← 참고 자료 (명세·설계를 돕는 배경 지식)
│   ├── glossary.md           ← 용어집 (SDD, ITAD, Steam 평가 등급 등)
│   └── research/             ← 외부 API 조사 노트
│       ├── steam-api.md
│       └── itad-api.md
│
├── src/                      ← ④ 소스 코드 (Next.js)
│   ├── app/                  ← 화면과 API 라우트
│   └── lib/
│       ├── adapters/         ← 외부 API(Steam, ITAD 등)를 감싸는 모듈
│       ├── recommend/        ← 필터·추천 점수 계산 (순수 함수 + 테스트)
│       └── types.ts          ← 공통 타입 (Plan.md 5절 데이터 모델)
├── scripts/collect/          ← 게임 데이터 수집 스크립트 (GitHub Actions에서 매일 실행)
├── data/                     ← 수집한 게임 목록 games.json
├── tests/                    ← ④ 테스트 코드 (Vitest)
├── .github/workflows/ci.yml  ← 올릴 때마다 린트·타입 검사·테스트·빌드 자동 확인
├── AGENTS.md                 ← Next.js가 자동으로 만드는 AI 도구용 안내 (수정하지 않음)
└── package.json 등           ← Next.js 설정 파일
```

## 개발 환경 실행 방법
필요한 것: **Node.js 22 이상**, Git

```bash
npm install          # 처음 한 번, 필요한 패키지 설치
npm run dev          # 개발 서버 실행 → 브라우저에서 http://localhost:3000
npm test             # 테스트 실행
npm run lint         # 코드 스타일 검사
npm run typecheck    # 타입 검사
npm run build        # 배포용 빌드 확인
```
API 키가 필요한 기능은 `.env.example`을 복사해 `.env.local`을 만들고 키를 넣어서 씁니다. (`.env.local`은 Git에 올라가지 않습니다)

## 문서끼리의 연결
- `Spec.md`의 요구사항 ID(`FR-01` 등) → `features/`의 상세 명세 → `Plan.md`의 설계 → `Tasks.md`의 작업 → 코드와 테스트
- 어느 단계에서든 "왜 이렇게 했지?"를 ID로 거슬러 올라가 확인할 수 있게 하는 것이 목표입니다.

## 다음 할 일
`tasks/Tasks.md`에서 체크되지 않은 작업을 참고하세요. 결정 사항과 이유는 `specs/Spec.md` 10절과 `plans/decisions/`에 있습니다.

## 데이터 갱신
게임 목록(`data/games.json`)은 GitHub Actions의 "Collect game data"가 매일 한국 시간 새벽 3시에 갱신해 main에 저장합니다. 저장되면 Vercel이 사이트를 다시 배포합니다. 역대 최저가를 모으려면 저장소 Settings → Secrets and variables → Actions에 `ITAD_API_KEY`를 등록해야 합니다.
