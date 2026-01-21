# 데이터베이스 관리자 도구 사용 지침

## 개요

이 문서는 Claude가 데이터베이스를 안전하게 수정하기 위한 관리자 도구 사용 지침입니다.

## 중요 보안 규칙

**데이터베이스 수정 요청을 받으면 반드시 다음 절차를 따라야 합니다:**

1. 사용자에게 관리자 비밀번호(ADMIN_SECRET_KEY)를 물어봅니다
2. 비밀번호가 확인된 후에만 작업을 수행합니다
3. 어떠한 경우에도 비밀번호 없이 데이터베이스를 수정해서는 안 됩니다

## 사용 가능한 도구

### `mcp__admin-db__admin_db_execute`

관리자 권한으로 데이터베이스 작업을 수행하는 MCP 도구입니다.

#### 파라미터

- `adminKey` (필수): 관리자 비밀 키 (.env의 ADMIN_SECRET_KEY 값)
- `operation` (필수): 수행할 작업 유형
  - `select`: 데이터 조회
  - `insert`: 데이터 삽입
  - `update`: 데이터 수정
  - `delete`: 데이터 삭제
- `table` (필수): 대상 테이블
  - `users`: 사용자 테이블
  - `score`: 점수 테이블
- `data` (선택): insert/update 작업에 사용할 데이터 객체
- `where` (선택): select/update/delete 작업에 사용할 조건 객체
- `select` (선택): select 작업에서 조회할 컬럼 (기본값: '*')

## 사용 예제

### 1. 데이터 조회 (SELECT)

```javascript
// 모든 사용자 조회
{
  "adminKey": "your_admin_key",
  "operation": "select",
  "table": "users"
}

// 특정 사용자 조회
{
  "adminKey": "your_admin_key",
  "operation": "select",
  "table": "users",
  "where": {
    "username": "player1"
  }
}

// 특정 컬럼만 조회
{
  "adminKey": "your_admin_key",
  "operation": "select",
  "table": "score",
  "select": "id, score, created_at",
  "where": {
    "user_id": "abc-123-def"
  }
}
```

### 2. 데이터 삽입 (INSERT)

```javascript
// 새 사용자 추가 (주의: 비밀번호는 bcrypt 해시 필요)
{
  "adminKey": "your_admin_key",
  "operation": "insert",
  "table": "users",
  "data": {
    "username": "newplayer",
    "passward": "$2b$10$..."  // bcrypt 해시된 비밀번호
  }
}

// 새 점수 추가
{
  "adminKey": "your_admin_key",
  "operation": "insert",
  "table": "score",
  "data": {
    "user_id": "abc-123-def",
    "score": 5000
  }
}
```

### 3. 데이터 수정 (UPDATE)

```javascript
// 사용자 정보 수정
{
  "adminKey": "your_admin_key",
  "operation": "update",
  "table": "users",
  "data": {
    "username": "updated_name"
  },
  "where": {
    "id": "abc-123-def"
  }
}

// 점수 수정
{
  "adminKey": "your_admin_key",
  "operation": "update",
  "table": "score",
  "data": {
    "score": 10000
  },
  "where": {
    "id": "1"
  }
}
```

### 4. 데이터 삭제 (DELETE)

```javascript
// 특정 점수 삭제
{
  "adminKey": "your_admin_key",
  "operation": "delete",
  "table": "score",
  "where": {
    "id": "123"
  }
}

// 특정 사용자 삭제
{
  "adminKey": "your_admin_key",
  "operation": "delete",
  "table": "users",
  "where": {
    "username": "oldplayer"
  }
}
```

## 안전 장치

1. **관리자 키 검증**: 잘못된 adminKey를 제공하면 403 에러가 반환됩니다
2. **WHERE 절 필수**: UPDATE와 DELETE 작업은 반드시 where 조건을 지정해야 합니다 (실수로 전체 데이터 수정/삭제 방지)
3. **테이블 제한**: users와 score 테이블만 접근 가능합니다

## 작업 흐름

사용자가 "score 테이블에서 id가 5인 점수를 삭제해줘"라고 요청하면:

1. **Claude**: "데이터베이스 수정 작업을 수행하려면 관리자 비밀번호(ADMIN_SECRET_KEY)가 필요합니다. 비밀번호를 입력해주세요."
2. **사용자**: 비밀번호 제공
3. **Claude**: `mcp__admin-db__admin_db_execute` 도구 호출
   ```javascript
   {
     "adminKey": "[사용자가 제공한 비밀번호]",
     "operation": "delete",
     "table": "score",
     "where": {
       "id": "5"
     }
   }
   ```
4. **Claude**: 결과 확인 및 사용자에게 보고

## 주의사항

- 비밀번호는 절대로 파일에 하드코딩하지 마세요
- 비밀번호는 매 작업마다 새로 물어봐야 합니다
- 삭제 작업은 복구가 불가능하므로 신중하게 진행하세요
- users 테이블의 passward 컬럼은 bcrypt로 해시된 값만 저장해야 합니다

## 환경 설정

`.env` 파일에 다음 변수가 설정되어 있어야 합니다:

```env
ADMIN_SECRET_KEY=your_secure_admin_secret_key_here
```

**중요**: 프로덕션 환경에서는 강력한 비밀번호를 사용하세요.

## 트러블슈팅

### "관리자 권한이 없습니다" 에러
- 제공한 adminKey가 .env의 ADMIN_SECRET_KEY와 일치하지 않습니다
- .env 파일을 확인하세요

### "where 조건이 필요합니다" 에러
- UPDATE나 DELETE 작업 시 where 파라미터를 지정하지 않았습니다
- 안전을 위해 where 조건은 필수입니다

### "지원하지 않는 테이블입니다" 에러
- users 또는 score 테이블만 사용 가능합니다
- 테이블 이름의 철자를 확인하세요
