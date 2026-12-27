// Vercel 서버리스 함수: 골프장 주변 식당 검색 HTTP API
const { searchGolf } = require('../lib/golf.js');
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

  const first = v => String((Array.isArray(v) ? v[0] : v) || '').slice(0, 30) || undefined;
  const query = req.query || {};
  const args = { golf_course: first(query.golf_course), region: first(query.region), keyword: first(query.keyword) };
  if (!args.golf_course && !args.region) return res.status(400).json({ error: 'golf_course 또는 region이 필요해요' });

  const data = searchGolf(args);
  const logged = await logUsage({
    channel: 'api',
    client: (req.headers || {})['user-agent'],
    event: 'search_golf',
    params: args,
    resultCount: data.totalMatched,
  });
  res.setHeader('X-Usage-Logged', logged ? '1' : '0');
  return res.status(200).json(data);
};
