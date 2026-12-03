// =====================================================================
// 공단 API 공통 설정 — check-keys.js 와 fetch-raw.js 가 함께 씁니다
// (인증키 값은 .env 에서만 읽고, 화면에 출력하지 않습니다)
// =====================================================================
const fs = require("fs");
const path = require("path");

const ENV_PATH = path.join(__dirname, "..", ".env");

// 서비스 목록 (주소와 callApiId는 공공데이터포털 명세 기준)
const SERVICES = [
  { id: "case",  name: "국내재해사례 게시판 정보 조회서비스", envKey: "KOSHA_CASE_API_KEY",
    url: "https://apis.data.go.kr/B552468/disaster_api02/getdisaster_api02", callApiId: "1060" },
  { id: "death", name: "사고사망 게시판 정보 조회서비스",     envKey: "KOSHA_DEATH_API_KEY",
    url: "https://apis.data.go.kr/B552468/news_api02/getNews_api02",       callApiId: "1040" },
];

// 인증키 읽기: .env 파일(KEY=값 형식, # 주석 무시) → 없으면 환경변수
// (GitHub Actions에서는 저장소 Secrets 값이 환경변수로 들어온다)
function readEnv() {
  const env = {};
  for (const s of SERVICES) if (process.env[s.envKey]) env[s.envKey] = process.env[s.envKey];
  if (!fs.existsSync(ENV_PATH)) return env;
  for (const line of fs.readFileSync(ENV_PATH, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return env;
}

// 호출 주소 만들기: Encoding 키(%가 들어 있음)는 그대로, Decoding 키는 인코딩해서 붙인다
function buildUrl(svc, key, params = {}) {
  const qs = new URLSearchParams({ pageNo: "1", numOfRows: "1", callApiId: svc.callApiId, ...params }).toString();
  return `${svc.url}?serviceKey=${key.includes("%") ? key : encodeURIComponent(key)}&${qs}`;
}

module.exports = { ENV_PATH, SERVICES, readEnv, buildUrl };
