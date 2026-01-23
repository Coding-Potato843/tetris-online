#!/usr/bin/env node

/**
 * MCP Admin DB Server
 * 관리자 권한으로 데이터베이스 작업을 수행하는 MCP 도구 서버
 */

const readline = require('readline');
const https = require('https');
const http = require('http');

// stdin/stdout을 통한 JSON-RPC 통신 설정
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

/**
 * HTTP POST 요청을 보내는 헬퍼 함수
 * @param {string} url - 요청 URL
 * @param {object} data - 요청 본문 데이터
 * @returns {Promise<object>} - 응답 데이터
 */
function postRequest(url, data) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const protocol = urlObj.protocol === 'https:' ? https : http;

    const postData = JSON.stringify(data);

    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
      path: urlObj.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = protocol.request(options, (res) => {
      let responseData = '';

      res.on('data', (chunk) => {
        responseData += chunk;
      });

      res.on('end', () => {
        try {
          resolve(JSON.parse(responseData));
        } catch (err) {
          resolve({ error: 'JSON 파싱 실패', raw: responseData });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.write(postData);
    req.end();
  });
}

/**
 * JSON-RPC 응답을 전송하는 헬퍼 함수
 * @param {number|string} id - 요청 ID
 * @param {object} result - 결과 데이터
 */
function sendResponse(id, result) {
  const response = {
    jsonrpc: '2.0',
    id: id,
    result: result
  };
  console.log(JSON.stringify(response));
}

/**
 * JSON-RPC 에러 응답을 전송하는 헬퍼 함수
 * @param {number|string} id - 요청 ID
 * @param {number} code - 에러 코드
 * @param {string} message - 에러 메시지
 */
function sendError(id, code, message) {
  const response = {
    jsonrpc: '2.0',
    id: id,
    error: {
      code: code,
      message: message
    }
  };
  console.log(JSON.stringify(response));
}

// 각 라인마다 JSON-RPC 요청 처리
rl.on('line', async (line) => {
  try {
    const request = JSON.parse(line);

    // initialize 메서드: MCP 서버 초기화
    if (request.method === 'initialize') {
      sendResponse(request.id, {
        protocolVersion: '2024-11-05',
        capabilities: {
          tools: {}
        },
        serverInfo: {
          name: 'admin-db-server',
          version: '1.0.0'
        }
      });
    }
    // tools/list 메서드: 사용 가능한 도구 목록 반환
    else if (request.method === 'tools/list') {
      sendResponse(request.id, {
        tools: [
          {
            name: 'admin_db_execute',
            description: '관리자 권한으로 데이터베이스 작업을 수행합니다. operation(select/insert/update/delete), table(users/score), data(수정할 데이터), where(조건), select(조회할 컬럼)을 지정할 수 있습니다.',
            inputSchema: {
              type: 'object',
              properties: {
                adminKey: {
                  type: 'string',
                  description: '관리자 비밀 키 (ADMIN_SECRET_KEY)'
                },
                operation: {
                  type: 'string',
                  enum: ['select', 'insert', 'update', 'delete'],
                  description: '수행할 작업 유형'
                },
                table: {
                  type: 'string',
                  enum: ['users', 'score'],
                  description: '대상 테이블'
                },
                data: {
                  type: 'object',
                  description: 'insert/update 작업에 사용할 데이터'
                },
                where: {
                  type: 'object',
                  description: 'select/update/delete 작업에 사용할 WHERE 조건'
                },
                select: {
                  type: 'string',
                  description: 'select 작업에서 조회할 컬럼 (기본값: *)'
                }
              },
              required: ['adminKey', 'operation', 'table']
            }
          }
        ]
      });
    }
    // tools/call 메서드: 도구 실행
    else if (request.method === 'tools/call') {
      const { name, arguments: args } = request.params;

      if (name === 'admin_db_execute') {
        try {
          // 배포된 서버로 API 호출
          const result = await postRequest('https://tetris-online-x8r8.onrender.com/api/admin/execute', args);

          sendResponse(request.id, {
            content: [
              {
                type: 'text',
                text: JSON.stringify(result, null, 2)
              }
            ]
          });
        } catch (err) {
          sendError(request.id, -32603, `API 호출 실패: ${err.message}`);
        }
      } else {
        sendError(request.id, -32601, `알 수 없는 도구: ${name}`);
      }
    }
    // 기타 메서드
    else {
      sendError(request.id, -32601, `지원하지 않는 메서드: ${request.method}`);
    }

  } catch (err) {
    console.error(JSON.stringify({
      jsonrpc: '2.0',
      id: null,
      error: {
        code: -32700,
        message: `JSON 파싱 에러: ${err.message}`
      }
    }));
  }
});

// 프로세스 종료 처리
process.on('SIGINT', () => {
  process.exit(0);
});

process.on('SIGTERM', () => {
  process.exit(0);
});
