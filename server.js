/**
 * NEON TETRIS - Express 백엔드 서버
 * 정적 파일 서빙 및 게임 데이터 관리
 */

// 환경변수 로드 (.env 파일에서 환경변수를 읽어옴)
require('dotenv').config();

// Express 프레임워크 불러오기
const express = require('express');
// Node.js 내장 path 모듈 (파일 경로 처리용)
const path = require('path');
// Supabase 클라이언트 라이브러리
const { createClient } = require('@supabase/supabase-js');
// 비밀번호 암호화 라이브러리
const bcrypt = require('bcrypt');

// Express 애플리케이션 인스턴스 생성
const app = express();

// 서버 포트 설정 (환경변수 또는 기본값 3000)
const PORT = process.env.PORT || 3000;

// ==========================================
// Supabase 클라이언트 초기화
// ==========================================

// Supabase 클라이언트 생성 (.env 파일의 환경변수 사용)
const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY
);

// Supabase 연결 확인 로그
console.log('✅ Supabase 클라이언트 초기화 완료');

// ==========================================
// 미들웨어 설정
// ==========================================

// JSON 형식의 요청 본문을 파싱하는 미들웨어
app.use(express.json());

// URL 인코딩된 데이터를 파싱하는 미들웨어 (폼 데이터 처리용)
app.use(express.urlencoded({ extended: true }));

// 정적 파일 제공 (HTML, CSS, JS, 이미지 등)
// public 디렉토리의 모든 정적 파일을 루트 경로에서 접근 가능하게 설정
app.use(express.static(path.join(__dirname, 'public')));

// ==========================================
// 라우트 설정
// ==========================================

/**
 * 루트 경로 GET 요청
 * 메인 게임 페이지(index.html)를 반환
 */
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/**
 * API 상태 확인 엔드포인트
 * 서버가 정상 동작 중인지 확인하는 헬스체크용
 */
app.get('/api/status', (req, res) => {
    res.json({
        status: 'ok',
        message: 'NEON TETRIS 서버가 정상 작동 중입니다.',
        timestamp: new Date().toISOString()
    });
});

// ==========================================
// 유저 관리 API
// ==========================================

/**
 * 새 유저 등록 엔드포인트
 * POST /api/users
 * 요청 본문: { username: string, password: string }
 * 요청 헤더: { 'x-client-key': string }
 *
 * 주의: 이 API는 프론트엔드 회원가입 폼에서만 호출 가능합니다.
 * Claude Code나 외부 도구에서 직접 호출할 수 없습니다.
 */
app.post('/api/users', async (req, res) => {
    try {
        // 클라이언트 키 검증 (프론트엔드에서만 접근 가능)
        const clientKey = req.headers['x-client-key'];
        if (!clientKey || clientKey !== process.env.CLIENT_SECRET_KEY) {
            return res.status(403).json({
                success: false,
                error: '접근 권한이 없습니다. 웹사이트를 통해 회원가입해주세요.'
            });
        }

        // 클라이언트에서 전송된 유저 데이터 추출
        const { username, password } = req.body;

        // 입력 데이터 유효성 검사
        if (!username) {
            return res.status(400).json({
                success: false,
                error: '유저 이름은 필수 항목입니다.'
            });
        }

        if (!password) {
            return res.status(400).json({
                success: false,
                error: '비밀번호는 필수 항목입니다.'
            });
        }

        // 비밀번호 길이 검증 (최소 4자)
        if (password.length < 4) {
            return res.status(400).json({
                success: false,
                error: '비밀번호는 최소 4자 이상이어야 합니다.'
            });
        }

        // 유저 이름 중복 확인
        const { data: existingUser } = await supabase
            .from('users')
            .select('username')
            .eq('username', username)
            .single();

        if (existingUser) {
            return res.status(409).json({
                success: false,
                error: '이미 존재하는 유저 이름입니다.'
            });
        }

        // bcrypt를 사용하여 비밀번호 해시화
        // saltRounds: 10 (해시 강도, 높을수록 안전하지만 느림)
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // 삽입할 데이터 구성 (암호화된 비밀번호 사용)
        const insertData = {
            username: username,
            passward: hashedPassword  // 테이블의 컬럼명이 'passward'이므로 맞춤
        };

        // Supabase의 users 테이블에 새 유저 삽입
        const { data, error } = await supabase
            .from('users')
            .insert([insertData])
            .select(); // 삽입된 데이터를 반환받기 위해 select() 추가

        // 에러 처리
        if (error) {
            console.error('유저 등록 에러:', error);
            return res.status(500).json({
                success: false,
                error: '유저 등록 중 오류가 발생했습니다.',
                details: error.message
            });
        }

        // 성공 응답 (password는 응답에서 제외)
        const responseData = { ...data[0] };
        delete responseData.passward;

        res.status(201).json({
            success: true,
            message: '유저가 성공적으로 등록되었습니다.',
            data: responseData
        });

    } catch (err) {
        // 예상치 못한 에러 처리
        console.error('서버 에러:', err);
        res.status(500).json({
            success: false,
            error: '서버 내부 오류가 발생했습니다.'
        });
    }
});

/**
 * 로그인 엔드포인트
 * POST /api/login
 * 요청 본문: { username: string, password: string }
 */
app.post('/api/login', async (req, res) => {
    try {
        // 클라이언트에서 전송된 로그인 데이터 추출
        const { username, password } = req.body;

        // 입력 데이터 유효성 검사
        if (!username || !password) {
            return res.status(400).json({
                success: false,
                error: '유저 이름과 비밀번호는 필수 항목입니다.'
            });
        }

        // Supabase에서 유저 이름으로 검색
        const { data: user, error } = await supabase
            .from('users')
            .select('*')
            .eq('username', username)
            .single();

        // 유저를 찾지 못한 경우
        if (error || !user) {
            return res.status(401).json({
                success: false,
                error: '유저 이름 또는 비밀번호가 올바르지 않습니다.'
            });
        }

        // 비밀번호가 설정되지 않은 유저인 경우
        if (!user.passward) {
            return res.status(401).json({
                success: false,
                error: '이 계정은 비밀번호가 설정되지 않았습니다.'
            });
        }

        // bcrypt를 사용하여 비밀번호 검증
        // compare(): 입력된 평문 비밀번호와 저장된 해시를 비교
        const isPasswordValid = await bcrypt.compare(password, user.passward);

        // 비밀번호가 일치하지 않는 경우
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                error: '유저 이름 또는 비밀번호가 올바르지 않습니다.'
            });
        }

        // 로그인 성공 - password는 응답에서 제외
        const responseData = {
            id: user.id,
            username: user.username,
            created_at: user.created_at
        };

        res.json({
            success: true,
            message: '로그인에 성공했습니다.',
            data: responseData
        });

    } catch (err) {
        // 예상치 못한 에러 처리
        console.error('로그인 에러:', err);
        res.status(500).json({
            success: false,
            error: '서버 내부 오류가 발생했습니다.'
        });
    }
});

/**
 * 유저 정보 조회 엔드포인트
 * GET /api/users/:userId
 * 특정 유저의 정보를 조회 (password는 제외)
 */
app.get('/api/users/:userId', async (req, res) => {
    try {
        const { userId } = req.params;

        // Supabase에서 특정 유저 정보 조회 (password 제외)
        const { data, error } = await supabase
            .from('users')
            .select('id, username, created_at')
            .eq('id', userId)
            .single(); // 단일 결과만 반환

        if (error) {
            console.error('유저 조회 에러:', error);
            return res.status(404).json({
                success: false,
                error: '유저를 찾을 수 없습니다.'
            });
        }

        res.json({
            success: true,
            data: data
        });

    } catch (err) {
        console.error('서버 에러:', err);
        res.status(500).json({
            success: false,
            error: '서버 내부 오류가 발생했습니다.'
        });
    }
});

/**
 * 유저 이름으로 검색 엔드포인트
 * GET /api/users?username=검색어
 * 유저 이름으로 검색 (로그인 기능 확장을 위한 준비)
 * password 필드는 포함되지만 클라이언트에서 비교용으로만 사용
 */
app.get('/api/users', async (req, res) => {
    try {
        const { username } = req.query;

        if (!username) {
            return res.status(400).json({
                success: false,
                error: '검색할 유저 이름을 제공해주세요.'
            });
        }

        // Supabase에서 유저 이름으로 검색 (password 포함)
        const { data, error } = await supabase
            .from('users')
            .select('*')
            .eq('username', username)
            .single();

        if (error) {
            return res.status(404).json({
                success: false,
                error: '유저를 찾을 수 없습니다.'
            });
        }

        res.json({
            success: true,
            data: data
        });

    } catch (err) {
        console.error('서버 에러:', err);
        res.status(500).json({
            success: false,
            error: '서버 내부 오류가 발생했습니다.'
        });
    }
});

// ==========================================
// 관리자 API (데이터베이스 수정)
// ==========================================

/**
 * 관리자 전용 데이터베이스 작업 실행 엔드포인트
 * POST /api/admin/execute
 * 요청 본문: {
 *   adminKey: string,
 *   operation: 'select' | 'insert' | 'update' | 'delete',
 *   table: 'users' | 'score',
 *   data: object (insert/update용),
 *   where: object (select/update/delete용),
 *   select: string (조회할 컬럼, 기본값: '*')
 * }
 */
app.post('/api/admin/execute', async (req, res) => {
    try {
        // 관리자 키 검증
        const { adminKey, operation, table, data, where, select } = req.body;

        // 관리자 키 확인
        if (!adminKey || adminKey !== process.env.ADMIN_SECRET_KEY) {
            return res.status(403).json({
                success: false,
                error: '관리자 권한이 없습니다. 올바른 관리자 키를 제공해주세요.'
            });
        }

        // 필수 파라미터 검증
        if (!operation || !table) {
            return res.status(400).json({
                success: false,
                error: 'operation과 table은 필수 항목입니다.'
            });
        }

        // 지원하는 테이블 검증
        const allowedTables = ['users', 'score'];
        if (!allowedTables.includes(table)) {
            return res.status(400).json({
                success: false,
                error: `지원하지 않는 테이블입니다. 사용 가능한 테이블: ${allowedTables.join(', ')}`
            });
        }

        let result;

        // 작업 유형에 따라 처리
        switch (operation) {
            case 'select':
                // SELECT 작업
                let query = supabase
                    .from(table)
                    .select(select || '*');

                // WHERE 조건 추가
                if (where) {
                    Object.entries(where).forEach(([key, value]) => {
                        query = query.eq(key, value);
                    });
                }

                result = await query;
                break;

            case 'insert':
                // INSERT 작업
                if (!data) {
                    return res.status(400).json({
                        success: false,
                        error: 'insert 작업에는 data가 필요합니다.'
                    });
                }

                result = await supabase
                    .from(table)
                    .insert(Array.isArray(data) ? data : [data])
                    .select();
                break;

            case 'update':
                // UPDATE 작업
                if (!data) {
                    return res.status(400).json({
                        success: false,
                        error: 'update 작업에는 data가 필요합니다.'
                    });
                }

                if (!where) {
                    return res.status(400).json({
                        success: false,
                        error: 'update 작업에는 where 조건이 필요합니다. (안전성을 위해)'
                    });
                }

                let updateQuery = supabase
                    .from(table)
                    .update(data);

                // WHERE 조건 추가
                Object.entries(where).forEach(([key, value]) => {
                    updateQuery = updateQuery.eq(key, value);
                });

                result = await updateQuery.select();
                break;

            case 'delete':
                // DELETE 작업
                if (!where) {
                    return res.status(400).json({
                        success: false,
                        error: 'delete 작업에는 where 조건이 필요합니다. (안전성을 위해)'
                    });
                }

                let deleteQuery = supabase
                    .from(table)
                    .delete();

                // WHERE 조건 추가
                Object.entries(where).forEach(([key, value]) => {
                    deleteQuery = deleteQuery.eq(key, value);
                });

                result = await deleteQuery.select();
                break;

            default:
                return res.status(400).json({
                    success: false,
                    error: '지원하지 않는 작업입니다. 사용 가능한 작업: select, insert, update, delete'
                });
        }

        // 에러 처리
        if (result.error) {
            console.error('데이터베이스 작업 에러:', result.error);
            return res.status(500).json({
                success: false,
                error: '데이터베이스 작업 중 오류가 발생했습니다.',
                details: result.error.message
            });
        }

        // 성공 응답
        res.json({
            success: true,
            operation: operation,
            table: table,
            data: result.data,
            count: result.data ? result.data.length : 0
        });

    } catch (err) {
        // 예상치 못한 에러 처리
        console.error('관리자 API 에러:', err);
        res.status(500).json({
            success: false,
            error: '서버 내부 오류가 발생했습니다.'
        });
    }
});

// ==========================================
// 점수 관리 API
// ==========================================

/**
 * 게임 점수 저장 엔드포인트 (역대 최고 기록만 저장)
 * POST /api/scores
 * 요청 본문: { userId: string, score: number, playTime: number }
 * 요청 헤더: { 'x-client-key': string }
 *
 * 주의: 이 API는 게임 오버 시 자동으로만 호출됩니다.
 * Claude Code나 외부 도구에서 직접 호출할 수 없습니다.
 *
 * 역대 최고 기록 로직:
 * 1. 해당 유저의 기존 점수가 없으면 새로 추가 (INSERT)
 * 2. 기존 점수가 있으면:
 *    - 새 점수가 더 높으면 기존 기록을 업데이트 (UPDATE) - 점수와 플레이 시간 모두 갱신
 *    - 새 점수가 더 낮거나 같으면 저장하지 않음 (무시) - 점수와 플레이 시간 모두 유지
 */
app.post('/api/scores', async (req, res) => {
    try {
        // 클라이언트 키 검증 (프론트엔드에서만 접근 가능)
        const clientKey = req.headers['x-client-key'];
        if (!clientKey || clientKey !== process.env.CLIENT_SECRET_KEY) {
            return res.status(403).json({
                success: false,
                error: '접근 권한이 없습니다. 게임을 통해서만 점수를 저장할 수 있습니다.'
            });
        }

        // 클라이언트에서 전송된 점수 데이터 추출 (playTime 추가)
        const { userId, score, playTime } = req.body;

        // 입력 데이터 유효성 검사
        if (!userId || score === undefined) {
            return res.status(400).json({
                success: false,
                error: 'userId와 score는 필수 항목입니다.'
            });
        }

        // playTime 유효성 검사 (선택사항이지만, 제공되면 양수여야 함)
        if (playTime !== undefined && (typeof playTime !== 'number' || playTime < 0)) {
            return res.status(400).json({
                success: false,
                error: 'playTime은 0 이상의 숫자여야 합니다.'
            });
        }

        // 1단계: 해당 유저의 기존 최고 점수 조회
        const { data: existingScores, error: selectError } = await supabase
            .from('score')
            .select('*')
            .eq('user_id', userId)
            .order('score', { ascending: false }) // 점수 내림차순 정렬
            .limit(1); // 최고 점수 1개만 조회

        // 조회 중 에러 발생
        if (selectError) {
            console.error('기존 점수 조회 에러:', selectError);
            return res.status(500).json({
                success: false,
                error: '점수 조회 중 오류가 발생했습니다.',
                details: selectError.message
            });
        }

        // 2단계: 기존 점수가 없는 경우 - 새로 추가 (INSERT)
        if (!existingScores || existingScores.length === 0) {
            // 삽입할 데이터 구성 (playTime 포함)
            const insertPayload = {
                user_id: userId,
                score: score
            };

            // playTime이 제공된 경우에만 추가
            if (playTime !== undefined) {
                insertPayload.play_time = playTime;
            }

            const { data: insertData, error: insertError } = await supabase
                .from('score')
                .insert([insertPayload])
                .select();

            // 삽입 에러 처리
            if (insertError) {
                console.error('점수 삽입 에러:', insertError);
                return res.status(500).json({
                    success: false,
                    error: '점수 저장 중 오류가 발생했습니다.',
                    details: insertError.message
                });
            }

            // 첫 점수 저장 성공
            return res.status(201).json({
                success: true,
                message: '첫 점수가 성공적으로 저장되었습니다.',
                isNewRecord: true,
                data: insertData[0]
            });
        }

        // 3단계: 기존 점수가 있는 경우
        const currentHighScore = existingScores[0];
        const existingScore = currentHighScore.score;

        // 3-1: 새 점수가 기존 최고 점수보다 높은 경우 - 업데이트 (UPDATE)
        if (score > existingScore) {
            // 업데이트할 데이터 구성 (점수, 플레이 시간, 갱신 시각)
            const updatePayload = {
                score: score,
                created_at: new Date().toISOString() // 기록 갱신 시각 업데이트
            };

            // playTime이 제공된 경우에만 업데이트
            if (playTime !== undefined) {
                updatePayload.play_time = playTime;
            }

            const { data: updateData, error: updateError } = await supabase
                .from('score')
                .update(updatePayload)
                .eq('id', currentHighScore.id) // 기존 레코드의 id로 업데이트
                .select();

            // 업데이트 에러 처리
            if (updateError) {
                console.error('점수 업데이트 에러:', updateError);
                return res.status(500).json({
                    success: false,
                    error: '점수 업데이트 중 오류가 발생했습니다.',
                    details: updateError.message
                });
            }

            // 최고 기록 갱신 성공
            return res.status(200).json({
                success: true,
                message: '역대 최고 기록을 갱신했습니다!',
                isNewRecord: true,
                previousScore: existingScore,
                previousPlayTime: currentHighScore.play_time,
                data: updateData[0]
            });
        }

        // 3-2: 새 점수가 기존 최고 점수보다 낮거나 같은 경우 - 저장하지 않음
        return res.status(200).json({
            success: true,
            message: '최고 기록을 갱신하지 못했습니다.',
            isNewRecord: false,
            currentScore: score,
            highScore: existingScore,
            data: currentHighScore
        });

    } catch (err) {
        // 예상치 못한 에러 처리
        console.error('서버 에러:', err);
        res.status(500).json({
            success: false,
            error: '서버 내부 오류가 발생했습니다.'
        });
    }
});

/**
 * 상위 점수 조회 엔드포인트
 * GET /api/scores/top?limit=10
 * 상위 점수를 내림차순으로 조회
 */
app.get('/api/scores/top', async (req, res) => {
    try {
        // 조회할 개수 설정 (기본값: 10개)
        const limit = parseInt(req.query.limit) || 10;

        // Supabase에서 상위 점수 조회
        // scores 테이블과 users 테이블을 조인하여 유저 정보와 함께 조회
        const { data, error } = await supabase
            .from('score')
            .select(`
                id,
                score,
                created_at,
                users (
                    id,
                    username
                )
            `)
            .order('score', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('상위 점수 조회 에러:', error);
            return res.status(500).json({
                success: false,
                error: '점수 조회 중 오류가 발생했습니다.',
                details: error.message
            });
        }

        // 랭킹 정보 추가
        const rankedData = data.map((item, index) => ({
            rank: index + 1,
            ...item
        }));

        res.json({
            success: true,
            data: rankedData
        });

    } catch (err) {
        console.error('서버 에러:', err);
        res.status(500).json({
            success: false,
            error: '서버 내부 오류가 발생했습니다.'
        });
    }
});

/**
 * 특정 유저의 점수 조회 엔드포인트
 * GET /api/scores/user/:userId
 * 특정 유저의 모든 점수를 조회
 */
app.get('/api/scores/user/:userId', async (req, res) => {
    try {
        const { userId } = req.params;

        // Supabase에서 특정 유저의 점수 조회
        const { data, error } = await supabase
            .from('score')
            .select('*')
            .eq('user_id', userId)
            .order('score', { ascending: false });

        if (error) {
            console.error('유저 점수 조회 에러:', error);
            return res.status(500).json({
                success: false,
                error: '점수 조회 중 오류가 발생했습니다.',
                details: error.message
            });
        }

        res.json({
            success: true,
            data: data
        });

    } catch (err) {
        console.error('서버 에러:', err);
        res.status(500).json({
            success: false,
            error: '서버 내부 오류가 발생했습니다.'
        });
    }
});

// ==========================================
// 404 에러 핸들러
// ==========================================

/**
 * 정의되지 않은 모든 라우트에 대한 처리
 * 존재하지 않는 페이지 접근 시 404 에러 반환
 */
app.use((req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: '요청하신 페이지를 찾을 수 없습니다.',
        path: req.path
    });
});

// ==========================================
// 전역 에러 핸들러
// ==========================================

/**
 * 서버 에러 처리 미들웨어
 * 애플리케이션에서 발생하는 모든 에러를 처리
 */
app.use((err, req, res, next) => {
    console.error('서버 에러 발생:', err.stack);

    res.status(err.status || 500).json({
        error: 'Internal Server Error',
        message: err.message || '서버 내부 오류가 발생했습니다.',
        // 개발 환경에서만 에러 스택 노출
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// ==========================================
// 서버 시작
// ==========================================

/**
 * 지정된 포트에서 서버를 시작하고 요청 대기
 */
app.listen(PORT, () => {
    console.log('=================================');
    console.log('🎮 NEON TETRIS 서버 시작됨');
    console.log(`📡 포트: ${PORT}`);
    console.log(`🌐 URL: http://localhost:${PORT}`);
    console.log(`⏰ 시작 시간: ${new Date().toLocaleString('ko-KR')}`);
    console.log('=================================');
});

// ==========================================
// 프로세스 종료 처리
// ==========================================

/**
 * Graceful Shutdown 처리
 * SIGTERM, SIGINT 신호를 받으면 서버를 안전하게 종료
 */
process.on('SIGTERM', () => {
    console.log('\n서버 종료 신호(SIGTERM) 수신');
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('\n서버 종료 신호(SIGINT) 수신');
    process.exit(0);
});
