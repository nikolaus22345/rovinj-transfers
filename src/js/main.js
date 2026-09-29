// Site script: menu, hero map controller, price calculator and booking composer.
// No framework. The 3D map module loads later, only when the browser can run it.
import { encodeBooking } from './booking-code.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const dataEl = $('#app-data');
const D = dataEl ? JSON.parse(dataEl.textContent) : null;
const T = D?.t || {};

const store = {
  get(area, k) {
    try { return JSON.parse(window[area].getItem(k)); } catch { return null; }
  },
  set(area, k, v) {
    try { window[area].setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ }
  },
};
const tpl = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? m));
const money = (n) =>
  new Intl.NumberFormat(D.locale, { style: 'currency', currency: D.currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(n);
const routeById = (id) => D.routes.find((r) => r.id === id) || D.routes[0];
const vehicleFor = (pax, bags = 0) => D.vehicles.find((v) => pax <= v.pax && bags <= v.bags) || null;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── header menu ────────────────────────────────────────────────────────────
(function menu() {
  const hdr = $('.hdr');
  const btn = $('.menu-btn');
  if (!hdr || !btn) return;
  const set = (open) => {
    hdr.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    $('.vh', btn).textContent = open ? btn.dataset.close : btn.dataset.open;
  };
  btn.addEventListener('click', () => set(!hdr.classList.contains('is-open')));
  $$('.nav a').forEach((a) => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && set(false));
})();

// ── small behaviours ───────────────────────────────────────────────────────
const langPop = $('.lang-pop');
if (langPop) {
  document.addEventListener('click', (e) => { if (langPop.open && !langPop.contains(e.target)) langPop.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') langPop.open = false; });
}
document.addEventListener('click', (e) => {
  const pre = e.target.closest('[data-prefill]');
  if (pre) store.set('sessionStorage', 'rt-prefill', JSON.parse(pre.dataset.prefill));

  const copy = e.target.closest('[data-copy]');
  if (copy) copyText(copy.dataset.copy, copy);
});

function copyText(text, btn) {
  const done = () => {
    if (!btn) return;
    btn.classList.add('is-done');
    setTimeout(() => btn.classList.remove('is-done'), 1600);
  };
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch { /* ignore */ }
    ta.remove();
  };
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).then(done, fallback);
  fallback();
  return Promise.resolve();
}

// Steppers (− value +)
$$('[data-stepper]').forEach((st) => {
  const input = $('input', st);
  const [minus, plus] = $$('.st-btn', st);
  const min = +input.min;
  const max = +input.max;
  const sync = () => {
    minus.disabled = +input.value <= min;
    plus.disabled = +input.value >= max;
  };
  st.addEventListener('click', (e) => {
    const b = e.target.closest('.st-btn');
    if (!b) return;
    const v = Math.min(max, Math.max(min, (+input.value || 0) + +b.dataset.d));
    input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    sync();
  });
  input.addEventListener('change', () => {
    input.value = Math.min(max, Math.max(min, Math.round(+input.value || min)));
    sync();
  });
  sync();
});

// ── hero map + ticket ──────────────────────────────────────────────────────
const mapApi = { listeners: [] };
(function heroMap() {
  const map = $('#map');
  if (!map || !D) return;
  const chips = $$('.chip[data-route]');
  const markers = $$('.mk-ap[data-route]');
  const ticket = $('#ticket');
  let active = map.dataset.active;
  let scene = null;

  const setText = (k, v) => {
    const el = $(`[data-t="${k}"]`, ticket);
    if (el) el.textContent = v;
  };
  function countTo(el, to) {
    const from = +(el.dataset.v || to);
    el.dataset.v = to;
    if (reduced || from === to) return (el.textContent = money(to));
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 450);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = money(Math.round(from + (to - from) * e));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function updateTicket(r) {
    setText('code', r.iata || r.short);
    setText('name', r.name);
    setText('km', `${r.km} ${D.units.km}`);
    setText('time', r.time);
    setText('van', `${T.van} ${money(r.p.van)}`);
    countTo($('[data-t="price"]', ticket), r.p.sedan);
    const book = $('[data-t="book"]', ticket);
    if (book) {
      book.href = `${D.links.book}?place=${r.id}&dir=in`;
      book.dataset.prefill = JSON.stringify({ place: r.id, dir: 'in' });
    }
  }
  function select(id, focus) {
    if (!id) return;
    active = id;
    chips.forEach((c) => {
      const on = c.dataset.route === id;
      c.setAttribute('aria-checked', String(on));
      c.tabIndex = on ? 0 : -1;
      if (on && focus) c.focus();
    });
    markers.forEach((m) => m.classList.toggle('is-active', m.dataset.route === id));
    $$('.map-poster .m-route').forEach((p) => p.classList.toggle('is-active', p.dataset.route === id));
    updateTicket(routeById(id));
    scene?.setActive(id);
    mapApi.listeners.forEach((f) => f(id));
  }
  chips.forEach((c, i) => {
    c.tabIndex = c.getAttribute('aria-checked') === 'true' ? 0 : -1;
    c.addEventListener('click', () => select(c.dataset.route));
    c.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      select(chips[(i + d + chips.length) % chips.length].dataset.route, true);
    });
  });
  markers.forEach((m) => m.addEventListener('click', () => select(m.dataset.route)));
  $('[data-t="price"]', ticket).dataset.v = routeById(active).p.sedan;

  // Load the 3D scene when the browser is idle. The SVG map stays as the fallback.
  const url = map.dataset.module;
  const conn = navigator.connection;
  const saveData = conn && (conn.saveData || /(^|-)2g/.test(conn.effectiveType || ''));
  const hasGL = (() => {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch { return false; }
  })();
  if (!url || saveData || !hasGL) {
    map.classList.add('no-webgl');
    if ($('.map-photo', map)) map.classList.add('has-photo');
    return;
  }
  const start = () =>
    import(new URL(url, document.baseURI).href)
      .then((mod) => {
        scene = mod.init(map, D, { active: () => active, reduced, onPick: (id) => select(id) });
      })
      .catch((err) => {
        map.classList.add('no-webgl');
        console.warn('3D map unavailable', err);
      });
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 250));
  const go = () => idle(start, { timeout: 1500 });
  if (document.readyState === 'complete') go();
  else addEventListener('load', go, { once: true });
})();

// ── quick price calculator (home) ──────────────────────────────────────────
(function quote() {
  const form = $('#quote-form');
  if (!form || !D) return;
  const place = $('#q-place');
  const pax = $('#q-pax');
  const date = $('#q-date');
  const res = $('.quote-result', form);
  function update() {
    const r = routeById(place.value);
    const n = Math.max(1, +pax.value || 1);
    const v = vehicleFor(n);
    if (!v) {
      $('#q-car').textContent = '';
      $('#q-price').textContent = T.tooMany;
      $('#q-note').textContent = '';
      res.classList.add('is-quote');
      return;
    }
    res.classList.remove('is-quote');
    $('#q-car').textContent = `${v.name} · ${tpl(T.upTo, { n: v.pax })}`;
    $('#q-price').textContent = money(r.p[v.id]);
    $('#q-note').textContent = T.oneWay;
  }
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  mapApi.listeners.push((id) => {
    place.value = id;
    update();
  });
  form.addEventListener('submit', () => {
    store.set('sessionStorage', 'rt-prefill', {
      place: place.value,
      dir: form.dir.value,
      date: date.value,
      pax: +pax.value,
    });
  });
  update();
})();

// ── booking form (book page) ───────────────────────────────────────────────
(function booking() {
  const form = $('#booking');
  if (!form || !D) return;
  const el = (id) => $(`#b-${id}`);
  const S = (k) => $(`[data-s="${k}"]`);
  const today = new Date();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayIso = iso(today);

  // Prefill from the link (query string) or from the step before (session storage)
  const q = new URLSearchParams(location.search);
  const pre = store.get('sessionStorage', 'rt-prefill') || {};
  const val = (k) => q.get(k) || pre[k];
  if (val('place') && D.routes.some((r) => r.id === val('place'))) el('place').value = val('place');
  if (val('dir') === 'out') el('dir-out').checked = true;
  if (val('date') && val('date') >= todayIso) el('date').value = val('date');
  if (val('pax')) el('adults').value = Math.min(16, Math.max(1, +val('pax')));
  $$('[data-stepper] input', form).forEach((i) => i.dispatchEvent(new Event('change')));

  const fmtDate = (s) => {
    if (!s) return '';
    const [y, m, d] = s.split('-').map(Number);
    return new Intl.DateTimeFormat(D.locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(y, m - 1, d));
  };
  const n = (id) => Math.max(0, +el(id).value || 0);

  function state() {
    const r = routeById(el('place').value);
    const dir = form.dir.value;
    const adults = Math.max(1, n('adults'));
    const children = n('children');
    const pax = adults + children;
    const bags = n('bags');
    const v = vehicleFor(pax, bags) || (pax <= D.maxPax ? D.vehicles[D.vehicles.length - 1] : null);
    const one = v ? r.p[v.id] : null;
    const ret = el('return').checked;
    const from = dir === 'in' ? r.name : D.hub.name;
    const to = dir === 'in' ? D.hub.name : r.name;
    return { r, dir, adults, children, pax, bags, v, one, ret, total: one == null ? null : one * (ret ? D.returnFactor : 1), from, to };
  }

  function render() {
    const s = state();
    const isAirport = s.r.type === 'airport';
    $$('[data-airport-only]', form).forEach((x) => (x.hidden = !isAirport));
    // towns: ask for the address on the other end too
    el('addr2-field').hidden = isAirport;
    el('addr2-l').textContent = tpl(T.address2, { place: s.r.name });
    el('time-hint').hidden = !(isAirport && s.dir === 'in');
    el('ret').hidden = !s.ret;
    el('seats').hidden = s.children === 0;

    const code = s.r.iata || s.r.short;
    const put = (k, text, isName) => {
      S(k).textContent = text;
      S(k).classList.toggle('is-name', isName);
    };
    put('from', s.dir === 'in' ? code : D.hub.name, s.dir === 'in' ? !s.r.iata : true);
    put('to', s.dir === 'in' ? D.hub.name : code, s.dir === 'in' ? true : !s.r.iata);
    S('route').textContent = `${s.from} → ${s.to}`;
    const when = [fmtDate(el('date').value), el('time').value].filter(Boolean).join(' · ');
    S('when').textContent = when;
    S('car').textContent = s.v ? `${s.v.name} · ${tpl(T.upTo, { n: s.v.pax })}` : '—';
    if (s.one == null) {
      S('one').textContent = '—';
      S('total').textContent = '—';
      S('note').textContent = T.summary.contact;
      S('retrow').hidden = true;
    } else {
      S('one').textContent = money(s.one);
      S('retrow').hidden = !s.ret;
      S('ret').textContent = money(s.one * (D.returnFactor - 1));
      S('total').textContent = money(s.total);
      S('note').textContent = T.summary.perCar;
    }
  }
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  render();

  // Validation
  function setErr(input, msg) {
    const field = input.closest('.field') || input.parentElement;
    let p = $('.field-err', field);
    input.classList.toggle('is-invalid', !!msg);
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) {
      if (!p) {
        p = document.createElement('p');
        p.className = 'field-err';
        p.id = `${input.id}-err`;
        field.appendChild(p);
      }
      p.textContent = msg;
      input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), p.id].filter(Boolean).join(' '));
    } else if (p) p.remove();
  }
  function validate() {
    const E = T.errors;
    const errs = [];
    const need = (id, msg = E.required) => {
      const i = el(id);
      const bad = !String(i.value).trim();
      setErr(i, bad ? msg : '');
      if (bad) errs.push(i);
      return !bad;
    };
    need('address');
    if (need('date')) {
      const bad = el('date').value < todayIso;
      setErr(el('date'), bad ? E.date : '');
      if (bad) errs.push(el('date'));
    }
    need('time');
    if (el('return').checked) {
      if (need('rdate')) {
        const bad = el('rdate').value < el('date').value || (el('rdate').value === el('date').value && el('rtime').value && el('rtime').value <= el('time').value);
        setErr(el('rdate'), bad ? E.returnDate : '');
        if (bad) errs.push(el('rdate'));
      }
      need('rtime');
    }
    need('name');
    if (need('phone')) {
      const p = el('phone').value.replace(/[\s()./-]/g, '');
      const bad = !/^(\+|00)[1-9]\d{6,14}$/.test(p);
      setErr(el('phone'), bad ? E.phone : '');
      if (bad) errs.push(el('phone'));
    }
    const mail = el('email').value.trim();
    const badMail = mail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail);
    setErr(el('email'), badMail ? E.email : '');
    if (badMail) errs.push(el('email'));
    return errs;
  }

  function reference(dateIso) {
    const initials = (D.brand.match(/\b\p{L}/gu) || ['R']).join('').toUpperCase().slice(0, 3);
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `${initials}-${(dateIso || todayIso).slice(2).replace(/-/g, '')}-${rand}`;
  }

  async function compose() {
    const s = state();
    const M = T.msg;
    const ref = reference(el('date').value);
    const v = (id) => el(id).value.trim();
    const isAirport = s.r.type === 'airport';
    // The booking travels inside the confirmation link, so you can accept it without a server
    const booking = {
      v: 1, ref, l: D.lang, d: s.dir, p: s.r.id, dt: v('date'), tm: v('time'),
      f: isAirport ? v('flight').toUpperCase() : '', a: v('address'), a2: isAirport ? '' : v('addr2'),
      ad: s.adults, ch: s.children, s: s.children ? [n('infant'), n('child'), n('booster')] : [0, 0, 0],
      b: s.bags, x: v('extra'), n: v('name'), ph: v('phone'), e: v('email'),
      pay: form.pay.value, no: v('notes'), c: s.v ? s.v.id : null, o: s.one, t: s.total,
      r: s.ret ? { dt: v('rdate'), tm: v('rtime'), f: isAirport ? v('rflight').toUpperCase() : '' } : null,
    };
    for (const k of Object.keys(booking)) if (booking[k] === '') delete booking[k];
    const link = `${new URL(D.links.confirm, location.href).href}#${await encodeBooking(booking)}`;
    const L = [];
    const line = (k, v) => v !== '' && v != null && L.push(`${k}: ${v}`);
    L.push(M.hello, '');
    line(M.ref, ref);
    line(M.route, `${s.dir === 'in' ? `${s.r.name}${s.r.iata ? ` (${s.r.iata})` : ''}` : D.hub.name} → ${s.dir === 'in' ? D.hub.name : `${s.r.name}${s.r.iata ? ` (${s.r.iata})` : ''}`}`);
    line(M.date, fmtDate(el('date').value));
    line(M.time, el('time').value);
    if (s.r.type === 'airport') line(M.flight, el('flight').value.trim().toUpperCase());
    line(M.address, el('address').value.trim());
    if (!isAirport) line(tpl(M.address2, { place: s.r.name }), el('addr2').value.trim());
    line(M.pax, `${s.pax} (${T.adults} ${s.adults}${s.children ? `, ${T.children} ${s.children}` : ''})`);
    if (s.children) {
      const seats = [['infant', T.infant], ['child', T.child], ['booster', T.booster]]
        .filter(([id]) => n(id) > 0)
        .map(([id, label]) => `${n(id)} × ${label}`)
        .join('; ');
      line(M.seats, seats || '—');
    }
    line(M.bags, String(s.bags));
    line(M.extra, el('extra').value.trim());
    line(M.car, s.v ? s.v.name : '—');
    if (s.one == null) line(M.price, M.quote);
    else if (s.ret) line(M.total, `${money(s.total)} (${money(s.one)} + ${money(s.one * (D.returnFactor - 1))}, ${M.fixed})`);
    else line(M.price, `${money(s.one)} (${M.fixed})`);
    if (s.ret) {
      const back = `${s.to} → ${s.from}`;
      const bits = [fmtDate(el('rdate').value), el('rtime').value, back];
      const rf = s.r.type === 'airport' ? el('rflight').value.trim().toUpperCase() : '';
      if (rf) bits.push(`${M.flight} ${rf}`);
      line(M.return, bits.filter(Boolean).join(' · '));
    }
    L.push('');
    line(M.name, el('name').value.trim());
    line(M.phone, el('phone').value.trim());
    line(M.email, el('email').value.trim());
    line(M.payment, form.pay.value === 'card' ? T.card : T.cash);
    line(M.notes, el('notes').value.trim());
    L.push('', tpl(M.confirmLink, { brand: D.brand }), link);
    return { text: L.join('\n'), ref, subject: tpl(M.subject, { ref }), link, booking, route: `${s.from} → ${s.to}`, total: s.total == null ? M.quote : money(s.total) };
  }

  const review = el('review');
  const R = T.review || {};
  const steps = $$('.status li', review);
  const doneDot = steps[0] ? $('.st-dot', steps[0]).innerHTML : '✓';
  const orig = {
    title: $('#b-review-title').textContent,
    lead: el('review-lead').textContent,
    wa: el('send-wa').lastChild.textContent,
    edit: el('edit').textContent,
    step2: steps[1] ? steps[1].lastElementChild.textContent : '',
    step2dot: steps[1] ? $('.st-dot', steps[1]).innerHTML : '',
  };
  let current = null;
  let sent = false;

  // Shows the request as ready (default), sent, or "send it yourself" (delivery failed)
  function showDelivery(state) {
    const isSent = state === 'sent';
    sent = isSent;
    $('#b-review-title').textContent = { sent: R.sentTitle, failed: R.failTitle }[state] || orig.title;
    el('review-lead').textContent =
      state === 'sent' ? tpl(R.sentLead, { ref: current.ref }) : state === 'failed' ? R.failLead : orig.lead;
    el('deliver').hidden = state !== 'sending';
    el('deliver').textContent = state === 'sending' ? R.sending : '';
    el('msg').hidden = isSent;
    el('send-mail').hidden = isSent;
    el('send-viber').hidden = isSent;
    el('copy').hidden = isSent;
    el('viber-hint').hidden = true;
    el('send-wa').lastChild.textContent = isSent ? R.whatsappAlt : orig.wa;
    el('send-wa').href = `https://wa.me/${D.wa}?text=${encodeURIComponent(isSent ? tpl(T.msg.followup, { ref: current.ref }) : current.text)}`;
    el('edit').textContent = isSent ? R.another : orig.edit;
    if (steps.length > 2) {
      steps[1].classList.toggle('is-done', isSent);
      steps[1].classList.toggle('is-current', !isSent);
      steps[2].classList.toggle('is-current', isSent);
      if (isSent) steps[2].setAttribute('aria-current', 'step');
      else steps[2].removeAttribute('aria-current');
      if (isSent) steps[1].removeAttribute('aria-current');
      else steps[1].setAttribute('aria-current', 'step');
      $('.st-dot', steps[1]).innerHTML = isSent ? doneDot : orig.step2dot;
      steps[1].lastElementChild.textContent = isSent ? R.stepSent : orig.step2;
    }
  }

  // Sends the request to our inbox (FormSubmit). Returns true only when the service accepts it.
  async function deliver(c) {
    const b = c.booking;
    const payload = {
      _subject: `${c.subject} · ${b.n}`,
      _template: 'table',
      _captcha: 'false',
      _honey: '',
      Reference: c.ref,
      Guest: b.n,
      Phone: b.ph,
      Route: c.route,
      Date: `${b.dt} ${b.tm}`,
      Price: c.total,
      'Guest language': D.lang.toUpperCase(),
      'Confirm the ride (open this link)': c.link,
      Message: c.text,
    };
    if (b.e) {
      payload.email = b.e; // FormSubmit uses this as reply-to and sends the receipt to it
      payload._autoresponse = tpl(R.autoreply, { name: b.n, ref: c.ref });
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(D.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      return res.ok && (data.success === true || data.success === 'true');
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  let busy = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const errs = validate();
    const box = el('error');
    if (errs.length) {
      box.textContent = T.errors.check;
      box.hidden = false;
      errs[0].focus();
      return;
    }
    box.hidden = true;
    busy = true;
    current = await compose();
    el('msg').textContent = current.text;
    const test = el('operator-test');
    if (test) {
      test.href = current.link;
      test.hidden = false;
    }
    el('send-mail').href = `mailto:${D.email}?subject=${encodeURIComponent(current.subject)}&body=${encodeURIComponent(current.text)}`;
    showDelivery('sending');
    el('send-wa').href = `https://wa.me/${D.wa}?text=${encodeURIComponent(current.text)}`;
    form.hidden = true;
    review.hidden = false;
    review.focus({ preventScroll: true });
    review.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    try { sessionStorage.removeItem('rt-prefill'); } catch { /* ignore */ }
    const ok = await deliver(current);
    showDelivery(ok ? 'sent' : 'failed');
    // the page got shorter (message hidden), so keep the result in view
    if (review.getBoundingClientRect().top < 0) review.scrollIntoView({ behavior: 'auto', block: 'start' });
    busy = false;
  });
  el('edit').addEventListener('click', () => {
    review.hidden = true;
    form.hidden = false;
    el('viber-hint').hidden = true;
    if (sent) {
      // a new request after a sent one: start with an empty form
      form.reset();
      $$('[data-stepper] input', form).forEach((i) => i.dispatchEvent(new Event('change')));
      render();
    }
    form.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });
  el('copy').addEventListener('click', (e) => current && copyText(current.text, e.currentTarget));
  el('send-viber').addEventListener('click', () => {
    if (!current) return;
    copyText(current.text).then(() => {
      el('viber-hint').hidden = false;
      location.href = `viber://chat?number=${encodeURIComponent(D.phone)}`;
    });
  });
})();
