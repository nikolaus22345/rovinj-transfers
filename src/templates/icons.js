// Inline SVG icons (24×24, stroke = currentColor). Generic shapes only.
const P = {
  plane: '<path fill="currentColor" stroke="none" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  route: '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.8"/>',
  euro: '<path d="M17.5 6.8A6.5 6.5 0 1 0 17.5 17.2"/><path d="M4.5 10.5h9M4.5 13.5h9"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  phone: '<path d="M6.6 3.5h2.6l1.4 4-2 1.3a11 11 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A17 17 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/>',
  chat: '<path d="M4.3 19.7l1.3-3.9A8 8 0 1 1 8.3 18.5z"/><circle cx="8.5" cy="12" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/><circle cx="15.5" cy="12" r=".9" fill="currentColor"/>',
  bubble: '<path d="M7 4h10a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4h-5l-4 3v-3H7a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7.5l8 5.5 8-5.5"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.4"/><path d="M15.6 14.3A4.5 4.5 0 0 1 20.5 19"/>',
  suitcase: '<rect x="4" y="7" width="16" height="13" rx="2.5"/><path d="M9 7V5.2a1.2 1.2 0 0 1 1.2-1.2h3.6A1.2 1.2 0 0 1 15 5.2V7M9 11v5M15 11v5"/>',
  seat: '<path d="M8 3.5v8.5a3 3 0 0 0 3 3h6"/><path d="M8 11.5h6.5l2 8"/><path d="M11 19.5h7"/><circle cx="12.5" cy="6.5" r="1.8"/>',
  shield: '<path d="M12 3l7 3v5.5c0 4.5-3 7.5-7 9.5-4-2-7-5-7-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  swap: '<path d="M7 8h12l-3.5-3.5M17 16H5l3.5 3.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M5 15V6.2A2.2 2.2 0 0 1 7.2 4H15"/>',
  rotate: '<path d="M4.5 12a7.5 7.5 0 0 1 13.2-4.9M19.5 12a7.5 7.5 0 0 1-13.2 4.9"/><path d="M18 3.5V7.5h-4M6 20.5v-4h4"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.2"/>',
  card: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10.5h18M7 15h3"/>',
  tunnel: '<path d="M3.5 20C3.5 11.5 7.3 5 12 5s8.5 6.5 8.5 15"/><path d="M12 10v2M12 15v2M12 19.5v.5"/>',
  door: '<path d="M6.5 20.5V4.5h11v16M4 20.5h16"/><circle cx="14.5" cy="12.5" r=".9" fill="currentColor"/>',
  hourglass: '<path d="M7 3.5h10M7 20.5h10M8 3.5c0 5 8 5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5-8 8.5s8 3.5 8 8.5"/>',
  radar: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l5-5"/>',
  star: '<path d="M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.7 5.4 3.7 8.5s-1.2 5.9-3.7 8.5c-2.5-2.6-3.7-5.4-3.7-8.5S9.5 6.1 12 3.5z"/>',
};

export function icon(name, cls = 'i') {
  return `<svg class="${cls}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || ''}</svg>`;
}

// Brand mark: a route from a filled dot (start) to a ring (destination), gold on a dark tile
export const logoMark = (cls = 'logo-mark') =>
  `<svg class="${cls}" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false"><rect x="1.25" y="1.25" width="29.5" height="29.5" rx="9" fill="#0F172A" stroke="#D4B06A" stroke-width="1.5"/><path d="M9.5 22.5c0-5.5 3.2-6.5 6.5-6.5s6.5-1 6.5-6.5" fill="none" stroke="#D4B06A" stroke-width="2.2" stroke-linecap="round"/><circle cx="9.5" cy="22.5" r="2.9" fill="#D4B06A"/><circle cx="22.5" cy="9.5" r="2.6" fill="#0F172A" stroke="#E8CD97" stroke-width="1.8"/></svg>`;

// Vehicle side profiles (generic shapes, no brand details)
export const carSedan = `<svg class="car" viewBox="0 0 320 120" aria-hidden="true" focusable="false"><path class="car-shadow" d="M40 104h250"/><path class="car-body" d="M18 88V73q2-9 14-11l64-6q22-22 60-25h48q28 2 48 22l36 6q14 3 15 15v14q0 4-5 4h-26a22 22 0 0 0-44 0H104a22 22 0 0 0-44 0H22q-4 0-4-4z"/><path class="car-glass" d="M108 56q18-17 48-19h22v19zM186 37h18q22 2 38 19h-56z"/><path class="car-line" d="M32 70h258"/><circle class="car-wheel" cx="82" cy="92" r="17"/><circle class="car-wheel" cx="250" cy="92" r="17"/><circle class="car-hub" cx="82" cy="92" r="6"/><circle class="car-hub" cx="250" cy="92" r="6"/><path class="car-lamp" d="M292 66h8"/></svg>`;

export const carVan = `<svg class="car" viewBox="0 0 320 120" aria-hidden="true" focusable="false"><path class="car-shadow" d="M36 106h256"/><path class="car-body" d="M16 90V40q0-14 14-16l184-4q22 0 42 20l34 22q14 4 15 16v12q0 4-5 4h-26a22 22 0 0 0-44 0H104a22 22 0 0 0-44 0H20q-4 0-4-4z"/><path class="car-glass" d="M28 34h62v22H28zM98 34h66v22H98zM172 32h42q18 0 34 18l6 6h-82z"/><path class="car-line" d="M28 68h274"/><path class="car-line" d="M168 34v52"/><circle class="car-wheel" cx="82" cy="94" r="17"/><circle class="car-wheel" cx="252" cy="94" r="17"/><circle class="car-hub" cx="82" cy="94" r="6"/><circle class="car-hub" cx="252" cy="94" r="6"/><path class="car-lamp" d="M294 70h8"/></svg>`;
