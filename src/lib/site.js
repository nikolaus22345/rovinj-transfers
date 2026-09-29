// Site model: pages, links, formatting and shared values for the templates.
import { tpl, money, duration, km as fmtKm, roundTo, esc } from './util.js';

export const PAGE_KEYS = ['book', 'prices', 'excursions', 'fleet', 'legal', 'privacy', 'terms'];

// Fill missing route prices from the km formula in config.pricing
export function withPrices(cfg) {
  const p = cfg.pricing;
  return cfg.routes.map((r) => {
    const price = { ...(r.price || {}) };
    for (const v of cfg.vehicles) {
      if (price[v.id] == null) {
        const rule = p[v.id];
        price[v.id] = Math.max(rule.min, roundTo(rule.base + r.km * rule.perKm, p.round));
      }
    }
    return { ...r, price, borders: r.borders || [] };
  });
}

// Every page of the site. The default language lives at the root (/, /prices/ …),
// the other languages under their own folder (/de/, /it/ …).
export function buildPages(cfg, i18n) {
  const pages = [];
  const routes = withPrices(cfg);
  for (const lang of cfg.languages) {
    const t = i18n[lang];
    const base = lang === cfg.defaultLanguage ? '' : `${lang}/`;
    pages.push({ key: 'home', lang, path: base });
    for (const key of PAGE_KEYS) pages.push({ key, lang, path: `${base}${t.slugs[key]}/` });
    for (const r of routes.filter((x) => x.page)) {
      pages.push({ key: `route:${r.id}`, lang, path: `${base}${t.routeSlugs[r.id]}/`, route: r });
    }
  }
  // Page for you: open the link from a booking message and confirm the ride (not indexed)
  pages.push({ key: 'confirm', lang: null, path: `${cfg.operator.path}/`, internal: true });
  pages.push({ key: '404', lang: null, path: '404.html', file: true });
  return { pages, routes };
}

const depth = (path) => (path.endsWith('.html') ? path.split('/').length - 1 : path.split('/').filter(Boolean).length);

export function makeContext({ cfg, i18n, pages, routes, page, mode, assets }) {
  const lang = page.lang || cfg.defaultLanguage;
  const t = i18n[lang];
  const prefix = '../'.repeat(depth(page.path));
  const find = (key, l = lang) => pages.find((p) => p.key === key && p.lang === l) || pages.find((p) => p.key === key);

  const href = (key, l = lang, hashPart = '') => {
    const target = find(key, l);
    const h = hashPart ? `#${hashPart}` : '';
    if (mode === 'preview') {
      const rel = target.file ? target.path : `${target.path}index.html`;
      // same page + hash → just the hash
      if (target === page && h) return h;
      return prefix + rel + h;
    }
    return `/${target.path}${h}`;
  };
  const asset = (p) => (mode === 'preview' ? prefix + p : `/${p}`);
  const abs = (key, l = lang) => `${cfg.brand.url}/${find(key, l).path}`;

  const c = cfg.contact;
  const pol = cfg.policies;
  const vars = {
    brand: cfg.brand.name,
    fleet: cfg.brand.fleet,
    confirm: c.confirmMinutes,
    cancel: pol.freeCancelHours,
    waitAirport: pol.freeWaitAirportMin,
    waitOther: pol.freeWaitOtherMin,
    from: c.supportFrom,
    to: c.supportTo,
    n: pol.maxPaxOnline,
    min: cfg.hourly.minHours,
    year: new Date().getFullYear(),
    email: c.email,
    phone: c.phoneDisplay,
  };
  // German abbreviations (Std., Min.) end with a dot; at the end of a sentence it doubles as the full stop
  const T = (str, extra = {}) => tpl(str, { ...vars, ...extra }).replace(/\b(Std|Min)\.\./g, '$1.');
  const price = (n) => money(n, t.locale, cfg.currency);
  const dur = (min) => duration(min, t.units);
  const kmf = (n) => fmtKm(n, t.units);
  const place = (id) => t.places[id] || id;
  const wa = (text) => `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(text)}`;
  const tel = `tel:${c.phone}`;
  const viber = `viber://chat?number=${encodeURIComponent(c.phone)}`;
  const mailto = (subject = '', body = '') =>
    `mailto:${c.email}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;

  const airports = routes.filter((r) => r.type === 'airport');
  const cities = routes.filter((r) => r.type === 'city');
  const routeVars = (r) => ({
    sedan: price(r.price.sedan),
    van: price(r.price.van),
    km: r.km,
    time: dur(r.min),
    place: place(r.id),
  });

  return {
    cfg, t, i18n, lang, page, mode, pages, routes, airports, cities, assets,
    href, asset, abs, T, price, dur, km: kmf, place, wa, tel, viber, mailto, routeVars, vars, esc,
  };
}

export function alternates(ctx) {
  const { cfg, page } = ctx;
  if (!page.lang) return [];
  return cfg.languages.map((l) => ({ lang: l, url: ctx.abs(page.key, l), href: ctx.href(page.key, l) }));
}
