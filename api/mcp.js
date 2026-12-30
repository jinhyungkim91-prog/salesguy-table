// Vercel 서버리스 함수: 비즈니스 식당 검색 MCP 서버 (Streamable HTTP, 상태 없음, 읽기 전용)
const restaurants = require('../public/data/restaurants.json');
const { rateLimited, logUsage } = require('../lib/usage.js');
const { searchGolf } = require('../lib/golf.js');

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const MAX_RESULTS = 5;
const APP_URL = 'https://salesguy-table.vercel.app';
// 콜키지가 무료인 곳만 (유료 반입은 제외). src/App.js의 필터와 같은 기준
const FREE_CORKAGE = /(콜키지|코르카[지쥬])[^,]*(프리|무료)|(프리|무료)\s*콜키지/;

const GENRES = {
  '고기구이': ['고기구이', '고기', '한우', '갈비', '양갈비', '양고기', '양대창'],
  '한식': ['한식', '한정식', '퓨전한식', '냉면'],
  '중식': ['중식'],
  '일식': ['일식', '스시', '가이세키', '이자카야', '오마카세'],
  '해산물': ['해산물', '생선회', '대게', '장어'],
  '양식': ['양식', '이탈리아', '프랑스', '스테이크'],
};
const AREAS = ['강남·삼성', '청담·신사', '서초·반포', '광화문·도심', '여의도', '마포·홍대', '용산·이태원', '잠실·성수', '강서'];

const TOOL = {
  name: 'search_business_restaurants',
  title: '비즈니스 식당 검색',
  description: '서울의 접대·회식·업무 식사용 룸 식당을 검색합니다. 세일즈가이의 식탁이 직접 정리한 목록이며, 비즈점수가 높은 순으로 최대 5곳을 돌려줍니다.',
  inputSchema: {
    type: 'object',
    properties: {
      area: { type: 'string', enum: AREAS, description: '권역' },
      genre: { type: 'string', enum: Object.keys(GENRES), description: '음식 종류' },
      keyword: { type: 'string', maxLength: 30, description: '식당명, 동네, 역 이름, 용도 등 (예: 역삼, 선릉역, 한옥, 회식)' },
      private_room_only: { type: 'boolean', description: '전석 프라이빗 룸만' },
      corkage_free: { type: 'boolean', description: '콜키지 무료 혜택이 있는 곳만' },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
};

const GOLF_TOOL = {
  name: 'search_golf_restaurants',
  title: '골프장 주변 식당 검색',
  description: '골프 라운딩 후 식사할 골프장 주변 식당을 검색합니다(경기 등 국내 골프장). golf_course 또는 region 중 하나는 필요합니다. 운영자가 직접 방문한 곳, 평점, 이동 시간 순으로 최대 5곳을 돌려줍니다.',
  inputSchema: {
    type: 'object',
    properties: {
      golf_course: { type: 'string', maxLength: 30, description: '골프장 이름 (예: 베어크리크, 안성 베네스트)' },
      region: { type: 'string', maxLength: 20, description: '골프장 지역 (예: 포천, 용인, 여주)' },
      keyword: { type: 'string', maxLength: 30, description: '음식이나 식당명 (예: 한우, 매운탕)' },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
};
const SEARCHES = {
  [TOOL.name]: { event: 'search', run: args => search(args) },
  [GOLF_TOOL.name]: { event: 'search_golf', run: args => searchGolf(args) },
};

function catchTableUrl(r) {
  const q = encodeURIComponent(r.mapQuery || r.name.replace(/\s*\(.*?\)/g, '').trim());
  return `https://app.catchtable.co.kr/ct/map/search-map?showTabs=true&bottomSheetHeightType=PARTIAL_MAP&serviceType=INTEGRATION&keyword=${q}&keywordSearch=${q}&isInitSearch=1`;
}

function search(args = {}) {
  const { area, genre, private_room_only: privateOnly, corkage_free: corkageFree } = args;
  const tokens = String(args.keyword || '').slice(0, 30).toLowerCase().split(/\s+/).filter(Boolean);
  const matched = restaurants.filter(r => {
    if (area && r.area !== area) return false;
    if (genre && !(GENRES[genre] || []).some(k => r.genre.includes(k))) return false;
    if (privateOnly && r.room_type !== '전석룸') return false;
    if (corkageFree && !FREE_CORKAGE.test([r.note, r.corkage].join(','))) return false;
    const text = [r.name, r.area, r.district, r.region, r.genre, r.note, r.summary, ...(r.story || [])].join(' ').toLowerCase();
    return tokens.every(t => text.includes(t));
  });
  const results = matched
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, MAX_RESULTS)
    .map(r => ({
      name: r.name,
      area: r.area,
      district: r.district,
      genre: r.genre,
      room: r.room_type,
      bizScore: r.score,
      summary: r.summary,
      award: r.award || undefined,
      corkage: r.corkage || undefined,
      note: r.note,
      address: r.address,
      phone: r.phone,
      priceInfo: r.price_info,
      roomInfo: r.room_info,
      infoCheckedAt: r.info_checked,
      catchTableUrl: catchTableUrl(r),
    }));
  return {
    totalMatched: matched.length,
    results,
    source: `세일즈가이의 식탁 ${APP_URL}`,
    notice: '룸·콜키지 조건은 바뀔 수 있으니 예약 전에 식당에 확인하세요.',
  };
}

function handleMessage(msg) {
  const { id, method, params } = msg || {};
  if (!msg || msg.jsonrpc !== '2.0' || typeof method !== 'string') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }
  if (id === undefined) return null; // 알림에는 응답하지 않음
  const ok = result => ({ jsonrpc: '2.0', id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

  if (method === 'initialize') {
    const asked = params && params.protocolVersion;
    return ok({
      protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
      capabilities: { tools: {} },
      serverInfo: { name: 'salesguy-table', title: '세일즈가이의 식탁', version: '1.0.0' },
    });
  }
  if (method === 'ping') return ok({});
  if (method === 'tools/list') return ok({ tools: [TOOL, GOLF_TOOL] });
  if (method === 'tools/call') {
    if (!params || !Object.prototype.hasOwnProperty.call(SEARCHES, params.name)) return fail(-32602, 'Unknown tool');
    const data = SEARCHES[params.name].run(params.arguments || {});
    return ok({ content: [{ type: 'text', text: JSON.stringify(data) }] });
  }
  return fail(-32601, 'Method not found');
}

module.exports = handler;
module.exports.GENRES = GENRES;
module.exports.catchTableUrl = catchTableUrl;
module.exports.search = search;
module.exports.AREAS = AREAS;

async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'MCP 클라이언트에서 POST로 호출하세요' });
  if (rateLimited(req)) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({ error: '호출이 너무 잦아요. 1분 뒤에 다시 시도해 주세요' });
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; // 잘못된 JSON이면 req.body 접근 시 예외
  } catch {
    return res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
  if (Array.isArray(body) && (body.length === 0 || body.length > 10)) {
    return res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid batch' } });
  }
  const messages = Array.isArray(body) ? body : [body];
  const replies = messages.map(handleMessage).filter(Boolean);

  // 연결(initialize)과 검색 호출만 기록
  const userAgent = (req.headers || {})['user-agent'];
  for (const msg of messages) {
    const params = (msg && msg.params) || {};
    let logged = null;
    if (msg && msg.method === 'initialize') {
      const info = params.clientInfo || {};
      logged = await logUsage({ channel: 'mcp', client: [info.name, info.version].filter(Boolean).join(' ') || userAgent, event: 'connect' });
    } else if (msg && msg.method === 'tools/call' && Object.prototype.hasOwnProperty.call(SEARCHES, params.name)) {
      const args = params.arguments || {};
      const { event, run } = SEARCHES[params.name];
      logged = await logUsage({ channel: 'mcp', client: userAgent, event, params: args, resultCount: run(args).totalMatched });
    }
    if (logged !== null) res.setHeader('X-Usage-Logged', logged ? '1' : '0');
  }

  if (replies.length === 0) return res.status(202).end();
  return res.status(200).json(Array.isArray(body) ? replies : replies[0]);
}
