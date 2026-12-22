// 장면 페이지에서 배경음용 그림 신호를 뽑아 03_코드/lib/bgm_cues.json 으로 저장한다.
//
// 페이지를 헤드리스 크롬으로 1920x1080에 열고(?pause&ui=0&bgm=0), 페이지의 테스트 고리 window.__장면.probe(τ)로
// 그림 한 바퀴를 고르게 잰다. 프레임 간격보다 정확한 시각이 필요한 사건(모닥불 불똥 '탁')은 장면의 events로 따로 받는다.
// 소리는 이 신호에 맞춰 사건을 놓고(make_bgm.py), 페이지는 재생 중 소리 시각을 따라가므로
// 둘이 맞는다. 신호 파일에는 페이지의 BGM_SAMPLES·BGM_LOOPS·LOOP_SECONDS를 같이 적어, 길이가 어긋나면 make_bgm.py가 멈춘다.
//
// 필요한 것: node, playwright(크로미움). 맥에 없으면 신호 파일은 저장소에 들어 있는 것을 그대로 쓰면 된다.
// 예)  node tools/bgm/export_cues.mjs malti   /   node tools/bgm/export_cues.mjs bonfire
import { createRequire } from 'module';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// 장면마다: 폴더, 테스트 고리 이름, 잴 빈도(초당), 한 프레임에서 뽑을 값 (페이지 안에서 돈다)
const SCENES = {
  malti: {
    folder: '261214_YouTube_코딩영상_1920x1080_A02',
    hook: '__malti',
    rate: 30,
    // gustC 화면 가운데 지면 돌풍, gustMax 화면 28곳 중 가장 센 돌풍, gF 앞 숲(화면 아래·오른쪽) 돌풍,
    // cars 차마다 [화면 x/A(0 왼쪽~1 오른쪽), 화면 y(0 아래~1 위), 깊이(m), 빠르기(최고 1), 화면에 보임 0/1]
    extract: s => ({ gustC: s.gustC, gustMax: s.gustMax, gF: s.gF, cars: s.cars }),
  },
  bonfire: {
    folder: '261216_YouTube_코딩영상_1920x1080_A03',
    hook: '__bonfire',
    rate: 30,
    // L 화로·장작에 비치는 불빛 세기, flick 불빛 일렁임(0~1), breath 불 크기 숨결(0~1, 약 17초), hMax 가장 높이 솟은 불꽃 띠(불 높이 단위),
    // tall 크게 솟은 띠 수(12개 중), sparkOn 화면 안 불씨 수(48개 중)
    extract: s => ({ L: s.L, flick: s.flick, breath: s.breath, hMax: s.hMax, tall: s.tall, sparkOn: s.sparkOn }),
    // 프레임 간격(1/30초)보다 정확해야 하는 사건: 불똥 묶음이 '탁' 튀는 위상 τ와 자리 x (페이지가 규칙대로 직접 계산)
    events: H => ({ bursts: H.bursts() }),
  },
};

const name = process.argv[2];
const sc = SCENES[name];
if (!sc) { console.error(`장면 이름: ${Object.keys(SCENES).join(', ')}`); process.exit(1); }
const page_ = path.join(ROOT, sc.folder, '03_코드', 'src', 'index.html');
const out = path.join(ROOT, sc.folder, '03_코드', 'lib', 'bgm_cues.json');

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(pathToFileURL(page_).href + '?pause&ui=0&bgm=0');
await page.waitForFunction(h => window[h] && window[h].probe, sc.hook, { timeout: 30000 });
await page.waitForTimeout(500);
const res = await page.evaluate(({ hook, rate, extract, events }) => {
  const H = window[hook];
  const f = eval('(' + extract + ')');
  const K = Math.round(H.bgm.loop * rate);
  const rows = [];
  for (let i = 0; i < K; i++) rows.push(f(H.probe(i / K)));
  H.probe(0);
  const ev = events ? eval('(' + events + ')')(H) : null;
  return { bgm: H.bgm, K, rows, ev };
}, { hook: sc.hook, rate: sc.rate, extract: sc.extract.toString(), events: sc.events ? sc.events.toString() : null });
await browser.close();
if (errors.length) { console.error('페이지 오류:', errors); process.exit(1); }

// 프레임마다의 값 → 이름마다 배열로 (숫자는 소수 넷째 자리까지)
const r4 = x => Math.round(x * 1e4) / 1e4;
const fields = {};
for (const [k, v] of Object.entries(res.rows[0])) {
  if (typeof v === 'number') fields[k] = res.rows.map(row => r4(row[k]));
  else if (Array.isArray(v) && Array.isArray(v[0])) {          // 물체 여러 개 × 값 여러 개 → [물체][값][프레임]
    fields[k] = v.map((_, j) => v[j].map((__, c) => res.rows.map(row => r4(row[k][j][c]))));
  }
}
const data = {
  scene: name,
  note: '배경음용 그림 신호. tools/bgm/export_cues.mjs가 페이지에서 뽑음. 값은 그림 한 바퀴를 frames등분한 위상 i/frames마다.',
  page: path.relative(ROOT, page_),
  bgm_samples: res.bgm.samples,
  bgm_loops: res.bgm.loops,
  loop_seconds: res.bgm.loop,
  frames: res.K,
  rate_hz: sc.rate,
  fields,
};
if (res.ev) data.events = res.ev;               // 정확한 시각의 사건 목록 (위상 τ 0~1, 소수 여섯째 자리까지)
if (data.events) for (const list of Object.values(data.events)) for (const e of list) for (const k of Object.keys(e)) {
  if (typeof e[k] === 'number' && !Number.isInteger(e[k])) e[k] = Math.round(e[k] * 1e6) / 1e6;
}
fs.writeFileSync(out, JSON.stringify(data));
console.log(`${path.relative(ROOT, out)}: 그림 루프 ${res.bgm.loop.toFixed(6)}초 × ${res.bgm.loops}바퀴 = ${res.bgm.samples}샘플, ${res.K}프레임, ` +
            (data.events ? Object.entries(data.events).map(([k, v]) => `${k} ${v.length}개, `).join('') : '') +
            `${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
