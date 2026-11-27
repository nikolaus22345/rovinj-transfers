// Static site generator.
//   node build.mjs            → dist/     (production: clean URLs with trailing slashes)
//   node build.mjs --preview  → preview/  (relative links, opens from any folder or host)
import { rmSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, extname, basename } from 'node:path';
import * as esbuild from 'esbuild';
import cfg from './config.js';
import en from './src/i18n/en.js';
import de from './src/i18n/de.js';
import it from './src/i18n/it.js';
import { buildPages, makeContext } from './src/lib/site.js';
import { jsonLd, sitemap, robots, llms } from './src/lib/seo.js';
import { documentHtml, head, operatorDocument } from './src/templates/layout.js';
import * as P from './src/templates/pages.js';
import { hash } from './src/lib/util.js';
import { applyEnv } from './src/lib/env.js';

applyEnv(cfg); // SITE_URL or the Vercel production domain, see src/lib/env.js
const onVercel = !!process.env.VERCEL; // Vercel reads headers from vercel.json
const mode = process.argv.includes('--preview') ? 'preview' : 'prod';
const OUT = mode === 'preview' ? 'preview' : 'dist';
const i18n = { en, de, it };
const t0 = Date.now();

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const write = (rel, content) => {
  const file = join(OUT, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};
const hashed = (name, content) => {
  const ext = extname(name);
  return `${basename(name, ext)}.${hash(typeof content === 'string' ? content : content.toString('base64'))}${ext}`;
};

// 1. JavaScript (esbuild: bundle + minify; three.js is tree-shaken)
const assets = {};
const js = await esbuild.build({
  entryPoints: { main: 'src/js/main.js', hero3d: 'src/js/hero3d.js', operator: 'src/js/operator.js' },
  bundle: true,
  format: 'esm',
  minify: true,
  target: ['es2020'],
  legalComments: 'eof', // keeps the three.js MIT licence notice
  write: false,
  outdir: 'out',
});
for (const f of js.outputFiles) {
  const name = hashed(basename(f.path), f.text);
  write(`assets/js/${name}`, f.contents);
  assets[{ 'main.js': 'mainJs', 'hero3d.js': 'heroJs', 'operator.js': 'operatorJs' }[basename(f.path)]] = `assets/js/${name}`;
}

// 2. Fonts and static files
for (const [key, file] of [['fontDisplay', 'bricolage.woff2'], ['fontBody', 'geist.woff2']]) {
  const buf = readFileSync(`src/static/fonts/${file}`);
  const name = hashed(file, buf);
  write(`assets/fonts/${name}`, buf);
  assets[key] = `assets/fonts/${name}`;
}
for (const f of readdirSync('src/static/fonts').filter((x) => x.endsWith('.txt'))) write(`assets/fonts/${f}`, readFileSync(`src/static/fonts/${f}`));
const copyDir = (from, to) => {
  if (!existsSync(from)) return;
  for (const f of readdirSync(from, { withFileTypes: true })) {
    if (f.isDirectory()) copyDir(join(from, f.name), join(to, f.name));
    else {
      mkdirSync(join(OUT, to), { recursive: true });
      copyFileSync(join(from, f.name), join(OUT, to, f.name));
    }
  }
};
copyDir('src/static/img', 'assets/img');
copyDir('src/static/og', 'assets/og');
copyDir('src/static/root', '');

// 3. CSS (inlined per page; font URLs depend on the page depth in preview mode)
const cssMin = (await esbuild.transform(readFileSync('src/css/styles.css', 'utf8'), { loader: 'css', minify: true })).code;
const cssFor = (ctx) =>
  cssMin.replace('__FONT_DISPLAY__', ctx.asset(assets.fontDisplay)).replace('__FONT_BODY__', ctx.asset(assets.fontBody));

// 4. Pages
const { pages, routes } = buildPages(cfg, i18n);
const outFile = (p) => (p.file ? p.path : `${p.path}index.html`);
let count = 0;
for (const page of pages) {
  const ctx = makeContext({ cfg, i18n, pages, routes, page, mode, assets });
  const css = cssFor(ctx);
  let html;
  if (page.key === '404') {
    const title = ctx.T(i18n[cfg.defaultLanguage].notFound.title);
    html = `<!doctype html>\n<html lang="${cfg.defaultLanguage}">\n<head>${head(ctx, { title, description: title, css, noindex: true })}</head>\n<body class="page-404">${P.notFound(ctx)}</body>\n</html>\n`;
  } else if (page.key === 'confirm') {
    html = operatorDocument(ctx, { ...P.operatorPage(ctx), css });
  } else {
    const [kind] = page.key.split(':');
    const r =
      kind === 'route' ? P.routePage(ctx)
      : ['legal', 'privacy', 'terms'].includes(kind) ? P.legalPage(ctx, kind)
      : P[{ home: 'home', book: 'book', prices: 'prices', excursions: 'excursions', fleet: 'fleet' }[kind]](ctx);
    const ld = jsonLd(ctx, { title: r.title, description: r.description, faq: r.faq, crumbs: r.crumbs });
    // In the preview, the entry page is wrapped by the host, so it is written without <html>/<head>
    html = documentHtml(ctx, { ...r, css, jsonld: ld, fragment: mode === 'preview' && page.path === '' });
  }
  write(outFile(page), html);
  count++;
}

// 5. SEO and hosting files
const absOf = (p) => (p.path === '' ? `${cfg.brand.url}/` : `${cfg.brand.url}/${p.path}`);
const absFor = (key, lang) => absOf(pages.find((p) => p.key === key && p.lang === lang));
write('sitemap.xml', sitemap(cfg, pages, absOf));
write('robots.txt', robots(cfg));
write('llms.txt', llms(cfg, i18n, routes, absFor));
write(
  'site.webmanifest',
  JSON.stringify(
    {
      name: cfg.brand.name,
      short_name: cfg.brand.name,
      start_url: '/',
      display: 'browser',
      background_color: cfg.brand.themeColor,
      theme_color: cfg.brand.themeColor,
      icons: [
        { src: '/assets/img/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/assets/img/icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
    },
    null,
    2
  )
);
// Hosting files for Netlify / Cloudflare Pages (_headers) and Apache (.htaccess). Not needed on Vercel.
if (!onVercel) write(
  '_headers',
  `/assets/js/*\n  Cache-Control: public, max-age=31536000, immutable\n/assets/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  X-Frame-Options: SAMEORIGIN\n/potvrda/*\n  X-Robots-Tag: noindex, nofollow\n`
);
if (!onVercel) write('_redirects', `/en/* /:splat 301\n`);
if (!onVercel) write(
  '.htaccess',
  `# Apache / LiteSpeed hosting
Options -MultiViews
DirectoryIndex index.html
ErrorDocument 404 /404.html

RewriteEngine On
# Always https
RewriteCond %{HTTPS} !=on
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
# Folders always end with a slash
RewriteCond %{REQUEST_FILENAME} -d
RewriteCond %{REQUEST_URI} !/$
RewriteRule ^(.*)$ /$1/ [L,R=301]

<IfModule mod_headers.c>
  Header set X-Content-Type-Options "nosniff"
  Header set Referrer-Policy "strict-origin-when-cross-origin"
  <FilesMatch "\\.(js|woff2)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
</IfModule>
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml text/plain application/xml
</IfModule>
`
);

console.log(`✓ ${mode} build → ${OUT}/ · ${count} pages · ${Date.now() - t0} ms · ${cfg.brand.url}`);
