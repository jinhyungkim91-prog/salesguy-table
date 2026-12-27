// 골프장 주변(라운딩 후) 식당 검색: MCP와 HTTP API 공통
const { courses, restaurants } = require('../public/data/golf.json');

const MAX_RESULTS = 5;
const APP_URL = 'https://salesguy-table.vercel.app';

// "베어크리크 컨트리클럽" 과 "베어크리크CC" 를 같게 비교
const norm = v => String(v || '').toLowerCase().replace(/\s+/g, '').replace(/컨트리클럽|골프클럽|골프장|골프앤리조트|cc|gc/g, '');

const minutes = r => parseInt(r.distance, 10) || 999;

function kakaoMapUrl(r) {
  return 'https://map.kakao.com/link/search/' + encodeURIComponent(r.mapQuery || r.name.replace(/\s*\(.*?\)/g, '').trim());
}

function searchGolf(args = {}) {
  const courseQuery = norm(String(args.golf_course || '').slice(0, 30));
  const region = String(args.region || '').slice(0, 20).replace(/\s+/g, '');
  const tokens = String(args.keyword || '').slice(0, 30).toLowerCase().split(/\s+/).filter(Boolean);
  const source = `세일즈가이의 식탁 ${APP_URL}`;
  if (!courseQuery && !region) {
    return { totalMatched: 0, results: [], message: 'golf_course(골프장 이름) 또는 region(지역)을 알려주세요', source };
  }

  const courseNames = c => [c.name, ...[].concat(c.alias || [])].map(norm);
  let matched = courses.filter(c => !region || String(c.region).includes(region) || String(c.address || '').includes(region));
  if (courseQuery) {
    matched = matched.filter(c => courseNames(c).some(n => n.includes(courseQuery)));
  }
  const byName = new Map(matched.map(c => [c.name, c]));

  const found = restaurants.filter(r => {
    if (!byName.has(r.golf)) return false;
    const text = [r.name, r.genre, r.tip, r.mapQuery].join(' ').toLowerCase();
    return tokens.every(t => text.includes(t));
  });
  const results = found
    .sort((a, b) => Number(!!b.visited) - Number(!!a.visited)
      || (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0)
      || minutes(a) - minutes(b))
    .slice(0, MAX_RESULTS)
    .map(r => ({
      golfCourse: r.golf,
      name: r.name,
      genre: r.genre,
      driveTime: r.distance,
      room: r.room || undefined,
      rating: r.rating || undefined,
      visitedByOperator: r.visited || undefined,
      note: r.tip,
      kakaoMapUrl: kakaoMapUrl(r),
    }));
  return {
    matchedCourses: matched.slice(0, 10).map(c => ({ name: c.name, region: c.region })),
    totalMatched: found.length,
    results,
    source,
    notice: '이동 시간은 대략값이에요. 영업시간과 단체석은 방문 전에 식당에 확인하세요.',
  };
}

module.exports = { searchGolf };
