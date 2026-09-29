// ─────────────────────────────────────────────────────────────────────────────
//  config.js — the one file you edit.
//  Brand, contacts, company data, prices, routes and vehicles live here.
//  After a change run:  npm run build
//  Values marked TODO are placeholders. `npm run qa` lists every TODO left.
// ─────────────────────────────────────────────────────────────────────────────

export default {
  brand: {
    name: 'Rovinj Transfers',
    fleet: 'Mercedes-Benz', // car make named in the texts (TODO: confirm)
    // TODO: your own domain, https, no trailing slash. rovinjtransfers.com belongs to another
    // company, so it cannot be used. ".example" is a reserved placeholder that reaches no one.
    url: 'https://rovinjtransfers.example',
    themeColor: '#0F172A',
  },

  contact: {
    phoneDisplay: '+385 97 601 9558', // shown on the site
    phone: '+385976019558', // international format, used for tel: and Viber links
    whatsapp: '385976019558', // digits only, no + or spaces (wa.me format)
    email: 'rovinjtransfers.hr@gmail.com', // public address shown on the site (later: an address on your own domain)
    supportFrom: '07:00', // WhatsApp and phone support hours (local time)
    supportTo: '23:00',
    confirmMinutes: 15, // how fast you promise to confirm a request
  },

  // Booking requests are delivered to your inbox by FormSubmit (no account, no backend, works on any domain).
  // The first request after going live sends ONE activation email to `target`. Click the link in it once.
  // Optional: after activating, FormSubmit shows a random id for this address. Put it in `target`
  // instead of the email, so the address is not readable in the page source.
  forms: {
    target: 'nikolacvitanovic.hr@gmail.com', // where every request arrives (private inbox)
  },

  company: {
    legalName: 'Adsy, obrt za usluge',
    owner: 'Nikola Cvitanović',
    street: 'Ulica Isidora Kršnjavoga', // TODO: add house number
    postcode: '10000',
    city: 'Zagreb',
    country: 'Hrvatska',
    countryCode: 'HR',
    base: 'Rovinj', // operational base
    oib: 'TODO', // TODO: OIB (Croatian tax number)
    registry: 'TODO', // TODO: e.g. "Obrtni registar, MBO 12345678"
    vat: 'TODO', // TODO: VAT ID (HR + OIB) or the note that the business is not in the VAT system
    licence: 'TODO', // TODO: passenger transport licence number (or the licensed carrier)
  },

  languages: ['en', 'de', 'it'],
  // Served at the root without a prefix (/ , /prices/ …). The others get /de/, /it/.
  defaultLanguage: 'en',

  // Your confirmation page. Every booking message ends with a link to it:
  // open it, check the ride, tap "Prihvati" and the guest gets a confirmation.
  operator: {
    path: 'potvrda', // → /potvrda/ (not in the sitemap, not indexed)
    locale: 'hr-HR',
  },
  currency: 'EUR',

  policies: {
    freeCancelHours: 24,
    freeWaitAirportMin: 60, // free waiting after the actual landing time
    freeWaitOtherMin: 15, // free waiting at hotels and other addresses
    returnFactor: 2, // return trip = one-way price × returnFactor
    maxPaxOnline: 8, // above this: "contact us" (two cars or a minibus)
  },

  // photo: a file in src/static/img/ (made by `npm run images`), e.g. 'sedan.webp'.
  // Without a photo the site shows a drawn side view of the car.
  vehicles: [
    { id: 'sedan', pax: 3, bags: 3, model: 'Mercedes-Benz E-Class', photo: null }, // TODO: your real models and photos
    { id: 'van', pax: 8, bags: 8, model: 'Mercedes-Benz V-Class', photo: null },
  ],

  // Price helper for new routes without explicit prices:
  // price = max(min, base + km × perKm), rounded to `round`.
  pricing: {
    sedan: { base: 30, perKm: 1.45, min: 85 },
    van: { base: 45, perKm: 1.8, min: 115 },
    round: 5,
  },

  hourly: { sedan: 65, van: 85, minHours: 3 }, // TODO: chauffeur by the hour

  // Rovinj is the hub. Every price is Rovinj ↔ destination, per vehicle, one way.
  hub: { id: 'rovinj', lon: 13.638, lat: 45.081 },

  // type: airport | city. page: true builds a dedicated landing page (airports).
  // path: approximate road waypoints [lon, lat] from Rovinj, used by the maps.
  routes: [
    {
      id: 'pula-airport', type: 'airport', iata: 'PUY', page: true,
      km: 40, min: 40, price: { sedan: 95, van: 125 }, // TODO: your fares
      borders: [], at: [13.922, 44.894],
      path: [[13.638, 45.081], [13.7, 45.05], [13.785, 45.035], [13.84, 44.975], [13.875, 44.93], [13.922, 44.894]],
    },
    {
      id: 'rijeka-airport', type: 'airport', iata: 'RJK', page: true,
      km: 115, min: 95, price: { sedan: 220, van: 280 },
      borders: [], at: [14.57, 45.217],
      path: [[13.638, 45.081], [13.74, 45.1], [13.84, 45.115], [13.94, 45.24], [14.11, 45.35], [14.2, 45.3], [14.31, 45.35], [14.44, 45.335], [14.53, 45.275], [14.57, 45.217]],
    },
    {
      id: 'trieste-airport', type: 'airport', iata: 'TRS', page: true,
      km: 145, min: 115, price: { sedan: 260, van: 330 },
      borders: ['SI', 'IT'], at: [13.472, 45.827],
      path: [[13.638, 45.081], [13.74, 45.1], [13.84, 45.115], [13.76, 45.21], [13.72, 45.29], [13.66, 45.4], [13.68, 45.47], [13.73, 45.55], [13.8, 45.62], [13.7, 45.73], [13.6, 45.79], [13.472, 45.827]],
    },
    {
      id: 'ljubljana-airport', type: 'airport', iata: 'LJU', page: true,
      km: 205, min: 155, price: { sedan: 340, van: 420 },
      borders: ['SI'], at: [14.458, 46.224],
      path: [[13.638, 45.081], [13.74, 45.1], [13.84, 45.115], [13.76, 45.21], [13.72, 45.29], [13.66, 45.4], [13.68, 45.47], [13.73, 45.55], [13.93, 45.62], [14.21, 45.78], [14.3, 45.96], [14.5, 46.05], [14.458, 46.224]],
    },
    {
      id: 'venice-airport', type: 'airport', iata: 'VCE', page: true,
      km: 250, min: 180, price: { sedan: 450, van: 560 },
      borders: ['SI', 'IT'], at: [12.352, 45.505],
      path: [[13.638, 45.081], [13.74, 45.1], [13.84, 45.115], [13.76, 45.21], [13.72, 45.29], [13.66, 45.4], [13.68, 45.47], [13.73, 45.55], [13.8, 45.62], [13.7, 45.73], [13.47, 45.83], [13.3, 45.86], [13.0, 45.78], [12.84, 45.78], [12.57, 45.63], [12.352, 45.505]],
    },
    {
      id: 'zagreb-airport', type: 'airport', iata: 'ZAG', page: true,
      km: 260, min: 180, price: { sedan: 390, van: 480 },
      borders: [], at: [16.069, 45.743],
      path: [[13.638, 45.081], [13.74, 45.1], [13.84, 45.115], [13.94, 45.24], [14.11, 45.35], [14.2, 45.3], [14.31, 45.35], [14.44, 45.335], [14.8, 45.4], [15.08, 45.37], [15.3, 45.42], [15.55, 45.49], [15.87, 45.77], [16.069, 45.743]],
    },

    // City transfers (shown on the price list and in the calculator)
    { id: 'pula', type: 'city', km: 37, min: 35, price: { sedan: 85, van: 115 }, at: [13.85, 44.87] },
    { id: 'porec', type: 'city', km: 38, min: 40, price: { sedan: 85, van: 115 }, at: [13.594, 45.227] },
    { id: 'novigrad', type: 'city', km: 55, min: 45, price: { sedan: 110, van: 140 }, at: [13.561, 45.316] },
    { id: 'motovun', type: 'city', km: 50, min: 50, price: { sedan: 110, van: 140 }, at: [13.828, 45.337] },
    { id: 'umag', type: 'city', km: 65, min: 50, price: { sedan: 125, van: 160 }, at: [13.521, 45.434] },
    { id: 'opatija', type: 'city', km: 85, min: 65, price: { sedan: 170, van: 220 }, at: [14.305, 45.338] },
    { id: 'trieste', type: 'city', km: 100, min: 85, price: { sedan: 210, van: 270 }, borders: ['SI', 'IT'], at: [13.776, 45.65] },
    { id: 'ljubljana', type: 'city', km: 185, min: 140, price: { sedan: 320, van: 400 }, borders: ['SI'], at: [14.506, 46.056] },
    { id: 'zagreb', type: 'city', km: 250, min: 170, price: { sedan: 370, van: 460 }, at: [15.982, 45.815] },
    { id: 'venice', type: 'city', km: 260, min: 195, price: { sedan: 460, van: 570 }, borders: ['SI', 'IT'], at: [12.32, 45.438] },
    { id: 'plitvice', type: 'city', km: 270, min: 195, price: { sedan: 420, van: 520 }, at: [15.62, 44.88] },
    { id: 'zadar', type: 'city', km: 350, min: 225, price: { sedan: 540, van: 660 }, at: [15.231, 44.119] },
    { id: 'split', type: 'city', km: 470, min: 290, price: { sedan: 720, van: 880 }, at: [16.44, 43.508] },
  ],

  // Day trips from Rovinj (price per vehicle, driver waits). TODO: confirm prices.
  excursions: [
    { id: 'hill-towns', hours: 6, price: { sedan: 360, van: 450 } },
    { id: 'brijuni', hours: 5, price: { sedan: 260, van: 330 } },
    { id: 'pula-arena', hours: 4, price: { sedan: 220, van: 280 } },
    { id: 'lim-vrsar', hours: 3, price: { sedan: 180, van: 230 } },
    { id: 'istria-day', hours: 8, price: { sedan: 470, van: 590 } },
    { id: 'plitvice', hours: 12, price: { sedan: 690, van: 850 } },
  ],

  hero: {
    defaultRoute: 'pula-airport',
    // Optional cinematic photo shown instead of the map when WebGL is missing.
    // Put a 1600×1200 WebP in src/static/img/ and set e.g. 'img/rovinj-hero.webp'.
    fallbackImage: null,
  },
};
