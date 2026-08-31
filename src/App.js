import { useState, useEffect, useRef } from "react";
import "./App.css";

function openYoutubeShorts(name) {
  const clean = name.replace(/\s*\(.*?\)/g, "").trim();
  window.open("https://www.youtube.com/results?search_query=" + encodeURIComponent(clean) + "&sp=EgIYAQ", "_blank");
}

function openNaverSearch(name, area, mapQuery) {
  let query;
  if (mapQuery) {
    query = mapQuery;
  } else {
    let clean;
    if (/^[A-Za-z]/.test(name)) {
      const korean = name.match(/\(([^)]*[가-힣][^)]*)\)/);
      clean = korean ? korean[1].trim() : name.trim();
    } else {
      clean = name.replace(/\s*\(.*?\)/g, "").trim();
    }
    query = clean;
  }
  window.open("https://search.naver.com/search.naver?query=" + encodeURIComponent(query), "_blank");
}

function cleanPublicName(name) {
  return name
    .replace(/^주식회사\s+/,'').replace(/\s+주식회사$/,'').replace(/\(주\)/g,'')
    .replace(/^유한회사\s+/,'').replace(/\s+유한회사$/,'').replace(/\(유\)/g,'')
    .replace(/^합자회사\s+/,'').replace(/\s+합자회사$/,'')
    .trim();
}

function openNaverMap(name, address) {
  // 공공DB: 네이버 지도에서 식당명+주소로 검색 (지도 표시명과 매칭 정확도 향상)
  const query = address ? name + " " + address : name;
  window.open("https://map.naver.com/v5/search/" + encodeURIComponent(query), "_blank");
}

function getFavorites() {
  try { return JSON.parse(localStorage.getItem("sgFavorites") || "[]"); }
  catch { return []; }
}

function toggleFavorite(id) {
  const favs = getFavorites();
  const next = favs.includes(id) ? favs.filter(f => f !== id) : [...favs, id];
  localStorage.setItem("sgFavorites", JSON.stringify(next));
  return next;
}

function saveRecentSearch(term, current) {
  if (!term.trim()) return current;
  const next = [term, ...current.filter(s => s !== term)].slice(0, 5);
  localStorage.setItem("sgRecentSearches", JSON.stringify(next));
  return next;
}

function highlightText(text, query) {
  if (!query || !text) return text;
  const tokens = query.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return text;
  const regex = new RegExp(`(${tokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, i) =>
    regex.test(part)
      ? <mark key={i} style={{background:'#FFF176',borderRadius:2,padding:'0 1px'}}>{part}</mark>
      : part
  );
}

function getLunchFavorites() {
  try { return JSON.parse(localStorage.getItem("sgLunchFavorites") || "[]"); }
  catch { return []; }
}
function toggleLunchFavorite(id) {
  const favs = getLunchFavorites();
  const next = favs.includes(id) ? favs.filter(f => f !== id) : [...favs, id];
  localStorage.setItem("sgLunchFavorites", JSON.stringify(next));
  return next;
}


// ━━━━━━━━━━━━━━━━━━━━━━━━
// 비즈니스 점수 자동계산 함수
// 룸(35) + 장르(25) + 평점(15) + 출처(15) + 보너스(12) + 리뷰수(5) = 최대 107 → cap 100
// ━━━━━━━━━━━━━━━━━━━━━━━━
function calcBizScore(room, genre, rating, source, note, reviews) {
  const txt = genre + " " + note + " " + source;

  // ① 룸 상태 (최대 35)
  let rs = 0;
  if (note.includes("전석") || note.includes("전층")) rs = 35;
  else if (note.includes("개별룸") || note.includes("개인실") || note.includes("프라이빗룸")) rs = 28;
  else if (room.includes("✅")) rs = 25;
  else if (note.includes("조건")) rs = 5;

  // ② 장르 격식 (최대 25)
  let gs = 5;
  if (/파인다이닝|오마카세|파인/.test(genre)) gs = 25;
  else if (/한정식|일식코스|코스|프렌치|이탈리안/.test(genre)) gs = 20;
  else if (/한우|해산물|회|BBQ|갈비|스테이크/.test(genre)) gs = 15;
  else if (/중식|양식|샤부|훠궈|딤섬/.test(genre)) gs = 10;

  // ③ 평점 (최대 15)
  let rts = 3;
  if (rating >= 4.7) rts = 15;
  else if (rating >= 4.5) rts = 12;
  else if (rating >= 4.3) rts = 9;
  else if (rating >= 4.0) rts = 6;

  // ④ 출처 신뢰도 (최대 15)
  let ss = 4;
  if (/미슐랭/.test(source)) ss = 15;
  else if (/블루리본2026|블루리본2025/.test(source)) ss = 13;
  else if (/블루리본/.test(source)) ss = 11;
  else if (/서울미식100|준성기/.test(source)) ss = 9;
  else if (/다이닝코드|google|구글|캐치테이블|식신|네이버/i.test(source)) ss = 7;

  // ⑤ 보너스 (최대 12) — 미슐랭 스타 특별 가산
  let bs = 2;
  if (/미슐랭3스타/.test(source) || (/미슐랭/.test(source) && /3스타/.test(note))) bs = 12;
  else if (/미슐랭2스타/.test(source) || (/미슐랭/.test(source) && /2스타/.test(note))) bs = 10;
  else if (/미슐랭/.test(source)) bs = 9;
  else if (/발렛/.test(txt) && /전담|VIP|소믈리에/.test(txt)) bs = 10;
  else if (/발렛|VIP룸/.test(txt)) bs = 8;
  else if (/상견례|코르카지|콜키지|1\+\+|BMS9/.test(txt)) bs = 8;
  else if (/프라이빗|미팅룸|비즈니스|접대/.test(txt)) bs = 6;
  else if (/전담|소믈리에|럭셔리/.test(txt)) bs = 5;
  else if (/룸|개인실/.test(txt)) bs = 4;

  // ⑥ 리뷰수 신뢰도 (최대 5) — 네이버 방문자 리뷰수 기준
  let rvs = 0;
  const rv = parseInt(reviews) || 0;
  if      (rv >= 1000) rvs = 5;
  else if (rv >=  500) rvs = 3;
  else if (rv >=  200) rvs = 2;
  else if (rv >=  100) rvs = 1;

  return Math.min(100, rs + gs + rts + ss + bs + rvs);
}

const BIZ_AREAS = ["전체","강남·삼성","청담·신사","서초·반포","광화문·도심","여의도","마포·홍대","용산·이태원","잠실·성수","마곡·발산"];
const GOLF_REGIONS = ["전체","경기북부","경기남부","경기서부"];
function getGolfRegionGroup(region = '') {
  if (region.includes('북부')) return '경기북부';
  if (region.includes('서부')) return '경기서부';
  return '경기남부';
}
const BIZ_GENRES  = ["전체","고기구이","한식","중식","일식","해산물","양식"];
// ── 커스텀 SVG 아이콘 ──────────────────────────────
function HansikIcon() {
  return (
    <svg viewBox="0 0 40 36" width="28" height="28" xmlns="http://www.w3.org/2000/svg" style={{display:'block'}}>
      <defs>
        <clipPath id="hansik-clip">
          <path d="M2,15 L12,9 L16,9 L20,16 L24,9 L28,9 L38,15 L36,25 L28,23 L28,31 L12,31 L12,23 L4,25 Z"/>
        </clipPath>
      </defs>
      <g clipPath="url(#hansik-clip)">
        <rect x="0"  y="0" width="7" height="36" fill="#E74C3C"/>
        <rect x="7"  y="0" width="6" height="36" fill="#E67E22"/>
        <rect x="13" y="0" width="6" height="36" fill="#F1C40F"/>
        <rect x="19" y="0" width="6" height="36" fill="#27AE60"/>
        <rect x="25" y="0" width="6" height="36" fill="#2980B9"/>
        <rect x="31" y="0" width="9" height="36" fill="#9B59B6"/>
      </g>
      <path d="M16,9 L20,16 L24,9" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M2,15 L12,9 L16,9 L20,16 L24,9 L28,9 L38,15 L36,25 L28,23 L28,31 L12,31 L12,23 L4,25 Z" fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth="0.8"/>
    </svg>
  );
}
function JungsikIcon() {
  return (
    <svg viewBox="0 0 36 36" width="28" height="28" xmlns="http://www.w3.org/2000/svg" style={{display:'block'}}>
      <line x1="13" y1="2"  x2="11" y2="18" stroke="#8B5E3C" strokeWidth="2.2" strokeLinecap="round"/>
      <line x1="23" y1="2"  x2="25" y2="18" stroke="#8B5E3C" strokeWidth="2.2" strokeLinecap="round"/>
      <path d="M5,18 Q5,33 18,33 Q31,33 31,18 Z" fill="#C0392B"/>
      <ellipse cx="18" cy="18" rx="13" ry="4" fill="#E74C3C"/>
      <ellipse cx="18" cy="17.2" rx="9.5" ry="2.2" fill="none" stroke="#FF7675" strokeWidth="0.9"/>
      <path d="M9,22 Q11,25 13,22 Q15,19 17,22 Q19,25 21,22 Q23,19 25,22"  fill="none" stroke="#FAEBD7" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M10,27 Q12,30 14,27 Q16,24 18,27 Q20,30 22,27" fill="none" stroke="#FAEBD7" strokeWidth="1.8" strokeLinecap="round"/>
    </svg>
  );
}
function EelIcon() {
  return (
    <svg viewBox="0 0 36 36" width="28" height="28" xmlns="http://www.w3.org/2000/svg" style={{display:'block'}}>
      {/* S자 몸통 */}
      <path d="M24,5 C34,9 32,18 18,18 C4,18 2,27 12,33"
            fill="none" stroke="#3D3D3D" strokeWidth="4.5" strokeLinecap="round"/>
      {/* 머리 */}
      <circle cx="24" cy="5" r="3.5" fill="#3D3D3D"/>
      {/* 눈 */}
      <circle cx="26" cy="3.5" r="1.5" fill="white"/>
      <circle cx="26.3" cy="3.5" r="0.7" fill="#1A1A1A"/>
    </svg>
  );
}
function TunaIcon() {
  return (
    <svg viewBox="0 0 42 30" width="30" height="22" xmlns="http://www.w3.org/2000/svg" style={{display:'block'}}>
      {/* 등지느러미 */}
      <path d="M15,4 C17,0 23,0 25,4" fill="#1A5276"/>
      {/* 몸통 */}
      <path d="M4,15 C4,7 10,3 21,3 C32,3 37,8 37,15 C37,22 32,27 21,27 C10,27 4,23 4,15 Z"
            fill="#2980B9"/>
      {/* 배 (밝은 부분) */}
      <path d="M5,17 C7,24 13,26 21,26 C29,26 35,22 37,17 C35,21 29,24 21,24 C13,24 7,21 5,17 Z"
            fill="#AED6F1"/>
      {/* 꼬리 */}
      <path d="M36,15 L42,7 L39,15 L42,23 Z" fill="#1A5276"/>
      {/* 가슴지느러미 */}
      <path d="M13,15 C11,10 13,6 17,8 C15,11 14,13 13,15 Z" fill="#1A5276"/>
      {/* 눈 */}
      <circle cx="8" cy="13" r="2.2" fill="white"/>
      <circle cx="8.5" cy="13" r="1.2" fill="#1A5276"/>
      <circle cx="8.7" cy="13" r="0.5" fill="#0A2F4E"/>
    </svg>
  );
}
// 카드에 표시할 장르별 아이콘
const GENRE_CARD_ICON = {
  '고기구이':'🥩','소고기구이':'🥩','한우':'🥩','양갈비':'🥩','양고기':'🥩','양대창':'🥩',
  '일식':'🍣','일식당':'🍣','스시':'🍣','스키야키·가이세키':'🍣',
  '대게':'🦞','킹크랩':'🦞','랍스터':'🦞',
  '양식':'🥂','이탈리아':'🥂','프랑스':'🥂',
};
const HANSIK_KW = ['한식','한정식','냉면','평양냉면','샤브샤브','국밥','설렁탕','해장국','칼국수','국수','비빔밥','김밥','떡볶이','분식','순대','삼계탕','닭한마리','닭볶음','제육','된장','김치','낙지','전골','빈대떡','비빔국수','막국수','도시락'];
const JUNGS_KW  = ['중식','딤섬','훠궈','마라탕','마라샹궈','탕수육','짬뽕'];
const EEL_KW   = ['장어'];
const TUNA_KW  = ['생선회','참치'];
const CRAB_KW  = ['대게','킹크랩','랍스터','꽃게','게장','해산물','해물','생선구이'];
const GENRE_ICON_KEYWORDS = [
  ['🥩', ['갈비','고기구이','삼겹살','돼지구이','한우','와규','곱창','대창','양갈비','양고기','닭갈비','수육','보쌈','족발','닭발']],
  ['🍣', ['일식','스시','초밥','라멘','우동','소바','돈가츠','돈가스','돈부리','덮밥·일식','텐동','타코야끼','가이세키','오마카세']],
  ['🥂', ['이탈리아','프랑스','파스타','양식','스테이크','피자','브런치','샐러드','포케','케밥','타코','버거','카레','인도','베트남','태국','쌀국수']],
];
function getGenreIcon(genre) {
  if (!genre) return '🍽️';
  if (GENRE_CARD_ICON[genre]) return GENRE_CARD_ICON[genre];
  if (HANSIK_KW.some(k => genre.includes(k))) return <HansikIcon/>;
  if (JUNGS_KW.some(k => genre.includes(k))) return <JungsikIcon/>;
  if (CRAB_KW.some(k => genre.includes(k))) return '🦞';
  if (EEL_KW.some(k => genre.includes(k))) return <EelIcon/>;
  if (TUNA_KW.some(k => genre.includes(k))) return <TunaIcon/>;
  for (const [icon, keywords] of GENRE_ICON_KEYWORDS) {
    if (keywords.some(k => genre.includes(k))) return icon;
  }
  return '🍽️';
}
// 장르 필터: 버튼명 → 매칭 키워드 (우선순위 순서대로 체크 → 단일 카테고리 결정)
const GENRE_KEYWORDS = {
  '고기구이': ['고기구이','소고기구이','LA갈비','짝갈비','갈비','돼지고기구이','돼지갈비','곱창','양갈비','양고기','양대창','고깃집','소고기구이·양곱창','한우','와규'],
  '한식':    ['한정식','한식파인다이닝','한식컨템포러리','궁중음식','채식파인다이닝','한식코스','사찰음식','한식','냉면','평양냉면','샤브샤브','전골·한식','한식퓨전','요리주점','오리요리'],
  '중식':    ['중식','딤섬','훠궈'],
  '일식':    ['일식','스시','가이세키','이자카야','이자까야','오마카세'],
  '해산물':  ['생선회','게요리','장어','해산물','해물','횟집','생선구이','참치'],
  '양식':    ['이탈리아','프랑스','파스타','양식','파인다이닝','웨스턴','올데이다이닝'],
};
// 우선순위 순서대로 체크해 단일 카테고리 반환 (중복 매칭 방지)
const GENRE_PRIORITY = ["고기구이","한식","중식","일식","해산물","양식"];
function getGenreCategory(genre) {
  for (const cat of GENRE_PRIORITY) {
    if ((GENRE_KEYWORDS[cat] || []).some(k => genre.includes(k))) return cat;
  }
  return null;
}

const LUNCH_PRICES  = ["전체","1만원이하","1만원대","2만원대"];
const LUNCH_GENRES  = ["전체","한식·백반","국밥·해장","면류·분식","중식·마라","일식·덮밥","고기","버거","치킨","샐러드·제과","양식"];
const LUNCH_GENRE_MAP = {
  '한식·백반': ['한식백반','한식','비빔밥','삼계탕','도시락','한식정식','한식뷔페','쌈밥','낙지볶음','제육','닭볶음탕','된장찌개','순두부','찌개','백반','빈대떡','갈치','쭈꾸미','불백','돌솥밥','가정식','만두','쌀밥','한식·'],
  '국밥·해장': ['국밥','순대국','설렁탕','해장국','감자탕','뼈해장국','굴국밥','수육국밥','돼지국밥','육개장','어묵탕','부대찌개','닭한마리','전골','뼈'],
  '면류·분식': ['라멘','칼국수','냉면','국수','쌀국수','우동','마제소바','탄탄멘','탄탄면','막국수','수제비','냉모밀','냉메밀','소바','베트남쌀국수','짬뽕','분식','떡볶이','김밥','쫄면','비빔국수','충무김밥','순대','토스트·브런치'],
  '중식·마라': ['중식','마라탕','마라샹궈','딤섬','탕수육','볶음밥','중식·'],
  '일식·덮밥': ['돈가츠','돈가스','돈카츠','초밥','스시','덮밥','텐동','장어덮밥','참치','회전초밥','타코야끼','일식','돈부리','마제소바'],
  '고기': ['삼겹살','닭갈비','갈비','돼지갈비','돼지구이','곱창','닭발','족발','치킨','통닭'],
  '샐러드·제과': ['샐러드','포케','건강식','비건','요거트','베이커리','빵','브레드','베이글','토스트','브런치','떡','카페·베이커리'],
  '양식': ['파스타','피자','버거','브런치','베이글','샌드위치','스테이크','타코','케밥','카레','인도','태국','중동','오므라이스'],
  // 체인 전용 장르
  '버거': ['버거'],
  '치킨': ['치킨'],
};
// 카카오 카테고리 → 점심 장르 매핑
const KAKAO_GENRE_MAP = {
  '한식·백반': ['한식','비빔밥','삼계탕','보쌈','쌈밥','찌개'],
  '국밥·해장': ['국밥','해장국','설렁탕','순대국','감자탕','뼈해장국','부대찌개','닭한마리'],
  '면류·분식': ['라면','우동','냉면','국수','칼국수','쌀국수','소바','라멘','분식','떡볶이','김밥','쫄면'],
  '중식·마라': ['중국음식','중식','마라탕','딤섬'],
  '일식·덮밥': ['일식','초밥','스시','덮밥','돈까스','돈가스'],
  '고기':      ['고기','삼겹살','갈비','닭갈비','족발','곱창'],
  '버거':      ['햄버거','버거','패스트푸드'],
  '치킨':      ['치킨','닭강정','닭'],
  '샐러드·제과': ['샐러드','건강식','포케','베이커리','제과','브런치','떡','카페'],
  '양식':      ['양식','피자','파스타','브런치','스테이크'],
};

// 공공DB에서 제외할 커피·음료 체인
const COFFEE_CHAIN_BLOCK = ['할리스','커피빈','아티제','바나프레소','스타벅스','이디야','투썸플레이스','폴바셋','파스쿠찌','드롭탑','엔제리너스','탐앤탐스','카페베네','빽다방','메가커피','컴포즈커피','더벤티','공차','쥬씨','요거트월드'];

// 공공DB에서 제외할 푸드코트·비식당 키워드
const FOODCOURT_BLOCK = ['푸드코트','식당가','푸드홀','구내식당','학생식당','푸드빌리지','푸드스트리트'];

// 빌딩 → 가장 가까운 지하철역 매핑 (건물 검색 시 근처 식당도 포함)
const BUILDING_STATION_MAP = {
  'gfc':'역삼역', '강남파이낸스':'역삼역',
  '포스코타워':'역삼역', '포스코센터':'역삼역',
  '센터필드':'역삼역',
  '빗썸금융타워':'역삼역',
  '코엑스':'봉은사역', 'coex':'봉은사역',
  '오크우드':'봉은사역',
  '파르나스':'삼성역', '파르나스몰':'삼성역',
  'ifc':'여의도역', 'ifc몰':'여의도역',
  '파크원':'여의나루역',
  '더현대서울':'여의나루역',
  'fki타워':'여의도역', '전경련':'여의도역',
  '그랑서울':'종각역',
  '센터포인트':'광화문역',
  '더케이트윈타워':'광화문역', '케이트윈타워':'광화문역',
  'd타워':'광화문역', '디타워':'광화문역',
  '서울스퀘어':'서울역',
  '그랜드센트럴':'서울역',
  '미래에셋센터원':'을지로입구역',
  '페럼타워':'을지로입구역',
  '롯데월드타워':'잠실역', '롯데월드몰':'잠실역',
  '아이파크몰':'용산역',
  '린스퀘어':'강남역',
  '릿타워':'선릉역', '에스타워':'선릉역',
  '포포인츠':'강남역',
};

const PUBLIC_LUNCH_TOTAL = 120705; // 서울시 공공 음식점 DB 총 건수

// ━━━━━━━━━━━━━━━━━━━━━━━━
// 공통 컴포넌트
// ━━━━━━━━━━━━━━━━━━━━━━━━
function RestaurantCard({ r, onClick, highlight, onScoreInfo }) {
  const hl = highlight || '';
  return (
    <div className="rest-card" onClick={() => onClick(r)}>
      <div className="rest-card-top">
        <div className="rest-emoji">{getGenreIcon(r.genre)}</div>
        <div className="rest-info">
          <div className="rest-name">{highlightText(r.name, hl)}</div>
          <div className="rest-sub">{r.district || r.region} · {highlightText(r.genre, hl)}</div>
        </div>
        <div className="rest-score-wrap">
          <div className="rest-score">{r.score}</div>
          <div style={{display:'flex',alignItems:'center',gap:3}}>
            <div className="rest-score-label">비즈점수</div>
            <button
              onClick={e => { e.stopPropagation(); onScoreInfo && onScoreInfo(); }}
              style={{background:'none',border:'none',cursor:'pointer',fontSize:11,color:'#aaa',padding:0,lineHeight:1}}
              title="평가 기준 보기"
            >ℹ️</button>
          </div>
        </div>
      </div>
      <div className="rest-note">{highlightText(r.note, hl)}</div>
      <div className="rest-tags">
        <span className="tag tag-rating">★ {r.rating}</span>
        <span className="tag tag-region">{r.area}</span>
      </div>
    </div>
  );
}

function LunchCard({ r, onClick }) {
  const [isFav, setIsFav] = useState(() => getLunchFavorites().includes(r.id));
  const handleFav = (e) => {
    e.stopPropagation();
    const next = toggleLunchFavorite(r.id);
    setIsFav(next.includes(r.id));
  };
  return (
    <div className="rest-card" onClick={() => onClick(r)}>
      <div className="rest-card-top">
        <div className="rest-emoji">{getGenreIcon(r.genre)}</div>
        <div className="rest-info">
          <div className="rest-name">{r.name}</div>
          <div className="rest-sub">{r.area} · {r.genre}</div>
        </div>
        <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4,flexShrink:0}}>
          <div className={`price-badge ${r.price==="1만원이하"?"pb-cheap":r.price==="1만원대"?"pb-mid":"pb-pricey"}`}>{r.price}</div>
          <div style={{display:"flex",alignItems:"center",gap:6}}>
            <div style={{fontSize:"9px",color:"#8A7A6A"}}>★ {r.rating}</div>
            <button onClick={handleFav} style={{background:"none",border:"none",cursor:"pointer",fontSize:16,padding:0,lineHeight:1}}>{isFav?"❤️":"🤍"}</button>
          </div>
        </div>
      </div>
      <div className="rest-note">{r.tip}</div>
      <div className="rest-tags">
        <span className={`tag ${r.solo==="✅ 혼밥"?"tag-room":"tag-maybe"}`}>{r.solo}</span>
        <span className={`tag ${r.wait==="적음"?"tag-room":r.wait==="많음"?"tag-maybe":"tag-rating"}`}>웨이팅 {r.wait}</span>
        <span className="tag tag-region">{r.region}</span>
      </div>
    </div>
  );
}

function GolfRestCard({ r, onClick }) {
  return (
    <div className="golf-card" onClick={() => onClick(r)} style={{cursor:"pointer"}}>
      <div className="golf-top">
        <span style={{fontSize:22}}>{r.emoji}</span>
        <div style={{flex:1}}>
          <div className="golf-rest-name">
            {r.name}
            {r.visited && <span style={{marginLeft:6,fontSize:"10px",background:"#E05A00",color:"white",borderRadius:4,padding:"1px 5px",fontWeight:600,verticalAlign:"middle"}}>직접방문</span>}
          </div>
          <div className="golf-rest-info">{r.genre}</div>
          <div style={{fontSize:"10px",color:"#A0896A",marginTop:1}}>⛳ {r.golf}{r.searchCity ? ` · ${r.searchCity}` : ''}</div>
        </div>
        <div className="golf-dist">🚗 {r.distance}</div>
      </div>
      <div className="golf-body">{r.tip}</div>
      <div className="golf-foot">
        <div className="rating"><span className="star">★</span> {r.rating}</div>
        {r.room && r.room.includes("✅") && (
          <div className="room-badge-sm rb-room">룸 있음</div>
        )}
      </div>
    </div>
  );
}

function PublicLunchCard({ r, onClick }) {
  const displayName = cleanPublicName(r.name);
  return (
    <div className="rest-card" onClick={()=>onClick(r)} style={{cursor:"pointer"}}>
      <div className="rest-card-top">
        <div className="rest-emoji">🍴</div>
        <div className="rest-info">
          <div className="rest-name">{displayName}</div>
          <div className="rest-sub">{r.district} · {r.genre}</div>
        </div>
        <div style={{fontSize:"9px",color:"#A09080",flexShrink:0,background:"#F5F0E8",borderRadius:4,padding:"2px 6px"}}>공공DB</div>
      </div>
      <div className="rest-note" style={{fontSize:"10px",color:"#8A7A6A"}}>{r.address}</div>
    </div>
  );
}

function KakaoPlaceCard({ r, onClick }) {
  const genre = r.category_name.split(' > ').slice(1).join(' > ');
  const walkMin = Math.ceil(Number(r.distance) / 67);
  const addr = r.road_address_name || r.address_name || '';
  const shortAddr = addr.split(' ').slice(-2).join(' ');
  return (
    <div className="rest-card" onClick={()=>onClick(r)} style={{cursor:"pointer"}}>
      <div className="rest-card-top">
        <div className="rest-emoji">🍴</div>
        <div className="rest-info">
          <div className="rest-name">{r.place_name}</div>
          <div className="rest-sub">{shortAddr} · {genre}</div>
        </div>
        <div style={{textAlign:"right",flexShrink:0}}>
          <div style={{fontSize:15,fontWeight:900,color:"#00875A",fontFamily:"'DM Mono',monospace",lineHeight:1}}>{r.distance}m</div>
          <div style={{fontSize:9,color:"#8A7A6A",marginTop:3}}>🚶 {walkMin}분</div>
        </div>
      </div>
    </div>
  );
}

function ScoreInfoModal({ onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()} style={{maxWidth: 340}}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <div className="modal-emoji">📊</div>
        <div className="modal-name" style={{fontSize: 16}}>비즈점수 평가 기준</div>
        <div style={{fontSize: 12, color: 'var(--text-sub)', marginBottom: 16, textAlign: 'center'}}>
          비즈니스 접대에 최적화된 100점 만점 지표
        </div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
          {[
            { icon: '🔒', title: '프라이버시 (25점)', desc: '전석룸 25 · 개별룸 20', sub: '기밀 대화가 보장되는 룸 품질' },
            { icon: '🏆', title: '공인 명성 (25점)', desc: '미슐랭 25 · 블루리본2026 20 · 블루리본 16 · 서울미식100 12', sub: '외부 공인 평가 기관 등재 여부' },
            { icon: '✨', title: '특별경험 (25점)', desc: '스토리 태그 3개+ 25 · 2개 18 · 1개 10', sub: '한옥·뷰·역사공간·오너셰프 등 기억에 남는 요소' },
            { icon: '🍽️', title: '격식·품격 (25점)', desc: '한정식·오마카세·파인다이닝 25 · 프렌치·이탈리안 21 · 한우·해산물 17 · 중식·일식 13', sub: '접대 자리에 어울리는 장르 격식도' },
          ].map(({ icon, title, desc, sub }) => (
            <div key={title} style={{background: 'var(--bg-card, #f8f8f8)', borderRadius: 10, padding: '10px 14px'}}>
              <div style={{fontWeight: 700, fontSize: 13, marginBottom: 4}}>{icon} {title}</div>
              <div style={{fontSize: 11, color: 'var(--text-main)', marginBottom: 3}}>{desc}</div>
              <div style={{fontSize: 11, color: 'var(--text-sub)'}}>{sub}</div>
            </div>
          ))}
        </div>
        <div style={{fontSize: 11, color: 'var(--text-sub)', textAlign: 'center', marginTop: 14}}>
          미슐랭·블루리본 등재 정보는 전수조사 후 반영 예정
        </div>
      </div>
    </div>
  );
}

function DetailModal({ r, type, onClose }) {
  const [isFav, setIsFav] = useState(false);

  useEffect(() => {
    if (r) setIsFav(getFavorites().includes(r.id));
  }, [r]);

  if (!r) return null;

  const handleFav = () => {
    const next = toggleFavorite(r.id);
    setIsFav(next.includes(r.id));
  };

  // ── 공공DB 모달 ──
  if (type === "public") {
    const cleanName = cleanPublicName(r.name);
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-box" onClick={e=>e.stopPropagation()}>
          <button className="modal-close" onClick={onClose}>✕</button>
          <div className="modal-emoji">🍴</div>
          <div className="modal-name">{cleanName}</div>
          <div className="modal-area">{r.district}</div>
          <div className="modal-row">
            <div className="modal-item">
              <div className="modal-label">장르</div>
              <div className="modal-val">{r.genre || "-"}</div>
            </div>
            <div className="modal-item">
              <div className="modal-label">전화</div>
              <div className="modal-val" style={{fontSize:11}}>{r.phone || "-"}</div>
            </div>
            <div className="modal-item">
              <div className="modal-label">출처</div>
              <div className="modal-val" style={{fontSize:10,color:"#A09080"}}>공공DB</div>
            </div>
          </div>
          <div className="modal-note" style={{fontSize:11,color:"#8A7A6A"}}>{r.address}</div>
          <div className="modal-actions">
            <div style={{display:"flex",gap:8,width:"100%",marginBottom:8}}>
              <button className="btn-kakao" style={{flex:1}} onClick={()=>openNaverMap(cleanName, null)}>
                🗺️ 네이버지도
              </button>
              <button className="btn-youtube" style={{flex:1}} onClick={()=>openYoutubeShorts(cleanName)}>
                ▶ 유튜브 쇼츠
              </button>
            </div>
            <button className="btn-save" style={{width:"100%",background:"#FEE500",color:"#3C1E1E",border:"none"}}
              onClick={()=>window.open("https://map.kakao.com/link/search/"+encodeURIComponent(cleanName),"_blank")}>
              🗺️ 카카오맵에서 보기
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── 카카오 주변검색 모달 ──
  if (type === "kakao") {
    const genre = r.category_name ? r.category_name.split(' > ').slice(1).join(' > ') : '';
    const walkMin = Math.ceil(Number(r.distance) / 67);
    const addr = r.road_address_name || r.address_name || '';
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-box" onClick={e=>e.stopPropagation()}>
          <button className="modal-close" onClick={onClose}>✕</button>
          <div className="modal-emoji">🍴</div>
          <div className="modal-name">{r.place_name}</div>
          <div className="modal-area">{addr}</div>
          <div className="modal-row">
            <div className="modal-item">
              <div className="modal-label">장르</div>
              <div className="modal-val" style={{fontSize:10}}>{genre || "-"}</div>
            </div>
            <div className="modal-item">
              <div className="modal-label">거리</div>
              <div className="modal-val score-hi">{r.distance}m</div>
            </div>
            <div className="modal-item">
              <div className="modal-label">도보</div>
              <div className="modal-val">🚶 {walkMin}분</div>
            </div>
          </div>
          {r.phone && <div className="modal-note" style={{textAlign:"center",fontSize:12}}>📞 {r.phone}</div>}
          <div className="modal-actions">
            <div style={{display:"flex",gap:8,width:"100%",marginBottom:8}}>
              <button className="btn-kakao" style={{flex:1}} onClick={()=>openNaverSearch(r.place_name, null, null)}>
                🟢 네이버
              </button>
              <button className="btn-youtube" style={{flex:1}} onClick={()=>openYoutubeShorts(r.place_name)}>
                ▶ 유튜브 쇼츠
              </button>
            </div>
            {r.place_url && (
              <button className="btn-save" style={{width:"100%",background:"#FEE500",color:"#3C1E1E",border:"none"}}
                onClick={()=>window.open(r.place_url,"_blank")}>
                🗺️ 카카오맵에서 보기
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── 기존 biz / lunch / golf 모달 ──
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e=>e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <div className="modal-emoji">{type === "golf" ? (r.emoji || "⛳") : getGenreIcon(r.genre)}</div>
        <div className="modal-name">{r.name}</div>
        <div className="modal-area">
          {type==="golf" ? `${r.golf} · 🚗 ${r.distance}` : `${r.region} · ${r.district || r.area}`}
        </div>
        <div className="modal-row">
          <div className="modal-item">
            <div className="modal-label">장르</div>
            <div className="modal-val">{r.genre}</div>
          </div>
          <div className="modal-item">
            <div className="modal-label">평점</div>
            <div className="modal-val">★ {r.rating}</div>
          </div>
          <div className="modal-item">
            <div className="modal-label">{type==="biz"?"비즈점수":type==="golf"?"소요시간":"가격대"}</div>
            <div className="modal-val score-hi">{type==="biz"?r.score+"점":type==="golf"?"🚗 "+r.distance:r.price}</div>
          </div>
        </div>
        {type==="biz" && null}
        {type==="lunch" && <div className="modal-room"><span className={r.solo==="✅ 혼밥"?"tag tag-room":"tag tag-maybe"}>{r.solo}</span></div>}
        {type==="golf" && <div className="modal-room"><span className={r.room&&r.room.includes("✅")?"tag tag-room":"tag tag-maybe"}>{r.room&&r.room.includes("✅")?"✅ 룸 있음":"단체가능"}</span></div>}
        <div className="modal-note">{type==="biz"?r.note:type==="golf"?r.tip:r.tip}</div>
        <div className="modal-actions">
          <div style={{display:"flex",gap:8,width:"100%",marginBottom:8}}>
            <button className="btn-kakao" style={{flex:1}} onClick={()=>
              type==="golf"
                ? openNaverSearch(r.name, null, r.mapQuery||null)
                : openNaverSearch(r.name, r.area||null, r.mapQuery)
            }>
              {type==="golf" ? "🗺️ 네이버지도" : "🟢 네이버"}
            </button>
            <button className="btn-youtube" style={{flex:1}} onClick={()=>openYoutubeShorts(r.mapQuery||r.name)}>
              ▶ 유튜브 쇼츠
            </button>
          </div>
          <button className={`btn-save ${isFav?"btn-save-on":""}`} onClick={handleFav} style={{width:"100%"}}>
            {isFav ? "❤️ 찜 완료" : "🤍 찜하기"}
          </button>
        </div>
      </div>
    </div>
  );
}

const KAKAO_REST_KEY = process.env.REACT_APP_KAKAO_REST_KEY;
const LUNCH_EXCLUDE_KW = ["카페","베이커리","제과","도넛","아이스크림","스무디","주스바","디저트","간식"];
const isLunchPlace = p => !LUNCH_EXCLUDE_KW.some(kw => p.category_name.toLowerCase().includes(kw));
const NEARBY_DISPLAY_LIMIT = 15;

function distributePlaces(places, radius, limit = places.length) {
  if (places.length === 0) return places;
  const bandSize = 100;
  const numBands = Math.ceil(radius / bandSize);
  const bands = Array.from({ length: numBands }, () => []);
  for (const p of places) {
    const idx = Math.min(Math.floor(Number(p.distance) / bandSize), numBands - 1);
    bands[idx].push(p);
  }
  const activeBands = bands.filter(b => b.length > 0);
  if (activeBands.length === 0) return [];
  const perBand = Math.floor(limit / activeBands.length);
  const extra = limit - perBand * activeBands.length;
  const result = [];
  for (let i = 0; i < activeBands.length; i++) {
    const quota = perBand + (i < extra ? 1 : 0);
    const band = activeBands[i];
    const picked = band.length <= quota ? band : [...band].sort(() => Math.random() - 0.5).slice(0, quota);
    result.push(...picked);
  }
  return result.sort((a, b) => Number(a.distance) - Number(b.distance));
}

// ━━━━━━━━━━━━━━━━━━━━━━━━
// 메인 앱
// ━━━━━━━━━━━━━━━━━━━━━━━━
export default function App() {

  // 데이터 상태
  const [restaurants, setRestaurants]       = useState([]);
  const [lunchDB, setLunchDB]               = useState([]);
  const [golfCourses, setGolfCourses]       = useState([]);
  const [golfRestaurants, setGolfRestaurants] = useState([]);
  const [dataLoading, setDataLoading]       = useState(true);
  const [tossBannerDismissed, setTossBannerDismissed] = useState(() => localStorage.getItem('tossBannerDismissed') === '1');

  useEffect(() => {
    Promise.all([
      fetch('/data/restaurants.json?v=20260522').then(r => r.json()),
      fetch('/data/lunch.json?v=20260515h').then(r => r.json()),
      fetch('/data/golf.json?v=20260518i').then(r => r.json()),
    ]).then(([rest, lunch, golf]) => {
      setRestaurants(rest);
      setLunchDB(lunch);
      setGolfCourses(golf.courses);
      setGolfRestaurants(golf.restaurants);
      setDataLoading(false);
    });
  }, []);

  // 드롭다운 외부 클릭 시 닫기
  useEffect(() => {
    const handler = e => {
      if (golfDropRef.current && !golfDropRef.current.contains(e.target)) {
        setGolfDropOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const [activeTab, setActiveTab] = useState("biz");
  const [selected, setSelected]   = useState(null);
  const [selType, setSelType]     = useState("biz");
  const [showScoreInfo, setShowScoreInfo] = useState(false);

  // 비즈니스 필터
  const [bizArea, setBizArea]     = useState("전체");
  const [bizGenre, setBizGenre]   = useState("전체");
  const [bizSearch, setBizSearch] = useState("");
  const [bizRoomOnly, setBizRoomOnly] = useState(false);
  const [bizCorkageFree, setBizCorkageFree] = useState(false);
  const [bizSearchFocus, setBizSearchFocus] = useState(false);
  const [bizShowCount, setBizShowCount] = useState(15);
  const BIZ_PAGE = 15;
  const [recentSearches, setRecentSearches] = useState(() => {
    try { return JSON.parse(localStorage.getItem("sgRecentSearches") || "[]"); }
    catch { return []; }
  });

  // 점심 필터
  const [lunchGenre, setLunchGenre]   = useState("전체");
  const [lunchPrice, setLunchPrice]   = useState("전체");
  const [lunchSearch, setLunchSearch] = useState("");
  const [cheapOnly, setCheapOnly]     = useState(false);
  const [lunchFavOnly, setLunchFavOnly] = useState(false);
  const [lunchFavTick, setLunchFavTick] = useState(0);
  const [menuPlaces, setMenuPlaces] = useState([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuSearched, setMenuSearched] = useState(false);
  const [menuError, setMenuError] = useState("");
  const [usedMenuName, setUsedMenuName] = useState("");
  const [randomPick, setRandomPick]   = useState(null);
  // 주변 위치
  const [userLocation, setUserLocation] = useState(null); // {lat, lng, dong, gu}
  const [nearbyMode, setNearbyMode]     = useState(false);
  const [locating, setLocating]         = useState(false);
  const [nearbyRadius, setNearbyRadius] = useState(100);
  const [kakaoAllPlaces, setKakaoAllPlaces] = useState([]);
  const [kakaoPlaces, setKakaoPlaces]   = useState([]);
  const [kakaoLoading, setKakaoLoading] = useState(false);
  const [kakaoHasMore, setKakaoHasMore] = useState(false);
  const kakaoNextPageRef = useRef(1);

  // 공공 점심 DB (Supabase)
  const [publicResults, setPublicResults] = useState([]);
  const [publicTotal, setPublicTotal] = useState(0);
  const [publicLoading, setPublicLoading] = useState(false);
  const [publicOffset, setPublicOffset] = useState(0);
  const [publicHasMore, setPublicHasMore] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  const debounceRef = useRef(null);
  const PAGE = 50;

  // 텍스트 검색 → 공공DB
  useEffect(() => {
    if (nearbyMode) return; // 주변 모드일 때는 별도 effect
    if (lunchSearch.length < 2) { setPublicResults([]); setPublicTotal(0); setPublicOffset(0); setPublicHasMore(false); return; }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setPublicLoading(true);
      setPublicOffset(0);
      const res = await fetch(`/api/lunch?q=${encodeURIComponent(lunchSearch)}&offset=0&limit=${PAGE}`);
      const { data, count } = await res.json();
      const results = data || [];
      setPublicResults(results);
      setPublicTotal(count || 0);
      setPublicHasMore(results.length === PAGE);
      setPublicLoading(false);
    }, 400);
    return () => clearTimeout(debounceRef.current);
  }, [lunchSearch, nearbyMode]);

  // 주변 모드 → 카카오 REST API 장소검색 (반경 기반)
  const fetchKakaoPlaces = async (lat, lng, radius, append = false) => {
    const fetchPage = async (page) => {
      try {
        const params = new URLSearchParams({
          category_group_code: 'FD6',
          x: String(lng), y: String(lat),
          radius: String(radius),
          sort: 'distance', size: '15', page: String(page),
        });
        const res = await fetch(
          `https://dapi.kakao.com/v2/local/search/category.json?${params}`,
          { headers: { Authorization: `KakaoAK ${KAKAO_REST_KEY}` } }
        );
        const data = await res.json();
        return data.documents || [];
      } catch { return []; }
    };

    if (!append) {
      setKakaoLoading(true);
      setKakaoPlaces([]);
      const pageResults = await Promise.all([1, 2, 3].map(fetchPage));
      const all = pageResults.flat();
      const unique = Array.from(new Map(all.map(p => [p.id, p])).values()).filter(isLunchPlace);
      setKakaoAllPlaces(unique);
      setKakaoPlaces(distributePlaces(unique, radius, NEARBY_DISPLAY_LIMIT));
      const hasMore = (pageResults[2]?.length ?? 0) === 15;
      setKakaoHasMore(hasMore);
      kakaoNextPageRef.current = 4;
      setKakaoLoading(false);
      return;
    }

    setMoreLoading(true);
    const page = kakaoNextPageRef.current;
    const newPlaces = await fetchPage(page);
    setKakaoAllPlaces(prev => {
      const ids = new Set(prev.map(p => p.id));
      return [...prev, ...newPlaces.filter(p => !ids.has(p.id))];
    });
    setKakaoPlaces(prev => {
      const ids = new Set(prev.map(p => p.id));
      return [...prev, ...newPlaces.filter(p => !ids.has(p.id))];
    });
    const hasMore = newPlaces.length === 15;
    setKakaoHasMore(hasMore);
    if (hasMore) kakaoNextPageRef.current = page + 1;
    setMoreLoading(false);
  };

  useEffect(() => {
    if (!nearbyMode || !userLocation?.lat) return;
    fetchKakaoPlaces(userLocation.lat, userLocation.lng, nearbyRadius, false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearbyMode, userLocation?.lat, userLocation?.lng, nearbyRadius]);

  const loadMore = async () => {
    if (nearbyMode) {
      if (!kakaoHasMore) return;
      setMoreLoading(true);
      await fetchKakaoPlaces(userLocation.lat, userLocation.lng, nearbyRadius, true);
      return;
    }
    // Neon 더보기
    setMoreLoading(true);
    const nextOffset = publicOffset + PAGE;
    const moreRes = await fetch(`/api/lunch?q=${encodeURIComponent(lunchSearch)}&offset=${nextOffset}&limit=${PAGE}`);
    const { data: moreData } = await moreRes.json();
    const more = moreData || [];
    setPublicResults(prev => [...prev, ...more]);
    setPublicOffset(nextOffset);
    setPublicHasMore(more.length === PAGE);
    setMoreLoading(false);
  };

  // 골프 필터
  const [golfRegion, setGolfRegion] = useState("전체");
  const [selectedGolf, setSelectedGolf] = useState("");   // 특정 코스 선택
  const [golfSearch, setGolfSearch] = useState("");
  const [golfDropQuery, setGolfDropQuery] = useState(""); // 드롭다운 검색어
  const [golfDropOpen, setGolfDropOpen] = useState(false);
  const golfDropRef = useRef(null);

  const handleReshuffle = () => {
    if (kakaoAllPlaces.length === 0) return;
    setKakaoPlaces(distributePlaces(kakaoAllPlaces, nearbyRadius, NEARBY_DISPLAY_LIMIT));
  };

  const searchMenuNearby = async (lat, lng, menuName) => {
    setMenuLoading(true);
    setMenuSearched(false);
    setMenuPlaces([]);
    setMenuError("");
    setUsedMenuName(menuName);
    const searchOne = async (name) => {
      try {
        const params = new URLSearchParams({
          query: name, category_group_code: "FD6",
          x: String(lng), y: String(lat),
          radius: "1000", sort: "distance", size: "5",
        });
        const res = await fetch(
          `https://dapi.kakao.com/v2/local/search/keyword.json?${params}`,
          { headers: { Authorization: `KakaoAK ${process.env.REACT_APP_KAKAO_KEY}` } }
        );
        const data = await res.json();
        return data.documents || [];
      } catch { return []; }
    };
    let places = await searchOne(menuName);
    if (places.length === 0) {
      const alts = MENU_ALTERNATIVES[menuName] || [];
      for (const alt of alts) {
        const altPlaces = await searchOne(alt);
        if (altPlaces.length > 0) {
          places = altPlaces;
          setUsedMenuName(alt);
          break;
        }
      }
    }
    setMenuPlaces(places);
    setMenuSearched(true);
    setMenuLoading(false);
  };

  const handleMenuNearby = () => {
    setMenuError("");
    if (userLocation?.lat) {
      searchMenuNearby(userLocation.lat, userLocation.lng, todayMenu.name);
      return;
    }
    if (!navigator.geolocation) {
      setMenuError("위치 서비스를 지원하지 않는 브라우저입니다.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setLocating(false);
        setUserLocation({ lat, lng, dong: "", gu: "" });
        fetch(`https://dapi.kakao.com/v2/local/geo/coord2address.json?x=${lng}&y=${lat}`, {
          headers: { Authorization: `KakaoAK ${process.env.REACT_APP_KAKAO_KEY}` }
        }).then(r => r.json()).then(data => {
          if (data.documents?.[0]) {
            const addr = data.documents[0].address;
            setUserLocation(prev => prev ? { ...prev, dong: addr.region_3depth_name || "", gu: addr.region_2depth_name || "" } : null);
          }
        }).catch(() => {});
        searchMenuNearby(lat, lng, todayMenu.name);
      },
      () => { setLocating(false); setMenuError("위치 권한을 허용해주세요."); },
      { timeout: 8000, maximumAge: 60000 }
    );
  };

  const handleNearby = () => {
    if (nearbyMode) {
      setNearbyMode(false); setUserLocation(null);
      setKakaoPlaces([]); setKakaoAllPlaces([]); setKakaoHasMore(false);
      setPublicResults([]); setPublicTotal(0); setRandomPick(null);
      return;
    }
    if (!navigator.geolocation) { alert('위치 서비스를 지원하지 않는 브라우저입니다.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setUserLocation({ lat, lng, dong: '', gu: '' });
        setNearbyMode(true);
        setLunchSearch('');
        setLocating(false);
        // 카카오 REST API 역지오코딩으로 동/구 이름 가져오기
        fetch(`https://dapi.kakao.com/v2/local/geo/coord2address.json?x=${lng}&y=${lat}`, {
          headers: { Authorization: `KakaoAK ${KAKAO_REST_KEY}` }
        }).then(r => r.json()).then(data => {
          if (data.documents?.[0]) {
            const addr = data.documents[0].address;
            setUserLocation(prev => prev ? {
              ...prev,
              dong: addr.region_3depth_name || '',
              gu:   addr.region_2depth_name || '',
            } : null);
          }
        }).catch(() => {});
      },
      () => { setLocating(false); alert('위치 권한을 허용해주세요.'); },
      { timeout: 8000, maximumAge: 60000 }
    );
  };

  const openModal = (r, type) => { setSelected(r); setSelType(type); };

  // note에서 검색어 기준 거리(m) 추출: "역삼역 2번 출구에서 27m" → 27
  function extractDist(note, term) {
    if (!note || !term) return null;
    const idx = note.indexOf(term);
    if (idx === -1) return null;
    const m = note.slice(idx, idx + 40).match(/(\d+)m/);
    return m ? parseInt(m[1], 10) : null;
  }

  const bizFiltered = restaurants.filter(r => {
    if (bizArea !== "전체") {
      const inArea = r.area === bizArea ||
        (bizArea === "마곡·발산" && ["마곡","발산","외발산","등촌"].includes(r.district));
      if (!inArea) return false;
    }
    if (bizGenre !== "전체" && getGenreCategory(r.genre) !== bizGenre) return false;
    if (bizRoomOnly && r.room_type !== '전석룸') return false;
    if (bizCorkageFree && !(r.note && r.note.includes('콜키지'))) return false;
    if (bizSearch) {
      const searchLower = bizSearch.trim().toLowerCase();
      const tokens = searchLower.split(/\s+/);
      const fields = [r.name, r.area, r.genre, r.district||'', r.region||'', r.note||''];
      const fullText = fields.join(' ').toLowerCase();
      const normalMatch = tokens.every(t => fullText.includes(t));
      // 공백 제거 후 비교 (예: "더라운드" → "더 라운드" 매칭)
      const normQ = searchLower.replace(/\s/g, '');
      const normText = fullText.replace(/\s/g, '');
      const normMatch = normQ.length > 0 && normText.includes(normQ);
      // 단일 토큰 빌딩 검색 → 매핑된 역 근처 식당도 포함
      const mappedStation = tokens.length === 1 ? (BUILDING_STATION_MAP[searchLower] || '') : '';
      const proximityMatch = !!mappedStation && fullText.includes(mappedStation);
      if (!normalMatch && !normMatch && !proximityMatch) return false;
    }
    return true;
  }).sort((a, b) => {
    if (bizSearch) {
      const termLower = bizSearch.trim().toLowerCase();
      const mappedStation = BUILDING_STATION_MAP[termLower] || '';
      const aNoteL = (a.note||'').toLowerCase();
      const bNoteL = (b.note||'').toLowerCase();
      // 빌딩명 직접 언급 여부
      const aBuilding = aNoteL.includes(termLower) || (a.name||'').toLowerCase().includes(termLower);
      const bBuilding = bNoteL.includes(termLower) || (b.name||'').toLowerCase().includes(termLower);
      if (aBuilding && !bBuilding) return -1;  // 빌딩 직접 언급 먼저
      if (!aBuilding && bBuilding) return 1;
      // 같은 그룹 내에서 거리순
      const sortTerm = aBuilding ? bizSearch.trim() : mappedStation;
      const da = extractDist(a.note, sortTerm);
      const db = extractDist(b.note, sortTerm);
      if (da !== null && db !== null) return da - db;
      if (da !== null) return -1;
      if (db !== null) return 1;
    }
    return (b.score || 0) - (a.score || 0);
  });

  const MENU_ALTERNATIVES = {
    "설렁탕": ["곰탕","순대국","갈비탕","해장국","국밥"],
    "갈비탕": ["설렁탕","곰탕","순대국","해장국"],
    "순대국밥": ["국밥","설렁탕","해장국","곰탕","돼지국밥"],
    "해장국": ["국밥","설렁탕","순대국","곰탕","감자탕"],
    "육개장": ["갈비탕","설렁탕","해장국","순대국"],
    "냉면": ["막국수","비빔냉면","칼국수","국수"],
    "막국수": ["냉면","국수","칼국수"],
    "칼국수": ["수제비","국수","냉면","만두"],
    "쌀국수": ["라멘","라면","우동"],
    "라멘": ["쌀국수","우동","라면","짬뽕"],
    "마라탕": ["마라샹궈","마라","중국음식"],
    "삼계탕": ["백숙","닭곰탕","닭한마리"],
    "돈가스": ["돈까스","돈카츠","커틀렛","일식"],
    "초밥": ["스시","회전초밥","일식"],
    "짬뽕": ["짜장면","우동","라멘","중국음식"],
    "짜장면": ["짬뽕","중국음식","볶음밥"],
    "쭈꾸미볶음": ["오징어볶음","낙지볶음","제육볶음"],
    "샐러드": ["포케","건강식","비건"],
    "버거": ["햄버거","빅맥","샌드위치"],
    "제육볶음": ["오징어볶음","낙지볶음","볶음밥","한식"],
    "된장찌개": ["청국장","순두부찌개","찌개","한식"],
    "김치찌개": ["부대찌개","된장찌개","순두부찌개"],
    "비빔밥": ["돌솥비빔밥","한식","덮밥"],
    "부대찌개": ["김치찌개","된장찌개","찌개"],
  };
  const TODAY_MENUS = [
    { name: "순대국밥", emoji: "🥣" }, { name: "제육볶음", emoji: "🍖" },
    { name: "된장찌개", emoji: "🍲" }, { name: "김치찌개", emoji: "🍲" },
    { name: "비빔밥", emoji: "🍚" }, { name: "냉면", emoji: "🍜" },
    { name: "칼국수", emoji: "🍜" }, { name: "설렁탕", emoji: "🥣" },
    { name: "돈가스", emoji: "🍱" }, { name: "쌀국수", emoji: "🍜" },
    { name: "부대찌개", emoji: "🫕" }, { name: "라멘", emoji: "🍜" },
    { name: "초밥", emoji: "🍣" }, { name: "갈비탕", emoji: "🍲" },
    { name: "마라탕", emoji: "🌶️" }, { name: "짬뽕", emoji: "🍜" },
    { name: "짜장면", emoji: "🍜" }, { name: "해장국", emoji: "🥣" },
    { name: "막국수", emoji: "🍜" }, { name: "삼계탕", emoji: "🍲" },
    { name: "육개장", emoji: "🍲" }, { name: "쭈꾸미볶음", emoji: "🦑" },
    { name: "샐러드", emoji: "🥗" }, { name: "버거", emoji: "🍔" },
  ];
  const d = new Date();
  const todayMenuSeed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const todayMenu = TODAY_MENUS[todayMenuSeed % TODAY_MENUS.length];

  const lunchFiltered = nearbyMode ? [] : lunchDB.filter(r => {
    if (lunchFavOnly && !getLunchFavorites().includes(r.id)) return false;
    if (lunchPrice!=="전체" && r.price!==lunchPrice) return false;
    if (cheapOnly && r.price!=="1만원이하") return false;
    if (lunchGenre!=="전체") {
      const kws = LUNCH_GENRE_MAP[lunchGenre] || [lunchGenre];
      if (!kws.some(k => r.genre.includes(k))) return false;
    }
    if (lunchSearch && !r.name.includes(lunchSearch) && !r.area.includes(lunchSearch) && !r.region?.includes(lunchSearch)) return false;
    return true;
  });

  // 카카오 결과에 장르 필터 적용
  const filteredKakao = lunchGenre === '전체' ? kakaoPlaces :
    kakaoPlaces.filter(p => {
      const kws = KAKAO_GENRE_MAP[lunchGenre] || [];
      return kws.length === 0 || kws.some(k => p.category_name.includes(k));
    });

  const norm = s => s.replace(/\s/g, '').toLowerCase();
  const distMin = s => parseInt((s || '99분').replace(/[^0-9]/g, '')) || 99;
  const golfRests = (golfSearch
    ? golfRestaurants.filter(r =>
        norm(r.name).includes(norm(golfSearch)) ||
        norm(r.golf).includes(norm(golfSearch)) ||
        (r.genre && r.genre.includes(golfSearch))
      )
    : golfRestaurants.filter(r => {
        if (selectedGolf) return r.golf === selectedGolf;
        if (golfRegion === '전체') return true;
        const course = golfCourses.find(g => g.name === r.golf);
        return getGolfRegionGroup(course?.region) === golfRegion;
      })
  ).slice().sort((a, b) => {
    // 특정 골프장 선택 시: 거리순
    if (selectedGolf || golfSearch) return distMin(a.distance) - distMin(b.distance);
    // 전체 보기: 골프장 가나다순 → 거리순
    const golfCmp = a.golf.localeCompare(b.golf, 'ko');
    if (golfCmp !== 0) return golfCmp;
    return distMin(a.distance) - distMin(b.distance);
  });

  // 드롭다운 코스 목록 필터링 (입력어) + 가나다 정렬
  const golfDropCourses = golfCourses.filter(c => {
    const queryOk = !golfDropQuery || norm(c.name).includes(norm(golfDropQuery));
    return queryOk;
  }).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  if (dataLoading) return <div className="loading">🍽️ 데이터 불러오는 중...</div>;


  const handleTossOpen = () => {
    window.location.href = 'intoss://salesguys-table';
    setTimeout(() => {
      window.location.href = 'https://toss.im/download';
    }, 1500);
  };
  const handleTossBannerDismiss = () => {
    localStorage.setItem('tossBannerDismissed', '1');
    setTossBannerDismissed(true);
  };

  return (
    <div className="app">
      <header className="header">
        <div className="header-logo">세일즈가이의 <span>식탁</span></div>
        <div className="header-sub">비즈니스 식사 · 직장인 점심 · 골프장 맛집</div>
        <div className="db-badge">📦 총 {(restaurants.length + lunchDB.length + PUBLIC_LUNCH_TOTAL + golfRestaurants.length).toLocaleString()}개 DB</div>
      </header>

      {!tossBannerDismissed && (
        <div style={{
          display: "flex", alignItems: "center", gap: 10,
          padding: "10px 16px", background: "#EBF3FF",
          borderBottom: "1px solid #C5DBF7",
        }}>
          <span style={{ fontSize: 20 }}>💙</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#1A5FBF" }}>토스앱에서 더 편하게</div>
            <div style={{ fontSize: 11, color: "#4A7EC7", marginTop: 1 }}>위치 기반 점심 추천 · 더 빠른 실행</div>
          </div>
          <button onClick={handleTossOpen} style={{
            padding: "7px 14px", borderRadius: 8, border: "none",
            background: "#1A5FBF", color: "white",
            fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
          }}>앱에서 열기</button>
          <button onClick={handleTossBannerDismiss} style={{
            background: "none", border: "none", color: "#4A7EC7",
            fontSize: 18, cursor: "pointer", padding: "0 2px", lineHeight: 1,
          }}>✕</button>
        </div>
      )}

      <nav className="tab-nav">
        <button className={`tab-btn ${activeTab==="biz"?"active":""}`} onClick={()=>setActiveTab("biz")}>🍽️ 비즈니스</button>
        <button className={`tab-btn ${activeTab==="lunch"?"active":""}`} onClick={()=>setActiveTab("lunch")}>🥢 점심 <span className="new-badge">NEW</span></button>
        <button className={`tab-btn ${activeTab==="golf"?"active":""}`} onClick={()=>setActiveTab("golf")}>⛳ 골프</button>
      </nav>

      {/* ── 비즈니스 탭 ── */}
      {activeTab==="biz" && (
        <div className="content">
          <div className="search-wrap" style={{position:"relative"}}>
            <span className="search-icon">🔍</span>
            <input className="search-input" placeholder="식당명, 지역, 빌딩명 (예: 대치동 한정식)"
              value={bizSearch}
              onChange={e => { setBizSearch(e.target.value); setBizShowCount(BIZ_PAGE); }}
              onFocus={() => setBizSearchFocus(true)}
              onBlur={() => setTimeout(() => setBizSearchFocus(false), 150)}
              onKeyDown={e => {
                if (e.key === 'Enter' && bizSearch.trim()) {
                  setRecentSearches(prev => saveRecentSearch(bizSearch.trim(), prev));
                  e.target.blur();
                }
              }}
            />
            {bizSearch && (
              <button onClick={() => setBizSearch('')}
                style={{position:"absolute",right:12,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:"#AAA",fontSize:16,lineHeight:1}}>✕</button>
            )}
            {bizSearchFocus && !bizSearch && recentSearches.length > 0 && (
              <div style={{position:"absolute",top:"calc(100% + 4px)",left:0,right:0,background:"white",border:"1px solid #EDE8E0",borderRadius:12,boxShadow:"0 4px 12px rgba(0,0,0,0.1)",zIndex:100,overflow:"hidden"}}>
                <div style={{padding:"8px 14px 4px",fontSize:11,color:"#AAA",fontWeight:700}}>최근 검색어</div>
                {recentSearches.map((s,i) => (
                  <div key={i} onClick={() => { setBizSearch(s); setBizSearchFocus(false); }}
                    style={{padding:"9px 14px",fontSize:13,color:"#3A2E28",cursor:"pointer",display:"flex",alignItems:"center",gap:8}}
                    onMouseEnter={e=>e.currentTarget.style.background="#F7F3EE"}
                    onMouseLeave={e=>e.currentTarget.style.background="white"}>
                    <span style={{color:"#C8A96E"}}>🕐</span>{s}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="filter-wrap">
            {BIZ_AREAS.map(a=>(
              <button key={a} className={`filter-chip ${bizArea===a?"on":""}`} onClick={()=>{setBizArea(a);setBizShowCount(BIZ_PAGE);}}>{a}</button>
            ))}
          </div>
          <div className="filter-scroll">
            {BIZ_GENRES.map(g=>(
              <button key={g} className={`filter-chip ${bizGenre===g?"on":""}`} onClick={()=>{setBizGenre(g);setBizShowCount(BIZ_PAGE);}}>{g}</button>
            ))}
          </div>
          <div style={{padding:"4px 16px 2px",display:"flex",gap:8,flexWrap:"wrap"}}>
            <button
              onClick={()=>{setBizRoomOnly(v=>!v);setBizShowCount(BIZ_PAGE);}}
              style={{fontSize:12,fontWeight:700,padding:"5px 14px",borderRadius:20,border:"1.5px solid",cursor:"pointer",
                background: bizRoomOnly ? "#7A5C1E" : "transparent",
                color: bizRoomOnly ? "#fff" : "#7A5C1E",
                borderColor:"#7A5C1E"}}
            >🚪 전석 프라이빗 룸</button>
            <button
              onClick={()=>{setBizCorkageFree(v=>!v);setBizShowCount(BIZ_PAGE);}}
              style={{fontSize:12,fontWeight:700,padding:"5px 14px",borderRadius:20,border:"1.5px solid",cursor:"pointer",
                background: bizCorkageFree ? "#5C3D8F" : "transparent",
                color: bizCorkageFree ? "#fff" : "#5C3D8F",
                borderColor:"#5C3D8F"}}
            >🍷 콜키지 프리</button>
          </div>
          <div className="info-banner">
            🔍 {bizArea!=="전체"?bizArea:"전체"}{bizGenre!=="전체"?" · "+bizGenre:""}{bizRoomOnly?" · 전석룸":""}{bizCorkageFree?" · 콜키지프리":""} · <b>{bizFiltered.length}곳</b> (전체 {restaurants.length}개)
          </div>
          <div className="rest-list">
            {bizFiltered.length===0
              ? <div className="empty" style={{textAlign:"center",padding:"40px 20px"}}>
                  <div style={{fontSize:32,marginBottom:12}}>😢</div>
                  <div style={{fontWeight:700,marginBottom:8}}>검색 결과가 없어요</div>
                  {bizSearch && (
                    <div style={{fontSize:13,color:"#8A7A6A",lineHeight:1.6}}>
                      💡 띄어쓰기로 조합해보세요<br/>
                      <span style={{color:"#C8A96E",fontWeight:700}}>예: 역삼 한우 룸</span>
                    </div>
                  )}
                </div>
              : <>
                  {bizFiltered.slice(0, bizShowCount).map(r=><RestaurantCard key={r.id} r={r} onClick={r=>{
                    if (bizSearch.trim()) setRecentSearches(prev => saveRecentSearch(bizSearch.trim(), prev));
                    openModal(r,"biz");
                  }} highlight={bizSearch} onScoreInfo={() => setShowScoreInfo(true)}/>)}
                  {bizFiltered.length > bizShowCount && (
                    <button onClick={()=>setBizShowCount(c=>c+BIZ_PAGE)}
                      style={{width:"100%",padding:"14px",margin:"8px 0",background:"#F5EDD8",border:"1px solid #C8A96E",borderRadius:10,color:"#7A5C1E",fontWeight:700,fontSize:13,cursor:"pointer"}}>
                      더보기 ({bizShowCount}/{bizFiltered.length}개)
                    </button>
                  )}
                  {bizFiltered.length > 0 && bizFiltered.length <= bizShowCount && bizFiltered.length > BIZ_PAGE && (
                    <div style={{textAlign:"center",padding:"12px 0",fontSize:12,color:"#B0A090"}}>
                      전체 {bizFiltered.length}개를 모두 불러왔어요
                    </div>
                  )}
                </>
            }
          </div>
        </div>
      )}

      {/* ── 직장인 점심 탭 ── */}
      {activeTab==="lunch" && (
        <div className="content">
          {/* 검색창 + 주변 버튼 */}
          <div style={{display:"flex",gap:8,alignItems:"center",padding:"10px 14px 0"}}>
            <div className="search-wrap" style={{flex:1,margin:0}}>
              <span className="search-icon">🔍</span>
              <input className="search-input" placeholder="식당명으로 검색"
                value={lunchSearch}
                onChange={e=>{ setLunchSearch(e.target.value); if(nearbyMode){setNearbyMode(false);setUserLocation(null);setKakaoPlaces([]);} }} />
            </div>
            <button onClick={handleNearby} style={{
              flexShrink:0, padding:"10px 11px", borderRadius:12,
              border:`1.5px solid ${nearbyMode?"#00875A":locating?"#C8A96E":"#EDE8E0"}`,
              background: nearbyMode?"#D5F5E3":locating?"#F5EDD8":"white",
              color: nearbyMode?"#00875A":locating?"#7A5C1E":"#8A7A6A",
              fontSize:12, fontWeight:800, cursor:locating?"default":"pointer",
              fontFamily:"'Noto Sans KR',sans-serif", whiteSpace:"nowrap", transition:"all 0.2s"
            }}>
              {locating?"⏳ 위치중":nearbyMode?"📍 주변 ON":"📍 주변"}
            </button>
          </div>

          {/* 랜덤추천 + 즐겨찾기 버튼 */}
          <div style={{display:"flex",gap:8,margin:"8px 14px 0"}}>
              <button onClick={() => {
                if (!nearbyMode) { handleNearby(); return; }
                if (filteredKakao.length === 0) return;
                setRandomPick(filteredKakao[Math.floor(Math.random() * filteredKakao.length)]);
              }} style={{
                flex:1, padding:"9px 0", borderRadius:10,
                border:`1.5px solid ${nearbyMode?"#E8A020":"#C8A96E"}`,
                background: nearbyMode?"#FFF8ED":"#F5EDD8",
                color: nearbyMode?"#B8720A":"#7A5C1E",
                fontSize:13, fontWeight:800,
                cursor:"pointer", fontFamily:"'Noto Sans KR',sans-serif"
              }}>{nearbyMode?"🎲 오늘 뭐 먹지?":"🎲 뭐 먹지? (주변 ON 필요)"}</button>
              <button onClick={() => setLunchFavOnly(v => !v)} style={{
                flex:1, padding:"9px 0", borderRadius:10,
                border:`1.5px solid ${lunchFavOnly?"#E05A7A":"#EDE8E0"}`,
                background: lunchFavOnly?"#FFF0F4":"white",
                color: lunchFavOnly?"#E05A7A":"#8A7A6A",
                fontSize:13, fontWeight:800, cursor:"pointer",
                fontFamily:"'Noto Sans KR',sans-serif"
              }}>{lunchFavOnly?"❤️ 즐겨찾기":"🤍 즐겨찾기"}</button>
            </div>

          {/* 랜덤 추천 결과 */}
          {randomPick && nearbyMode && (
            <div style={{margin:"8px 14px 0",padding:"14px",background:"#FFF8ED",borderRadius:12,border:"2px solid #E8A020"}}>
              <div style={{fontSize:11,fontWeight:800,color:"#B8720A",marginBottom:6}}>🎲 오늘의 추천!</div>
              <div style={{fontWeight:800,fontSize:15,color:"#1A1A1A",marginBottom:2}}>🍽️ {randomPick.place_name}</div>
              <div style={{fontSize:12,color:"#6A5A4A",marginBottom:4}}>{randomPick.category_name}</div>
              <div style={{fontSize:12,color:"#6A5A4A",marginBottom:2}}>{randomPick.road_address_name || randomPick.address_name}</div>
              <div style={{fontSize:12,color:"#00875A",fontWeight:700}}>📍 {Math.round(randomPick.distance)}m · 도보 {Math.ceil(randomPick.distance/67)}분</div>
              <div style={{display:"flex",gap:8,marginTop:10}}>
                <button onClick={() => setRandomPick(filteredKakao[Math.floor(Math.random() * filteredKakao.length)])}
                  style={{flex:1,padding:"7px 0",borderRadius:8,border:"1.5px solid #E8A020",background:"#E8A020",color:"white",fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"'Noto Sans KR',sans-serif"}}>
                  🔄 다시 뽑기
                </button>
                <button onClick={() => openNaverSearch(randomPick.place_name, '', null)}
                  style={{flex:1,padding:"7px 0",borderRadius:8,border:"1.5px solid #03C75A",background:"#03C75A",color:"white",fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"'Noto Sans KR',sans-serif"}}>
                  🔍 네이버 검색
                </button>
                <button onClick={() => setRandomPick(null)}
                  style={{padding:"7px 12px",borderRadius:8,border:"1.5px solid #EDE8E0",background:"white",color:"#8A7A6A",fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"'Noto Sans KR',sans-serif"}}>
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* 오늘의 픽 */}
          {!nearbyMode && !lunchSearch && lunchGenre === "전체" && !lunchFavOnly && (
            <div style={{margin:"8px 14px 0",padding:"14px",background:"#FFFBF2",borderRadius:12,border:"1.5px solid #C8A96E"}}>
              <div style={{fontSize:11,fontWeight:800,color:"#7A5C1E",marginBottom:8,letterSpacing:0.5}}>✨ 오늘의 픽</div>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                <div style={{fontSize:32,flexShrink:0}}>{todayMenu.emoji}</div>
                <div>
                  <div style={{fontSize:16,fontWeight:800,color:"#2D2416"}}>오늘은 {todayMenu.name} 어때요?</div>
                  <div style={{fontSize:12,color:"#8A7A6A",marginTop:3}}>주변 식당을 바로 찾아드려요</div>
                </div>
              </div>
              <button onClick={handleMenuNearby} disabled={locating || menuLoading}
                style={{width:"100%",marginTop:12,padding:"10px 0",borderRadius:8,border:"none",background:"#C8A96E",color:"#2D2416",fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:"'Noto Sans KR',sans-serif"}}>
                {locating ? "⏳ 위치 확인 중..." : menuLoading ? `🔍 주변 ${todayMenu.name} 찾는 중...` : `📍 주변 ${todayMenu.name} 찾기`}
              </button>
              {menuError && (
                <div style={{marginTop:10,fontSize:12,color:"#CC4444",textAlign:"center"}}>⚠️ {menuError}</div>
              )}
              {menuSearched && !menuLoading && menuPlaces.length === 0 && !menuError && (
                <div style={{marginTop:10,fontSize:12,color:"#8A7A6A",textAlign:"center"}}>1km 이내에 {todayMenu.name}도, 대체 메뉴도 없어요 😅</div>
              )}
              {menuPlaces.length > 0 && usedMenuName !== todayMenu.name && (
                <div style={{marginTop:10,fontSize:12,color:"#7A5C1E",textAlign:"center"}}>
                  주변에 {todayMenu.name}이 없어요. 대신 <strong>{usedMenuName}</strong> 어때요?
                </div>
              )}
              {menuPlaces.length > 0 && menuPlaces.map(p => {
                const walkMin = Math.ceil(Number(p.distance) / 67);
                return (
                  <div key={p.id} style={{marginTop:10,paddingTop:10,borderTop:"1px solid #EDE8E0"}}>
                    <div style={{fontSize:14,fontWeight:700,color:"#2D2416"}}>{p.place_name}</div>
                    <div style={{fontSize:12,color:"#8A7A6A",marginTop:2}}>{p.category_name.split(" > ").slice(1).join(" > ")}</div>
                    <div style={{fontSize:12,color:"#00875A",marginTop:2}}>📍 {p.distance}m · 도보 {walkMin}분</div>
                    <button onClick={() => openNaverSearch(p.place_name, p.road_address_name || p.address_name, null)}
                      style={{marginTop:6,padding:"5px 12px",borderRadius:6,border:"1.5px solid #03C75A",background:"#03C75A",color:"white",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"'Noto Sans KR',sans-serif"}}>
                      🔍 네이버 검색
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* 주변 모드: 위치 배너 + 반경 선택 */}
          {nearbyMode && (
            <div style={{margin:"8px 14px 0",padding:"10px 12px",background:"#D5F5E3",borderRadius:10,border:"1px solid #00875A"}}>
              <div style={{display:"flex",alignItems:"center",marginBottom:8}}>
                <span style={{fontSize:11,fontWeight:800,color:"#00875A"}}>
                  📍 {userLocation?.dong && userLocation?.gu
                    ? `${userLocation.dong} (${userLocation.gu}) 주변`
                    : "현재 위치 주변"}
                </span>
                <button onClick={()=>{setNearbyMode(false);setUserLocation(null);setKakaoPlaces([]);}}
                  style={{marginLeft:"auto",background:"none",border:"none",cursor:"pointer",color:"#00875A",fontSize:15,lineHeight:1}}>✕</button>
              </div>
              {/* 반경 선택 버튼 */}
              <div style={{display:"flex",gap:6}}>
                {[100,150,200,300].map(r=>(
                  <button key={r} onClick={()=>setNearbyRadius(r)} style={{
                    flex:1, padding:"5px 0", borderRadius:8,
                    border:`1.5px solid ${nearbyRadius===r?"#00875A":"#A8D5B8"}`,
                    background: nearbyRadius===r?"#00875A":"white",
                    color: nearbyRadius===r?"white":"#00875A",
                    fontSize:11, fontWeight:800, cursor:"pointer",
                    fontFamily:"'Noto Sans KR',sans-serif"
                  }}>{r}m</button>
                ))}
                <button onClick={handleReshuffle} style={{
                  flexShrink:0, padding:"5px 10px", borderRadius:8,
                  border:"1.5px solid #A8D5B8", background:"white",
                  color:"#00875A", fontSize:14, cursor:"pointer",
                }}>🔀</button>
              </div>
            </div>
          )}

          {/* 장르 필터 - 2줄 */}
          <div style={{display:"flex",flexWrap:"wrap",gap:5,padding:"8px 14px 4px"}}>
            {LUNCH_GENRES.map(g=>(
              <button key={g} className={`filter-chip ${lunchGenre===g?"on":""}`} onClick={()=>setLunchGenre(g)}
                style={{flex:"0 0 calc(16.66% - 5px)",minWidth:0,textAlign:"center",padding:"5px 2px"}}>
                {g}
              </button>
            ))}
          </div>

          {/* 인포 배너 */}
          <div className="info-banner" style={{background:"#F5EDD8",borderColor:"#C8A96E",color:"#7A5C1E"}}>
            {nearbyMode
              ? kakaoLoading
                ? <>📍 {nearbyRadius}m 이내 검색 중...</>
                : <>📍 {nearbyRadius}m 이내 · <b>{filteredKakao.length}곳</b> 발견 (카카오맵)</>
              : publicLoading
                ? <>🔍 공공DB 검색 중...</>
                : <>🥢 <b>{lunchSearch.length>=2?(lunchFiltered.length+publicTotal).toLocaleString():(lunchDB.length+PUBLIC_LUNCH_TOTAL).toLocaleString()}곳</b></>
            }
          </div>

          <div className="rest-list">
            {nearbyMode ? (
              // ── 주변 모드: 카카오 장소 결과 ──
              kakaoLoading
                ? <div className="empty" style={{paddingTop:30}}>📍 주변 음식점 찾는 중...</div>
                : filteredKakao.length === 0
                  ? <div className="empty">{nearbyRadius}m 이내 음식점이 없어요 😢<br/><span style={{fontSize:12}}>다른 반경을 선택해보세요</span></div>
                  : <>
                      {filteredKakao.map((r,i)=><KakaoPlaceCard key={r.id||i} r={r} onClick={r=>openModal(r,"kakao")}/>)}
                      {kakaoHasMore && (
                        <button onClick={loadMore} disabled={moreLoading}
                          style={{width:"100%",padding:"12px",margin:"8px 0",background:"#D5F5E3",border:"1px solid #00875A",borderRadius:10,color:"#00875A",fontWeight:700,fontSize:13,cursor:"pointer"}}>
                          {moreLoading?"불러오는 중...":"더 보기"}
                        </button>
                      )}
                    </>
            ) : (
              // ── 일반 모드: 큐레이션 + 공공DB ──
              lunchFiltered.length===0 && publicResults.length===0 && !publicLoading
                ? <div className="empty">검색 결과가 없어요 😢</div>
                : <>
                    {lunchFiltered.map(r=><LunchCard key={r.id} r={r} onClick={r=>openModal(r,"lunch")}/>)}
                    {lunchSearch.length>=2 && !publicLoading &&
                      publicResults
                        .filter(p=>!lunchFiltered.some(c=>c.name===p.name) && !COFFEE_CHAIN_BLOCK.some(k=>p.name.includes(k)) && !FOODCOURT_BLOCK.some(k=>p.name.includes(k)))
                        .map((r,i)=><PublicLunchCard key={`pub-${i}`} r={r} onClick={r=>openModal(r,"public")}/>)
                    }
                    {lunchSearch.length>=2 && !publicLoading && publicHasMore && (
                      <button onClick={loadMore} disabled={moreLoading}
                        style={{width:"100%",padding:"12px",margin:"8px 0",background:"#F5EDD8",border:"1px solid #C8A96E",borderRadius:10,color:"#7A5C1E",fontWeight:700,fontSize:13,cursor:"pointer"}}>
                        {moreLoading?"불러오는 중...":"더 보기"}
                      </button>
                    )}
                  </>
            )}
          </div>
        </div>
      )}

      {/* ── 골프 귀경 탭 ── */}
      {activeTab==="golf" && (
        <div className="content">
          <div style={{background:"white",borderBottom:"1px solid #EDE8E0"}}>
              {/* 검색 가능한 코스 드롭다운 */}
              <div style={{padding:"8px 14px 10px"}} ref={golfDropRef}>
                <div style={{position:"relative"}}>
                  <input
                    className="golf-select"
                    style={{width:"100%",boxSizing:"border-box",cursor:"text",paddingRight:28}}
                    placeholder="⛳ 골프장 직접 선택 (검색 가능)"
                    value={golfDropOpen ? golfDropQuery : (selectedGolf || "")}
                    onFocus={()=>{ setGolfDropOpen(true); setGolfDropQuery(""); }}
                    onBlur={()=>setTimeout(()=>setGolfDropOpen(false), 150)}
                    onChange={e=>{ setGolfDropQuery(e.target.value); setGolfDropOpen(true); }}
                  />
                  {golfDropOpen && (
                    <div style={{position:"absolute",top:"100%",left:0,right:0,background:"white",border:"1px solid #E0D8CC",borderTop:"none",borderRadius:"0 0 8px 8px",maxHeight:240,overflowY:"auto",zIndex:100,boxShadow:"0 4px 12px rgba(0,0,0,0.1)"}}>
                      {/* 전체 보기 고정 항목 */}
                      {!golfDropQuery && (
                        <div
                          onMouseDown={e=>{ e.preventDefault(); setSelectedGolf(""); setGolfDropQuery(""); setGolfDropOpen(false); }}
                          style={{padding:"10px 14px",fontSize:13,cursor:"pointer",borderBottom:"2px solid #EDE8E0",display:"flex",alignItems:"center",gap:6,fontWeight:600,color:"#5A4A3A",background:"#FFF8F0"}}>
                          <span>⛳</span><span>전체 보기</span>
                        </div>
                      )}
                      {golfDropCourses.length === 0
                        ? <div style={{padding:"12px 14px",fontSize:13,color:"#8A7A6A"}}>검색 결과 없음</div>
                        : golfDropCourses.map(c=>(
                            <div key={c.id}
                              onMouseDown={e=>{ e.preventDefault(); setSelectedGolf(c.name); setGolfDropQuery(""); setGolfDropOpen(false); }}
                              style={{padding:"10px 14px",fontSize:13,cursor:"pointer",borderBottom:"1px solid #F5F0EA",display:"flex",justifyContent:"space-between",alignItems:"center"}}
                              onMouseEnter={e=>e.currentTarget.style.background="#FFF8F0"}
                              onMouseLeave={e=>e.currentTarget.style.background="white"}>
                              <span>{c.name}</span>
                              <span style={{fontSize:11,color:"#A0896A"}}>{c.region}</span>
                            </div>
                          ))
                      }
                    </div>
                  )}
                </div>
              </div>
          </div>
          <div className="info-banner" style={{background:"#FFF0E8",borderColor:"#E05A00",color:"#7A3000"}}>

            {selectedGolf
                ? <>⛳ {selectedGolf} · <b>{golfRests.length}곳</b></>
                : <>⛳ 골프장 <b>{golfCourses.length}개</b> · 맛집 <b>{golfRests.length}곳</b></>
            }
          </div>
          <div style={{padding:"0 14px",display:"flex",flexDirection:"column",gap:10,paddingBottom:20}}>
            {golfRests.length===0
              ? <div className="empty">{selectedGolf ? `⛳ ${selectedGolf} 맛집 데이터를 준비 중이에요` : '해당 조건의 맛집이 없어요 😢'}</div>
              : golfRests.map(r=>{
                  const course = golfCourses.find(g=>g.name===r.golf);
                  const city = course?.region?.match(/\(([^)]+)\)/)?.[1] || course?.region || '';
                  return <GolfRestCard key={r.id} r={{...r, searchCity: city}} onClick={r=>openModal(r,"golf")}/>;
                })
            }
          </div>
        </div>
      )}

      <DetailModal r={selected} type={selType} onClose={()=>setSelected(null)} />
      {showScoreInfo && <ScoreInfoModal onClose={() => setShowScoreInfo(false)} />}
    </div>
  );
}