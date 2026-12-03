// =====================================================================
// 배포용 폴더 만들기
// 앱에 필요한 파일만 _site 폴더로 복사합니다 (인증키 .env, 원본 데이터는 절대 넣지 않음).
// GitHub Actions가 이 _site 폴더를 GitHub Pages로 내보냅니다. (_site는 저장소에 올리지 않음)
//
// 실행 (assignment 폴더에서):  node tools/make-site.js
// =====================================================================
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SITE = path.join(ROOT, "_site");
const FILES = ["index.html", "data.js", "cases.js"];   // 앱에 필요한 파일만

// 매번 비우고 새로 만든다 (예전 파일이 섞여 올라가지 않도록)
fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(SITE, { recursive: true });
for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(SITE, f));

// 휴대폰이 예전 데이터를 계속 쓰지 않도록 스크립트 주소에 내용 기반 버전을 붙인다
// (내용이 같으면 버전도 같아서, 바뀌지 않은 파일은 다시 내려받지 않음)
const hash = f => require("crypto").createHash("sha1").update(fs.readFileSync(path.join(SITE, f))).digest("hex").slice(0, 8);
const indexPath = path.join(SITE, "index.html");
let html = fs.readFileSync(indexPath, "utf8");
for (const f of ["data.js", "cases.js"]) {
  if (!html.includes(`src="${f}"`)) { console.error(`✗ index.html에서 src="${f}"를 찾지 못해 버전을 붙이지 못했습니다`); process.exit(1); }
  html = html.replace(`src="${f}"`, `src="${f}?v=${hash(f)}"`);
}
fs.writeFileSync(indexPath, html);
fs.writeFileSync(path.join(SITE, ".nojekyll"), "");    // GitHub Pages가 파일을 그대로 쓰도록

// 혹시 모를 사고 방지: 인증키처럼 생긴 값, 또는 실제 인증키 값이 들어 있으면 중단 (값은 출력하지 않음)
const keyLike = /[0-9a-f]{64}/i;
const realKeys = Object.values(require("./kosha").readEnv()).filter(v => v.length >= 20);
for (const f of FILES) {
  const text = fs.readFileSync(path.join(SITE, f), "utf8");
  if (keyLike.test(text) || realKeys.some(k => text.includes(k))) { console.error(`✗ ${f}에 인증키처럼 보이는 값이 있습니다`); process.exit(1); }
}

console.log(`✓ _site 폴더 준비 완료: ${FILES.join(", ")}`);
