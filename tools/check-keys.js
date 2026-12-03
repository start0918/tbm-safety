// =====================================================================
// 인증키 확인 도구
// .env에 넣은 두 인증키로 각 API를 1건씩 호출해 보고, 결과를 알려줍니다.
// 인증키 값은 화면에 출력하지 않습니다.
//
// 실행 (assignment 폴더에서):  node tools/check-keys.js
// =====================================================================
const fs = require("fs");
const path = require("path");
const { ENV_PATH, SERVICES, readEnv, buildUrl } = require("./kosha");

// 응답 어디에 있든 결과 코드와 첫 번째 항목 목록을 찾아낸다 (응답 구조가 문서에 없어서)
function findDeep(obj, test, depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 6) return undefined;
  for (const [k, v] of Object.entries(obj)) {
    if (test(k, v)) return v;
    const found = findDeep(v, test, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}

async function check(svc, env) {
  const key = env[svc.envKey];
  console.log(`\n■ ${svc.name}`);
  if (!key) {
    console.log(`  ✗ .env의 ${svc.envKey} 값이 비어 있습니다.`);
    return false;
  }
  try {
    const res = await fetch(buildUrl(svc, key), { signal: AbortSignal.timeout(15000) });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch {
      // 인증 오류는 XML로 오는 경우가 많다
      const msg = (text.match(/<returnAuthMsg>([^<]+)/) || text.match(/<resultMsg>([^<]+)/) || [])[1];
      console.log(`  ✗ 응답이 JSON이 아닙니다 (HTTP ${res.status})${msg ? `: ${msg}` : ""}`);
      if (/SERVICE_KEY_IS_NOT_REGISTERED/.test(text)) console.log("    → 인증키가 등록되지 않았습니다. 발급 직후라면 1~2시간 뒤 다시 시도해 보세요.");
      return false;
    }
    const code = findDeep(json, k => /^resultCode$/i.test(k));
    const msg = findDeep(json, k => /^resultMsg$/i.test(k));
    const total = findDeep(json, k => /^totalCount$/i.test(k));
    const items = findDeep(json, (k, v) => Array.isArray(v) && v.length && typeof v[0] === "object")
               ?? findDeep(json, (k, v) => /^item$/i.test(k) && v && typeof v === "object");
    const first = Array.isArray(items) ? items[0] : items;

    if (code !== undefined && !/^0+$/.test(String(code))) {
      console.log(`  ✗ 오류 코드 ${code}: ${msg || "(메시지 없음)"}`);
      return false;
    }
    console.log(`  ✓ 연결 성공${total !== undefined ? ` · 전체 ${total}건` : ""}`);
    if (first) {
      console.log(`  · 결과 항목 이름: ${Object.keys(first).join(", ")}`);
    } else {
      console.log("  · 결과 항목을 찾지 못했습니다. 응답 원본을 tools/raw 폴더에 저장했습니다.");
    }
    // 응답 구조를 확인할 수 있도록 원본을 저장 (인증키는 들어 있지 않음)
    const rawDir = path.join(__dirname, "raw");
    fs.mkdirSync(rawDir, { recursive: true });
    fs.writeFileSync(path.join(rawDir, `${svc.envKey}.sample.json`), JSON.stringify(json, null, 2));
    return true;
  } catch (e) {
    console.log(`  ✗ 호출 실패: ${e.name === "TimeoutError" ? "응답 시간 초과" : e.message}`);
    return false;
  }
}

(async () => {
  const env = readEnv();
  if (!fs.existsSync(ENV_PATH)) console.log("✗ .env 파일이 없습니다. assignment 폴더에 .env를 만들어 주세요.");
  let ok = 0;
  for (const svc of SERVICES) if (await check(svc, env)) ok++;
  console.log(`\n결과: ${SERVICES.length}개 중 ${ok}개 연결 성공`);
  process.exitCode = ok === SERVICES.length ? 0 : 1;
})();
