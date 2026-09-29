// Social preview images (1200×630) for each language → src/static/og/og-<lang>.png
// Re-run after changing the brand name or prices:
//   npm i -D playwright && npx playwright install chromium && node scripts/og.mjs
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import cfg from '../config.js';
import en from '../src/i18n/en.js';
import de from '../src/i18n/de.js';
import it from '../src/i18n/it.js';
import { withPrices } from '../src/lib/site.js';
import { mapSvg, fitView, project, routeKm } from '../src/lib/geo.js';
import { tpl, money } from '../src/lib/util.js';
import { logoMark } from '../src/templates/icons.js';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(process.env.PLAYWRIGHT_PATH); }

const i18n = { en, de, it };
const routes = withPrices(cfg);
const airports = routes.filter((r) => r.type === 'airport');
const def = airports.find((a) => a.id === cfg.hero.defaultRoute) || airports[0];
const font = (f) => pathToFileURL(resolve('src/static/fonts', f)).href;

const hub = project([cfg.hub.lon, cfg.hub.lat]);
const view = fitView([hub, ...airports.map((a) => project(a.at))], 1, 0.06);
const svg = mapSvg({ view, routes: airports.map((a) => ({ id: a.id, km: routeKm(a) })), active: def.id, className: 'm' });
const pct = ([x, y]) => [((x - view[0]) / (view[2] - view[0])) * 100, ((view[3] - y) / (view[3] - view[1])) * 100];

const html = (lang) => {
  const t = i18n[lang];
  const [hx, hy] = pct(hub);
  const dots = airports
    .map((a) => {
      const [x, y] = pct(project(a.at));
      return `<i class="dot${a.id === def.id ? ' on' : ''}" style="left:${x}%;top:${y}%"></i>`;
    })
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:B;src:url(${font('bricolage.woff2')});font-weight:560 800}
@font-face{font-family:G;src:url(${font('geist.woff2')});font-weight:300 700}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;background:radial-gradient(40% 50% at 12% 10%,rgba(212,176,106,.10),transparent 70%),#0d1527;color:#f8fafc;font-family:G}
.l{position:absolute;left:72px;top:64px;width:600px}
.brand{display:flex;align-items:center;gap:14px;font:640 30px B;letter-spacing:-.02em}
.brand svg{width:48px;height:48px}
h1{font:620 62px/1.04 B;letter-spacing:-.03em;margin-top:56px}
.anchor{display:inline-flex;gap:14px;margin-top:34px;padding:2px 0 2px 18px;border-left:1px solid rgba(212,176,106,.7);font-size:24px;color:#cbd5e1}
.anchor b{color:#e8cd97;font-weight:600}
.r{position:absolute;right:0;top:0;width:560px;height:630px;-webkit-mask-image:radial-gradient(closest-side,#000 62%,transparent 100%)}
.m{position:absolute;inset:35px 0 35px 0;width:560px;height:560px}
.m-land{fill:#22314f}.m-dot{fill:rgba(148,163,184,.3)}.m-coast{fill:none;stroke:rgba(148,163,184,.5);stroke-width:1}.m-border{fill:none;stroke:rgba(148,163,184,.3);stroke-dasharray:3 4}
.m-route{fill:none;stroke:rgba(148,163,184,.55);stroke-width:1.6;stroke-dasharray:2 4}.m-route.is-active{stroke:#d4b06a;stroke-width:4;stroke-dasharray:none}
.pins{position:absolute;inset:35px 0 35px 0;width:560px;height:560px}
.dot{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;border:2px solid #cbd5e1;background:#0f172a}
.dot.on{background:#d4b06a;border-color:#e8cd97;box-shadow:0 0 0 6px rgba(212,176,106,.25)}
.hub{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:#d4b06a;border:3px solid #fff;box-shadow:0 0 0 10px rgba(212,176,106,.2)}
</style></head><body>
<div class="l"><div class="brand">${logoMark()}${cfg.brand.name}</div><h1>${t.home.h1}</h1>
<p class="anchor"><span>${t.home.anchor}</span><b>${tpl(t.home.anchorPrice, { price: money(def.price.sedan, t.locale) })}</b></p></div>
<div class="r">${svg}<div class="pins">${dots}<i class="hub" style="left:${hx}%;top:${hy}%"></i></div></div>
</body></html>`;
};

mkdirSync('src/static/og', { recursive: true });
const browser = await playwright.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const tmp = resolve('src/static/og/.og-tmp.html');
for (const lang of cfg.languages) {
  writeFileSync(tmp, html(lang));
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `src/static/og/og-${lang}.png` });
  console.log(`og-${lang}.png`);
}
await browser.close();
rmSync(tmp, { force: true });
