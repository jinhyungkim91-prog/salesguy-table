// Vercel 서버리스 함수: 비즈니스 식당 검색 HTTP API (MCP를 못 붙이는 에이전트용)
const { search, AREAS, GENRES } = require('./mcp.js');
const { rateLimited, logUsage } = require('../lib/usage.js');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET만 지원해요' });
  if (rateLimited(req)) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({ error: '호출이 너무 잦아요. 1분 뒤에 다시 시도해 주세요' });
  }

  const first = v => (Array.isArray(v) ? v[0] : v);
  const query = req.query || {};
  const area = first(query.area) || undefined;
  const genre = first(query.genre) || undefined;
  if (area && !AREAS.includes(area)) return res.status(400).json({ error: '지원하지 않는 area', allowed: AREAS });
  if (genre && !Object.keys(GENRES).includes(genre)) return res.status(400).json({ error: '지원하지 않는 genre', allowed: Object.keys(GENRES) });

  const args = {
    area,
    genre,
    keyword: String(first(query.keyword) || '').slice(0, 30) || undefined,
    private_room_only: first(query.private_room_only) === 'true' || undefined,
    corkage_free: first(query.corkage_free) === 'true' || undefined,
  };
  const data = search(args);
  const logged = await logUsage({
    channel: 'api',
    client: (req.headers || {})['user-agent'],
    event: 'search',
    params: args,
    resultCount: data.totalMatched,
  });
  res.setHeader('X-Usage-Logged', logged ? '1' : '0');
  return res.status(200).json(data);
};
