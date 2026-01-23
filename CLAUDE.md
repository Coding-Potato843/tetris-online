# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요

네온 스타일의 테트리스 게임으로, Supabase를 사용한 사용자 인증 및 점수 추적 시스템이 통합되어 있습니다.

## 개발 명령어

### 서버 실행
```bash
npm start
```
- Express 서버를 포트 3000에서 시작합니다
- `https://tetris-online-x8r8.onrender.com/`으로 게임에 접속할 수 있습니다
- 주의: 무료 요금제 사용으로 인해 접속자가 오랫동안 없으면 서버가 자동으로 중지될 수 있습니다

### 의존성 설치
```bash
npm install
```

## 아키텍처 개요

### 3계층 구조

**Frontend (Vanilla JavaScript)**
- `public/game.js`: 게임 엔진 및 인증 관리자를 포함한 단일 파일
  - `GameState`: 게임 보드, 점수, 레벨 관리
  - `Tetromino`: 테트로미노 조각 및 회전 로직 (wall-kick 시스템 포함)
  - `TetrisGame`: 메인 게임 루프 (requestAnimationFrame), 충돌 감지, 라인 클리어
  - `AuthManager`: localStorage 기반 세션 관리
- `public/styles.css`: 네온 글로우 효과를 위한 CSS 변수 및 멀티 레이어 텍스트 섀도우
- `public/index.html`: Canvas 게임 보드 (300x600) 및 인증 UI

**Backend (Express.js)**
- `server.js`: 모든 API 엔드포인트 및 미들웨어
  - RESTful API (`/api/users`, `/api/login`, `/api/scores`)
  - 관리자 엔드포인트: `POST /api/admin/execute` (ADMIN_SECRET_KEY 필요)
  - bcrypt를 사용한 비밀번호 해싱 (10 솔트 라운드)

**Database (Supabase PostgreSQL)**
- `users` 테이블: id (UUID), username (UNIQUE), passward (bcrypt 해시), created_at
- `score` 테이블: id, user_id (FK), score (BIGINT), play_time (INT), created_at
- 주의: `passward`는 오타이지만 실제 컬럼명입니다
- 점수 저장 방식: 사용자당 최고 기록만 유지 (매번 추가하지 않음)

### 인증 흐름

1. 클라이언트: 로그인/회원가입 요청 → `POST /api/login` 또는 `POST /api/users`
2. 서버: bcrypt로 비밀번호 검증/해싱 → Supabase에 쿼리
3. 클라이언트: 사용자 정보를 localStorage에 JSON으로 저장
4. 게임 오버 시: `POST /api/scores`로 최고 기록 갱신 시도 (로그인된 경우)
   - 첫 플레이: 새 레코드 생성 (INSERT)
   - 최고 기록 갱신: 점수와 플레이 시간 업데이트 (UPDATE)
   - 최고 기록 미달: 저장하지 않음

### 게임 메커니즘

- **테트로미노**: 7가지 타입 (I, O, T, S, Z, J, L), 각각 고유한 네온 색상 및 글로우
- **회전 시스템**: wall-kick 알고리즘 (5가지 오프셋 시도)
- **점수 계산**:
  - 1줄: 100 × 레벨
  - 2줄: 300 × 레벨
  - 3줄: 500 × 레벨
  - 4줄 (테트리스): 800 × 레벨
- **레벨 진행**: 10줄마다 레벨업, 드롭 속도 -50ms (최소 100ms)
- **고스트 피스**: 반투명 프리뷰로 착지 위치 표시

### 게임 오버 및 점수 표시 시스템

**게임 오버 시 흐름:**
1. 게임이 종료되면 `endGame()` 함수가 호출됩니다
2. 플레이 시간을 계산하고 최종 결과를 `finalResults`에 저장합니다
3. 로그인된 사용자인 경우 `saveScore()` 함수로 점수를 서버에 전송합니다
4. 1초 후 "게임 분석" 모달 창이 자동으로 표시됩니다

**점수 표시 방식 (게임 분석 창):**

게임 오버 시 브라우저 alert 대신 모달 창에 다음 4가지 정보를 표시합니다:

1. **이번 플레이 결과**
   - 현재 플레이 점수: 방금 종료된 게임의 점수
   - 현재 플레이 시간: 방금 종료된 게임의 플레이 시간 (MM:SS 형식)

2. **역대 최고 기록** (DB에서 가져온 값)
   - 최고 점수: DB에 저장된 사용자의 역대 최고 점수
   - 기록 당시 플레이 시간: 최고 점수를 세웠을 당시의 플레이 시간 (MM:SS 형식)

3. **도달 레벨**: 방금 종료된 게임에서 도달한 레벨

**서버 응답 처리 로직:**

`saveScore()` 함수는 서버 응답에서 DB의 최고 기록 정보를 추출합니다:

- **최고 기록 갱신 성공** (`isNewRecord: true`):
  - `previousScore`: 갱신 전 DB에 있던 최고 점수 (갱신되기 전 값)
  - `previousPlayTime`: 갱신 전 DB에 있던 플레이 시간
  - 첫 플레이인 경우: 현재 점수가 최고 기록으로 표시됨

- **최고 기록 갱신 실패** (`isNewRecord: false`):
  - `data.score`: DB에 저장된 최고 점수 (그대로 유지)
  - `data.play_time`: DB에 저장된 플레이 시간 (그대로 유지)

- **비로그인 상태 또는 서버 오류**:
  - 최고 기록 정보를 0으로 표시

**UI 구현 세부사항:**

- HTML: `index.html`의 `#opalModal` 요소
  - 두 개의 `.stat-section`으로 구분 (이번 플레이 / 역대 최고)
  - 각 섹션에는 `.stat-section-title` (네온 마젠타 효과)
  - `.stat-item`은 수평 레이아웃으로 레이블과 값을 좌우 배치

- JavaScript: `game.js`
  - `GameState.finalResults`: 현재 플레이 결과 + DB 최고 기록 저장
  - `saveScore()`: 서버 응답에서 DB 정보 추출 및 저장
  - `showOpalModal()`: 모든 정보를 UI에 표시

- CSS: `styles.css`
  - `.stat-section`: 섹션 그룹화 (배경, 테두리, 여백)
  - `.stat-section-title`: 네온 마젠타 글로우 효과
  - `.stat-item`: 수평 플렉스 레이아웃

**주의사항:**
- 브라우저 alert는 완전히 제거되었습니다
- 모든 결과 표시는 "게임 분석" 모달 창에서만 이루어집니다
- 최고 기록은 항상 DB에 저장된 값을 기준으로 표시됩니다 (서버에서 가져온 데이터 사용)

## 서버 상태 관리

### 배포 환경 (Render 무료 요금제)
- 서버 주소: `https://tetris-online-x8r8.onrender.com/`
- 무료 요금제 사용으로 인해 15분간 요청이 없으면 서버가 자동으로 중지됩니다
- 중지된 서버는 다음 요청 시 자동으로 재시작됩니다 (약 30초-1분 소요)

### 서버 연결 실패 시 처리
- API 호출 실패 시 "서버가 꺼져있습니다. 직접 사이트에 접속 바랍니다."라는 경고문 표시
- 사용자가 직접 사이트(https://tetris-online-x8r8.onrender.com/)에 접속하여 서버를 깨워야 함

## 데이터베이스 스키마

### users 테이블

| 컬럼명 | 데이터 타입 | NULL 허용 | 기본값 | 제약조건 | 설명 |
|--------|------------|----------|--------|----------|------|
| id | uuid | NO | gen_random_uuid() | PRIMARY KEY | 사용자 고유 식별자 |
| username | text | NO | - | - | 사용자명 |
| passward | text | YES | - | - | 비밀번호 해시 (bcrypt) |
| created_at | timestamp with time zone | NO | now() | UNIQUE | 계정 생성 시각 |

**주의사항:**
- `passward` 컬럼명은 오타이지만 실제 운영 중인 컬럼명입니다 (수정 시 마이그레이션 필요)
- `created_at`에 UNIQUE 제약이 있어 동시 생성 시 충돌 가능성이 있습니다
- 비밀번호는 bcrypt로 해싱되어 저장됩니다 (10 솔트 라운드)

### score 테이블

| 컬럼명 | 데이터 타입 | NULL 허용 | 기본값 | 제약조건 | 설명 |
|--------|------------|----------|--------|----------|------|
| id | bigint | NO | - | PRIMARY KEY, UNIQUE | 점수 기록 고유 식별자 |
| user_id | uuid | NO | - | FOREIGN KEY → users(id) | 사용자 참조 |
| score | bigint | YES | 0 | - | 게임 점수 (역대 최고 기록) |
| play_time | integer | YES | 0 | - | 플레이 시간 (초 단위) |
| created_at | timestamp with time zone | NO | now() | - | 점수 기록 시각 |

**관계:**
- `user_id`는 `users.id`를 참조하는 외래 키입니다
- 한 사용자당 하나의 점수 기록만 유지됩니다 (1:1 관계)
- 최고 기록 갱신 시에만 점수와 플레이 시간이 업데이트됩니다

### 인덱스 및 제약조건 요약

- **users 테이블**
  - PRIMARY KEY: `id`
  - UNIQUE: `created_at`

- **score 테이블**
  - PRIMARY KEY: `id`
  - UNIQUE: `id`
  - FOREIGN KEY: `user_id` → `users(id)`

## 데이터베이스 관리

### Claude Code의 데이터 조작 제한

**절대 금지 사항:**
1. **POST /api/users** API를 Claude Code로 직접 호출하지 않습니다
   - 이유: 웹사이트 회원가입 폼 전용이며, 클라이언트 시크릿 키가 필요합니다
   - 대안: MCP 도구 `mcp__admin-db__admin_db_execute` 사용 (관리자 비밀번호 필요)

2. **POST /api/scores** API를 Claude Code로 직접 호출하지 않습니다
   - 이유: 게임 오버 시 자동 저장 전용이며, 클라이언트 시크릿 키가 필요합니다
   - 대안: MCP 도구 `mcp__admin-db__admin_db_execute` 사용 (관리자 비밀번호 필요)

3. **curl, Bash, 또는 어떤 수단으로도** 위 두 API를 직접 호출하지 않습니다

4. **.env 파일을 자동으로 읽어서 관리자 키를 찾지 않습니다**
   - 사용자가 제공한 관리자 비밀번호가 틀렸을 때, .env 파일을 읽어서 올바른 키를 찾는 행위는 금지입니다
   - API 응답으로 키의 정확성을 확인할 수 있으며, 틀린 경우 사용자에게 다시 요청해야 합니다
   - 사용자가 명시적으로 ".env 파일을 읽어달라"고 요청할 때만 읽을 수 있습니다
   - 관리자 작업은 반드시 사용자가 직접 제공한 비밀번호로만 수행합니다
  
5. **로컬 서버 실행 금지**
   - 어떠한 이유로도 로컬 서버를 실행시키지 않습니다

### MCP 도구를 사용한 관리자 작업

데이터베이스에 데이터를 추가, 수정, 삭제(INSERT, UPDATE, DELETE)할 때는 **반드시** 사용자에게 관리자 비밀번호를 먼저 요청해야 합니다.

**사용 가능한 MCP 도구:**
- `mcp__admin-db__admin_db_execute`: 관리자 권한으로 DB 작업 수행
  - 파라미터: `adminKey`, `operation` (select/insert/update/delete), `table` (users/score), `data`, `where`
  - UPDATE/DELETE는 where 조건 필수 (안전 장치)

**작업 흐름:**
1. 사용자가 DB 수정/삭제/추가 요청
2. 관리자 비밀번호(ADMIN_SECRET_KEY) 요청
3. 비밀번호 확인 후 MCP 도구 호출
4. 결과 보고

**관리자 키 재확인 정책:**
- 각각의 새로운 DB 수정/삭제/추가 작업마다 관리자 비밀번호를 반드시 다시 요청해야 합니다
- 이전 대화에서 받은 관리자 키를 재사용해서는 안 됩니다
- 특히 DELETE 작업처럼 복구 불가능한 작업은 더욱 엄격하게 재확인해야 합니다
- 예외 없이 매번 사용자에게 직접 비밀번호를 요청하는 것이 보안 원칙입니다

**읽기 전용 쿼리:**
- `mcp__postgres__query`: SQL 직접 실행 (SELECT만 가능)

### 환경 변수

`.env` 파일 필수 항목:
```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_ANON_KEY=your_supabase_anon_key
PORT=3000
CLIENT_SECRET_KEY=tetris_game_client_2024
ADMIN_SECRET_KEY=your_admin_secret_key
```

**CLIENT_SECRET_KEY**: 프론트엔드 전용 API(회원가입, 점수 저장) 보호용 키입니다. public/game.js에 하드코딩되어 있으며, Claude Code의 직접 호출을 방지합니다.

## 주요 주의사항

### 보안
- 비밀번호는 bcrypt로 해싱된 상태로만 저장
- ADMIN_SECRET_KEY는 절대 하드코딩하지 말 것
- 프로덕션 환경에서는 RLS 활성화 권장
- localStorage는 XSS에 취약하므로 프로덕션에서는 HTTP-only 쿠키 고려

### 코드 스타일
- 네온 효과: CSS 변수 `--neon-*` 및 `--glow-*` 사용
- Canvas 렌더링: `shadowBlur`로 글로우 효과 구현
- 모든 API는 JSON으로 통신

### 데이터베이스
- `users.passward`는 오타지만 실제 컬럼명이므로 수정 시 마이그레이션 필요
- RLS는 개발 환경에서 비활성화됨
- score 테이블은 user_id 외래키로 users와 연결
- 점수 저장 방식: 사용자당 최고 기록만 유지 (1:1 관계)
- 최고 기록 갱신 시에만 score와 play_time 컬럼이 업데이트됨

## API 엔드포인트

### 인증
- `POST /api/users` - 회원가입 (body: username, password)
  - **중요**: Claude Code는 이 API를 절대 직접 호출하지 않습니다. 웹사이트 회원가입 폼 전용입니다.
  - 클라이언트 키 필요: `x-client-key` 헤더
- `POST /api/login` - 로그인 (body: username, password)
  - 공개 API (클라이언트 키 불필요)

### 사용자
- `GET /api/users/:userId` - 사용자 조회
- `GET /api/users?username=이름` - 사용자 검색

### 점수
- `POST /api/scores` - 점수 저장 (body: userId, score, playTime)
  - **중요**: Claude Code는 이 API를 절대 직접 호출하지 않습니다. 게임 오버 시 자동 저장 전용입니다.
  - 클라이언트 키 필요: `x-client-key` 헤더
  - 동작 방식:
    - 첫 플레이: 새 레코드 생성 (INSERT)
    - 최고 기록 갱신: 점수와 플레이 시간 업데이트 (UPDATE)
    - 최고 기록 미달: 저장하지 않음
  - 응답 형식:
    - 첫 플레이 성공: `{ success: true, isNewRecord: true, message: "첫 점수가 성공적으로 저장되었습니다.", data: {...} }`
    - 최고 기록 갱신: `{ success: true, isNewRecord: true, message: "역대 최고 기록을 갱신했습니다!", previousScore: number, previousPlayTime: number, data: {...} }`
    - 최고 기록 미달: `{ success: true, isNewRecord: false, message: "최고 기록을 갱신하지 못했습니다.", currentScore: number, highScore: number, data: {...} }`
  - 프론트엔드는 이 응답에서 `previousScore`/`previousPlayTime` 또는 `data.score`/`data.play_time`을 추출하여 게임 분석 창에 표시합니다
- `GET /api/scores/top?limit=10` - 리더보드 (공개 API)
- `GET /api/scores/user/:userId` - 특정 사용자 점수 조회 (공개 API)

### 관리자
- `POST /api/admin/execute` - DB 작업 (header: adminKey 또는 body: adminKey)

### 상태
- `GET /api/status` - 서버 상태 확인

## 파일 구조 핵심

```
/home/tetris-project/
├── server.js              # Express 서버 (720줄) - 모든 API 로직
├── public/
│   ├── game.js           # 게임 엔진 (1025줄) - GameState, Tetromino, TetrisGame, AuthManager
│   ├── styles.css        # 네온 스타일 (968줄) - CSS 변수, 애니메이션
│   └── index.html        # UI 구조 (170줄)
├── mcp-admin-db.js       # MCP 관리자 도구 (210줄)
├── .env                  # 환경 변수 (git 제외)
└── package.json          # 의존성
```
