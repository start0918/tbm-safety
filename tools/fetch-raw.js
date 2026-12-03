// =====================================================================
// 재해사례 원본 내려받기
// 두 API의 전체 사례를 받아 tools/raw 폴더에 저장합니다 (인증키는 저장하지 않음).
// 하루 호출 제한(1,000회) 안에서 동작하도록 한 번에 많이(numOfRows) 받습니다.
//
// 실행 (assignment 폴더에서):  node tools/fetch-raw.js
// =====================================================================
const fs = require("fs");
const path = require("path");
const { SERVICES, readEnv, buildUrl } = require("./kosha");

const RAW_DIR = path.join(__dirname, "raw");
const PAGE_SIZE = 500;

async function getPage(svc, key, pageNo) {
  const url = buildUrl(svc, key, { pageNo: String(pageNo), numOfRows: String(PAGE_SIZE) });
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  const json = JSON.parse(await res.text());
  if (json.header?.resultCode !== "00") throw new Error(`오류 ${json.header?.resultCode}: ${json.header?.resultMsg}`);
  const items = json.body?.items?.item ?? [];
  return { items: Array.isArray(items) ? items : [items], total: json.body?.totalCount ?? 0 };
}

(async () => {
  const env = readEnv();
  fs.mkdirSync(RAW_DIR, { recursive: true });
  for (const svc of SERVICES) {
    const key = env[svc.envKey];
    if (!key) { console.log(`✗ ${svc.envKey} 값이 비어 있습니다.`); process.exitCode = 1; continue; }
    const all = [];
    let total = Infinity;
    for (let p = 1; all.length < total; p++) {
      const { items, total: t } = await getPage(svc, key, p);
      total = t;
      all.push(...items);
      process.stdout.write(`\r${svc.id}: ${all.length} / ${total}`);
      if (!items.length) break;
    }
    fs.writeFileSync(path.join(RAW_DIR, `${svc.id}.all.json`), JSON.stringify(all));
    console.log(`\n✓ ${svc.id}: ${all.length}건 저장 → tools/raw/${svc.id}.all.json`);
  }
})().catch(e => { console.error("\n✗ " + e.message); process.exitCode = 1; });
