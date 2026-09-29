// Quality checks for the production build (run `npm run build` first).
//   npm run qa            static checks + browser checks (if Playwright is installed)
//   npm run qa -- --fast  static checks only
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import cfg from '../config.js';
import en from '../src/i18n/en.js';
import de from '../src/i18n/de.js';
import it from '../src/i18n/it.js';
import { applyEnv } from '../src/lib/env.js';

applyEnv(cfg); // same live address as the build
const DIST = 'dist';
const i18n = { en, de, it };
const results = { pass: 0, warn: [], fail: [] };
const pass = () => results.pass++;
const warn = (m) => results.warn.push(m);
const fail = (m) => results.fail.push(m);

if (!existsSync(DIST)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = walk(DIST);
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const html = Object.fromEntries(htmlFiles.map((f) => [f, readFileSync(f, 'utf8')]));
const urlOf = (file) => '/' + file.slice(DIST.length + 1).replace(/index\.html$/, '');
const fileOf = (urlPath) => {
  const p = join(DIST, decodeURIComponent(urlPath));
  if (urlPath.endsWith('/')) return join(p, 'index.html');
  return p;
};

// 1. Languages in sync: same keys and the same {tokens} in every string
function leaves(o, p = '', m = {}) {
  if (typeof o === 'string') m[p] = (o.match(/\{[a-zA-Z]+\}/g) || []).sort().join(',');
  else if (Array.isArray(o)) { m[`${p}#len`] = String(o.length); o.forEach((v, i) => leaves(v, `${p}[${i}]`, m)); }
  else if (o && typeof o === 'object') for (const k of Object.keys(o)) leaves(o[k], `${p}.${k}`, m);
  return m;
}
const ref = leaves(en);
for (const lang of ['de', 'it']) {
  const other = leaves(i18n[lang]);
  const missing = Object.keys(ref).filter((k) => !(k in other));
  const extra = Object.keys(other).filter((k) => !(k in ref));
  const tokenDiff = Object.keys(ref).filter((k) => k in other && ref[k] !== other[k]);
  if (missing.length || extra.length || tokenDiff.length) fail(`i18n ${lang}: missing ${missing.slice(0, 5)} extra ${extra.slice(0, 5)} token/length differences ${tokenDiff.slice(0, 5)}`);
  else pass();
}

// 2. Links, assets, anchors and trailing slashes
const ids = (src) => new Set([...src.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
for (const [file, src] of Object.entries(html)) {
  const refs = [...src.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const r of refs) {
    if (/^(https?:|mailto:|tel:|viber:|data:)/.test(r)) continue;
    if (r.startsWith('#')) {
      if (r.length > 1 && !ids(src).has(r.slice(1))) fail(`${file}: anchor ${r} not found`);
      else pass();
      continue;
    }
    if (!r.startsWith('/')) { fail(`${file}: relative link ${r} (production links must be absolute)`); continue; }
    const [pathPart, hashPart] = r.split('#');
    const path = pathPart.split('?')[0];
    const isAsset = /\.[a-z0-9]+$/i.test(path);
    if (!isAsset && !path.endsWith('/')) fail(`${file}: link without trailing slash: ${r}`);
    const target = fileOf(path);
    if (!existsSync(target)) { fail(`${file}: broken link ${r}`); continue; }
    if (hashPart) {
      const tsrc = html[target] || readFileSync(target, 'utf8');
      if (!ids(tsrc).has(hashPart)) fail(`${file}: ${r} → #${hashPart} does not exist`);
    }
    pass();
  }
}

// 2b. Every {token} in the copy must be filled in
for (const [file, src] of Object.entries(html)) {
  const text = src.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  const left = text.match(/\{[a-zA-Z]+\}/g);
  if (left) fail(`${file}: unfilled placeholder ${[...new Set(left)].join(', ')}`);
  else pass();
}

// 3. SEO tags: title, description, canonical, hreflang, JSON-LD
const titles = new Map();
for (const [file, src] of Object.entries(html)) {
  const url = urlOf(file);
  if (file.endsWith('404.html') || file.includes(`/${cfg.operator.path}/`)) continue;
  const title = (src.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  const desc = (src.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  if (!title) fail(`${url}: missing <title>`);
  if (title.length > 70) warn(`${url}: title is ${title.length} characters (search results show about 60)`);
  if (desc.length < 70 || desc.length > 165) warn(`${url}: description is ${desc.length} characters`);
  if (titles.has(title)) fail(`${url}: same title as ${titles.get(title)}`);
  titles.set(title, url);
  const canonical = (src.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  if (canonical !== `${cfg.brand.url}${url}`) fail(`${url}: canonical ${canonical}`);
  const alts = [...src.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
  for (const l of [...cfg.languages, 'x-default']) if (!alts.some((a) => a[1] === l)) fail(`${url}: missing hreflang ${l}`);
  for (const [, lang, href] of alts) {
    if (lang === 'x-default') { if (!existsSync(fileOf(href.replace(cfg.brand.url, '')))) fail(`${url}: x-default target missing`); continue; }
    const p = href.replace(cfg.brand.url, '');
    if (!existsSync(fileOf(p))) fail(`${url}: hreflang target ${href} missing`);
    else if (!(html[fileOf(p)] || '').includes(`href="${cfg.brand.url}${url}"`)) fail(`${url}: hreflang not reciprocal with ${p}`);
  }
  for (const m of src.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(m[1]);
      if (!data['@graph']?.length) fail(`${url}: JSON-LD without @graph`);
    } catch (e) { fail(`${url}: invalid JSON-LD (${e.message})`); }
  }
  if (!/<h1[\s>]/.test(src)) fail(`${url}: no <h1>`);
  pass();
}

// 4. Same pages and the same structure in every language
const isPublic = (f) => !f.endsWith('404.html') && !f.includes(`/${cfg.operator.path}/`);
const langOf = (f) => (html[f].match(/<html lang="([a-z-]+)"/) || [])[1];
const byLang = Object.fromEntries(cfg.languages.map((l) => [l, htmlFiles.filter((f) => isPublic(f) && langOf(f) === l)]));
const counts = cfg.languages.map((l) => byLang[l].length);
if (new Set(counts).size !== 1) fail(`page count per language differs: ${counts}`);
else pass();
const structure = (src) => [(src.match(/<h2[\s>]/g) || []).length, (src.match(/class="faq-item"/g) || []).length, (src.match(/class="rcard"/g) || []).length].join('/');
for (const f of byLang.en) {
  const alt = (src) => [...src.matchAll(/<link rel="alternate" hreflang="(de|it)" href="([^"]+)"/g)];
  for (const [, l, href] of alt(html[f])) {
    const g = fileOf(href.replace(cfg.brand.url, ''));
    if (structure(html[f]) !== structure(html[g] || '')) fail(`structure differs between ${urlOf(f)} and ${urlOf(g)} (${structure(html[f])} vs ${structure(html[g] || '')})`);
    else pass();
  }
}

// 4b. The confirmation page is private: noindex, nofollow
const op = html[join(DIST, cfg.operator.path, 'index.html')];
if (!op || !op.includes('content="noindex, nofollow"')) fail('confirmation page must carry noindex, nofollow');
else pass();

// 5. sitemap.xml and robots.txt
const sm = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(cfg.brand.url, ''));
for (const l of locs) existsSync(fileOf(l)) ? pass() : fail(`sitemap: ${l} does not exist`);
for (const f of htmlFiles.filter(isPublic)) if (!locs.includes(urlOf(f))) fail(`sitemap: ${urlOf(f)} missing`);
if (locs.some((l) => l.includes(`/${cfg.operator.path}/`))) fail('sitemap: the confirmation page must not be listed');
const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
robots.includes(`Sitemap: ${cfg.brand.url}/sitemap.xml`) ? pass() : fail('robots.txt: sitemap line missing');

// 6. Placeholders still to fill in
const todo = [];
const scan = (o, p = '') => {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) scan(v, `${p}${k}.`);
    else if (typeof v === 'string' && (v === 'TODO' || /XXX|\.example\b/.test(v))) todo.push(`${p}${k}`);
  }
};
scan(cfg);
if (todo.length) warn(`config.js placeholders: ${todo.join(', ')}`);

// 7. Browser checks
const fast = process.argv.includes('--fast');
let playwright = null;
if (!fast) {
  const require = createRequire(import.meta.url);
  try { playwright = require('playwright'); } catch {
    try { playwright = process.env.PLAYWRIGHT_PATH && require(process.env.PLAYWRIGHT_PATH); } catch { /* not installed */ }
  }
  if (!playwright) warn('Playwright not installed, browser checks skipped (npm i -D playwright && npx playwright install chromium)');
}
if (playwright) {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };
  const server = createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    let f = fileOf(u.pathname);
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pages = htmlFiles.map(urlOf).filter((u) => !u.endsWith('404.html'));
  for (const url of pages) {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    page.on('requestfailed', (r) => errs.push(`request failed ${r.url()}`));
    await page.goto(base + url, { waitUntil: 'load' });
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const small = [];
      // buttons: at least 48 × 48 px; language links in the header: 44 × 48 px
      for (const el of document.querySelectorAll('button, .btn, .chip, .st-btn, .mbar-btn, .copy, .seg-opt, summary, .langs a')) {
        const b = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (!b.width || style.visibility === 'hidden' || el.closest('[hidden]') || el.closest('.nav')) continue;
        const minW = el.matches('.langs a') ? 44 : 48;
        if (b.width < minW - 0.5 || b.height < 47.5) small.push(`${el.className || el.tagName} ${Math.round(b.width)}×${Math.round(b.height)}`);
      }
      return { overflow: document.documentElement.scrollWidth - innerWidth, small };
    });
    if (errs.length) fail(`${url}: console/page errors: ${errs.slice(0, 3).join(' | ')}`);
    else pass();
    if (r.overflow > 0) fail(`${url}: horizontal scroll of ${r.overflow}px at 375 px`);
    else pass();
    if (r.small.length) fail(`${url}: touch targets under 48 px: ${r.small.slice(0, 4).join(', ')}`);
    else pass();
    await page.close();
  }
  // 3D map starts on the home pages
  for (const l of cfg.languages) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${base}${l === cfg.defaultLanguage ? '/' : `/${l}/`}`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#map')?.classList.contains('is-3d'), null, { timeout: 15000 }).catch(() => {});
    const is3d = await page.evaluate(() => document.querySelector('#map').className);
    if (!/is-3d/.test(is3d) || errs.length) fail(`home (${l}): 3D map did not start (${is3d}) ${errs.join(' | ')}`);
    else pass();
    await page.close();
  }
  await browser.close();
  server.close();
}

// Report
for (const w of results.warn) console.log(`WARN  ${w}`);
for (const f of results.fail) console.log(`FAIL  ${f}`);
console.log(`\n${results.pass} checks passed · ${results.warn.length} warnings · ${results.fail.length} failures`);
process.exit(results.fail.length ? 1 : 0);
