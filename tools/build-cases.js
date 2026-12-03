// =====================================================================
// 재해사례 변환 도구
// tools/raw 에 받아 둔 원본(fetch-raw.js)에서 전기공사·장비 관련 사례만 골라
// 앱 형식(cases.js)으로 변환합니다. 확인용 목록(tools/out/review.csv)도 함께 만듭니다.
//
// 실행 (assignment 폴더에서):  node tools/build-cases.js
// =====================================================================
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const RAW = path.join(__dirname, "raw");
const OUT = path.join(__dirname, "out");

// ---------------------------------------------------------------
// 1. 원본 읽기 + 글자 정리
// ---------------------------------------------------------------
const strip = t => String(t == null || t === "null" ? "" : t)
  .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
  .replace(/[┏┓┗┛━┃┌┬┐├┼┤└┴┘│─]/g, " ").replace(/`/g, "")   // 글상자·표 테두리, 잘못 들어간 기호
  // 원인·대책의 "항목 제목" 줄(바로 다음 줄이 "- 설명")에 ◆ 표시 — 줄바꿈이 사라지기 전에 해야 구분된다
  .replace(/\s{3,}((?:(?!\s{3,})[^\n◆])+?)\s{3,}(?=-\s)/g, " ◆ $1 ")
  .replace(/\s+/g, " ")
  .replace(/※\s*위 내용은.*$/, "")                 // 사고사망 속보의 안내 문구
  .trim();

// 예전 국내재해사례 본문에는 개요·원인·대책이 들어 있다 → 나눠서 꺼낸다
const CAUSE_HEAD = /【\s*원\s*인\s*】|\[\s*원\s*인\s*\]|\d\s*\.\s*(재해\s*)?(발생\s*)?원인(?!\s*[·.및과]\s*대책)(\s*분석)?|원인\s*[·.및과]\s*대책\s*(【\s*원\s*인\s*】|\[\s*원\s*인\s*\]|▲\s*원\s*인)?|▲\s*원\s*인/;
const PREV_HEAD = /【\s*대\s*책\s*】|\[\s*대\s*책\s*\]|\d\s*\.\s*(동종\s*)?(재해\s*)?(예방\s*)?대책|예방\s*대책|▲\s*대\s*책/;
const STORY_HEAD = /재해\s*발생\s*(상황|과정|경위)|재해\s*개요|사고\s*개요/;
// 머리말 항목 이름 ("공 사 명 :", "피 해 자 :" …) — 요약·경과에 섞이면 빼낸다
const LABEL = /(제\s*목|날\s*짜|업\s*종|기\s*인\s*물|재해\s*유형|피해\s*정도|공\s*정|발생\s*월\s*일|소\s*재\s*지|시\s*공\s*사|공\s*사\s*명|피\s*[재해]\s*자|사고\s*유형|공사\s*규모|공사\s*금액)\s*[:：】]/;
const NOISE = /\[?\s*그림\s*\d*\s*\]?|【[^】]*(도|사진)】|\d\s*\.\s*재해\s*상황\s*(단면)?도|재해상황도|※\s*기인물.*?(?=o |$)/g;
const clean = t => t.replace(NOISE, " ").replace(/\s+/g, " ").replace(/^[\s.:·\-→]+/, "").trim();
// 항목 나누기: "o …", "가. …", "1) …" 단위. 각 항목은 첫 줄(제목) + 세부 설명
function items(text) {
  const parts = (" " + clean(text)).split(/\s(?=(?:o|ㅇ|●|◦|-|○)\s)|\s?(?=[◎□▶▲ｏ◆])|\s(?=[가나다라마바사아자차]\s?\.\s)|\s(?=\d\)\s)/)
    .map(s => s.replace(/^(?:o|ㅇ|●|◦|○|◎|□|▶|▲|ｏ|◆|[가나다라마바사아자차]\s?\.|\d\))\s*/, "").trim()).filter(s => s.length > 3);
  // "-" 로 시작하는 세부 설명은 바로 앞 항목에 붙인다
  const out = [];
  for (const p of parts) {
    if (p.startsWith("- ") && out.length) out[out.length - 1] += " — " + p.slice(2);
    else out.push(p.replace(/^-\s*/, ""));
  }
  return out.map(s => s.replace(/\s*—\s*—\s*/g, " — ").replace(/\s*\.\s*$/, "."))
    .filter(s => s.length > 5 && !LABEL.test(s) && !/^(작업\s*상황|재해\s*발생\s*상황)$/.test(s)).slice(0, 6);
}
function parseBody(text) {
  const c = text.search(CAUSE_HEAD);
  if (c < 0) return { story: text, causes: [], prevention: [] };
  const rest = text.slice(c).replace(CAUSE_HEAD, "");
  const p = rest.search(PREV_HEAD);
  const causeText = p < 0 ? rest : rest.slice(0, p);
  const prevText = p < 0 ? "" : rest.slice(p).replace(PREV_HEAD, "");
  // 개요: "재해발생 상황" 부분이 있으면 그 부분, 없으면 원인 앞부분 전체
  const before = text.slice(0, c);
  // "재해발생 상황"이 있으면 그것(머리말의 "재해개요"보다 우선), 없으면 개요 머리
  const sm = [...before.matchAll(/재해\s*발생\s*(상황|과정|경위)/g)].pop();
  const s = sm ? sm.index : before.search(STORY_HEAD);
  let story = s >= 0 ? before.slice(s).replace(STORY_HEAD, "") : before;
  story = clean(story.replace(/^\s*\d\s*\.\s*/, "")).replace(/\s\d\s*\.\s*$/, "");
  return { story, causes: items(causeText), prevention: items(prevText) };
}
// 머리말(제목·날짜·업종…) 떼기
const HEADER = /^.*?(공\s*정|피해정도)\s*[:：]\s*[^1■]*?(?=\s1\s*\.|■|\(재해개요\))/;
const typeHint = t => (t.match(/(?:재해유형|사고유형)\s*[:：】]\s*([가-힣 ]{1,10}?)(?=\s*[【■\s]*(?:피해|기인|$|[A-Z]))/) || [])[1]?.replace(/\s/g, "");

// ---------------------------------------------------------------
// TBM에서 읽기 쉽게: 한 줄 요약 + 발생 정보 + 사고 경과(단계별)
// ---------------------------------------------------------------
const BULLET = /(?:^|\s)(?:o|ㅇ|◦|■|□|●|◆)\s?(?=\S)|(?:^|\s)○\s|ｏ\s?/g;   // "○○건설" 같은 익명 표시는 글머리로 보지 않음
const END = /(?:다|임|함|음|됨|짐|림|침|생|망)\s?\.(?=\s|$)|(?:재해|사고)\s?임(?=\s|$)/;
// 원문에서 줄바꿈이 사라지며 붙어 버린 낱말 띄우기 ("사업장에서재해자가", "작업 중달기체인", "떨어져낙하")
const spacing = s => s
  .replace(/(\d{1,2}\s?:\s?\d{2}\s?경)(?=[가-힣])/g, "$1 ")
  .replace(/에서(?=[가-힣])(?![도는의부만며])/g, "에서 ")                  // "사업장에서지게차" (에서도·에서는 등은 그대로)
  .replace(/(?<=[가-힣])(?<!피)(?=재해자)/g, " ")                           // "트럭에재해자가", "들어올려재해자가"
  .replace(/(?<=[가-힣]던)(?=[가-힣])(?![데가지])/g, " ")                   // "운반하던입식"
  .replace(/([가-힣]{2} 중)(?=[가-힣])(?![인이에앙량심요간단지])/g, "$1 ")
  .replace(/(떨어져|무너져|넘어져|부딪혀|끼여|깔려|쓰러져|굴러|미끄러져)(?=[가-힣])(?![서도야])/g, "$1 ")
  .replace(/([가-힣])\((사망|부상)/g, "$1 ($2")
  .replace(/,(?=[가-힣])/g, ", ");                                        // "승강 중,철탑"
const tidy = s => spacing(s).replace(/\s+/g, " ").replace(/\s+([.,)])/g, "$1").replace(/\(\s+/g, "(").trim();
// 한 문장(또는 maxLen 안쪽)으로 자르기
function firstSentence(t, maxLen = 220) {
  const m = t.match(new RegExp(`^.{15,${maxLen}}?${END.source}`));
  if (m) return tidy(m[0]);
  return t.length <= maxLen ? tidy(t) : tidy(t.slice(0, maxLen - 20).replace(/\s\S*$/, "")) + "…";
}
const DATE_LEAD = /^['‘’]?\s*\d{4}\s*\.\s*\d{1,2}\s*\.\s*(?:\d{1,2}|00)\s*\.?\s*(?:\(\s*[^)]*\))?\s*,?\s*(?:\d{1,2}\s*[:시]\s*\d{0,2}\s*분?\s*경?)?\s*,?\s*/;
function readable(full, story, title) {
  const get = re => tidy(((full.match(re) || [])[1] || "").replace(/[■□◆▲].*$/, "").replace(/[\s\-,]+$/, "")) || "";
  const info = {
    date: get(/발생\s*월\s*일\s*[:：]\s*((?:'?\d{2,4}\s*\.\s*\d{1,2}\s*\.?\s*(?:\d{1,2}\s*\.?)?))/)
       || get(/날\s*짜\s*[:：】]\s*(\d{4}\s*년\s*\d{1,2}\s*월)/)
       || get(/^['‘’]?\s*(\d{4}\s*\.\s*\d{1,2}\s*\.\s*(?:\d{1,2}|00)\s*\.?)/),   // "‘2025. 10. 00.(수) 08:00경 …" 형식
    place: get(/소\s*재\s*지\s*[:：]\s*([^■□:：]{2,25}?)\s*(?=[■□]|$)/),   // 없으면 아래 load()에서 요약 첫머리("경기도 김포시 …")로 채움
    victim: get(/피\s*[재해]\s*자\s*[:：]\s*([^■□:：]{2,25}?)\s*(?=[■□]|사고\s*유형|$)/),
  };
  // 한 줄 요약: 예전 사례는 "■ … 재해임." 문장이 요약 역할을 한다
  let brief = "";
  const sum = full.match(/재해\s*내용\s*요약\s*(.{15,300}?(?:임|함|음|됨)\.?)(?=\s|$)/);   // "□ 재해내용요약 …" 형식
  if (sum) brief = tidy(sum[1]);
  for (const seg of brief ? [] : full.split(/[■□]/).map(s => s.trim())) {
    if (/^[가-힣\s]{2,8}\s*[:：]/.test(seg) || LABEL.test(seg.slice(0, 30))) continue;   // "발생월일 : …" 같은 항목
    const m = seg.replace(/^(재해\s*내용\s*요약|재해\s*개요)\s*/, "").match(/^.{15,300}?(?:재해|사고)\s*(?:임|이다)\.?/);
    if (m) { brief = tidy(m[0]); break; }
  }
  // 사고 경과: 글머리(o, ■…) 단위로 나눈 단계
  let steps = story.replace(HEADER, "")
    .replace(/^\s*(재해\s*내용\s*요약|재해\s*개요)\s*/, "").replace(/※\s*상세\s*내용은.*$/, "")
    .split(BULLET).map(s => clean(s)).filter(s => s.length > 8 && !/^[가-힣\s]{2,8}\s*[:：]/.test(s) && !LABEL.test(s));
  if (steps.length === 1) steps = steps[0].split(new RegExp(`(?<=${END.source})\\s+`)).map(tidy).filter(s => s.length > 8);
  if (!brief) brief = firstSentence((steps[0] || "").replace(DATE_LEAD, "")) ;
  // 요약 다듬기: 앞의 번호·콜론 떼기, 뒤에 붙은 다음 항목("2. 공사규모 …") 자르기
  brief = brief.replace(DATE_LEAD, "").replace(/^[\s:：\d.]+(?=\S)/, "").split(/\s\d\s*\.\s+(?=[가-힣])/)[0];
  const lb = brief.search(LABEL);
  if (lb >= 0) brief = brief.slice(0, lb).trim();
  if (brief.length < 15) brief = firstSentence((steps.find(s => !LABEL.test(s)) || "").replace(DATE_LEAD, ""));
  brief = tidy(brief.replace(/[◆□■]/g, ""));
  if (brief.length > 200) brief = firstSentence(brief, 200);     // TBM에서 한 번에 읽을 수 있는 길이로
  // 요약과 같은 내용 하나뿐이면 경과는 생략
  const norm = s => s.replace(/[\s.,()]/g, "");
  steps = steps
    .map(s => s.replace(/^(재해\s*내용\s*요약|재해\s*발생\s*상황|재해\s*개요)\s*/, "").replace(/\s*[■□◆▲]+\s*/g, " ").trim())
    // "…협의한 후," 처럼 쉼표로 끝난 단계는 다음 단계와 이어 붙인다
    .reduce((acc, s) => (acc.length && /,$/.test(acc[acc.length - 1]) ? acc[acc.length - 1] += " " + s : acc.push(s), acc), [])
    .map(s => s.length > 260 ? firstSentence(s, 260) : s)
    .filter(s => s.length > 8 && !(norm(brief) && (norm(brief).includes(norm(s).slice(0, 40)) || norm(s).includes(norm(brief).slice(0, 40)))))
    .slice(0, 6);
  if (norm(brief) === norm(title)) brief = "";
  return { brief, info, steps };
}

// 업종: 국내재해사례는 원본 값 사용, 사고사망 속보는 본문 단어로 추정
function industryOf(r) {
  if (r.business && r.business !== "기타") return r.business;
  const t = `${r.title} ${r.brief} ${r.summary}`;
  if (/공사\s*현장|건설|신축|해체|철거\s*공사|토목|교량|터널|아파트\s*현장/.test(t)) return "건설업";
  if (/공장|제조|생산|가공|사업장에서\s*[가-힣]*기계|설비/.test(t)) return "제조업";
  if (/조선|선박|블록/.test(t)) return "조선업";
  if (/농장|축사|벌목|임업|어선/.test(t)) return "농림어업";
  if (/물류|창고|택배|운수|하역/.test(t)) return "운수·창고업";
  return r.business || "기타";
}

// 이 날짜 이후에 일어난 사고만 앱에 넣는다 (바꾸려면 숫자만 고치면 됨, 예: 20150101)
const MIN_YMD = 20200100;   // YYYYMM00(일자 모름)도 포함되도록 00
let tooOld = 0;

// 정렬용 날짜(YYYYMMDD 숫자): 본문의 발생일 → 없으면 게시번호 앞 8자리(게시일)
// 예전 사례는 2004-06-14에 한꺼번에 게시돼서 게시일보다 발생일이 정확하다
function dateKey(date, no) {
  const m = String(date).match(/(?:^|\D)('?)(\d{2}|\d{4})\s*(?:\.|년)\s*(\d{1,2})(?:\s*(?:\.|월)\s*(\d{1,2}))?/);
  if (m) {
    let y = +m[2];
    if (y < 100) y += y < 50 ? 2000 : 1900;
    // 일자를 모르면("2025. 3. 00.", "2025. 3.") 0으로 둔다 → YYYYMM00 (정렬은 그 달 맨 앞)
    const mo = Math.min(+m[3] || 1, 12), d = Math.min(+m[4] || 0, 31);
    if (y >= 1980 && y <= 2100) return y * 10000 + mo * 100 + d;
  }
  const p = String(no).match(/^(\d{8})/);
  return p ? +p[1] : 0;
}

const load = (file, source, fatalAll) => JSON.parse(fs.readFileSync(path.join(RAW, file), "utf8")).map(x => {
  const full = strip(x.contents);
  const { story, causes, prevention } = parseBody(full);
  const rawTitle = strip(x.keyword);
  const title = rawTitle.replace(/^\[[^\]]*\]\s*/, "");          // "[11/25, 전남 무안군] …" → 장소는 info로
  const r = readable(full, story, title);
  if (!r.info.place) r.info.place = (rawTitle.match(/^\[[^,\]]*,\s*([^\]]+)\]/) || [])[1] || "";
  if (!r.info.place) r.info.place = (r.brief.match(/^([가-힣]{2,4}(?:도|시)?\s[가-힣]{1,6}[시군구])\s/) || [])[1] || "";
  if (!r.info.place) r.info.place = (r.brief.match(/^([가-힣]{2,7}[시군구])\s소재/) || [])[1] || "";   // "고양시 소재 …"
  return {
    id: `${source === "사고사망 속보" ? "D" : "C"}-${x.boardno || x.arno}`,
    source, business: x.business || "",
    title, full,
    summary: tidy(story.replace(HEADER, "").replace(BULLET, " ")),   // 분류(단어 찾기)용
    ...r,
    ymd: dateKey(r.info.date, x.boardno || x.arno),
    causes, prevention, typeHint: typeHint(full),
    fatalAll,
  };
});
const raw = [
  ...load("death.all.json", "사고사망 속보", true),
  ...load("case.all.json", "국내재해사례", false),
];

// ---------------------------------------------------------------
// 2. 분류 규칙 (단어 기준) — 필요하면 여기만 고치면 됩니다
// ---------------------------------------------------------------
// 전기공사 관련 여부 (전주시·정전기·아크용접 같은 오탐을 피함)
// "전주"(전신주) — 전주시·전주 소재 등 지명은 제외. 전기 관련 판단과 전주 작업 분류에 함께 쓴다
const POLE = /전주(?!시|지역|공장|\s?소재)/;
const ELEC = new RegExp(String.raw`감전|활선|충전부|충전전로|충전 전로|특고압|고압선|배전선|${POLE.source}|변압기|개폐기|철탑|송전|애자|인입선|전력구|공동구|전력\s?케이블|지중\s?케이블|22\.9|154\s?kv|345\s?kv|수변전|변전`, "i");const TRANS = /송전|철탑|154\s?kv|345\s?kv|765\s?kv/i;          // 송전 쪽 단서

// 작업내용 규칙: [배전용 key, 송전용 key(없으면 null), 정규식]
const TASK_RULES = [
  ["DOH-pole",    null,        POLE],
  ["DOH-line",    "TOH-string", /가선|긴선|연선|전선\s?(설치|철거|교체|연결|당김|접속)|가공선|배전선|송전선/],
  ["DOH-equip",   null,        /변압기|개폐기|cos|컷아웃|피뢰기|리클로저/i],
  ["DOH-service", null,        /인입선|계량기/],
  ["DOH-tree",    null,        /수목|가지치기|전지\s?작업|벌목|벌채/],
  ["DUG-duct",    "TUG-duct",  /관로/],
  ["DUG-manhole", null,        /맨홀/],
  ["DUG-pull",    "TUG-pull",  /케이블.{0,8}(포설|견인|입선|당기)|포설/],
  ["DUG-joint",   "TUG-joint", /케이블.{0,8}접속|직선\s?접속|종단\s?접속|케이블\s?헤드/],
  ["DUG-padmount", null,       /지상\s?변압기|지상\s?개폐기|패드\s?변압기/],
  ["TOH-found",   null,        /철탑.{0,10}기초|기초.{0,10}철탑/],
  ["TOH-tower",   null,        /철탑/],
  ["TOH-insul",   null,        /애자|금구/],
  ["TUG-tunnel",  null,        /전력구|공동구/],
  ["SUB-equip",   null,        /변전소|변전실|수변전|수배전|배전반|차단기|큐비클|부스바|gis/i],
];
// 송전 전용 작업은 송전 단서가 있을 때만
const TRANS_ONLY = new Set(["TOH-found", "TOH-tower", "TOH-insul", "TUG-tunnel"]);
// 관로·맨홀은 하수도 등 다른 관로가 많아서 전력 관련 단서가 있어야 함
const NEEDS_POWER = new Set(["DUG-duct", "DUG-manhole"]);
const POWER = /전력|케이블|지중|전선|한전|배전|송전|통신|감전/;
// 토목성 작업(관로·맨홀·전력구)은 하수관로·오수맨홀 사고도 위험이 같다 (굴착면 붕괴, 밀폐공간 질식).
// 전기 단서가 없어도 "유사 공종" 사례로 넣는다 (앱에 "유사 공종" 표시)
const SIMILAR_RULES = [
  [["DUG-duct", "TUG-duct"], /관로|관\s?(매설|부설)|터파기/],
  [["DUG-manhole"],          /맨홀/],
  [["TUG-tunnel"],           /전력구|공동구/],
];
// 장비 제작 공장의 사고(변압기 부품 운반·제작 등)는 현장 전기공사와 거리가 멀어 작업내용에서 뺀다
const LIVE_HINT = /감전|활선|충전부|충전전로|충전\s?전로|배전선|송전선|특고압|고압선/;

const EQUIP_RULES = [
  ["bucket",    /고소작업차|버킷\s?차|스카이\s?차|차량\s?탑재형\s?고소작업대/],   // 시저형 등 일반 고소작업대는 제외
  ["auger",     /오거|천공기|항타/],
  ["crane",     /(?<!천장\s?|오거\s?|갠트리\s?|타워\s?|호이스트\s?)크레인|기중기/],
  ["excavator", /굴착기|굴삭기|포크레인|백호/],
  ["winch",     /윈치|권양기/],
  ["forklift",  /지게차/],
  ["truck",     /화물차|트럭|덤프|카고/],
];

const METHOD_RULES = [
  ["정전",   /정전\s?(작업|후|상태|구간|조치)|사선\s?작업|단전/],
  ["무정전", /활선|무정전|간접활선|충전된\s?상태|충전\s?상태/],
];

// 재해유형: 제목을 먼저, 없으면 개요에서 찾음 (앞쪽 규칙이 우선)
const TYPE_RULES = [
  ["감전",       /감전/],
  ["아크화상",   /아크(?!\s?용접)|섬락/],
  ["추락",       /떨어짐|떨어져|추락|실족/],
  ["끼임",       /끼임|끼여|끼어|협착|말림|말려/],
  ["붕괴",       /깔림|깔려|매몰|붕괴|무너/],
  ["질식",       /질식|중독|산소\s?결핍|가스\s?흡입/],
  ["화재·화상",  /화재|폭발|화상/],
  ["맞음",       /맞음|맞아|낙하물|비래|강타/],
  ["부딪힘",     /부딪힘|부딪혀|충돌/],
  ["전도·넘어짐", /넘어짐|넘어져|전도/],
  ["교통사고",   /교통사고|차량에\s?치|치임/],
  ["절단·베임",  /절단|베임|베여/],
];

// 재해유형별 공통 예방수칙 (원본에 예방대책이 없어 유형별로 보여줌)
const PREVENTION = {
  "감전": ["작업 전 정전 범위를 확인하고 검전기로 무전압을 직접 확인한다", "작업 구간 양쪽에 단락접지를 설치한다", "충전부 근접 작업은 절연용 방호구·보호구를 착용하고 안전거리를 지킨다", "감시자를 배치하고 작업 범위를 벗어나지 않는다"],
  "아크화상": ["개폐 조작 전 부하 상태와 조작 순서를 다시 확인한다", "아크 방호 보호구(방염복·보안면)를 착용한다", "절연 조작봉 등 전용 공구를 사용한다"],
  "추락": ["높은 곳에서는 안전대를 걸고, 이동할 때도 이중 체결을 유지한다", "작업발판·안전난간 상태를 작업 전에 확인한다", "개구부는 덮개·안전펜스로 막는다"],
  "끼임": ["장비·기계의 회전부와 작동 반경에 들어가지 않는다", "정비·청소는 기계를 완전히 멈추고 전원을 차단한 뒤 한다", "신호수를 두고 신호를 통일한다"],
  "붕괴": ["굴착면은 흙막이·기울기를 확보하고 작업 전 상태를 점검한다", "인양물·적재물 아래에 들어가지 않는다", "구조물 해체는 순서를 지키고 넘어짐 반경 출입을 통제한다"],
  "질식": ["밀폐공간 진입 전과 작업 중 산소·유해가스를 측정한다", "충분히 환기한 뒤 들어가고, 외부 감시자를 둔다", "구조는 반드시 공기호흡기를 착용하고 한다"],
  "화재·화상": ["화기 작업 전 주변 가연물을 치우고 소화기를 비치한다", "가연성 가스를 측정하고 화재 감시자를 둔다", "방염 작업복 등 보호구를 착용한다"],
  "맞음": ["인양·상부 작업 구역 아래 출입을 통제한다", "공구·자재는 떨어지지 않도록 묶거나 주머니에 넣는다", "장력이 걸린 로프·전선의 진행 방향에 서지 않는다"],
  "부딪힘": ["장비 작업 반경을 표시하고 출입을 통제한다", "후진·선회 시 유도자를 두고 신호에 따라 움직인다", "작업자와 장비의 동선을 분리한다"],
  "전도·넘어짐": ["장비는 아웃트리거를 완전히 펴고 지반 상태를 확인한다", "경사지·연약지반에서는 작업 위치를 바꾼다", "통로를 정리정돈하고 미끄럼을 방지한다"],
  "교통사고": ["작업 구간 앞쪽부터 표지판·라바콘·경광등을 설치한다", "신호수는 반사 조끼를 입고 대피 공간을 확보한다", "작업 차량은 정해진 위치에 고정한다"],
  "절단·베임": ["날이 있는 공구는 방호장치를 확인하고 사용한다", "보호장갑 등 보호구를 착용한다"],
  "기타": ["작업 전 위험요인과 안전대책을 TBM에서 함께 확인한다", "보호구를 착용하고 작업 절차를 지킨다"],
};

// 사고 상황별 예방수칙: 제목·개요에 나온 장비·작업 단어로 고른다 (재해유형 공통 수칙보다 사고에 가깝게)
// 앞쪽 규칙이 우선, 사례마다 최대 2가지 상황까지 앱에서 보여준다
const TIP_RULES = [
  ["live",     /감전|활선|충전부|충전\s?전로|섬락|아크(?!\s?용접)/, [
    // 작업방식을 모를 때 쓰는 공통 문구 (정전·무정전 어느 쪽에도 맞게). 방식별 문구는 아래 LIVE_BY_METHOD
    "작업 전에 정전·무정전 작업방식과 작업 범위를 정하고, 정한 절차대로만 작업한다",
    "검전기로 확인하기 전에는 모든 전선·기기를 전기가 흐르는 것으로 본다",
    "충전부 가까이에서는 절연 보호구·방호구를 착용하고 접근한계거리를 지킨다"]],
  ["confined", /맨홀|밀폐|질식|유해가스|중독|전력구|공동구|정화조/, [
    "맨홀·전력구에 들어가기 전과 작업 중에 산소·유해가스 농도를 측정한다",
    "송풍기로 계속 환기하고 밖에 감시인을 둔다",
    "쓰러진 사람을 구하러 들어갈 때는 반드시 공기호흡기를 착용한다"]],
  ["bucket",   /고소작업차|고소작업대|버킷\s?차|스카이/, [
    "고소작업대에 타면 안전대를 작업대 걸이에 체결한다",
    "붐 조작 전 주변 구조물·전선과의 간격을 확인하고 조작레버는 천천히 다룬다",
    "아웃트리거를 완전히 펴고 받침목을 대어 전도를 막는다"]],
  ["crane",    /크레인|인양|양중|기중기|달기|줄걸이|체인블럭/, [
    "인양물 아래와 붐 선회 반경 안에 들어가지 않는다",
    "와이어·슬링·체인 등 줄걸이 용구를 작업 전 점검하고 2줄 걸이로 묶는다",
    "신호수를 정하고 정해진 신호로만 움직인다"]],
  ["trench",   /굴착|터파기|토사|관로|매설|흙막이|매몰/, [
    "굴착 깊이 1.5m 이상이면 흙막이를 설치하거나 안전 기울기를 확보한다",
    "굴착면 가까이에 흙·자재를 쌓아 두지 않는다",
    "작업 전과 비 온 뒤에는 굴착면 균열·물 스밈을 점검한다"]],
  ["pole",     /전주|전신주/, [
    "전주에 오르기 전 전주 상태(균열·기울기)와 발판볼트를 점검한다",
    "전주 건주·철거 중에는 넘어지는 방향 반경에 출입을 막는다",
    "운반·적치한 전주는 굴러가지 않게 고정한다"]],
  ["excavator", /굴착기|굴삭기|백호|포크레인/, [
    "굴착기 작업·선회 반경에 출입을 막고 유도자를 둔다",
    "버킷에 사람을 태우거나 승인 없이 인양용으로 쓰지 않는다",
    "경사로는 저속으로 이동하고 측구·연약지반을 피한다"]],
  ["vehicle",  /후진|화물차|트럭|덤프|지게차|차량/, [
    "차량이 후진할 때는 유도자를 배치하고 후방 경보장치를 확인한다",
    "차량·지게차 동선과 사람이 다니는 통로를 분리한다",
    "덤프 적재함·지게차 포크 아래에 들어가지 않는다"]],
  ["tower",    /철탑|송전탑/, [
    "철탑을 오르내릴 때도 안전대 이중 체결(죔줄 2개)을 유지한다",
    "승강용 추락방지대(안전블록·레일)를 사용한다",
    "작업 위치의 안전대 부착설비와 작업발판 상태를 먼저 확인한다"]],
  ["height",   /사다리|지붕|개구부|썬라이트|채광|슬레이트|비계|발판/, [
    "사다리는 위를 고정하고 아래에서 잡아 주며, 맨 위 2단에는 오르지 않는다",
    "지붕·채광창 위에서는 안전발판을 깔고 안전대를 건다",
    "개구부는 덮개와 난간으로 막는다"]],
  ["tree",     /수목|벌목|벌채|가지치기|나무/, [
    "벌목할 때는 넘어지는 방향을 정하고 나무 높이 2배 반경의 출입을 막는다",
    "전선 가까운 나무는 정전 또는 절연 조치 후 작업한다",
    "체인톱을 쓸 때는 다리보호대·보안면을 착용한다"]],
];
// 감전 수칙은 오늘 작업방식에 따라 바꿔 보여준다 (앱이 "live_정전" / "live_무정전"을 찾아 씀)
const LIVE_BY_METHOD = {
  "live_정전": [
    "작업 전 검전기로 무전압을 직접 확인하고 단락접지를 설치한다",
    "차단기·개폐기에 잠금장치와 '조작금지' 꼬리표를 단다",
    "정전 범위 밖에 남은 충전부에는 절연 방호구를 씌우고 접근한계거리를 지킨다"],
  "live_무정전": [
    "절연장갑·절연화 등 절연 보호구를 작업이 끝날 때까지 벗지 않는다",
    "작업 범위 안의 충전부·접지물에 절연 방호구를 빈틈없이 씌운다",
    "몸과 공구가 접근한계거리 안으로 들어가지 않게 감시자가 계속 확인한다"],
};
const TIPS = { ...Object.fromEntries(TIP_RULES.map(([k, , tips]) => [k, tips])), ...LIVE_BY_METHOD };
// 재해유형과 바로 이어지는 상황을 앞에 둔다 (예: "맞음"이면 크레인·인양 수칙 먼저)
const TYPE_TIPS = {
  "감전": ["live"], "아크화상": ["live"], "질식": ["confined"], "붕괴": ["trench", "crane"], "맞음": ["crane", "tree"],
  "추락": ["tower", "height", "bucket", "pole"], "부딪힘": ["vehicle", "excavator"], "끼임": ["crane", "excavator", "bucket"],
  "전도·넘어짐": ["bucket", "excavator", "vehicle"], "교통사고": ["vehicle"],
};
// 제목에서 찾은 상황 → 개요에서 찾은 상황 순으로 모은 뒤, 재해유형과 이어지는 상황을 맨 앞으로
function tipKeysOf(title, body, type) {
  const found = [...new Set([title, body].flatMap(t => TIP_RULES.filter(([, re]) => re.test(t)).map(([k]) => k)))];
  const pri = k => { const i = (TYPE_TIPS[type] || []).indexOf(k); return i < 0 ? 99 : i; };
  return found.map((k, i) => [pri(k), i, k]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}

// ---------------------------------------------------------------
// 3. 변환
// ---------------------------------------------------------------
const firstMatch = (rules, ...texts) => {
  for (const t of texts) for (const [v, re] of rules) if (re.test(t)) return v;
  return null;
};

const out = [];
const review = [];
const seen = new Set();
for (const r of raw) {
  if (seen.has(r.id)) continue;
  if (r.ymd < MIN_YMD) { tooOld++; continue; }        // 오래된 사례 제외
  if (/사망사고\s*\d+\s*건\s*발생/.test(r.title)) continue;   // "9월 관로 굴착 관련 사망사고 3건 발생 !" 같은 모음 안내글은 한 건의 사례가 아님
  seen.add(r.id);
  const text = `${r.title} ${r.summary} ${r.causes.join(" ")}`;   // 작업내용·전기 관련 판단용
  const factory = industryOf(r) === "제조업" && !LIVE_HINT.test(text);
  const elec = ELEC.test(text) && !factory;
  const trans = TRANS.test(text);

  // 작업내용 (전기공사 관련 사례만)
  const tasks = new Set();
  let similar = false;
  if (elec) {
    for (const [dKey, tKey, re] of TASK_RULES) {
      if (!re.test(text)) continue;
      if (NEEDS_POWER.has(dKey) && !POWER.test(text)) continue;
      if (TRANS_ONLY.has(dKey)) { if (trans) tasks.add(dKey); continue; }
      tasks.add(trans && tKey ? tKey : dKey);
    }
  }
  // 전기공사로 분류되지 않은 사례 중 관로·맨홀·전력구 작업은 유사 공종으로 (제목에 있을 때만 — 본문 언급은 너무 넓음)
  if (!tasks.size && !factory) {
    for (const [keys, re] of SIMILAR_RULES) if (re.test(r.title)) keys.forEach(k => tasks.add(k));
    similar = tasks.size > 0;
  }
  // 장비 (제목에 장비 이름이 있을 때만 — 본문 언급은 너무 많아서)
  const equip = EQUIP_RULES.filter(([, re]) => re.test(r.title)).map(([k]) => k);
  // 장비만 관련된 사례는 건설업·사고사망 속보만 (제조·조선 공장 장비 사고 제외)
  const equipOnly = !tasks.size && equip.length && (r.business === "건설업" || r.fatalAll);

  if (!tasks.size && !equipOnly) {
    if (elec) review.push({ ...r, tasks: [], equip, why: "전기 관련이지만 작업내용 분류 안 됨 (앱에 안 나옴)" });
    continue;
  }

  // 순서: 제목 → 개요에 "감전"이 있으면 감전(원문 유형이 '추락'으로 잘못 적힌 경우가 있음) → 원문 재해유형 → 개요
  const type = firstMatch(TYPE_RULES, r.title)
    || (/감전/.test(r.summary) ? "감전" : null)
    || firstMatch(TYPE_RULES, r.typeHint || "", r.summary) || "기타";
  const real = r.prevention.length > 0;           // 원문에 예방대책이 있으면 그대로 사용
  const method = elec ? firstMatch(METHOD_RULES, `${r.title} ${r.summary}`) : null;   // 대책 문구의 "정전"에 속지 않도록 개요만
  const c = {
    id: r.id,
    tasks: [...tasks],
    similar: similar || null,       // true: 전기공사는 아니지만 위험이 같은 유사 공종 사례
    equip,
    method,
    type,
    result: r.fatalAll || /사망/.test(r.full) ? "사망" : "부상",
    title: r.title,
    brief: r.brief,                 // 한 줄 요약 (본문 없이 제목만 있는 사례는 빈 값)
    info: r.info,                   // { date, place, victim }
    ymd: r.ymd,                     // 정렬용 날짜 (YYYYMMDD)
    industry: industryOf(r),        // 업종 (교육자료 표시용)
    steps: r.steps,                 // 사고 경과 (단계별)
    causes: r.causes,
    prevention: real ? r.prevention : null,   // 원문 대책이 없으면 비움 → 앱이 TIPS[상황] / PREVENTION[유형]을 씀
    tips: real ? null : tipKeysOf(r.title, `${r.brief} ${r.summary}`, type),
    source: r.source,
  };
  out.push(c);
  if (type === "기타" || tasks.size > 2) review.push({ ...c, why: type === "기타" ? "재해유형을 못 찾음" : "작업내용이 3개 이상으로 분류됨" });
}

// ---------------------------------------------------------------
// 3-2. 중복 합치기: 같은 사고가 국내재해사례와 사고사망 속보에 각각 올라온 경우
//   1) 원문 발생일이 있고 장소·발생 연월이 같다 (발생일이 없으면 ymd가 게시일이라 비교하지 않음)
//   2) 두 쪽 모두 일자를 알면 3일 이내
//   3) 제목·개요에 같은 상황 단어(굴착기·크레인·감전 …)가 있거나 재해유형이 같다
//   후보가 여럿이면 일자가 가장 가까운 것 하나만 합친다
//   → 내용이 더 자세한 국내재해사례를 남기고, 사망 여부·정확한 날짜는 속보에서 가져온다
// ---------------------------------------------------------------
const merged = [];
const mergedAway = new Set();     // 합쳐져서 빠진 속보 id
{
  const day = c => c.ymd % 100;                                       // 0 = 일자 모름 (dateKey)
  const keyOf = c => `${c.info.place}|${Math.floor(c.ymd / 100)}`;    // 장소|연월
  const situations = c => new Set(TIP_RULES.filter(([, re]) => re.test(`${c.title} ${c.brief}`)).map(([k]) => k));
  const alike = (c, d) => c.type === d.type || [...situations(c)].some(k => situations(d).has(k));
  const gap = (c, d) => (day(c) && day(d) ? Math.abs(day(c) - day(d)) : 15);   // 일자 모르면 중간값
  const canMerge = c => c.info.place && c.info.date && c.ymd;
  const deaths = new Map();                                           // 장소|연월 → 속보 사례들
  for (const d of out) if (d.source === "사고사망 속보" && canMerge(d)) {
    const k = keyOf(d);
    deaths.set(k, [...(deaths.get(k) || []), d]);
  }
  for (const c of out) {
    if (c.source !== "국내재해사례" || !canMerge(c)) continue;
    const d = (deaths.get(keyOf(c)) || [])
      .filter(x => !mergedAway.has(x.id) && (!day(c) || !day(x) || gap(c, x) <= 3) && alike(c, x))
      .sort((a, b) => gap(c, a) - gap(c, b))[0];
    if (!d) continue;
    mergedAway.add(d.id);
    merged.push(`${c.title}  ⇐  ${d.title}`);
    if (d.result === "사망") c.result = "사망";
    if (!day(c) && day(d)) { c.ymd = d.ymd; c.info = { ...c.info, date: d.info.date }; }
    for (const k of ["tasks", "equip"]) c[k] = [...new Set([...c[k], ...d[k]])];
    c.similar = c.similar && d.similar ? true : null;
    c.method = c.method || d.method;
    if (!c.brief) c.brief = d.brief;
    c.source = "국내재해사례 · 사고사망 속보";
  }
  out.splice(0, out.length, ...out.filter(x => !mergedAway.has(x.id)));
}
// 확인용 목록도 합친 뒤 기준으로: 빠진 속보 행은 빼고, 합쳐진 사례는 합친 내용으로 바꾼다
{
  const byId = new Map(out.map(c => [c.id, c]));
  review.splice(0, review.length, ...review.filter(x => !mergedAway.has(x.id))
    .map(x => (byId.has(x.id) ? { ...byId.get(x.id), why: x.why } : x)));
}

// ---------------------------------------------------------------
// 4. 저장: cases.js (앱용) + review.csv (확인용)
// ---------------------------------------------------------------
const now = new Date().toLocaleString("ko-KR");
// 빈 값(빈 배열·null·빈 글자)은 빼서 휴대폰으로 보내는 데이터를 줄인다 (앱은 빠진 값을 기본값으로 채움)
const isEmpty = v => v == null || v === "" || (Array.isArray(v) && !v.length);
function compact(c) {
  const o = {};
  for (const [k, v] of Object.entries(c)) {
    const val = k === "info" ? compact(v) : v;
    if (!isEmpty(val) && !(k === "info" && !Object.keys(val).length)) o[k] = val;
  }
  return o;
}
// 데이터 본문 (날짜가 들어가는 머리말과 분리해서, 내용이 그대로면 파일을 다시 쓰지 않는다)
const body = `// 재해유형별 공통 예방수칙 (사례마다 복사하지 않고 한 번만 넣음)
const PREVENTION = ${JSON.stringify(PREVENTION)};
// 사고 상황별 예방수칙 (사례의 tips 키로 연결)
const TIPS = ${JSON.stringify(TIPS)};
const CASES = ${JSON.stringify(out.map(compact), null, 0).replace(/\},\{/g, "},\n{")};
`;
const casesPath = path.join(ROOT, "cases.js");
const unchanged = fs.existsSync(casesPath) && fs.readFileSync(casesPath, "utf8").endsWith("\n" + body);
if (unchanged) console.log("· 사례 내용이 지난번과 같아 cases.js를 그대로 둡니다");
else fs.writeFileSync(casesPath,
`// 자동 생성 파일 — 직접 고치지 말고 tools/build-cases.js 를 다시 실행하세요 (${now})
// 출처: 한국산업안전보건공단 국내재해사례 게시판 · 사고사망 속보 (공공데이터포털 Open API)
const DATA_INFO = { sample: false, source: "안전보건공단 재해사례 (공공데이터포털)", updated: ${JSON.stringify(now)} };
${body}`);

fs.mkdirSync(OUT, { recursive: true });
const csvCell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
const csv = ["확인 사유,출처,업종,제목,작업내용,장비,작업방식,재해유형,개요"]
  .concat(review.map(x => [x.why, x.source, x.business, x.title, (x.tasks || []).join(" "), (x.equip || []).join(" "), x.method || "", x.type || "", x.brief || x.summary].map(csvCell).join(",")));
fs.writeFileSync(path.join(OUT, "review.csv"), "﻿" + csv.join("\r\n"));

// 요약 출력
const count = (arr, f) => arr.reduce((m, x) => { [].concat(f(x)).forEach(k => m[k] = (m[k] || 0) + 1); return m; }, {});
console.log(`원본 ${raw.length}건 (2020년 이전 ${tooOld}건 제외) → 앱에 넣은 사례 ${out.length}건 (확인 필요 ${review.length}건)`);
console.log("작업내용별:", count(out, x => x.tasks.length ? x.tasks : "(장비만)"));
console.log("장비별:", count(out, x => x.equip));
console.log("작업방식:", count(out, x => x.method || "무관"));
console.log("재해유형:", count(out, x => x.type));
console.log("상황별 예방수칙:", count(out, x => (x.tips || []).length ? x.tips.slice(0, 2) : "(없음 → 유형 공통)"));
console.log("원문 원인·대책 있음:", out.filter(x => x.prevention).length, "/ 원인만:", out.filter(x => x.causes.length).length);
console.log("사망:", out.filter(x => x.result === "사망").length);
console.log(`중복 합침 ${merged.length}건:\n  ` + merged.join("\n  "));
