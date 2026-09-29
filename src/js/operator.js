// Confirmation page for the operator (/potvrda/). Reads the booking from the link,
// shows it in Croatian and writes the reply to the guest in the guest's language.
import { decodeBooking, waDigits } from './booking-code.js';

const $ = (s) => document.querySelector(s);
const D = JSON.parse($('#op-data').textContent);
const H = D.hr;
const tpl = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? m));
const route = (id) => D.routes.find((r) => r.id === id);
const moneyIn = (locale) => (n) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: D.currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(n);
const dateIn = (locale, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) => (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, opts).format(new Date(y, m - 1, d));
};
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* blocked */ } },
};

function copy(text, btn) {
  const done = () => {
    const label = btn.querySelector('span');
    const old = label.textContent;
    label.textContent = btn.dataset.done;
    setTimeout(() => (label.textContent = old), 1600);
  };
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch { /* ignore */ }
    ta.remove();
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, fallback);
  else fallback();
}

async function start() {
  const code = location.hash.slice(1);
  let b = D.sample;
  if (code) {
    try {
      b = await decodeBooking(code);
    } catch (e) {
      const box = $('#op-error');
      box.textContent = e.message === 'old-browser' ? H.oldBrowser : H.invalid;
      box.hidden = false;
      return;
    }
  } else $('#op-demo').hidden = false;
  if (!b || b.v !== 1 || !route(b.p)) {
    $('#op-error').textContent = H.invalid;
    $('#op-error').hidden = false;
    return;
  }
  render(b);
}

function render(b) {
  const r = route(b.p);
  const L = H.labels;
  const G = D.guest[b.l] || D.guest.en;
  const moneyHr = moneyIn('hr-HR');
  const dateHr = dateIn('hr-HR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const hubHr = H.places.rovinj;
  const placeHr = r.names.hr;
  const airport = r.type === 'airport';
  const fromHr = b.d === 'in' ? placeHr : hubHr;
  const toHr = b.d === 'in' ? hubHr : placeHr;
  const seats = b.s || [0, 0, 0];

  // Booking card
  $('#op-ref').textContent = b.ref;
  $('#op-route').textContent = `${fromHr} → ${toHr}`;
  $('#op-when').textContent = `${dateHr(b.dt)} · ${b.tm}`;
  $('#op-lang').textContent = G.label;
  const rows = [
    [L.flight, b.f],
    [L.address, b.a],
    [`${L.address2} (${placeHr})`, b.a2],
    [L.pax, `${b.ad + (b.ch || 0)} (${L.adults} ${b.ad}${b.ch ? `, ${L.children} ${b.ch}` : ''})`],
    [L.seats, [[seats[0], L.infant], [seats[1], L.child], [seats[2], L.booster]].filter(([n]) => n > 0).map(([n, l]) => `${n} × ${l}`).join(', ')],
    [L.bags, b.b != null ? String(b.b) : ''],
    [L.extra, b.x],
    [L.car, b.c ? D.vehicles[b.c]?.hr : L.quote],
    [L.price, b.o == null ? L.quote : b.r ? `${moneyHr(b.t)} (${moneyHr(b.o)} + ${moneyHr(b.t - b.o)})` : `${moneyHr(b.o)} ${L.oneWay}`],
    [L.return, b.r ? [dateHr(b.r.dt), b.r.tm, `${toHr} → ${fromHr}`, b.r.f && `${L.flight} ${b.r.f}`].filter(Boolean).join(' · ') : ''],
    [L.guest, b.n],
    [L.phone, b.ph],
    [L.email, b.e],
    [L.payment, b.pay === 'card' ? L.card : L.cash],
    [L.notes, b.no],
  ];
  const list = $('#op-list');
  list.textContent = '';
  for (const [k, v] of rows) {
    if (!v) continue;
    const div = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = k;
    dd.textContent = v;
    div.append(dt, dd);
    list.append(div);
  }

  // Warnings: past date or less than a day away
  const [y, m, d] = b.dt.split('-').map(Number);
  const [hh, mm] = (b.tm || '00:00').split(':').map(Number);
  const when = new Date(y, m - 1, d, hh, mm);
  const diff = when - Date.now();
  const warn = $('#op-warn');
  if (diff < 0) warn.textContent = H.pastWarning;
  else if (diff < 86400000) warn.textContent = H.soonWarning;
  warn.hidden = !(diff < 86400000);

  // Status remembered on this device
  const key = `rt-op-${b.ref}`;
  const pill = $('#op-status');
  const setStatus = (s) => {
    if (s) store.set(key, { s, at: Date.now() });
    const st = s || store.get(key)?.s;
    pill.textContent = st === 'accepted' ? H.confirmedHere : st === 'declined' ? H.declinedHere : H.pending;
    pill.className = `pill${st ? ` is-${st}` : ''}`;
  };
  setStatus();

  // Guest-language messages
  const M = G.msg;
  const C = G.confirm;
  const money = moneyIn(G.locale);
  const dateG = dateIn(G.locale);
  const hubG = G.hub;
  const placeG = r.names[b.l] || r.names.en;
  const fromG = b.d === 'in' ? placeG : hubG;
  const toG = b.d === 'in' ? hubG : placeG;
  const withCode = (name) => (airport && r.iata ? `${name} (${r.iata})` : name);
  const phoneDigits = waDigits(b.ph);

  function confirmText() {
    const extra = {
      driver: $('#op-driver').value.trim(),
      driverPhone: $('#op-driver-phone').value.trim(),
      vehicle: $('#op-vehicle').value.trim(),
      note: $('#op-note').value.trim(),
    };
    const out = [];
    const line = (k, v) => v && out.push(`${k}: ${v}`);
    out.push(C.title, '', tpl(C.hello, { name: b.n }), C.intro, '');
    line(M.ref, b.ref);
    line(M.route, `${b.d === 'in' ? withCode(fromG) : fromG} → ${b.d === 'in' ? toG : withCode(toG)}`);
    line(M.date, dateG(b.dt));
    line(M.time, b.tm);
    if (airport) line(M.flight, b.f);
    const pickup = b.d === 'in' ? (airport ? tpl(C.meetAirport, { place: placeG }) : [placeG, b.a2].filter(Boolean).join(', ')) : [hubG, b.a].filter(Boolean).join(', ');
    const dropoff = b.d === 'in' ? [hubG, b.a].filter(Boolean).join(', ') : [placeG, airport ? '' : b.a2].filter(Boolean).join(', ');
    line(M.pickup, pickup);
    line(M.dropoff, dropoff);
    line(M.pax, String(b.ad + (b.ch || 0)));
    const seatText = [[seats[0], G.seats.infant], [seats[1], G.seats.child], [seats[2], G.seats.booster]].filter(([n]) => n > 0).map(([n, l]) => `${n} × ${l}`).join('; ');
    line(M.seats, seatText);
    line(M.car, [b.c ? D.vehicles[b.c]?.[b.l] : '', extra.vehicle].filter(Boolean).join(' · '));
    line(C.chauffeur, [extra.driver, extra.driverPhone].filter(Boolean).join(', '));
    if (b.o == null) line(M.price, M.quote);
    else if (b.r) line(M.total, `${money(b.t)} (${money(b.o)} + ${money(b.t - b.o)}, ${M.fixed})`);
    else line(M.price, `${money(b.o)} (${M.fixed})`);
    if (b.r) line(M.return, [dateG(b.r.dt), b.r.tm, `${toG} → ${fromG}`, b.r.f && `${M.flight} ${b.r.f}`].filter(Boolean).join(' · '));
    out.push('');
    if (extra.note) out.push(extra.note, '');
    if (airport && b.d === 'in') out.push(C.flightNote);
    out.push(C.pay, C.cancel, C.contact, '', C.bye, D.brand);
    return out.join('\n');
  }

  function declineText() {
    const why = document.querySelector('input[name="why"]:checked').value;
    $('#op-time-field').hidden = why !== 'propose';
    const t = $('#op-time').value || '—';
    return tpl(C[why], { name: b.n, ref: b.ref, time: t });
  }

  const wa = (text) => `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`;
  const mail = (subject, text) => `mailto:${b.e}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;

  function update() {
    const ct = confirmText();
    $('#op-confirm-msg').textContent = ct;
    $('#op-wa').href = wa(ct);
    const m = $('#op-mail');
    if (b.e) m.href = mail(tpl(C.subject, { ref: b.ref }), ct);
    m.hidden = !b.e;
    $('#op-noemail').hidden = !!b.e;
    const dt = declineText();
    $('#op-decline-msg').textContent = dt;
    $('#op-dwa').href = wa(dt);
    const dm = $('#op-dmail');
    if (b.e) dm.href = mail(tpl(C.declineSubject, { ref: b.ref }), dt);
    dm.hidden = !b.e;
  }
  document.addEventListener('input', update);
  document.addEventListener('change', update);
  update();

  $('#op-wa').addEventListener('click', () => setStatus('accepted'));
  $('#op-mail').addEventListener('click', () => setStatus('accepted'));
  $('#op-dwa').addEventListener('click', () => setStatus('declined'));
  $('#op-dmail').addEventListener('click', () => setStatus('declined'));
  $('#op-copy').addEventListener('click', (e) => copy(confirmText(), e.currentTarget));
  $('#op-ics').addEventListener('click', () => downloadIcs(b, { r, fromHr, toHr, placeHr, airport }));
  $('#op-call').href = `tel:${b.ph.replace(/[^\d+]/g, '')}`;
  $('#op-chat').href = `https://wa.me/${phoneDigits}`;

  for (const id of ['#op-card', '#op-accept', '#op-decline', '#op-contact']) $(id).hidden = false;
}

// Calendar file with the ride (and the return), times in Europe/Zagreb
function downloadIcs(b, { r, fromHr, toHr, placeHr, airport }) {
  const L = H.labels;
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const fold = (line) => {
    const out = [];
    let rest = line;
    while (rest.length > 60) {
      out.push(rest.slice(0, 60));
      rest = ` ${rest.slice(60)}`;
    }
    out.push(rest);
    return out.join('\r\n');
  };
  const stamp = (date, time, plusMin = 0) => {
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm] = (time || '00:00').split(':').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d, hh, mm) + plusMin * 60000);
    const p = (n) => String(n).padStart(2, '0');
    return `${t.getUTCFullYear()}${p(t.getUTCMonth() + 1)}${p(t.getUTCDate())}T${p(t.getUTCHours())}${p(t.getUTCMinutes())}00`;
  };
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const pax = b.ad + (b.ch || 0);
  const details = [
    `${L.ref}: ${b.ref}`,
    b.f && `${L.flight}: ${b.f}`,
    `${L.guest}: ${b.n}, ${b.ph}`,
    `${L.pax}: ${pax}`,
    b.a && `${L.address}: ${b.a}`,
    b.a2 && `${L.address2} (${placeHr}): ${b.a2}`,
    b.no && `${L.notes}: ${b.no}`,
  ].filter(Boolean).join('\n');
  const event = (uid, date, time, from, to, loc, flight) => [
    'BEGIN:VEVENT',
    `UID:${uid}@${D.domain}`,
    `DTSTAMP:${now}`,
    `DTSTART;TZID=Europe/Zagreb:${stamp(date, time)}`,
    `DTEND;TZID=Europe/Zagreb:${stamp(date, time, r.min)}`,
    fold(`SUMMARY:${esc(`${b.ref} · ${from} → ${to} · ${b.n} (${pax})`)}`),
    fold(`LOCATION:${esc(loc)}`),
    fold(`DESCRIPTION:${esc(flight ? `${details}\n${L.flight}: ${flight}` : details)}`),
    'END:VEVENT',
  ].join('\r\n');
  const pickupFirst = b.d === 'in' ? (airport ? placeHr : [placeHr, b.a2].filter(Boolean).join(', ')) : `Rovinj, ${b.a || ''}`;
  const pickupBack = b.d === 'in' ? `Rovinj, ${b.a || ''}` : airport ? placeHr : [placeHr, b.a2].filter(Boolean).join(', ');
  const events = [event(`${b.ref}-1`, b.dt, b.tm, fromHr, toHr, pickupFirst, b.f)];
  if (b.r) events.push(event(`${b.ref}-2`, b.r.dt, b.r.tm, toHr, fromHr, pickupBack, b.r.f));
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${D.brand}//Transfers//HR`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    'TZID:Europe/Zagreb',
    'BEGIN:DAYLIGHT',
    'TZOFFSETFROM:+0100',
    'TZOFFSETTO:+0200',
    'TZNAME:CEST',
    'DTSTART:19700329T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0200',
    'TZOFFSETTO:+0100',
    'TZNAME:CET',
    'DTSTART:19701025T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'END:STANDARD',
    'END:VTIMEZONE',
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${b.ref}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

start();
