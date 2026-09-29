// Page bodies. Each function returns { title, description, body, data, faq, crumbs }.
import { esc, isTodo } from '../lib/util.js';
import { mapSvg, fitView, toPercent, project, routeKm, areaLabels } from '../lib/geo.js';
import { icon, logoMark, carSedan, carVan } from './icons.js';
import hr from '../i18n/operator-hr.js';

const LABEL_SIDE = {
  rovinj: 'l',
  'pula-airport': 'r',
  'rijeka-airport': 'r',
  'trieste-airport': 't',
  'venice-airport': 't',
  'ljubljana-airport': 'r',
  'zagreb-airport': 't',
};

const hubKm = (cfg) => project([cfg.hub.lon, cfg.hub.lat]);
const pct = (n) => n.toFixed(2);

// ── shared blocks ──────────────────────────────────────────────────────────

function bookHref(ctx, place, dir = 'in') {
  return `${ctx.href('book')}?place=${place}&dir=${dir}`;
}
const prefill = (place, dir = 'in') => ` data-prefill='${JSON.stringify({ place, dir })}'`;

function routeCard(ctx, r) {
  const { t } = ctx;
  return `<a class="rcard" href="${ctx.href(`route:${r.id}`)}">
    <span class="rcard-top"><span class="code">${r.iata}</span>${icon('arrow', 'i rcard-go')}</span>
    <span class="rcard-name">${ctx.place(r.id)}</span>
    <span class="rcard-meta">${ctx.km(r.km)} · ${ctx.dur(r.min)}</span>
    <span class="rcard-price"><small>${t.ui.from}</small> ${ctx.price(r.price.sedan)}</span>
  </a>`;
}

function vehicleCard(ctx, v) {
  const { t } = ctx;
  const vt = t.vehicles[v.id];
  return `<article class="vcard">
    <div class="vcard-art${v.photo ? ' has-photo' : ''}">${
      v.photo
        ? `<img src="${ctx.asset(`assets/img/${v.photo}`)}" width="1200" height="750" loading="lazy" decoding="async" alt="${esc(`${vt.name}, ${ctx.T(vt.model, { model: v.model })}`)}">`
        : v.id === 'van' ? carVan : carSedan
    }</div>
    <div class="vcard-body">
      <h3>${vt.name}</h3>
      <p class="vcard-model">${ctx.T(vt.model, { model: esc(v.model) })}</p>
      <p>${vt.text}</p>
      <ul class="vcard-cap">
        <li>${icon('users')}<span>${ctx.T(t.ui.upTo, { n: v.pax })} ${t.ui.passengers}</span></li>
        <li>${icon('suitcase')}<span>${v.bags} ${t.ui.suitcases}</span></li>
      </ul>
    </div>
  </article>`;
}

function faqList(ctx, items, id = 'faq') {
  return `<div class="faq" id="${id}-list">${items
    .map(
      ([q, a], i) => `<details class="faq-item"${i === 0 ? ' open' : ''}>
      <summary><span>${q}</span>${icon('plus', 'i faq-icon')}</summary>
      <p>${a}</p>
    </details>`
    )
    .join('')}</div>`;
}

function contactButtons(ctx, { compact = false } = {}) {
  const { t, cfg } = ctx;
  return `<div class="contact-btns${compact ? ' is-compact' : ''}">
    <a class="btn btn-amber btn-lg" href="${ctx.wa(t.ui.waHello)}" target="_blank" rel="noopener">${icon('chat')}<span>${t.ui.whatsapp}</span></a>
    <a class="btn btn-ghost btn-lg" href="${ctx.tel}">${icon('phone')}<span>${t.ui.call}</span></a>
    <a class="btn btn-ghost btn-lg" href="${ctx.viber}">${icon('bubble')}<span>${t.ui.viber}</span></a>
    <a class="btn btn-ghost btn-lg" href="mailto:${cfg.contact.email}">${icon('mail')}<span>${t.ui.email}</span></a>
  </div>`;
}

function contactLines(ctx) {
  const { cfg, t } = ctx;
  return `<dl class="contact-lines">
    <div><dt>${t.ui.call}</dt><dd><span class="sel">${esc(cfg.contact.phoneDisplay)}</span><button class="copy" type="button" data-copy="${esc(cfg.contact.phoneDisplay)}" aria-label="${t.ui.copy}">${icon('copy')}</button></dd></div>
    <div><dt>${t.ui.email}</dt><dd><span class="sel">${esc(cfg.contact.email)}</span><button class="copy" type="button" data-copy="${esc(cfg.contact.email)}" aria-label="${t.ui.copy}">${icon('copy')}</button></dd></div>
    <div><dt>${t.ui.hours}</dt><dd>${ctx.T(t.ui.daily)}</dd></div>
  </dl>`;
}

function crumbs(ctx, trail) {
  return `<nav class="crumbs wrap" aria-label="Breadcrumb"><ol>${trail
    .map(([name, href], i) =>
      i === trail.length - 1 ? `<li aria-current="page">${name}</li>` : `<li><a href="${href}">${name}</a></li>`
    )
    .join('')}</ol></nav>`;
}

function placeOptions(ctx, selected) {
  const { t, airports, cities } = ctx;
  const opt = (r) =>
    `<option value="${r.id}"${r.id === selected ? ' selected' : ''}>${ctx.place(r.id)}${r.iata ? ` (${r.iata})` : ''}</option>`;
  return `<optgroup label="${t.home.quote.airports}">${airports.map(opt).join('')}</optgroup>
    <optgroup label="${t.home.quote.cities}">${cities.map(opt).join('')}</optgroup>`;
}

function stepper(id, name, label, value, min, max, t, extraCls = '') {
  return `<div class="field field-step ${extraCls}">
    <span class="label" id="${id}-l">${label}</span>
    <div class="stepper" data-stepper>
      <button type="button" class="st-btn" data-d="-1" aria-label="${t.book.minus}: ${label}">${icon('minus')}</button>
      <input type="number" id="${id}" name="${name}" value="${value}" min="${min}" max="${max}" inputmode="numeric" aria-labelledby="${id}-l">
      <button type="button" class="st-btn" data-d="1" aria-label="${t.book.plus}: ${label}">${icon('plus')}</button>
    </div>
  </div>`;
}

// Data the browser scripts need (prices, names, strings)
function clientData(ctx, extra = {}) {
  const { cfg, t, routes } = ctx;
  return {
    lang: ctx.lang,
    locale: t.locale,
    currency: cfg.currency,
    brand: cfg.brand.name,
    wa: cfg.contact.whatsapp,
    email: cfg.contact.email,
    phone: cfg.contact.phone,
    confirmMinutes: cfg.contact.confirmMinutes,
    formEndpoint: `https://formsubmit.co/ajax/${cfg.forms.target}`,
    maxPax: cfg.policies.maxPaxOnline,
    returnFactor: cfg.policies.returnFactor,
    hub: { id: 'rovinj', name: ctx.place('rovinj') },
    vehicles: cfg.vehicles.map((v) => ({ id: v.id, pax: v.pax, bags: v.bags, name: t.ui[v.id] })),
    routes: routes.map((r) => ({
      id: r.id,
      type: r.type,
      iata: r.iata || null,
      name: ctx.place(r.id),
      short: t.short[r.id] || ctx.place(r.id),
      km: r.km,
      min: r.min,
      time: ctx.dur(r.min),
      p: r.price,
      path: r.path || null,
      at: r.at,
    })),
    units: t.units,
    ...extra,
  };
}

// ── hero map ───────────────────────────────────────────────────────────────

function heroMap(ctx, active) {
  const { t, cfg, airports } = ctx;
  const hub = hubKm(cfg);
  const pts = [hub, ...airports.map((a) => project(a.at))];
  const view = fitView(pts, 4 / 3, 0.07);
  const svg = mapSvg({
    view,
    routes: airports.map((a) => ({ id: a.id, km: routeKm(a) })),
    active: active.id,
    className: 'map-poster',
  });
  const mk = (xy) => {
    const [x, y] = toPercent(xy, view);
    return `data-x="${xy[0].toFixed(2)}" data-y="${xy[1].toFixed(2)}" style="left:${pct(x)}%;top:${pct(y)}%"`;
  };
  const areas = areaLabels
    .map((a) => {
      const xy = project(a.at);
      const text = a.key === 'sea' ? t.sea : t.countries[a.key];
      return `<span class="mk-area${a.key === 'sea' ? ' is-sea' : ''}" ${mk(xy)}>${text}</span>`;
    })
    .join('');
  const markers = airports
    .map((a) => {
      const side = LABEL_SIDE[a.id] || 'r';
      return `<button type="button" class="mk mk-ap side-${side}${a.id === active.id ? ' is-active' : ''}" data-route="${a.id}" ${mk(project(a.at))} aria-label="${ctx.place(a.id)}" tabindex="-1"><i></i><b>${t.short[a.id]}</b></button>`;
    })
    .join('');
  const fallbackImg = cfg.hero.fallbackImage
    ? `<img class="map-photo" src="${ctx.asset(`assets/${cfg.hero.fallbackImage}`)}" alt="" width="1600" height="1200" loading="lazy">`
    : '';
  return `<figure class="map" id="map" data-module="${ctx.asset(ctx.assets.heroJs)}" data-view="${view.map((n) => n.toFixed(2)).join(',')}" data-active="${active.id}">
    <div class="map-stage">${svg}${fallbackImg}</div>
    <div class="map-overlay">
      ${areas}
      <span class="mk mk-hub side-l" ${mk(hub)}><i></i><b>${ctx.place('rovinj')}</b></span>
      ${markers}
    </div>
    <figcaption class="map-hint">${icon('rotate')}<span>${t.home.map.hint}</span></figcaption>
  </figure>`;
}

function ticket(ctx, r, { book = true } = {}) {
  const { t } = ctx;
  return `<div class="ticket" id="ticket" aria-live="polite">
    <div class="t-top">
      <span class="code t-code" data-t="code">${r.iata}</span>
      <span class="t-track" aria-hidden="true"><i></i></span>
      <span class="t-dest">${ctx.place('rovinj')}</span>
    </div>
    <p class="t-name" data-t="name">${ctx.place(r.id)}</p>
    <div class="t-perf" aria-hidden="true"></div>
    <dl class="t-stats">
      <div><dt>${t.ui.distance}</dt><dd data-t="km">${ctx.km(r.km)}</dd></div>
      <div><dt>${t.ui.driveTime}</dt><dd data-t="time">${ctx.dur(r.min)}</dd></div>
      <div class="t-price"><dt>${t.ui.fixedPrice}</dt><dd data-t="price">${ctx.price(r.price.sedan)}</dd></div>
    </dl>
    <p class="t-note">${t.ui.perCarOneWay} · <span data-t="van">${t.ui.van} ${ctx.price(r.price.van)}</span></p>
    ${book ? `<a class="btn btn-amber btn-block" data-t="book" href="${bookHref(ctx, r.id)}"${prefill(r.id)}>${t.home.map.book}${icon('arrow')}</a>` : ''}
  </div>`;
}

// ── pages ──────────────────────────────────────────────────────────────────

export function home(ctx) {
  const { t, cfg, airports } = ctx;
  const h = t.home;
  const def = airports.find((a) => a.id === cfg.hero.defaultRoute) || airports[0];
  const today = new Date().toISOString().slice(0, 10);

  const hero = `<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="eyebrow">${h.eyebrow}</p>
      <h1>${h.h1.replace(ctx.place('rovinj'), `<span class="h1-accent">${ctx.place('rovinj')}</span>`)}</h1>
      <p class="lead">${ctx.T(h.lead)}</p>
      <p class="anchor">${icon('plane')}<span>${h.anchor}</span><strong>${ctx.T(h.anchorPrice, { price: ctx.price(def.price.sedan) })}</strong></p>
      <div class="cta-row">
        <a class="btn btn-amber btn-lg" href="#quote">${h.ctaBook}${icon('arrow')}</a>
        <a class="btn btn-ghost btn-lg" href="${ctx.wa(t.ui.waHello)}" target="_blank" rel="noopener">${icon('chat')}${h.ctaWhatsapp}</a>
      </div>
      <ul class="trust">${h.trust.map((x) => `<li>${icon('check')}<span>${ctx.T(x)}</span></li>`).join('')}</ul>
    </div>
    <div class="hero-map">
      ${heroMap(ctx, def)}
      <div class="map-ui">
        <div class="map-pick">
        <p class="map-choose" id="map-choose">${h.map.choose}</p>
        <div class="chips" role="radiogroup" aria-labelledby="map-choose">
          ${airports
            .map(
              (a) =>
                `<button type="button" class="chip" role="radio" aria-checked="${a.id === def.id}" data-route="${a.id}"><span class="code">${a.iata}</span>${t.short[a.id]}</button>`
            )
            .join('')}
        </div>
        </div>
        ${ticket(ctx, def)}
      </div>
    </div>
  </div>
</section>`;

  const quote = `<section class="sec quote-sec" id="quote" aria-labelledby="quote-title">
  <div class="wrap">
    <div class="quote">
      <div class="quote-head">
        <h2 id="quote-title">${h.quote.title}</h2>
        <p>${h.quote.lead}</p>
      </div>
      <form class="quote-form" id="quote-form" action="${ctx.href('book')}" method="get">
        <div class="seg" role="radiogroup" aria-label="${h.quote.direction}">
          <label class="seg-opt"><input type="radio" name="dir" value="in" id="q-dir-in" checked><span>${h.quote.dirIn}</span></label>
          <label class="seg-opt"><input type="radio" name="dir" value="out" id="q-dir-out"><span>${h.quote.dirOut}</span></label>
        </div>
        <div class="field"><label for="q-place">${h.quote.place}</label>
          <select id="q-place" name="place">${placeOptions(ctx, def.id)}</select></div>
        <div class="field"><label for="q-date">${h.quote.date}</label>
          <input type="date" id="q-date" name="date" min="${today}"></div>
        ${stepper('q-pax', 'pax', h.quote.pax, 2, 1, 16, t)}
        <div class="quote-result" aria-live="polite">
          <p class="qr-car" id="q-car">${t.ui.sedan} · ${ctx.T(t.ui.upTo, { n: cfg.vehicles[0].pax })}</p>
          <p class="qr-price" id="q-price">${ctx.price(def.price.sedan)}</p>
          <p class="qr-note" id="q-note">${h.quote.oneWay}</p>
        </div>
        <button class="btn btn-amber btn-lg quote-go" type="submit">${h.quote.cta}${icon('arrow')}</button>
      </form>
      <p class="quote-foot" id="q-foot">${h.quote.note}</p>
    </div>
  </div>
</section>`;

  const routes = `<section class="sec" id="routes" aria-labelledby="routes-title">
  <div class="wrap">
    <div class="sec-head">
      <h2 id="routes-title">${h.routes.title}</h2>
      <p>${h.routes.lead}</p>
    </div>
    <div class="rgrid">${airports.map((a) => routeCard(ctx, a)).join('')}</div>
    <p class="sec-more"><a class="link-arrow" href="${ctx.href('prices')}">${h.routes.all}${icon('arrow')}</a></p>
  </div>
</section>`;

  const steps = `<section class="sec sec-alt" aria-labelledby="steps-title">
  <div class="wrap">
    <div class="sec-head"><h2 id="steps-title">${h.steps.title}</h2></div>
    <ol class="steps">${h.steps.items
      .map(([title, text], i) => `<li class="step"><span class="step-n" aria-hidden="true">${i + 1}</span><h3>${title}</h3><p>${ctx.T(text)}</p></li>`)
      .join('')}</ol>
  </div>
</section>`;

  const incIcons = ['tunnel', 'radar', 'hourglass', 'seat', 'suitcase', 'door'];
  const included = `<section class="sec" aria-labelledby="inc-title">
  <div class="wrap">
    <div class="sec-head"><h2 id="inc-title">${h.included.title}</h2><p>${h.included.lead}</p></div>
    <ul class="inc">${h.included.items
      .map(([title, text], i) => `<li>${icon(incIcons[i], 'i inc-i')}<div><h3>${title}</h3><p>${ctx.T(text)}</p></div></li>`)
      .join('')}</ul>
  </div>
</section>`;

  const fleet = `<section class="sec sec-alt" aria-labelledby="fleet-title">
  <div class="wrap">
    <div class="sec-head"><h2 id="fleet-title">${h.fleet.title}</h2><p>${ctx.T(h.fleet.lead)}</p></div>
    <div class="vgrid">${cfg.vehicles.map((v) => vehicleCard(ctx, v)).join('')}</div>
    <p class="sec-more"><a class="link-arrow" href="${ctx.href('fleet')}">${h.fleet.more}${icon('arrow')}</a></p>
  </div>
</section>`;

  const tripsList = cfg.excursions.slice(0, 3);
  const trips = `<section class="sec" aria-labelledby="trips-title">
  <div class="wrap trips-teaser">
    <div class="sec-head">
      <h2 id="trips-title">${h.trips.title}</h2>
      <p>${h.trips.lead}</p>
      <p class="trips-hourly">${icon('clock')}<span>${ctx.T(h.trips.hourly, { price: ctx.price(cfg.hourly.sedan) })}</span></p>
      <p><a class="btn btn-ghost" href="${ctx.href('excursions')}">${h.trips.more}${icon('arrow')}</a></p>
    </div>
    <ul class="trip-mini">${tripsList
      .map((x) => {
        const [name, text] = t.excursions.trips[x.id];
        return `<li><h3>${name}</h3><p>${text}</p><p class="trip-meta"><span>${ctx.T(t.excursions.duration, { hours: x.hours })}</span><strong>${t.ui.from} ${ctx.price(x.price.sedan)}</strong></p></li>`;
      })
      .join('')}</ul>
  </div>
</section>`;

  const faqItems = h.faq.items.map(([q, a]) => [q, ctx.T(a)]);
  const faq = `<section class="sec sec-alt" id="faq" aria-labelledby="faq-title">
  <div class="wrap faq-wrap">
    <div class="sec-head"><h2 id="faq-title">${h.faq.title}</h2></div>
    ${faqList(ctx, faqItems)}
  </div>
</section>`;

  const contact = `<section class="sec contact" id="contact" aria-labelledby="contact-title">
  <div class="wrap contact-grid">
    <div>
      <h2 id="contact-title">${h.contact.title}</h2>
      <p class="lead">${ctx.T(h.contact.lead)}</p>
      ${contactButtons(ctx)}
    </div>
    ${contactLines(ctx)}
  </div>
</section>`;

  const data = clientData(ctx, {
    t: {
      from: t.ui.from,
      perCarOneWay: t.ui.perCarOneWay,
      van: t.ui.van,
      sedan: t.ui.sedan,
      upTo: t.ui.upTo,
      oneWay: h.quote.oneWay,
      tooMany: ctx.T(h.quote.tooMany),
      note: h.quote.note,
    },
    links: { book: ctx.href('book') },
  });

  return {
    title: ctx.T(h.title),
    description: ctx.T(h.description),
    body: hero + quote + routes + steps + included + fleet + trips + faq + contact,
    data,
    faq: faqItems,
    bodyClass: 'page-home',
  };
}

export function routePage(ctx) {
  const { t, cfg, page, airports } = ctx;
  const r = page.route;
  const c = t.routes[r.id];
  const v = { ...ctx.routeVars(r) };
  const R = (s) => ctx.T(s, v);

  const hub = hubKm(cfg);
  const rk = routeKm(r);
  const view = fitView([hub, ...rk], 4 / 3, 0.16, 70);
  const svg = mapSvg({ view, routes: [{ id: r.id, km: rk }], active: r.id, detail: true, className: 'rmap-svg' });
  const [hx, hy] = toPercent(hub, view);
  const [ax, ay] = toPercent(project(r.at), view);

  const facts = `<dl class="facts" aria-label="${t.route.facts}">
    <div>${icon('route')}<dt>${t.ui.distance}</dt><dd>${ctx.km(r.km)}</dd></div>
    <div>${icon('clock')}<dt>${t.ui.driveTime}</dt><dd>${ctx.dur(r.min)}</dd></div>
    <div class="is-price">${icon('users')}<dt>${t.route.sedanFact}</dt><dd>${ctx.price(r.price.sedan)}</dd></div>
    <div class="is-price">${icon('users')}<dt>${t.route.vanFact}</dt><dd>${ctx.price(r.price.van)}</dd></div>
  </dl>`;

  const trail = [
    [t.nav.home, ctx.href('home')],
    [t.route.crumb, ctx.href('home', ctx.lang, 'routes')],
    [ctx.place(r.id), ctx.href(page.key)],
  ];

  const faqItems = c.faq.map(([q, a]) => [R(q), R(a)]);
  const others = airports.filter((a) => a.id !== r.id);
  const hasBorder = r.borders.length > 0;

  const body = `${crumbs(ctx, trail)}
<section class="rhero">
  <div class="wrap rhero-grid">
    <div class="rhero-copy">
      <p class="eyebrow"><span class="code">${r.iata}</span> ${icon('arrow', 'i i-inline')} ${ctx.place('rovinj')}</p>
      <h1>${R(c.h1)}</h1>
      <p class="lead">${R(c.lead)}</p>
      ${facts}
      <div class="cta-row">
        <a class="btn btn-amber btn-lg" href="${bookHref(ctx, r.id)}"${prefill(r.id)}>${t.ui.bookThis}${icon('arrow')}</a>
        <a class="btn btn-ghost btn-lg" href="${ctx.wa(`${t.ui.waHello} ${ctx.place(r.id)} → ${ctx.place('rovinj')}`)}" target="_blank" rel="noopener">${icon('chat')}${t.ui.askWhatsapp}</a>
      </div>
      <p class="small">${t.route.returnNote}</p>
    </div>
    <figure class="rmap">
      <div class="rmap-stage">
        ${svg}
        <span class="mk mk-hub side-l" style="left:${pct(hx)}%;top:${pct(hy)}%"><i></i><b>${ctx.place('rovinj')}</b></span>
        <span class="mk mk-ap is-active side-r" style="left:${pct(ax)}%;top:${pct(ay)}%"><i></i><b>${r.iata}</b></span>
      </div>
      <figcaption>${R(t.route.mapCaption)}</figcaption>
    </figure>
  </div>
</section>
<section class="sec rbody">
  <div class="wrap rcols">
    <article class="prose">
      <h2>${t.route.meetTitle}</h2>
      <p>${R(c.meet)}</p>
      <h2>${t.route.driveTitle}</h2>
      <p>${R(c.drive)}</p>
      <h2>${t.route.borderTitle}</h2>
      <p>${hasBorder ? t.route.border : t.route.noBorder}</p>
      <h2>${c.extraTitle}</h2>
      <p>${R(c.extra)}</p>
    </article>
    <aside class="side">
      <div class="panel">
        <h2 class="panel-h">${t.route.includedTitle}</h2>
        <ul class="checks">${t.route.included.map((x) => `<li>${icon('check')}<span>${ctx.T(x)}</span></li>`).join('')}</ul>
      </div>
      <div class="panel">
        <h2 class="panel-h">${t.route.tipsTitle}</h2>
        <ul class="dots">${c.tips.map((x) => `<li>${R(x)}</li>`).join('')}</ul>
      </div>
    </aside>
  </div>
</section>
<section class="sec sec-alt" aria-labelledby="rfaq-title">
  <div class="wrap faq-wrap">
    <div class="sec-head"><h2 id="rfaq-title">${t.route.faqTitle}</h2></div>
    ${faqList(ctx, faqItems, 'rfaq')}
  </div>
</section>
<section class="sec" aria-labelledby="others-title">
  <div class="wrap">
    <div class="sec-head"><h2 id="others-title">${t.route.otherTitle}</h2></div>
    <div class="rgrid">${others.map((a) => routeCard(ctx, a)).join('')}</div>
  </div>
</section>`;

  return {
    title: R(c.title),
    description: R(c.description),
    body,
    faq: faqItems,
    crumbs: trail.map(([n], i) => [n, i === 0 ? ctx.abs('home') : i === 1 ? `${ctx.abs('home')}#routes` : ctx.abs(page.key)]),
    bodyClass: 'page-route',
  };
}

export function prices(ctx) {
  const { t, routes } = ctx;
  const p = t.prices;
  const groups = [
    ['airports', routes.filter((r) => r.type === 'airport')],
    ['istria', routes.filter((r) => ['pula', 'porec', 'novigrad', 'motovun', 'umag', 'opatija'].includes(r.id))],
    ['region', routes.filter((r) => ['trieste', 'ljubljana', 'zagreb', 'venice'].includes(r.id))],
    ['far', routes.filter((r) => ['plitvice', 'zadar', 'split'].includes(r.id))],
  ].filter(([, list]) => list.length);

  const row = (r) => {
    const name = r.page
      ? `<a href="${ctx.href(`route:${r.id}`)}">${ctx.place(r.id)}</a>`
      : ctx.place(r.id);
    return `<tr>
      <th scope="row">${name}${r.iata ? ` <span class="code">${r.iata}</span>` : ''}</th>
      <td class="c-dist" data-label="${p.cols.distance}">${ctx.km(r.km)}</td>
      <td class="c-time" data-label="${p.cols.time}">${ctx.dur(r.min)}</td>
      <td class="num c-sedan" data-label="${p.cols.sedan}">${ctx.price(r.price.sedan)}</td>
      <td class="num c-van" data-label="${p.cols.van}">${ctx.price(r.price.van)}</td>
      <td class="act"><a class="btn btn-ghost btn-sm" href="${bookHref(ctx, r.id)}"${prefill(r.id)}>${p.book}</a></td>
    </tr>`;
  };

  const tables = groups
    .map(
      ([key, list]) => `<section class="ptable-sec" aria-labelledby="pt-${key}">
      <h2 id="pt-${key}">${p.groups[key]}</h2>
      <div class="table-wrap">
        <table class="ptable">
          <thead><tr>
            <th scope="col">${p.cols.place}</th><th scope="col">${p.cols.distance}</th><th scope="col">${p.cols.time}</th>
            <th scope="col" class="num">${p.cols.sedan}</th><th scope="col" class="num">${p.cols.van}</th><th scope="col"><span class="vh">${p.book}</span></th>
          </tr></thead>
          <tbody>${list.map(row).join('')}</tbody>
        </table>
      </div>
    </section>`
    )
    .join('');

  const trail = [[t.nav.home, ctx.href('home')], [t.nav.prices, ctx.href('prices')]];
  const body = `${crumbs(ctx, trail)}
<section class="phero">
  <div class="wrap"><h1>${p.h1}</h1><p class="lead">${p.lead}</p></div>
</section>
<section class="sec sec-tight">
  <div class="wrap">
    ${tables}
    <ul class="notes">${p.notes.map((n) => `<li>${icon('check')}<span>${n}</span></li>`).join('')}</ul>
    ${contactButtons(ctx, { compact: true })}
  </div>
</section>`;
  return {
    title: ctx.T(p.title),
    description: ctx.T(p.description),
    body,
    crumbs: [[t.nav.home, ctx.abs('home')], [t.nav.prices, ctx.abs('prices')]],
    bodyClass: 'page-prices',
  };
}

export function excursions(ctx) {
  const { t, cfg } = ctx;
  const e = t.excursions;
  const trail = [[t.nav.home, ctx.href('home')], [t.nav.excursions, ctx.href('excursions')]];
  const cards = cfg.excursions
    .map((x) => {
      const [name, text] = e.trips[x.id];
      return `<article class="trip">
        <div class="trip-top"><h3>${name}</h3><span class="trip-dur">${icon('clock')}${ctx.T(e.duration, { hours: x.hours })}</span></div>
        <p>${text}</p>
        <dl class="trip-prices">
          <div><dt>${t.ui.sedan}</dt><dd>${ctx.price(x.price.sedan)}</dd></div>
          <div><dt>${t.ui.van}</dt><dd>${ctx.price(x.price.van)}</dd></div>
        </dl>
        <a class="btn btn-ghost btn-block" href="${ctx.wa(ctx.T(e.askMsg, { trip: name }))}" target="_blank" rel="noopener">${icon('chat')}${e.ask}</a>
      </article>`;
    })
    .join('');
  const body = `${crumbs(ctx, trail)}
<section class="phero">
  <div class="wrap"><h1>${e.h1}</h1><p class="lead">${e.lead}</p></div>
</section>
<section class="sec sec-tight">
  <div class="wrap">
    <div class="hourly">
      <div>
        <h2>${e.hourlyTitle}</h2>
        <p>${ctx.T(e.hourlyText)}</p>
      </div>
      <dl class="hourly-prices">
        <div><dt>${t.ui.sedan}</dt><dd>${ctx.price(cfg.hourly.sedan)}<small> ${e.perHour}</small></dd></div>
        <div><dt>${t.ui.van}</dt><dd>${ctx.price(cfg.hourly.van)}<small> ${e.perHour}</small></dd></div>
      </dl>
    </div>
    <h2 class="trips-title">${e.tripsTitle}</h2>
    <div class="trips">${cards}</div>
    <p class="small trips-note">${e.note}</p>
  </div>
</section>`;
  return {
    title: ctx.T(e.title),
    description: ctx.T(e.description, { hourly: ctx.price(cfg.hourly.sedan) }),
    body,
    crumbs: [[t.nav.home, ctx.abs('home')], [t.nav.excursions, ctx.abs('excursions')]],
    bodyClass: 'page-trips',
  };
}

export function fleet(ctx) {
  const { t, cfg } = ctx;
  const f = t.fleet;
  const trail = [[t.nav.home, ctx.href('home')], [t.nav.fleet, ctx.href('fleet')]];
  const body = `${crumbs(ctx, trail)}
<section class="phero">
  <div class="wrap"><h1>${f.h1}</h1><p class="lead">${ctx.T(f.lead)}</p></div>
</section>
<section class="sec sec-tight">
  <div class="wrap">
    <div class="vgrid">${cfg.vehicles.map((v) => vehicleCard(ctx, v)).join('')}</div>
  </div>
</section>
<section class="sec sec-alt">
  <div class="wrap fleet-cols">
    <div>
      <h2>${f.ownTitle}</h2>
      <p>${f.ownText}</p>
      <h2>${f.groupsTitle}</h2>
      <p>${ctx.T(f.groupsText)}</p>
    </div>
    <div class="panel">
      <h2 class="panel-h">${f.standardsTitle}</h2>
      <ul class="checks">${f.standards.map((x) => `<li>${icon('shield')}<span>${ctx.T(x)}</span></li>`).join('')}</ul>
    </div>
  </div>
</section>
<section class="sec">
  <div class="wrap">
    <div class="sec-head"><h2>${f.seatsTitle}</h2><p>${f.seatsNote}</p></div>
    <ul class="seats-list">${f.seats.map(([n, d]) => `<li>${icon('seat')}<div><h3>${n}</h3><p>${d}</p></div></li>`).join('')}</ul>
    <p class="sec-more"><a class="btn btn-amber btn-lg" href="${ctx.href('book')}">${t.nav.book}${icon('arrow')}</a></p>
  </div>
</section>`;
  return {
    title: ctx.T(f.title),
    description: ctx.T(f.description),
    body,
    crumbs: [[t.nav.home, ctx.abs('home')], [t.nav.fleet, ctx.abs('fleet')]],
    bodyClass: 'page-fleet',
  };
}

export function book(ctx) {
  const { t, cfg, airports } = ctx;
  const b = t.book;
  const q = t.home.quote;
  const def = airports.find((a) => a.id === cfg.hero.defaultRoute) || airports[0];
  const today = new Date().toISOString().slice(0, 10);
  const trail = [[t.nav.home, ctx.href('home')], [b.h1, ctx.href('book')]];

  const form = `<form class="bform" id="booking" novalidate>
    <fieldset class="bset">
      <legend><span class="bnum">1</span>${b.s1}</legend>
      <div class="seg" role="radiogroup" aria-label="${q.direction}">
        <label class="seg-opt"><input type="radio" name="dir" value="in" id="b-dir-in" checked><span>${q.dirIn}</span></label>
        <label class="seg-opt"><input type="radio" name="dir" value="out" id="b-dir-out"><span>${q.dirOut}</span></label>
      </div>
      <div class="field"><label for="b-place">${q.place}</label>
        <select id="b-place" name="place" required>${placeOptions(ctx, def.id)}</select></div>
      <div class="field"><label for="b-address">${b.address}</label>
        <input id="b-address" name="address" autocomplete="street-address" placeholder="${b.addressHint}" required></div>
      <div class="field" id="b-addr2-field" hidden><label for="b-addr2" id="b-addr2-l">${ctx.T(b.address2, { place: ctx.place(def.id) })}</label>
        <input id="b-addr2" name="addr2" placeholder="${b.address2Hint}"></div>
      <div class="row2">
        <div class="field"><label for="b-date">${b.date}</label><input type="date" id="b-date" name="date" min="${today}" required></div>
        <div class="field"><label for="b-time">${b.time}</label><input type="time" id="b-time" name="time" required></div>
      </div>
      <p class="hint" id="b-time-hint">${b.timeHintAirport}</p>
      <div class="field" data-airport-only><label for="b-flight">${b.flight} <span class="opt">${b.optional}</span></label>
        <input id="b-flight" name="flight" autocomplete="off" autocapitalize="characters" aria-describedby="b-flight-hint">
        <p class="hint" id="b-flight-hint">${b.flightHint}</p></div>
      <label class="check"><input type="checkbox" id="b-return" name="ret"><span>${b.addReturn}</span></label>
      <div class="ret" id="b-ret" hidden>
        <div class="row2">
          <div class="field"><label for="b-rdate">${b.returnDate}</label><input type="date" id="b-rdate" name="rdate" min="${today}"></div>
          <div class="field"><label for="b-rtime">${b.returnTime}</label><input type="time" id="b-rtime" name="rtime"></div>
        </div>
        <div class="field" data-airport-only><label for="b-rflight">${b.returnFlight} <span class="opt">${b.optional}</span></label>
          <input id="b-rflight" name="rflight" autocomplete="off" autocapitalize="characters"></div>
      </div>
    </fieldset>

    <fieldset class="bset">
      <legend><span class="bnum">2</span>${b.s2}</legend>
      <div class="row2">
        ${stepper('b-adults', 'adults', b.adults, 2, 1, 16, t)}
        ${stepper('b-children', 'children', b.children, 0, 0, 8, t)}
      </div>
      <fieldset class="seats" id="b-seats">
        <legend>${icon('seat')}${b.seatsLegend}</legend>
        <div class="row3">
          ${stepper('b-infant', 'infant', b.infant, 0, 0, 4, t, 'field-sm')}
          ${stepper('b-child', 'childseat', b.child, 0, 0, 4, t, 'field-sm')}
          ${stepper('b-booster', 'booster', b.booster, 0, 0, 4, t, 'field-sm')}
        </div>
      </fieldset>
      <div class="row2">
        ${stepper('b-bags', 'bags', b.bags, 2, 0, 20, t)}
        <div class="field"><label for="b-extra">${b.extra} <span class="opt">${b.optional}</span></label>
          <input id="b-extra" name="extra" placeholder="${b.extraHint}"></div>
      </div>
    </fieldset>

    <fieldset class="bset">
      <legend><span class="bnum">3</span>${b.s3}</legend>
      <div class="field"><label for="b-name">${b.name}</label><input id="b-name" name="name" autocomplete="name" required></div>
      <div class="row2">
        <div class="field"><label for="b-phone">${b.phone}</label>
          <input id="b-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+" required aria-describedby="b-phone-hint">
          <p class="hint" id="b-phone-hint">${b.phoneHint}</p></div>
        <div class="field"><label for="b-email">${b.email} <span class="opt">${b.optional}</span></label>
          <input id="b-email" name="email" type="email" autocomplete="email" inputmode="email"></div>
      </div>
      <div class="field"><span class="label" id="b-pay-l">${b.payment}</span>
        <div class="seg seg-sm" role="radiogroup" aria-labelledby="b-pay-l">
          <label class="seg-opt"><input type="radio" name="pay" value="cash" id="b-pay-cash" checked><span>${icon('euro')}${b.cash}</span></label>
          <label class="seg-opt"><input type="radio" name="pay" value="card" id="b-pay-card"><span>${icon('card')}${b.card}</span></label>
        </div>
      </div>
      <div class="field"><label for="b-notes">${b.notes} <span class="opt">${b.optional}</span></label>
        <textarea id="b-notes" name="notes" rows="3"></textarea></div>
      <p class="small">${ctx.T(b.privacy, { link: `<a href="${ctx.href('privacy')}">${b.privacyLink}</a>` })}</p>
    </fieldset>

    <div class="bsubmit">
      <p class="form-error" id="b-error" role="alert" hidden></p>
      <button class="btn btn-amber btn-lg btn-block" type="submit">${b.submit}${icon('arrow')}</button>
    </div>
  </form>`;

  const summary = `<aside class="bsum">
    <div class="ticket ticket-sum" id="b-summary" aria-live="polite">
      <p class="t-kicker">${b.summary.title}</p>
      <div class="t-top">
        <span class="code t-code" data-s="from">${def.iata}</span>
        <span class="t-track" aria-hidden="true"><i></i></span>
        <span class="code t-code is-name" data-s="to">${ctx.place('rovinj')}</span>
      </div>
      <p class="t-name" data-s="route">${ctx.place(def.id)} → ${ctx.place('rovinj')}</p>
      <p class="t-when" data-s="when"></p>
      <div class="t-perf" aria-hidden="true"></div>
      <dl class="t-lines">
        <div><dt>${b.summary.car}</dt><dd data-s="car">${t.ui.sedan}</dd></div>
        <div><dt>${b.summary.oneWay}</dt><dd data-s="one">${ctx.price(def.price.sedan)}</dd></div>
        <div data-s="retrow" hidden><dt>${b.summary.return}</dt><dd data-s="ret"></dd></div>
        <div class="t-total"><dt>${b.summary.total}</dt><dd data-s="total">${ctx.price(def.price.sedan)}</dd></div>
      </dl>
      <p class="t-note" data-s="note">${b.summary.perCar}</p>
    </div>
    ${contactLines(ctx)}
  </aside>`;

  const review = `<section class="review" id="b-review" hidden tabindex="-1" aria-labelledby="b-review-title">
    <p class="eyebrow">${icon('check')} ${b.summary.title}</p>
    <h2 id="b-review-title">${b.review.title}</h2>
    <ol class="status" aria-label="${b.summary.title}">
      ${b.review.steps
        .map(
          (x, i) =>
            `<li class="${i === 0 ? 'is-done' : i === 1 ? 'is-current' : ''}"${i === 1 ? ' aria-current="step"' : ''}><span class="st-dot">${i === 0 ? icon('check') : i + 1}</span><span>${x}</span></li>`
        )
        .join('')}
    </ol>
    <p class="lead" id="b-review-lead">${ctx.T(b.review.lead)}</p>
    <p class="deliver" id="b-deliver" role="status" aria-live="polite" hidden></p>
    <pre class="msg" id="b-msg"></pre>
    <div class="review-actions">
      <a class="btn btn-amber btn-lg" id="b-send-wa" href="${ctx.wa(t.ui.waHello)}" target="_blank" rel="noopener">${icon('chat')}${b.review.whatsapp}</a>
      <a class="btn btn-ghost btn-lg" id="b-send-mail" href="mailto:${cfg.contact.email}">${icon('mail')}${b.review.email}</a>
      <button class="btn btn-ghost btn-lg" type="button" id="b-send-viber">${icon('bubble')}${b.review.viber}</button>
    </div>
    <p class="hint" id="b-viber-hint" hidden>${b.review.viberHint}</p>
    <p class="small">${ctx.T(b.review.stepsHint)} ${b.review.note}</p>
    ${ctx.mode === 'preview' ? `<p class="small preview-only"><a id="b-operator-test" href="#" hidden>Test (preview only): open the confirmation page you receive in the message</a></p>` : ''}
    <div class="review-foot">
      <button class="btn-link" type="button" id="b-edit">${b.review.edit}</button>
      <button class="btn-link" type="button" id="b-copy">${icon('copy')}${b.review.copy}</button>
    </div>
  </section>`;

  const body = `${crumbs(ctx, trail)}
<section class="phero phero-book">
  <div class="wrap"><h1>${b.h1}</h1><p class="lead">${ctx.T(b.lead)}</p></div>
</section>
<section class="sec sec-tight">
  <div class="wrap bgrid">
    <div class="bmain">${form}${review}</div>
    ${summary}
  </div>
  <noscript><div class="wrap"><p class="lead">${ctx.T(t.home.contact.lead)}</p>${contactButtons(ctx, { compact: true })}</div></noscript>
</section>`;

  const data = clientData(ctx, {
    links: { confirm: ctx.href('confirm') },
    t: {
      from: t.ui.from,
      upTo: t.ui.upTo,
      sedan: t.ui.sedan,
      van: t.ui.van,
      summary: b.summary,
      errors: Object.fromEntries(Object.entries(b.errors).map(([k, v]) => [k, ctx.T(v)])),
      msg: t.msg,
      cash: b.cash,
      card: b.card,
      adults: b.adults,
      children: b.children,
      address2: b.address2,
      infant: b.infant,
      child: b.child,
      booster: b.booster,
      copied: t.ui.copied,
      copy: b.review.copy,
      review: Object.fromEntries(
        ['title', 'lead', 'sending', 'sentTitle', 'sentLead', 'failTitle', 'failLead', 'stepSent', 'whatsappAlt', 'another', 'autoreply', 'edit'].map((k) => [k, ctx.T(b.review[k])])
      ),
      timeHintAirport: b.timeHintAirport,
    },
  });

  return {
    title: ctx.T(b.title),
    description: ctx.T(b.description),
    body,
    data,
    crumbs: [[t.nav.home, ctx.abs('home')], [b.h1, ctx.abs('book')]],
    bodyClass: 'page-book',
  };
}

export function legalPage(ctx, key) {
  const { t, cfg } = ctx;
  const L = t[key];
  const co = cfg.company;
  const todo = (v) => (isTodo(v) ? `<mark class="todo">${t.todo}</mark>` : esc(v));
  const vars = {
    legalName: esc(co.legalName),
    owner: esc(co.owner),
    street: esc(co.street),
    postcode: esc(co.postcode),
    city: esc(co.city),
    base: ctx.place('rovinj'),
    oib: todo(co.oib),
    registry: todo(co.registry),
    vat: todo(co.vat),
    licence: todo(co.licence),
    phone: isTodo(cfg.contact.phoneDisplay) ? `${esc(cfg.contact.phoneDisplay)} <mark class="todo">${t.todo}</mark>` : esc(cfg.contact.phoneDisplay),
    email: `<a href="mailto:${cfg.contact.email}">${esc(cfg.contact.email)}</a>${isTodo(cfg.contact.email) ? ` <mark class="todo">${t.todo}</mark>` : ''}`,
  };
  const trail = [[t.nav.home, ctx.href('home')], [L.h1, ctx.href(key)]];
  const body = `${crumbs(ctx, trail)}
<section class="phero"><div class="wrap"><h1>${L.h1}</h1></div></section>
<section class="sec sec-tight">
  <div class="wrap legal">
    ${L.sections
      .map(([h, lines]) => `<section><h2>${h}</h2>${lines.map((l) => `<p>${ctx.T(l, vars)}</p>`).join('')}</section>`)
      .join('')}
  </div>
</section>`;
  return {
    title: ctx.T(L.title),
    description: ctx.T(L.description),
    body,
    crumbs: [[t.nav.home, ctx.abs('home')], [L.h1, ctx.abs(key)]],
    bodyClass: 'page-legal',
  };
}

export function notFound(ctx) {
  const { cfg, i18n } = ctx;
  const blocks = cfg.languages
    .map((l) => {
      const n = i18n[l].notFound;
      return `<div class="nf-block" lang="${l}"><h2>${n.h1}</h2><p>${n.text}</p><a class="btn btn-ghost" href="${ctx.href('home', l)}">${n.back}${icon('arrow')}</a></div>`;
    })
    .join('');
  return `<main class="root" id="main"><div class="root-in">
    <a class="brand brand-lg" href="${ctx.href('home', cfg.defaultLanguage)}">${logoMark()}<span class="brand-name">${esc(cfg.brand.name)}</span></a>
    <p class="nf-code">404</p>
    <div class="nf-grid">${blocks}</div>
  </div></main>`;
}

// Your confirmation page (/potvrda/). Opens from the link at the end of every booking message.
export function operatorPage(ctx) {
  const { cfg, i18n, routes } = ctx;
  const H = hr;
  const guest = Object.fromEntries(
    cfg.languages.map((l) => {
      const t = i18n[l];
      return [
        l,
        {
          locale: t.locale,
          label: t.label,
          hub: t.places.rovinj,
          msg: t.msg,
          confirm: Object.fromEntries(Object.entries(t.confirm).map(([k, v]) => [k, ctx.T(v)])),
          seats: { infant: t.book.infant, child: t.book.child, booster: t.book.booster },
          pay: { cash: t.book.cash, card: t.book.card },
        },
      ];
    })
  );
  const week = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const back = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const pula = routes.find((r) => r.id === 'pula-airport') || routes[0];
  const sample = {
    v: 1, ref: 'RT-PRIMJER', l: 'de', d: 'in', p: pula.id, dt: week, tm: '14:30', f: 'EW 1234',
    a: 'Hotel in Rovinj', ad: 2, ch: 1, s: [0, 1, 0], b: 3, n: 'Max Mustermann', ph: '+49 170 0000000',
    e: 'max@example.com', pay: 'card', c: 'sedan', o: pula.price.sedan, t: pula.price.sedan * cfg.policies.returnFactor,
    r: { dt: back, tm: '10:00', f: 'EW 1235' },
  };
  const data = {
    brand: cfg.brand.name,
    domain: new URL(cfg.brand.url).host,
    currency: cfg.currency,
    returnFactor: cfg.policies.returnFactor,
    hr: H,
    guest,
    vehicles: Object.fromEntries(cfg.vehicles.map((v) => [v.id, { hr: H.vehicles[v.id], ...Object.fromEntries(cfg.languages.map((l) => [l, i18n[l].ui[v.id]])) }])),
    routes: routes.map((r) => ({
      id: r.id,
      type: r.type,
      iata: r.iata || null,
      min: r.min,
      names: { hr: H.places[r.id] || r.id, ...Object.fromEntries(cfg.languages.map((l) => [l, i18n[l].places[r.id]])) },
    })),
    sample,
  };
  const body = `<main id="main" class="op">
  <div class="wrap op-wrap">
    <header class="op-head">
      <p class="eyebrow">${esc(cfg.brand.name)}</p>
      <h1>${H.title}</h1>
      <p class="lead">${H.lead}</p>
    </header>
    <p class="op-note" id="op-demo" hidden>${icon('star')}<span>${H.demo}</span></p>
    <p class="form-error" id="op-error" hidden></p>

    <section class="ticket op-card" id="op-card" hidden aria-labelledby="op-route">
      <div class="op-top"><span class="code t-code" id="op-ref"></span><span class="pill" id="op-status">${H.pending}</span></div>
      <p class="op-route" id="op-route"></p>
      <p class="t-when" id="op-when"></p>
      <p class="op-warn" id="op-warn" hidden></p>
      <div class="t-perf" aria-hidden="true"></div>
      <dl class="op-list" id="op-list"></dl>
      <p class="op-lang">${icon('globe')}<span>${H.guestLanguage}: <strong id="op-lang"></strong>. ${H.guestLanguageNote}</span></p>
    </section>

    <section class="op-sec" id="op-accept" hidden aria-labelledby="op-accept-h">
      <h2 id="op-accept-h">${icon('check')}${H.accept.title}</h2>
      <p class="small">${H.accept.lead}</p>
      <div class="row2">
        <div class="field"><label for="op-driver">${H.accept.chauffeur}</label><input id="op-driver" autocomplete="off"></div>
        <div class="field"><label for="op-driver-phone">${H.accept.chauffeurPhone}</label><input id="op-driver-phone" type="tel" inputmode="tel" autocomplete="off"></div>
      </div>
      <div class="field"><label for="op-vehicle">${H.accept.vehicle}</label><input id="op-vehicle" placeholder="${H.accept.vehicleHint}" autocomplete="off"></div>
      <div class="field"><label for="op-note">${H.accept.note} <span class="opt">${H.accept.noteHint}</span></label><textarea id="op-note" rows="2"></textarea></div>
      <p class="op-label">${H.accept.preview}</p>
      <pre class="msg" id="op-confirm-msg"></pre>
      <div class="op-actions">
        <a class="btn btn-amber btn-lg" id="op-wa" href="#" target="_blank" rel="noopener">${icon('chat')}${H.accept.whatsapp}</a>
        <a class="btn btn-ghost btn-lg" id="op-mail" href="#">${icon('mail')}${H.accept.email}</a>
        <button class="btn btn-ghost btn-lg" type="button" id="op-copy" data-done="${H.accept.copied}">${icon('copy')}<span>${H.accept.copy}</span></button>
        <button class="btn btn-ghost btn-lg" type="button" id="op-ics">${icon('calendar')}${H.accept.calendar}</button>
      </div>
      <p class="hint" id="op-noemail" hidden>${H.accept.noEmail}</p>
    </section>

    <section class="op-sec" id="op-decline" hidden aria-labelledby="op-decline-h">
      <h2 id="op-decline-h">${icon('swap')}${H.decline.title}</h2>
      <div class="seg seg-3" role="radiogroup" aria-labelledby="op-decline-h">
        <label class="seg-opt"><input type="radio" name="why" value="full" id="op-why-full" checked><span>${H.decline.full}</span></label>
        <label class="seg-opt"><input type="radio" name="why" value="propose" id="op-why-propose"><span>${H.decline.propose}</span></label>
        <label class="seg-opt"><input type="radio" name="why" value="call" id="op-why-call"><span>${H.decline.call}</span></label>
      </div>
      <div class="field" id="op-time-field" hidden><label for="op-time">${H.decline.time}</label><input type="time" id="op-time"></div>
      <pre class="msg" id="op-decline-msg"></pre>
      <div class="op-actions op-actions-2">
        <a class="btn btn-ghost btn-lg" id="op-dwa" href="#" target="_blank" rel="noopener">${icon('chat')}${H.decline.whatsapp}</a>
        <a class="btn btn-ghost btn-lg" id="op-dmail" href="#">${icon('mail')}${H.decline.email}</a>
      </div>
    </section>

    <section class="op-sec op-contact" id="op-contact" hidden aria-labelledby="op-contact-h">
      <h2 id="op-contact-h">${icon('phone')}${H.contact.title}</h2>
      <div class="op-actions op-actions-2">
        <a class="btn btn-ghost btn-lg" id="op-call" href="#">${icon('phone')}${H.contact.call}</a>
        <a class="btn btn-ghost btn-lg" id="op-chat" href="#" target="_blank" rel="noopener">${icon('chat')}${H.contact.chat}</a>
      </div>
    </section>
  </div>
</main>`;
  return { title: `${H.title} | ${cfg.brand.name}`, body, data };
}
