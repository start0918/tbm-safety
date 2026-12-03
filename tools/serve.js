// =====================================================================
// 미리보기용 간단 서버 — 항상 최신 파일을 보여주도록 캐시를 끈다
// 실행 (assignment 폴더에서):  node tools/serve.js   → http://localhost:5173
// =====================================================================
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), port = 5173;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };
// 인증키·원본 파일은 내보내지 않음 (Windows는 파일 이름의 대소문자를 구분하지 않으므로 i)
const blocked = /(^|[\\/])(\.env|tools[\\/]raw)/i;

http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.split("?")[0]); }
  catch { res.writeHead(400); return res.end(); }        // 잘못된 주소로 서버가 꺼지지 않게
  if (p === "/") p = "/index.html";
  const f = path.join(root, path.normalize(p));
  if (!f.startsWith(root) || blocked.test(path.relative(root, f))) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(d);
  });
}).listen(port, "127.0.0.1", () =>   // 이 PC에서만 접속 가능 (같은 와이파이의 다른 기기는 불가)
 console.log(`http://localhost:${port}`));
