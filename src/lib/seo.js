// Structured data (JSON-LD), sitemap, robots.txt and llms.txt
import { json, isTodo } from './util.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function businessNode(ctx) {
  const { cfg, t, airports } = ctx;
  const url = cfg.brand.url;
  const c = cfg.contact;
  const node = {
    '@type': 'LocalBusiness',
    '@id': `${url}/#business`,
    name: cfg.brand.name,
    legalName: cfg.company.legalName,
    url: ctx.abs('home'),
    logo: `${url}/assets/img/logo-512.png`,
    image: `${url}/assets/og/og-${ctx.lang}.png`,
    description: ctx.T(t.home.description),
    email: c.email,
    priceRange: '€€',
    currenciesAccepted: cfg.currency,
    paymentAccepted: 'Cash, Credit Card',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Rovinj',
      postalCode: '52210',
      addressRegion: 'Istria',
      addressCountry: 'HR',
    },
    geo: { '@type': 'GeoCoordinates', latitude: cfg.hub.lat, longitude: cfg.hub.lon },
    areaServed: [
      { '@type': 'AdministrativeArea', name: 'Istria' },
      ...airports.map((a) => ({ '@type': 'Airport', name: ctx.place(a.id), iataCode: a.iata })),
    ],
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: DAYS,
      opens: c.supportFrom,
      closes: c.supportTo,
    },
    knowsLanguage: cfg.languages,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: t.nav.routes,
      itemListElement: airports.map((a) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'TaxiService',
          name: `${ctx.place(a.id)} – ${ctx.place('rovinj')}`,
          serviceType: 'Airport transfer',
        },
        price: String(a.price.sedan),
        priceCurrency: cfg.currency,
        url: ctx.abs(`route:${a.id}`),
      })),
    },
  };
  if (!isTodo(c.phone)) node.telephone = c.phone;
  return node;
}

function breadcrumbs(ctx, trail) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })),
  };
}

function faqNode(items) {
  return {
    '@type': 'FAQPage',
    mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}

export function jsonLd(ctx, { title, description, faq, crumbs }) {
  const { cfg, page, t } = ctx;
  const url = cfg.brand.url;
  const graph = [];
  const pageUrl = ctx.abs(page.key);

  if (page.key === 'home') {
    graph.push({
      '@type': 'WebSite',
      '@id': `${url}/#website`,
      url: `${url}/`,
      name: cfg.brand.name,
      inLanguage: cfg.languages,
      publisher: { '@id': `${url}/#business` },
    });
    graph.push(businessNode(ctx));
  }

  graph.push({
    '@type': 'WebPage',
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: title,
    description,
    inLanguage: t.locale,
    isPartOf: { '@id': `${url}/#website` },
    about: { '@id': `${url}/#business` },
  });

  if (page.route) {
    const r = page.route;
    graph.push({
      '@type': 'Service',
      '@id': `${pageUrl}#service`,
      name: ctx.T(t.routes[r.id].h1),
      serviceType: 'Airport transfer',
      provider: { '@id': `${url}/#business` },
      areaServed: [
        { '@type': 'Airport', name: ctx.place(r.id), iataCode: r.iata },
        { '@type': 'City', name: ctx.place('rovinj') },
      ],
      offers: cfg.vehicles.map((v) => ({
        '@type': 'Offer',
        name: `${t.ui[v.id]} (1–${v.pax})`,
        price: String(r.price[v.id]),
        priceCurrency: cfg.currency,
        url: pageUrl,
      })),
    });
  }

  if (crumbs && crumbs.length > 1) graph.push(breadcrumbs(ctx, crumbs));
  if (faq && faq.length) graph.push(faqNode(faq));

  return `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': graph })}</script>`;
}

export function sitemap(cfg, pages, abs) {
  const today = new Date().toISOString().slice(0, 10);
  const langPages = pages.filter((p) => p.lang);
  const groups = new Map();
  for (const p of langPages) {
    if (!groups.has(p.key)) groups.set(p.key, []);
    groups.get(p.key).push(p);
  }
  const rows = [];
  for (const p of langPages) {
    const alts = groups
      .get(p.key)
      .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.lang}" href="${abs(a)}"/>`)
      .join('\n');
    const xdHref = abs(groups.get(p.key).find((a) => a.lang === cfg.defaultLanguage));
    const xd = `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${xdHref}"/>`;
    const prio = p.key === 'home' ? '1.0' : p.key.startsWith('route:') || p.key === 'book' ? '0.9' : ['legal', 'privacy', 'terms'].includes(p.key) ? '0.3' : '0.7';
    rows.push(`  <url>\n    <loc>${abs(p)}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${prio}</priority>\n${alts}${xd}\n  </url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join('\n')}\n</urlset>\n`;
}

export function robots(cfg) {
  const bots = [
    'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',
    'ClaudeBot', 'Claude-SearchBot', 'Claude-User',
    'PerplexityBot', 'Perplexity-User',
    'Google-Extended', 'Applebot-Extended', 'CCBot', 'Bingbot',
  ];
  return [
    `# ${cfg.brand.name}`,
    '# Search engines and AI assistants are welcome to read and cite this site.',
    '',
    'User-agent: *',
    'Allow: /',
    '',
    ...bots.flatMap((b) => [`User-agent: ${b}`, 'Allow: /', '']),
    `Sitemap: ${cfg.brand.url}/sitemap.xml`,
    `# Plain-text summary for language models: ${cfg.brand.url}/llms.txt`,
    '',
  ].join('\n');
}

export function llms(cfg, i18n, routes, absFor) {
  const t = i18n.en;
  const c = cfg.contact;
  const eur = (n) => `EUR ${n}`;
  const lines = [
    `# ${cfg.brand.name}`,
    '',
    `> Private transfers from and to Rovinj, Istria (Croatia). Fixed prices per car, tolls and vignettes included. Languages: English, German, Italian.`,
    '',
    '## Contact',
    `- Phone and WhatsApp: ${c.phoneDisplay}`,
    `- Email: ${c.email}`,
    `- Support: daily ${c.supportFrom}–${c.supportTo} (Europe/Zagreb)`,
    `- Operator: ${cfg.company.legalName}, owner ${cfg.company.owner}, ${cfg.company.city}, Croatia. Operational base: Rovinj.`,
    '',
    '## Policies',
    `- Price is per car, one way. Return trip = 2 × one-way price.`,
    `- Free waiting: ${cfg.policies.freeWaitAirportMin} min after landing at airports, ${cfg.policies.freeWaitOtherMin} min at other addresses.`,
    `- Free cancellation up to ${cfg.policies.freeCancelHours} hours before pickup.`,
    '- Child seats free on request. Payment to the driver by card or cash.',
    `- Vehicles: sedan (1–${cfg.vehicles[0].pax} passengers), van (up to ${cfg.vehicles[1].pax} passengers).`,
    '',
    '## Airport transfers (Rovinj ↔ airport, per car, one way)',
    ...routes
      .filter((r) => r.type === 'airport')
      .map((r) => `- [${t.places[r.id]} (${r.iata})](${absFor(`route:${r.id}`, 'en')}): ${r.km} km, about ${r.min} min. Sedan ${eur(r.price.sedan)}, van ${eur(r.price.van)}.`),
    '',
    '## Town and city transfers from Rovinj',
    ...routes
      .filter((r) => r.type === 'city')
      .map((r) => `- ${t.places[r.id]}: ${r.km} km, about ${r.min} min. Sedan ${eur(r.price.sedan)}, van ${eur(r.price.van)}.`),
    '',
    '## Pages',
    ...cfg.languages.flatMap((l) => [
      `- ${i18n[l].label}: [${i18n[l].nav.home}](${absFor('home', l)}) · [${i18n[l].nav.prices}](${absFor('prices', l)}) · [${i18n[l].nav.book}](${absFor('book', l)})`,
    ]),
    '',
  ];
  return lines.join('\n');
}
