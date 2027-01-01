{
// Paste the checkout link here. {size} and {get} are filled in: M, L, XL or 2XL, and deliver or collect.
const CHECKOUT = '';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = x => Math.min(1, Math.max(0, x)), seg = (p, a, b) => clamp((p - a) / (b - a)), ease = (p, a, b) => { const t = seg(p, a, b); return t * t * (3 - 2 * t) };
const show = (p, a, b, c, d) => ease(p, a, b) * (1 - ease(p, c, d));          // fades in a to b, out c to d
const see = (e, v) => { e.style.opacity = v; e.style.visibility = v > .01 ? 'visible' : 'hidden' };

// ---------- the film
const LAST = 138, film = $('film'), c = $('c'), ctx = c.getContext('2d'), upright = matchMedia('(max-aspect-ratio: 1/1)');
// scroll point -> frame. Flat stretches hold the camera still; the sharp pictures are shown there.
const PATH = [[0, 0], [.03, 0], [.15, 24], [.24, 24], [.35, 54], [.43, 54], [.58, 98], [.77, 98], [.91, 138], [1, 138]], STOPS = [0, 24, 54, 98, 138];
const frameAt = p => { for (let i = 1; i < PATH.length; i++) if (p <= PATH[i][0]) { const [a, f] = PATH[i - 1], [b, g] = PATH[i]; return f + (g - f) * seg(p, a, b) } return LAST };
let kind = '', frames = [], sharp = {}, drawn = null, p = 0, want = 0, last = 0, long = 0, cm = false;

const picture = (src, first) => { const im = new Image; im.decoding = 'async'; if (first) im.fetchPriority = 'high'; im.onload = () => { drawn = null }; im.src = src; return im };
const ready = im => im && im.complete && im.naturalWidth;
function load() {                                                              // rough first, then fill the gaps
  const k = upright.matches ? 'P' : 'L'; if (k === kind) return; kind = k; frames = []; sharp = {}; const mine = frames, order = [];
  sharp[0] = picture(`img/big${k}000.webp`, true);
  for (const s of [16, 8, 4, 2, 1]) for (let i = 0; i <= LAST; i += s) if (!order.includes(i)) order.push(i);
  let busy = 0; const next = () => { while (busy < 6 && order.length && mine === frames) { const i = order.shift(), im = frames[i] = picture(`img/${k}${String(i).padStart(3, '0')}.webp`); busy++; im.addEventListener('load', done); im.addEventListener('error', done) } }, done = () => { busy--; next() };
  const go = () => { next(); for (const i of STOPS) sharp[i] ||= picture(`img/big${k}${String(i).padStart(3, '0')}.webp`); $('ink').src = `img/ink${k}.webp`; $('heart').src = `img/heart${k}.webp` };
  ready(sharp[0]) ? go() : (sharp[0].addEventListener('load', go, { once: true }), sharp[0].addEventListener('error', go, { once: true }));
}
function best(i) { for (let d = 0; d <= LAST; d++) { if (ready(frames[i - d])) return frames[i - d]; if (ready(frames[i + d])) return frames[i + d] } return ready(sharp[0]) ? sharp[0] : null }
function fit() { const r = Math.min(devicePixelRatio || 1, upright.matches ? 3 : 2), w = c.clientWidth, h = c.clientHeight, k = Math.min(1, 2560 / Math.max(w * r, h * r)); c.width = w * r * k; c.height = h * r * k; drawn = null }
function paint(t) {
  const f = frameAt(p), i = Math.round(f), im = Math.abs(f - i) < .02 && ready(sharp[i]) ? sharp[i] : best(i);
  // by the order panel, crop the bottom and keep the hood
  if (im && im !== drawn) { const s = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; ctx.clearRect(0, 0, c.width, c.height); ctx.drawImage(im, (c.width - w) / 2, (c.height - h) * (.5 - .42 * ease(p, .78, .9)), w, h); drawn = im }
  const night = show(p, .6, .66, .73, .775), q = (t / 1150) % 1 /* 52 beats a minute, a heart at rest */;
  $('dark').style.opacity = .94 * night; see($('ink'), night);
  see($('heart'), show(p, .64, .67, .73, .77) * (calm ? 1 : .5 + .5 * Math.max(Math.exp(-((q - .12) ** 2) / .004), .7 * Math.exp(-((q - .36) ** 2) / .005))));
  see($('big'), 1 - ease(p, .03, .11)); see($('first'), 1 - ease(p, .015, .05));
  see($('l1'), show(p, .135, .165, .225, .255)); see($('l2'), show(p, .335, .365, .415, .445)); see($('l3'), show(p, .655, .69, .725, .755));
  see($('order'), ease(p, .88, .93));
  $('spine').style.setProperty('--at', p / .88 * 100 + '%'); $('spine').style.opacity = p > .11 && p < .88 ? 1 : 0;
}
function header() {                                                            // runs even when the film is off screen, so a fast jump can't leave Buy hidden
  const past = scrollY > film.offsetHeight - innerHeight * .7, top = $('top').classList;
  top.toggle('on', want > .08); top.toggle('buying', want > .9 && !past); top.toggle('past', scrollY > film.offsetHeight);
  c.style.transform = want > .9 && long ? `scale(${long / 27.5})` : '';           // the hoodie is drawn at the chosen size's real length
}
const end = () => film.offsetHeight - $('stage').offsetHeight, read = () => { want = clamp(scrollY / end()) };
addEventListener('scroll', read, { passive: true });
new ResizeObserver(() => { load(); fit(); read() }).observe($('stage'));
load(); fit(); read(); p = want;
(function loop(t) { const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; p = calm ? want : p + (want - p) * (1 - Math.exp(-dt * 10)); if (Math.abs(want - p) < 2e-5) p = want; if (scrollY < film.offsetHeight || drawn === null) paint(t); header(); requestAnimationFrame(loop) })(0);

// ---------- ordering

const form = $('order'), pick = () => form.elements.size.value, toOrder = () => scrollTo({ top: end(), behavior: calm ? 'auto' : 'smooth' });
function update() {
  const s = pick(), total = form.elements.get.value === 'deliver' ? 100 : 90; form.classList.remove('nudge');
  $('pay').textContent = s ? `Buy size ${s}, RM${total}` : 'Choose a size'; $('note').textContent = total === 100 ? 'RM90 for the hoodie, RM10 for delivery.' : 'Pick it up at Sunway Campus, Bandar Sunway.';
  const n = ['M', 'L', 'XL', '2XL'].indexOf(s); long = [26, 27, 28, 29][n] || 0;
  document.querySelectorAll('thead button').forEach(b => b.setAttribute('aria-pressed', b.dataset.size === s));
  document.querySelectorAll('tbody tr').forEach(r => r.querySelectorAll('td').forEach((d, i) => d.classList.toggle('on', i === n)));
  measure();
}
form.onchange = update;
form.onsubmit = e => {
  e.preventDefault(); const s = pick();
  if (!s) { form.classList.add('nudge'); $('note').textContent = 'Pick a size first.'; return }
  if (!CHECKOUT) { $('note').textContent = "Orders aren't open yet."; return }
  location.href = CHECKOUT.replace('{size}', encodeURIComponent(s)).replace('{get}', form.elements.get.value);
};
$('jump').onclick = e => { e.preventDefault(); toOrder() };
document.querySelectorAll('a.brand').forEach(a => a.onclick = e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'auto' }) });
document.querySelectorAll('thead button').forEach(b => b.onclick = () => { form.elements.size.value = b.dataset.size; update() });

// ---------- size guide
let at = 'chest';
function measure(m = at) {                                                     // draws the chosen row on the hoodie
  at = m; const n = ['M', 'L', 'XL', '2XL'].indexOf(pick());
  document.querySelectorAll('tbody button').forEach(b => {
    const on = b.dataset.m === m, g = $('m-' + b.dataset.m); b.setAttribute('aria-pressed', on); g.classList.toggle('on', on);
    g.lastElementChild.textContent = n < 0 ? b.textContent : b.closest('tr').querySelectorAll('td')[n].textContent + (cm ? ' cm' : ' in');
  });
}
document.querySelectorAll('tbody button').forEach(b => b.onclick = () => measure(b.dataset.m));
const cells = [...document.querySelectorAll('tbody td')].map(d => [d, +d.textContent]); 
$('unit').onclick = () => { cm = !cm; for (const [d, v] of cells) d.textContent = cm ? Math.round(v * 2.54) : v; $('unit').textContent = cm ? 'Show in inches' : 'Show in cm'; $('unit-name').textContent = cm ? 'centimetres' : 'inches'; measure() };
update();

// ---------- the hour where the photo was taken
const hour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit' }), tick = () => { $('clock').textContent = hour.format() };
tick(); setInterval(tick, 5000);
}
