// node render.mjs            -> all frames to frames/   |   node render.mjs 1.5 9 -> stills of those seconds
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = import.meta.dirname, FPS = 60, DUR = JSON.parse(fs.readFileSync(path.join(root, 'timing.json'))).duration, N = Math.round(DUR * FPS), WORKERS = 4, OUT = process.env.OUT || path.join(root, 'frames');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
const url = `http://127.0.0.1:${srv.address().port}/`; fs.mkdirSync(OUT, { recursive: true });
const stills = process.argv.slice(2).map(Number);
const jobs = stills.length ? stills.map(t => [t, `still_${t.toFixed(2)}.jpg`]) : Array.from({ length: N }, (_, i) => [i / FPS, `f${String(i).padStart(4, '0')}.jpg`]).filter(j => !fs.existsSync(path.join(OUT, j[1])));
let next = 0; const t0 = Date.now();
await Promise.all(Array.from({ length: Math.min(WORKERS, jobs.length) }, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 900))); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(url); await p.waitForFunction('window.ready', null, { timeout: 120000 });
  while (next < jobs.length) { const [t, f] = jobs[next++]; const d = await p.evaluate(t => window.grab(t), t); fs.writeFileSync(path.join(OUT, f), Buffer.from(d.split(',')[1], 'base64')); if (next % 60 === 0) console.log(next, ((Date.now() - t0) / 1000 | 0) + 's'); }
  await b.close();
})); srv.close(); console.log('done', (Date.now() - t0) / 1000);
