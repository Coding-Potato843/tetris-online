# 🎮 NEON TETRIS

네온 스타일의 현대적인 테트리스 게임 with 사용자 인증 및 점수 추적 시스템

![Neon Tetris](https://img.shields.io/badge/Game-Tetris-00f5ff?style=for-the-badge)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=for-the-badge&logo=node.js&logoColor=white)
![Supabase](https://img.shields.io/badge/Database-Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)

## ✨ 주요 기능

- 🎨 **네온 스타일 UI**: 현대적인 다크모드와 네온 글로우 효과
- 🔐 **사용자 인증**: 회원가입/로그인 시스템 (bcrypt 암호화)
- 🏆 **점수 추적**: 게임 점수 저장 및 순위 시스템
- 💾 **데이터 저장**: Supabase를 통한 클라우드 데이터베이스 연동
- 📱 **반응형 디자인**: 다양한 화면 크기 지원

## 🛠️ 기술 스택

### Frontend
- HTML5 Canvas
- CSS3 (네온 효과, 그라데이션, 애니메이션)
- Vanilla JavaScript

### Backend
- Node.js
- Express.js
- RESTful API

### Database & Auth
- Supabase (PostgreSQL)
- bcrypt (비밀번호 해싱)
- LocalStorage (세션 관리)

## 📋 사전 요구사항

- Node.js (v14 이상)
- npm
- Supabase 계정

## 🚀 설치 및 실행

### 1. 저장소 클론

```bash
git clone https://github.com/Coding-Potato843/tetris-project.git
cd tetris-project
```

### 2. 의존성 설치

```bash
npm install
```

### 3. 환경 변수 설정

`.env` 파일을 생성하고 다음 내용을 입력하세요:

```env
# Supabase 설정
SUPABASE_URL=your_supabase_project_url
SUPABASE_ANON_KEY=your_supabase_anon_key

# 서버 포트
PORT=3000

# 클라이언트 시크릿 키 (프론트엔드 전용 API 접근)
CLIENT_SECRET_KEY=tetris_game_client_2024

# 관리자 비밀 키 (데이터베이스 수정 권한)
ADMIN_SECRET_KEY=your_admin_secret_key
```

### 4. Supabase 데이터베이스 설정

Supabase SQL Editor에서 다음 테이블을 생성하세요:

#### users 테이블
```sql
CREATE TABLE users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  username TEXT UNIQUE NOT NULL,
  passward TEXT
);

-- RLS 비활성화 (개발 환경)
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
```

#### score 테이블
```sql
CREATE TABLE score (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  score BIGINT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS 비활성화 (개발 환경)
ALTER TABLE score DISABLE ROW LEVEL SECURITY;
```

### 5. 서버 실행

```bash
npm start
```

서버가 실행되면 브라우저에서 `https://tetris-online-x8r8.onrender.com/`으로 접속하세요.

**주의**: 무료 요금제를 사용하므로 접속자가 오랫동안 없으면 서버가 자동으로 중지됩니다. 서버가 꺼져있다면 직접 사이트에 접속하여 서버를 깨워주세요.

## 🎮 게임 방법

### 조작키
- **←/→**: 좌우 이동
- **↑**: 블록 회전
- **↓**: 소프트 드롭 (빠르게 떨어뜨리기)
- **SPACE**: 하드 드롭 (즉시 떨어뜨리기)
- **P**: 일시정지

### 게임 플레이
1. **회원가입**: 유저 이름과 비밀번호 입력 후 회원가입
2. **로그인**: 생성한 계정으로 로그인
3. **게임 시작**: START 버튼 클릭
4. **점수 저장**: 게임 오버 시 자동으로 점수 저장

## 📁 프로젝트 구조

```
tetris-project/
├── public/              # 프론트엔드 파일
│   ├── index.html      # 메인 HTML
│   ├── game.js         # 게임 로직 & 인증 관리
│   └── styles.css      # 스타일시트
├── server.js           # Express 서버 & API
├── package.json        # 프로젝트 설정
├── .env               # 환경 변수 (git 제외)
├── .gitignore         # Git 제외 파일
└── README.md          # 프로젝트 문서
```

## 🔌 API 엔드포인트

### 인증
- `POST /api/users` - 회원가입
- `POST /api/login` - 로그인

### 사용자
- `GET /api/users/:userId` - 사용자 조회
- `GET /api/users?username=이름` - 사용자 검색

### 점수
- `POST /api/scores` - 점수 저장
- `GET /api/scores/top?limit=10` - 상위 점수 조회
- `GET /api/scores/user/:userId` - 특정 사용자 점수 조회

### 서버 상태
- `GET /api/status` - 서버 상태 확인

## 🔒 보안

- 비밀번호는 bcrypt로 해싱하여 저장
- .env 파일은 .gitignore에 포함되어 있음
- Supabase ANON KEY는 클라이언트에 노출되어도 안전함 (RLS 설정 권장)

## 📝 라이선스

ISC

## 👨‍💻 개발자

Coding-Potato843

## 🙏 감사의 말

이 프로젝트는 Claude Code를 사용하여 개발되었습니다.
