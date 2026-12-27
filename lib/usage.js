// MCP·HTTP API 공통: 호출 제한과 호출 기록 (IP는 저장하지 않음)
const LIMIT_PER_MINUTE = 30;
const hits = new Map();

// 서버 인스턴스별 메모리 제한이라 완벽하지 않음 (과도한 반복 호출 완화용)
function rateLimited(req) {
  const headers = req.headers || {};
  const ip = headers['x-real-ip'] || String(headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const minute = Math.floor(Date.now() / 60000);
  if (hits.size > 5000) hits.clear();
  const prev = hits.get(ip);
  const count = prev && prev.minute === minute ? prev.count + 1 : 1;
  hits.set(ip, { minute, count });
  return count > LIMIT_PER_MINUTE;
}

const CREATE_SQL = `CREATE TABLE IF NOT EXISTS api_log (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  channel TEXT NOT NULL,
  client TEXT,
  event TEXT NOT NULL,
  params JSONB,
  result_count INTEGER
)`;

// 기록에 실패해도 검색 응답은 그대로 나가야 하므로 예외를 밖으로 던지지 않음
async function logUsage({ channel, client, event, params, resultCount }) {
  if (!process.env.DATABASE_URL) return false;
  let db;
  try {
    const { Client } = require('pg');
    db = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 7000, query_timeout: 3000 });
    await db.connect();
    const insert = () => db.query(
      'INSERT INTO api_log (channel, client, event, params, result_count) VALUES ($1, $2, $3, $4, $5)',
      [channel, String(client || '').slice(0, 200), event, JSON.stringify(params || {}).slice(0, 1000), resultCount ?? null]
    );
    try {
      await insert();
    } catch (err) {
      if (err.code !== '42P01') throw err; // 테이블이 아직 없을 때만 생성
      await db.query(CREATE_SQL);
      await insert();
    }
    await db.query("DELETE FROM api_log WHERE created_at < now() - interval '1 year'").catch(() => {}); // 보관 기간 1년
    return true;
  } catch (err) {
    console.error('[호출 기록 실패]', err.message);
    return false;
  } finally {
    if (db) await db.end().catch(() => {});
  }
}

module.exports = { rateLimited, logUsage, LIMIT_PER_MINUTE };
