// 작품 페이지 한 장 캡처 (그림만 화면, 1920x1080, 기기 배율 1)
// 사용: node tools/thumb/capture.cjs <페이지.html> "<쿼리>" <출력.png> [기다릴 ms]
//   예: node tools/thumb/capture.cjs 261214_.../03_코드/src/index.html "ui=0&pause&bgm=0&t=0.2708" out.png 4000
// 페이지가 있는 폴더를 잠깐 로컬 서버로 열고(모듈·소리 파일 경로 때문), Playwright Chromium으로 찍는다.
// WebGL은 GPU가 없으면 SwiftShader로 그린다. pixelcore 작품은 cap=1(0.4초 시계)을 같이 주면 캡처가 막히지 않는다.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const [page, query = '', out, waitArg] = process.argv.slice(2);
if (!page || !out) { console.error('사용: node capture.cjs <페이지.html> "<쿼리>" <출력.png> [기다릴 ms]'); process.exit(2); }
const root = path.dirname(path.resolve(page)), name = path.basename(page);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.png': 'image/png', '.css': 'text/css' };

const srv = http.createServer((q, r) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!p.startsWith(root)) { r.writeHead(403); r.end(); return; }
  fs.readFile(p, (e, d) => {
    if (e) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(d);
  });
});

srv.listen(0, async () => {
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => console.error('페이지 오류:', e.message));
    await pg.goto(`http://127.0.0.1:${port}/${encodeURIComponent(name)}?${query}`, { waitUntil: 'load', timeout: 120000 });
    await pg.waitForTimeout(Number(waitArg) || 4000);
    await pg.screenshot({ path: out, timeout: 180000 });
    console.log('저장:', out);
  } finally {
    await b.close(); srv.close();
  }
});
