// Document shell: <head>, header, footer and the mobile action bar.
import { esc, json } from '../lib/util.js';
import { alternates } from '../lib/site.js';
import { icon, logoMark } from './icons.js';

export function head(ctx, { title, description, noindex = false, ogImage, css, jsonld = '' }) {
  const { cfg, t, page } = ctx;
  const alts = alternates(ctx);
  const indexable = !!page.lang && !noindex;
  const canonical = page.lang ? ctx.abs(page.key) : null;
  const og = ogImage || `${cfg.brand.url}/assets/og/og-${ctx.lang}.png`;
  // Language versions of this page; x-default is the default language version
  const hreflang = page.lang
    ? alts
        .map((a) => `<link rel="alternate" hreflang="${a.lang}" href="${a.url}">`)
        .concat(`<link rel="alternate" hreflang="x-default" href="${ctx.abs(page.key, cfg.defaultLanguage)}">`)
        .join('')
    : '';
  const ogAlt = cfg.languages
    .filter((l) => l !== ctx.lang)
    .map((l) => `<meta property="og:locale:alternate" content="${ctx.i18n?.[l]?.ogLocale || ''}">`)
    .join('');
  return [
    `<meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`,
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    indexable ? `<meta name="robots" content="index, follow, max-image-preview:large">` : `<meta name="robots" content="noindex, nofollow">`,
    canonical ? `<link rel="canonical" href="${canonical}">` : '',
    hreflang,
    `<meta name="theme-color" content="${cfg.brand.themeColor}">`,
    `<meta name="format-detection" content="telephone=no">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${esc(cfg.brand.name)}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    canonical ? `<meta property="og:url" content="${canonical}">` : '',
    `<meta property="og:image" content="${og}">`,
    `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`,
    `<meta property="og:locale" content="${t.ogLocale}">`,
    ogAlt,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<link rel="icon" href="${ctx.asset('favicon.svg')}" type="image/svg+xml">`,
    `<link rel="icon" href="${ctx.asset('favicon-32.png')}" sizes="32x32" type="image/png">`,
    `<link rel="apple-touch-icon" href="${ctx.asset('apple-touch-icon.png')}">`,
    `<link rel="manifest" href="${ctx.asset('site.webmanifest')}">`,
    `<link rel="preload" href="${ctx.asset(ctx.assets.fontDisplay)}" as="font" type="font/woff2" crossorigin>`,
    `<link rel="preload" href="${ctx.asset(ctx.assets.fontBody)}" as="font" type="font/woff2" crossorigin>`,
    `<style>${css}</style>`,
    jsonld,
  ].join('');
}

export function header(ctx) {
  const { t, cfg } = ctx;
  const alts = alternates(ctx);
  const links = [
    [ctx.href('home', ctx.lang, 'routes'), t.nav.routes],
    [ctx.href('prices'), t.nav.prices],
    [ctx.href('excursions'), t.nav.excursions],
    [ctx.href('fleet'), t.nav.fleet],
    [ctx.href('home', ctx.lang, 'contact'), t.nav.contact],
  ];
  const current = (href) => (href === ctx.href(ctx.page.key) ? ' aria-current="page"' : '');
  return `<a class="skip" href="#main">${t.nav.skip}</a>
<header class="hdr" id="top">
  <div class="wrap hdr-in">
    <a class="brand" href="${ctx.href('home')}">${logoMark()}<span class="brand-name">${esc(cfg.brand.name)}</span></a>
    <nav class="nav" id="site-nav" aria-label="${t.nav.menu}">
      <ul class="nav-list">
        ${links.map(([h, l]) => `<li><a href="${h}"${current(h)}>${l}</a></li>`).join('')}
      </ul>
      <a class="btn btn-amber nav-book" href="${ctx.href('book')}">${t.nav.book}</a>
    </nav>
    <div class="hdr-tools">
      <ul class="langs" aria-label="${t.nav.language}">
        ${alts
          .map(
            (a) =>
              `<li><a href="${a.href}" hreflang="${a.lang}" lang="${a.lang}" data-lang="${a.lang}"${a.lang === ctx.lang ? ' aria-current="true"' : ''} title="${ctx.i18n[a.lang].label}">${a.lang.toUpperCase()}</a></li>`
          )
          .join('')}
      </ul>
      <details class="lang-pop">
        <summary aria-label="${t.nav.language}: ${t.label}"><span>${ctx.lang.toUpperCase()}</span>${icon('chevron', 'i lang-chev')}</summary>
        <ul>${alts
          .map((a) => `<li><a href="${a.href}" hreflang="${a.lang}" lang="${a.lang}" data-lang="${a.lang}"${a.lang === ctx.lang ? ' aria-current="true"' : ''}><span class="code">${a.lang.toUpperCase()}</span>${ctx.i18n[a.lang].label}</a></li>`)
          .join('')}</ul>
      </details>
      <a class="btn btn-amber hdr-book" href="${ctx.href('book')}">${t.nav.book}</a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav" data-open="${t.nav.menu}" data-close="${t.nav.close}">
        ${icon('menu', 'i i-menu')}${icon('close', 'i i-close')}<span class="vh">${t.nav.menu}</span>
      </button>
    </div>
  </div>
</header>`;
}

export function footer(ctx) {
  const { t, cfg, airports } = ctx;
  const co = cfg.company;
  const alts = alternates(ctx);
  return `<footer class="ftr">
  <div class="wrap ftr-grid">
    <div class="ftr-brand">
      <a class="brand" href="${ctx.href('home')}">${logoMark()}<span class="brand-name">${esc(cfg.brand.name)}</span></a>
      <p>${ctx.T(t.footer.about)}</p>
      <p class="ftr-contact">
        <a href="${ctx.tel}">${icon('phone')}<span>${esc(cfg.contact.phoneDisplay)}</span></a>
        <a href="mailto:${cfg.contact.email}">${icon('mail')}<span>${esc(cfg.contact.email)}</span></a>
      </p>
      <p class="ftr-small">${ctx.T(t.footer.operator, { legalName: co.legalName, owner: co.owner, city: co.city })}</p>
    </div>
    <nav aria-label="${t.footer.routes}">
      <h2 class="ftr-h">${t.footer.routes}</h2>
      <ul>${airports.map((a) => `<li><a href="${ctx.href(`route:${a.id}`)}">${ctx.place(a.id)}</a></li>`).join('')}</ul>
    </nav>
    <nav aria-label="${t.footer.service}">
      <h2 class="ftr-h">${t.footer.service}</h2>
      <ul>
        <li><a href="${ctx.href('prices')}">${t.nav.prices}</a></li>
        <li><a href="${ctx.href('excursions')}">${t.nav.excursions}</a></li>
        <li><a href="${ctx.href('fleet')}">${t.nav.fleet}</a></li>
        <li><a href="${ctx.href('book')}">${t.nav.book}</a></li>
      </ul>
    </nav>
    <nav aria-label="${t.footer.legal}">
      <h2 class="ftr-h">${t.footer.legal}</h2>
      <ul>
        <li><a href="${ctx.href('legal')}">${ctx.i18n[ctx.lang].legal.h1}</a></li>
        <li><a href="${ctx.href('privacy')}">${ctx.i18n[ctx.lang].privacy.h1}</a></li>
        <li><a href="${ctx.href('terms')}">${ctx.i18n[ctx.lang].terms.h1}</a></li>
      </ul>
      <ul class="ftr-langs" aria-label="${t.nav.language}">
        ${alts.map((a) => `<li><a href="${a.href}" hreflang="${a.lang}" lang="${a.lang}" data-lang="${a.lang}"${a.lang === ctx.lang ? ' aria-current="true"' : ''}>${ctx.i18n[a.lang].label}</a></li>`).join('')}
      </ul>
    </nav>
  </div>
  <div class="wrap ftr-bottom"><p>${ctx.T(t.footer.rights)}</p></div>
</footer>`;
}

export function mobileBar(ctx) {
  const { t } = ctx;
  return `<nav class="mbar" aria-label="${t.nav.contact}">
  <a class="mbar-btn mbar-call" href="${ctx.tel}">${icon('phone')}<span>${t.ui.callNow}</span></a>
  <a class="mbar-btn mbar-wa" href="${ctx.wa(t.ui.waHello)}" target="_blank" rel="noopener">${icon('chat')}<span>${t.ui.bookWhatsapp}</span></a>
</nav>`;
}

export function documentHtml(ctx, opts) {
  const { body, data, bodyClass = '' } = opts;
  const dataTag = data ? `<script type="application/json" id="app-data">${json(data)}</script>` : '';
  const inner = `${header(ctx)}
<main id="main">
${body}
</main>
${footer(ctx)}
${mobileBar(ctx)}
${dataTag}
<script type="module" src="${ctx.asset(ctx.assets.mainJs)}"></script>`;
  if (opts.fragment) {
    // Preview host: it wraps this page in its own <html>, <head> and <body>
    return `<title>${esc(opts.title)}</title><style>${opts.css}</style><script>document.documentElement.lang='${ctx.lang}'</script>
<link rel="preload" href="${ctx.asset(ctx.assets.fontDisplay)}" as="font" type="font/woff2" crossorigin>
${inner}
`;
  }
  return `<!doctype html>
<html lang="${ctx.lang}" dir="ltr">
<head>${head(ctx, opts)}</head>
<body class="${bodyClass}">
${inner}
</body>
</html>
`;
}

// Your confirmation page: its own small shell, never indexed
export function operatorDocument(ctx, { title, body, data, css }) {
  const { cfg } = ctx;
  return `<!doctype html>
<html lang="hr" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="${cfg.brand.themeColor}">
<link rel="icon" href="${ctx.asset('favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${ctx.asset('apple-touch-icon.png')}">
<style>${css}</style>
</head>
<body class="page-op">
<header class="hdr">
  <div class="wrap hdr-in">
    <a class="brand" href="${ctx.href('home', cfg.defaultLanguage)}">${logoMark()}<span class="brand-name">${esc(cfg.brand.name)}</span></a>
    <span class="op-badge">${icon('shield')}Za prijevoznika</span>
  </div>
</header>
${body}
<script type="application/json" id="op-data">${json(data)}</script>
<script type="module" src="${ctx.asset(ctx.assets.operatorJs)}"></script>
</body>
</html>
`;
}
