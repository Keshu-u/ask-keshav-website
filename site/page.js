// The booking page. The words are in index.html; this file runs the thread and the steps after "Book my call".
import { OPEN, INSTAGRAM } from './config.js';
import { Thread, coil, ring } from './thread.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const at = e => { e = typeof e == 'string' ? $(e) : e; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height, b: r.bottom + scrollY, r: r.right } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const flow = $('#flow'), home = $('#home'), dock = $('#dock'), band = $('#band'), title = document.title;

/* ---------- the server ----------
   The page never decides whether someone has paid. It only asks:
   POST /api/pay                                          -> { url }  the Razorpay page made for this visitor (409 = already paid)
   GET  /api/status                                       -> { state, start? }
        state: none, pending, failed, paid, booking, unsure, booked
   GET  /api/times                                        -> { times: ['2027-01-05T17:00:00+05:30', ...], waiting }   (403 = not paid)
   POST /api/book  { start, name, email, whatsapp, about, zone }   -> { start }   (409 = time just taken, 422 = email refused, 423 = ask /api/status)
   The server is functions/api/[[route]].js. Razorpay sends people back to /?razorpay_payment_link_id=...   */
// Board only: this copy never talks to a server. It pretends, so nothing real is paid or booked.
let full = false;
const sample = () => { const out = [], d = new Date(Date.now() + 5.5 * 36e5); for (let n = 0; n < 4;) { d.setUTCDate(d.getUTCDate() + 1); if (!d.getUTCDay()) continue; n++; for (const h of ['15:00', '16:30', '18:00', '19:30']) out.push(d.toISOString().slice(0, 10) + 'T' + h + ':00+05:30') } return out };
async function api(path, body) {
  await wait(700);
  return { pay: { url: 'pretend' }, status: { state }, times: { times: full ? [] : sample(), waiting: false }, book: { start: body?.start }, wait: { ok: true } }[path] || { state };
}
// remembers only that this visitor started paying, so we know to ask the server when they come back
const began = { get: () => { try { return localStorage.getItem('began') } catch { return null } }, set: () => { try { localStorage.setItem('began', '1') } catch { } } };

// Keshav's private test link (/#test-...). The code only asks; the server decides if it is right.
const kept = { get: () => { try { return sessionStorage.getItem('test') } catch { return null } }, set: v => { try { sessionStorage.setItem('test', v) } catch { } } };
const typed = /^#test-(\w+)$/.exec(location.hash)?.[1]; if (typed) { kept.set(typed); history.replaceState(null, '', location.pathname + location.search) }
const code = typed || kept.get(), open = OPEN || !!code;

/* ---------- times ---------- */
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, india = /^Asia\/(Kolkata|Calcutta)$/.test(zone);
const say = (d, o) => new Date(d).toLocaleString('en-GB', o);
const clock = d => { const t = new Date(d).toLocaleString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s/g, ' '); return t.replace('AM', 'am').replace('PM', 'pm') };
const day = d => say(d, { weekday: 'long' }) + ' ' + say(d, { day: 'numeric', month: 'long' });
// "98765 43210", "098765..." and "+44 7700..." all become +<country><number>; '' if it can't be a phone number
const whatsapp = v => { const d = v.replace(/[\s().-]/g, '').replace(/^00/, '+'); return /^\+[1-9]\d{7,14}$/.test(d) ? d : /^(0|91)?[6-9]\d{9}$/.test(d) ? '+91' + d.slice(-10) : '' };
const askNumber = w => w.value.trim() ? 'Please check your WhatsApp number. Outside India, start with + and your country code.' : 'Please add your WhatsApp number.';
const draft = { nm: '', em: '', wa: '', ab: '' };             // what they typed, kept only in this open page in case a time gets taken
let days = [], di = 0, pick = null, booked = null, state = 'none', view = 'home', run = 0;
function group(times) {
  const m = new Map();
  for (const t of times) { const k = say(t, { dateStyle: 'short' }); m.has(k) ? m.get(k).push(t) : m.set(k, [t]) }
  days = [...m.values()]; di = Math.min(di, Math.max(0, days.length - 1));
}

/* ---------- screens ---------- */
const ig = '<a href="' + INSTAGRAM + '" target="_blank" rel="noopener">@askkeshav</a>';
const see = (a, b) => `<div class="see" aria-live="polite"><p class="dy se">${a}</p><p class="tm"><span class="tx">${b}</span></p></div>`;
const screens = {
  money: () => `<h1 tabindex="-1">Razorpay opens here</h1><p class="lead">On the real website, people pay ₹1,000 on Razorpay’s page and then come back. Here it’s pretend.</p><button class="btn" type="button" data-pretend>Pretend I’ve paid</button><p class="small">No money is taken.</p>`,
  closed: () => `<h1 tabindex="-1">Book on Instagram for now</h1><p class="lead">You can’t pay on this page yet. Send me a message and we’ll find a time.</p><a class="btn" href="${INSTAGRAM}">Message @askkeshav</a>`,
  going: () => `<h1 tabindex="-1">Taking you to Razorpay</h1><p class="lead">You’ll come back here to pick your time.</p><i class="wave"></i>`,
  checking: () => `<h1 tabindex="-1">Checking your payment</h1><p class="lead">This usually takes a few seconds.</p><i class="wave"></i>`,
  pending: () => `<h1 tabindex="-1">Your bank is still working on it</h1><p class="lead">Please don’t pay again. Wait a few minutes, then check here.</p><button class="btn" type="button" data-check>Check again</button><p class="small">Still stuck? Message ${ig}.</p>`,
  failed: () => `<h1 tabindex="-1">Your payment didn’t go through</h1><p class="lead">Nothing is booked yet. You can try again.</p><button class="btn" type="button" data-pay>Try again</button><p class="small">If money left your account, message ${ig} before paying again.</p>`,
  broken: () => `<h1 tabindex="-1">Something didn’t load</h1><p class="lead">Check your internet and try again.</p><button class="btn" type="button" data-check>Try again</button><p class="small">Still stuck? Message ${ig}.</p>`,
  unsure: () => `<h1 tabindex="-1">Please check your email</h1><p class="lead">Your call may be booked, but we didn’t get a clear answer. If no email comes in 10 minutes, message ${ig}. Your payment is saved.</p>`,
  full: () => `<h1 tabindex="-1"><span class="se">Payment received.</span> All times are taken.</h1><p class="lead">Join the waiting list. I’ll message you with a time. If I can’t find one, you get your full ₹1,000 back.</p>
<form id="wl" novalidate><label for="nm">Your name</label><input id="nm" autocomplete="name" maxlength="80"><label for="wa">Your WhatsApp number</label><input id="wa" type="tel" autocomplete="tel" inputmode="tel" maxlength="24"><label for="fr">When are you usually free?</label><p class="small" id="frh">For example: every day after 10 pm.</p><input id="fr" maxlength="200" aria-describedby="frh"><p class="err" id="err" role="alert"></p><button class="btn" type="submit">Join the waiting list</button></form>`,
  listed: () => `<h1 tabindex="-1">You’re on the waiting list</h1><p class="lead">Your payment is saved. I’ll message you on WhatsApp with a time.</p><p class="small">Need something sooner? Message ${ig}.</p>`,
  time: () => `<div class="a"><h1 tabindex="-1"><span class="se">Payment received.</span> Pick your time.</h1>${see('Your call', '')}</div>
<div class="b"><p class="err" id="taken" role="alert"></p><div class="days" role="group" aria-label="Day"></div><div class="slots" role="group" aria-label="Time"></div><p class="small">${india ? 'India time. Sample times.' : 'Shown in your time (' + zone.replace(/_/g, ' ') + '). Sample times.'}</p>
<form id="det" novalidate hidden><label for="nm">Your name</label><input id="nm" autocomplete="name" maxlength="80"><label for="em">Email for your Google Meet link</label><input id="em" type="email" autocomplete="email" inputmode="email" maxlength="120"><label for="wa">Your WhatsApp number</label><input id="wa" type="tel" autocomplete="tel" inputmode="tel" maxlength="24">
<label for="ab">What’s happening, and what do you want help with?</label><p class="small" id="abh">Tell me in detail.</p><textarea id="ab" rows="6" maxlength="1500" aria-describedby="abh"></textarea>
<p class="err" id="err" role="alert"></p><button class="btn" type="submit">Book this time</button></form><p class="none">None of these times work? Message ${ig} before booking.</p></div>`,
  booked: () => `<div class="a"><h1 class="se" tabindex="-1">Your call is booked.</h1>${see(day(booked.start), clock(booked.start))}</div>
<div class="b"><div class="box"><p class="key">Your link comes by email</p><p class="key">60 minutes <span>on Google Meet</span></p><p class="note"><b>Note:</b> Missed calls can’t be refunded or rescheduled.</p></div></div>`,
};
const NAMES = { money: 'Pretend payment', closed: 'Book on Instagram', going: 'Opening Razorpay', checking: 'Checking your payment', pending: 'Payment still processing', failed: 'Payment failed', broken: 'Try again', unsure: 'Check your email', full: 'Join the waiting list', listed: 'You’re on the list', time: 'Pick your time', booked: 'Your call is booked' };

function show(v, push = true) {
  run++;
  if (push && v != 'home' && view == 'home') history.pushState({ flow: 1 }, '');
  view = v; home.hidden = v != 'home'; flow.hidden = v == 'home'; flow.className = v; flow.innerHTML = v == 'home' ? '' : screens[v]();
  document.body.classList.toggle('in', v != 'home'); document.title = v == 'home' ? title : NAMES[v] + ' | Ask Keshav';
  band.hidden = !(v == 'home' && state == 'paid');
  scrollTo({ top: 0, behavior: 'instant' }); thread.L = 0; thread.want = null;
  if (v == 'time') { pick = null; slots(); for (const k in draft) $('#' + k).value = draft[k] }
  thread.build(); if (v != 'home') $('h1', flow).focus({ preventScroll: true });
  return run;
}
function slots() {
  $('.days', flow).innerHTML = days.map((d, i) => `<button type="button" data-d="${i}" aria-pressed="${i == di}"><b>${say(d[0], { weekday: 'short' })}</b> ${say(d[0], { day: 'numeric', month: 'short' })}</button>`).join('');
  const s = $('.slots', flow); s.classList.toggle('many', days[di].length > 6);
  s.innerHTML = days[di].map((t, i) => `<button type="button" data-t="${i}" aria-pressed="${t == pick}">${clock(t)}</button>`).join('');
}
function words() {
  $('.dy', flow).textContent = pick ? day(pick) : 'Your call';
  const t = $('.tx', flow); t.textContent = pick ? clock(pick) : ''; t.classList.remove('up'); void t.offsetWidth; t.classList.add('up');
}
async function choose(t) {
  const id = run; pick = t; $$('[data-t]', flow).forEach((b, i) => b.setAttribute('aria-pressed', days[di][i] == t));
  $('#taken').textContent = ''; $('#det').hidden = false; $('#det .btn').textContent = `Book ${say(t, { weekday: 'long' })}, ${clock(t)}`;
  if (!calm) { thread.ease = .24; thread.want = thread.mark || 30; thread.wake(); await wait(230); if (id != run || pick != t) return }
  words(); thread.build(); thread.want = null; thread.ease = .075; thread.L = calm ? thread.len : Math.min(thread.L, thread.mark); thread.wake();
}

/* ---------- steps ---------- */
async function pay() {
  if (state == 'paid') return times();               // already paid: never charge twice
  if (!open) return show('closed');
  const id = show('going');
  try { const { url } = await api('pay', code ? { code } : {}); if (id != run) return; show('money') }
  catch (x) { if (id == run) x.code == 409 ? check() : show('broken') }
}
async function check(from = '') {
  const id = show('checking');
  for (let i = 0; i < 9; i++) {
    let s; try { s = await api('status' + from) } catch { if (id == run) show('broken'); return }
    if (id != run) return; state = s.state; from = '';
    if (state == 'paid') return times();
    if (state == 'booked') { booked = s; return show('booked') }
    if (state == 'failed' || state == 'unsure') return show(state);
    if (state == 'none') return show('home');
    await wait(2500); if (id != run) return;
  }
  show(state == 'booking' ? 'unsure' : 'pending');
}
async function times(note) {
  const id = view == 'time' ? run : show('checking');
  try { const { times: t, waiting } = await api('times'); if (id != run) return; group(t); show(days.length ? 'time' : waiting ? 'listed' : 'full'); if (note && days.length) $('#taken').textContent = note }
  catch { if (id == run) show('broken') }
}
async function join(e) {
  e.preventDefault(); const n = $('#nm'), w = $('#wa'), f = $('#fr'), err = $('#err'), b = $('#wl .btn'), id = run, bad = (el, t) => { err.textContent = t; el.focus() }; err.textContent = '';
  if (!n.value.trim()) return bad(n, 'Please add your name.'); if (!whatsapp(w.value)) return bad(w, askNumber(w)); if (!f.value.trim()) return bad(f, 'Please tell me when you’re usually free.'); if (b.disabled) return; b.disabled = true;
  try { await api('wait', { name: n.value.trim(), whatsapp: whatsapp(w.value), free: f.value.trim() }); if (id == run) show('listed') }
  catch { if (id == run) { b.disabled = false; err.textContent = 'That didn’t work. Please try again.' } }
}
async function book(e) {
  e.preventDefault(); const n = $('#nm'), m = $('#em'), w = $('#wa'), a = $('#ab'), err = $('#err'), b = $('#det .btn'), id = run;
  const bad = (el, t) => { err.textContent = t; el.focus() }; err.textContent = '';
  if (!n.value.trim()) return bad(n, 'Please add your name.');
  if (!/^\S+@\S+\.\S+$/.test(m.value.trim())) return bad(m, 'Please check your email address.');
  if (!whatsapp(w.value)) return bad(w, askNumber(w));
  if (a.value.trim().length < 30) return bad(a, a.value.trim() ? 'Please tell me a little more.' : 'Please tell me what’s happening.');
  if (b.disabled) return; const label = b.textContent; for (const k in draft) draft[k] = $('#' + k).value; b.disabled = true; b.textContent = 'Booking...';
  try { const r = await api('book', { start: pick, name: n.value.trim(), email: m.value.trim(), whatsapp: whatsapp(w.value), about: a.value.trim(), zone }); if (id != run) return; state = 'booked'; booked = { start: r.start }; for (const k in draft) draft[k] = ''; show('booked') }
  catch (x) {
    if (id != run) return; b.disabled = false; b.textContent = label;
    if (x.code == 409) times('Someone just took that time. Please pick another.');
    else if (x.code == 422) bad(m, 'That email didn’t work. Please check it.');
    else if (x.code == 423) check();
    else if (x.code) err.textContent = 'That didn’t work. Please try again.';
    else check();                                     // no answer: ask the server before anyone books twice
  }
}
document.addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t) return; const d = t.dataset;
  if (t.matches('header a')) { e.preventDefault(); if (view == 'home') scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' }); else show('home') }
  else if ('pay' in d) { e.preventDefault(); pay() }
  else if ('pretend' in d) { state = 'paid'; check() }
  else if ('check' in d) check();
  else if ('resume' in d) check();
  else if (d.d) { di = +d.d; pick = null; $('#det').hidden = true; slots(); words(); thread.L = 0; thread.build() }
  else if (d.t) choose(days[di][+d.t]);
});
document.addEventListener('submit', e => e.target.id == 'wl' ? join(e) : book(e));
addEventListener('popstate', () => { if (view != 'home') show('home') });

/* ---------- the red thread ---------- */
const wide = () => innerWidth >= 900;
function row(p, L, R) {                               // computer: one line of knots
  const [a, b, z] = $$('.knot').map(at);
  p.push([L, a.y - 34], [a.x - 16, a.y + a.h * .3], ...coil(a, 1, 5), ...coil({ x: b.x, y: b.y + b.h * .06, w: b.w, h: b.h * .8 }, .72, 2));
  for (let j = 0; j < 5; j++) p.push([z.x + z.w * j / 4, z.y + z.h * .5 + Math.sin(j * 1.7) * 1.5]);
  p.push([R - 12, z.y + z.h * .56], [R, z.b + 10]);
}
function stack(p, L, R) {                             // phone: one knot above each step
  const st = $$('.knot').map(at);
  st.forEach((r, i) => {
    if (!i) p.push([L, r.y - 34], [Math.max(4, r.x - 10), r.y + r.h * .2]);
    if (i < 2) p.push(...coil({ x: r.x, y: r.y + r.h * .06 * i, w: r.w - 10, h: r.h * (1 - .2 * i) }, [1, .72][i], [5, 2][i]));
    else for (let j = 0; j < 5; j++) p.push([r.x + (r.w - 4) * j / 4, r.y + r.h * .5 + Math.sin(j * 1.7) * 1.5]);
    const n = st[i + 1]; if (n) p.push([R, r.b], [R, n.y - 44], [(L + R) / 2, n.y - 20], [L - 2, n.y + 4], [Math.max(4, n.x - 8), n.y + n.h * .3]);
  });
  const z = st.at(-1); p.push([R - 2, z.y + z.h * .55], [R, z.b + 26]);
}
function road() {
  const big = wide(), B = at(document.body), w = document.documentElement.clientWidth, pad = parseFloat(getComputedStyle($('.hero')).paddingLeft);
  const L = big ? pad - 44 : B.x + 8, R = big ? w - pad + 44 : B.r - 8, p = [], down = (x, a, b) => { for (let y = a; y < b; y += 150) p.push([x, y]) };
  const u = at('.ul'), h = at('.hero'), c = at('.call'), o = at('.offer'), q = at('.was'), y = u.b - 1, m = q.y + q.h * .54, last = at($$('.knot')[2]).b;
  p.push([-24, y - 22], [L, y - 10], [u.x - 3, y + 3], [u.x + u.w * .4, y + 6], [u.x + u.w * .8, y + 3], [Math.min(R - 12, u.r + 14), y + 5]);
  if (big) { p.push([u.r + 50, y + 36], [u.r + 84, h.b - 26], [u.r + 190, h.b - 4], [R - 40, h.b + 4], [R, h.b + 54]); down(R, h.b + 150, c.y - 40) }
  else { if (u.r + 14 < R - 40) p.push([R - 22, y + 6]); p.push([R, y + 48]); down(R, y + 150, c.y - 40) }
  p.push([R, c.y - 14], [L + (R - L) * .55, c.y + 22], [L + 3, c.y + 46], [L, c.y + 100]);
  if (big) { row(p, L, R); down(R, last + 130, o.y - 60); p.push([R, o.y - 8], [R - 50, o.y + 28], [q.r + 110, o.y + 36], [q.r + 34, o.y + 70], [q.r + 26, q.y + q.h * .2]) }
  else { stack(p, L, R); down(R, last + 150, o.y); p.push([R, q.y - 34], [R - 3, q.y + q.h * .3]) }
  p.push([q.r + 6, m - 2], [q.x + q.w * .6, m + 1], [q.x + q.w * .3, m + 3], [q.x - 7, m + 9]);   // crosses out the old price
  return { points: p };
}
function circle() {
  const e = $('.tm', flow); if (!e) return { points: [] };
  const t = $('.tx', e), r = at(e);
  if (!t.textContent) return { points: [[-24, r.y], [8, r.y + r.h * .3], ...coil({ x: r.x + 2, y: r.y + r.h * .14, w: 210, h: r.h * .68 }, 1, 3)] };
  const q = at(t), b = { x: q.x, y: q.y + q.h * .11, w: q.w, h: q.h * .88 }, g = wide() ? ring(b, 27, 26) : ring(b, 16, 15), l = g.at(-1);
  return { points: [[-24, b.y + b.h * .2], [Math.max(2, b.x - (wide() ? 34 : 21)), b.y - b.h * .02], ...g, [l[0] + 12, l[1] - 8], [l[0] + 30, l[1] - 13]], full: true, mark: 2 };
}
const thread = new Thread({ width: () => wide() ? 6.4 : 4.6, route: () => view == 'home' ? road() : circle() }); thread.still = calm;
let f; const redraw = () => { cancelAnimationFrame(f); f = requestAnimationFrame(() => thread.build()) };
new ResizeObserver(redraw).observe(document.body); addEventListener('resize', redraw); document.fonts.ready.then(redraw);
$$('details').forEach(d => d.addEventListener('toggle', redraw));

// the bar at the bottom shows only when no other booking button is in sight
const seen = new Set(), io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); dock.classList.toggle('on', !seen.size) });
$$('#home [data-pay]').forEach(b => io.observe(b));

/* ---------- the board's buttons ---------- */
addEventListener('message', e => { if (e.source === parent && e.data?.jump) go(e.data.jump) });
async function go(to) {
  const part = { fit: '.fit', call: '.call', offer: '.offer', faq: '.faq' }[to];
  full = to == 'full'; for (const k in draft) draft[k] = '';
  if (to == 'time') { state = 'paid'; di = 0; group(sample()); show('time', false); return choose(days[0][2]) }
  if (to == 'full') { state = 'paid'; return show('full', false) }
  if (to == 'booked') { state = 'booked'; booked = { start: sample()[2] }; return show('booked', false) }
  state = 'none'; show('home', false); await document.fonts.ready;
  if (part) scrollTo({ top: at(part).y - 12, behavior: 'instant' }); thread.wake();
}
const first = /^#go-(\w+)$/.exec(location.hash)?.[1]; if (first) { history.replaceState(null, '', location.pathname); go(first) }
