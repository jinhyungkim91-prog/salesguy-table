// 빌드 후 실행: 권역·장르별 정적 페이지와 sitemap.xml을 build/에 생성 (자바스크립트 없이 읽히도록)
const fs = require('fs');
const path = require('path');
const { GENRES, catchTableUrl } = require('../api/mcp.js');
const restaurants = require('../public/data/restaurants.json');

const SITE = 'https://salesguy-table.vercel.app';
const OUT = path.join(__dirname, '..', 'build');
const MIN_PER_PAGE = 3;

const AREAS = [
  ['gangnam-samsung', '강남·삼성'], ['cheongdam-sinsa', '청담·신사'], ['seocho-banpo', '서초·반포'],
  ['gwanghwamun', '광화문·도심'], ['yeouido', '여의도'], ['mapo-hongdae', '마포·홍대'],
  ['yongsan-itaewon', '용산·이태원'], ['jamsil-seongsu', '잠실·성수'], ['gangseo', '강서'],
];
const GENRE_SLUGS = [
  ['bbq', '고기구이'], ['korean', '한식'], ['chinese', '중식'],
  ['japanese', '일식'], ['seafood', '해산물'], ['western', '양식'],
];

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inGenre = (r, genre) => GENRES[genre].some(k => r.genre.includes(k));
const byScore = list => [...list].sort((a, b) => (b.score || 0) - (a.score || 0));

// 확인된 연락처만 한 줄로 (주소 · 전화 · 확인일)
function contactLine(r) {
  const parts = [
    r.address && `주소: ${esc(r.address)}`,
    r.phone && `전화: <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a>`,
  ].filter(Boolean);
  if (!parts.length) return '';
  return `${parts.join(' · ')}${r.info_checked ? ` <small>(${esc(r.info_checked)} 확인)</small>` : ''}<br>\n`;
}

// 값이 없는 항목은 JSON.stringify에서 빠진다
const restaurantLd = r => ({
  '@type': 'Restaurant',
  name: r.name,
  description: r.summary || undefined,
  servesCuisine: r.genre,
  telephone: r.phone || undefined,
  address: r.address ? { '@type': 'PostalAddress', streetAddress: r.address, addressCountry: 'KR' } : undefined,
});

function layout({ url, title, description, body, jsonLd }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og-image.png">
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:0 auto;padding:20px;line-height:1.6;color:#2D2416}a{color:#7A5C1E}li{margin-bottom:14px}h2{font-size:17px;margin:0}small{color:#777}</style>
</head>
<body>
<p><a href="/">세일즈가이의 식탁</a> · <a href="/dining/">지역·장르별 접대 식당</a></p>
${body}
<p><small>룸·콜키지 조건은 바뀔 수 있으니 예약 전에 식당에 확인하세요.</small></p>
</body>
</html>
`;
}

function write(rel, content) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

const pages = [];
for (const [areaSlug, area] of AREAS) {
  const inArea = restaurants.filter(r => r.area === area);
  if (inArea.length >= MIN_PER_PAGE) pages.push({ slug: areaSlug, area, label: `${area} 접대·룸 식당`, list: inArea });
  for (const [genreSlug, genre] of GENRE_SLUGS) {
    const list = inArea.filter(r => inGenre(r, genre));
    if (list.length >= MIN_PER_PAGE) pages.push({ slug: `${areaSlug}-${genreSlug}`, area, label: `${area} 접대 ${genre} 룸 식당`, list });
  }
}

for (const page of pages) {
  const list = byScore(page.list);
  const url = `${SITE}/dining/${page.slug}/`;
  const top = list.slice(0, 3).map(r => r.name).join(', ');
  const related = pages.filter(p => p.area === page.area && p.slug !== page.slug);
  const body = `<h1>${esc(page.label)} ${list.length}곳</h1>
<p>비즈니스 식사·상견례에 쓸 만한 ${esc(page.area)} 지역의 룸 식당을 비즈점수 순으로 정리했어요.</p>
<ol>
${list.map(r => `<li><h2>${esc(r.name)}</h2>
${r.summary ? `<strong>${esc(r.summary)}</strong><br>\n` : ''}${esc([r.district, r.genre, r.room_type, `비즈점수 ${r.score}점`, r.award].filter(Boolean).join(' · '))}<br>
${esc(r.note)}${r.corkage ? `<br>콜키지: ${esc(r.corkage)}` : ''}<br>
${contactLine(r)}<a href="${esc(catchTableUrl(r))}" rel="nofollow">캐치테이블에서 보기</a></li>`).join('\n')}
</ol>
<p>${related.map(p => `<a href="/dining/${p.slug}/">${esc(p.label)}</a>`).join(' · ')}</p>`;
  write(`dining/${page.slug}/index.html`, layout({
    url,
    title: `${page.label} ${list.length}곳 | 세일즈가이의 식탁`,
    description: `${page.label} ${list.length}곳을 비즈점수 순으로 정리. ${top} 등.`,
    body,
    jsonLd: {
      '@context': 'https://schema.org', '@type': 'ItemList', name: page.label, numberOfItems: list.length,
      itemListElement: list.map((r, i) => ({ '@type': 'ListItem', position: i + 1, item: restaurantLd(r) })),
    },
  }));
}

write('dining/index.html', layout({
  url: `${SITE}/dining/`,
  title: '서울 지역·장르별 접대 룸 식당 | 세일즈가이의 식탁',
  description: `서울 접대·업무 식사용 룸 식당 ${restaurants.length}곳을 권역과 장르별로 정리했어요.`,
  body: `<h1>서울 지역·장르별 접대 룸 식당</h1>
<ul>
${pages.map(p => `<li><a href="/dining/${p.slug}/">${esc(p.label)}</a> (${p.list.length}곳)</li>`).join('\n')}
</ul>`,
}));

const urls = [`${SITE}/`, `${SITE}/dining/`, ...pages.map(p => `${SITE}/dining/${p.slug}/`)];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `<url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`);

console.log(`SEO 페이지 ${pages.length + 1}개, sitemap ${urls.length}개 URL 생성`);
