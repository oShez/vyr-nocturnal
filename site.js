{
// Paste the checkout link here. {size} and {get} are filled in: M, L, XL or 2XL, and deliver or collect.
// When orders open, also add an "offers" block (price 90, MYR) to the product data in index.html.
const CHECKOUT = '';
// Until then the button copies the order as a message and opens a chat with this Instagram account.
const INSTAGRAM = 'vyr.hq';

const $ = id => document.getElementById(id), all = s => [...document.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // calm: no zooms, wipes or glides. The film still eases after the scroll, because without that every wheel click is a hard jump
const clamp = x => Math.min(1, Math.max(0, x)), seg = (p, a, b) => clamp((p - a) / (b - a)), ease = (p, a, b) => { const t = seg(p, a, b); return t * t * (3 - 2 * t) };

// ---------- the film. Frames: 0-96 turn to the back, -124 push in, -150 pull out on blue, -230 turn to the front
const BACK = 96, CLOSE = 124, OUT = 150, LAST = 230, film = $('film'), stage = $('stage'), c = $('c'), ctx = c.getContext('2d'), g = $('g'), upright = matchMedia('(max-aspect-ratio: 1/1)');
const PATH = [[0, 0], [.04, 0], [.26, BACK], [.3, BACK], [.42, CLOSE], [.83, CLOSE], [.89, OUT], [.955, LAST], [1, LAST]];
const frameAt = p => { for (let i = 1; i < PATH.length; i++) if (p <= PATH[i][0]) { const [a, f] = PATH[i - 1], [b, g] = PATH[i]; return f + (g - f) * seg(p, a, b) } return LAST };
const HEART = { P: [.3704, .2095], L: [.6261, .2625] };                     // where the heart sits in the close picture
let unit = 1, kind = '', reel, drawn = '', p = 0, want = 0, speed = 0, rush = 0, sized = 1, fits = 1, last = 0, rest = 0, dark = 0, spin = 0, spinTo = 0, long = 0, cm = false, lit = 0, held = false, grab = null, tall = 0, inside = true;

// sharp pictures, unpacked off the main thread, no larger than this screen can show. Only the last few stay in memory.
// BOX: the glow pictures are cropped to their lit part. x, y, width, height as shares of the full picture, printed by render/pack.py
const BOX = { heartL: [.46250, 0, .37148, .62438], inkL: [.44141, .04938, .48789, .93312], heartP: [.01766, .00684, .83932, .65726], inkP: [0, .05385, 1, .62536] };
const unpack = (name, blob) => {
  const box = BOX[name], tall = name.endsWith('P') || name.startsWith('bigP'), a = Math.max(screen.width, screen.height), b = Math.min(screen.width, screen.height), r = Math.min(devicePixelRatio || 1, tall ? 3 : 2);
  const full = tall ? box ? 1755 : 1170 : 2560, need = Math.min(2560, r * (tall ? Math.max(b, a / 2) : Math.max(a, b * 1.6))) * (box ? 2.2 : 1);
  return need < full ? createImageBitmap(blob, { resizeWidth: Math.round(need * (box ? box[2] : 1)), resizeQuality: 'high' }).catch(() => createImageBitmap(blob)) : createImageBitmap(blob);
};
const stills = new Map();
function still(name) {
  let s = stills.get(name); if (s) { stills.delete(name); stills.set(name, s); return s.pic }
  stills.set(name, s = {}); s.wait = fetch(`img/${name}.webp`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => unpack(name, new Blob([b])))   /* not r.blob(): Chrome fails that on a preload still arriving */.then(b => { b.box = BOX[name] || [0, 0, 1, 1]; if (stills.get(name) === s) { s.pic = b; drawn = '' } else b.close() }, () => setTimeout(() => { if (stills.get(name) === s) stills.delete(name) }, 2000));
  for (const [k, v] of stills) if (stills.size > 4) { v.pic?.close(); stills.delete(k) }
}
function load() { const k = upright.matches ? 'P' : 'L'; if (k === kind) return; kind = k; reel?.stop(); still('edgeA' + k);
  reel = Player(LAST / 2 + 1, i => `img/${k}${String(i * 2).padStart(3, '0')}.webp`, BACK / 2 + 1, Promise.race([stills.get('edgeA' + k).wait, new Promise(r => setTimeout(r, 4000))]), (navigator.deviceMemory || 4) <= 4 ? 4 : 7); paths() }
function paths() { const k = kind; if (ink) fetch(`img/flow${k}.webp`).then(r => r.ok ? r.blob() : Promise.reject()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })).then(b => { if (k === kind) { ink.flowFrom(b, k); drawn = '' } }, () => setTimeout(() => { if (k === kind) paths() }, 2000)) }
function fit() { unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 100;   // 1, or more where style.css scales the page up
  const r = Math.min(devicePixelRatio || 1, upright.matches ? 3 : 2), w = c.clientWidth, h = c.clientHeight, k = Math.min(1, 2560 / Math.max(w * r, h * r)) * fine; c.width = w * r * k; c.height = h * r * k; g.width = c.width; g.height = c.height; dot = r * k; drawn = '' }

let ink = null, dot = 1, fine = 1, slow = 0; const touch = [0, 0, 0], poke = { x: 0, y: 0, on: 0 };     // touch: where a finger or the mouse stirs the ink
function paint(t, dt) {
  let f = frameAt(p) - (LAST - OUT) * spin * spin * (3 - 2 * spin); f += (Math.round(f / 2) * 2 - f) * clamp(rest / .15);   // at rest, settle on one clean frame
  const W = c.width, H = c.height;
  // lights: edge = only the rim is left, black = nothing is, dark = the glow is showing until the switch at .757
  const edge = ease(p, .42, .46), black = ease(p, .46, .48); dark = clamp(dark + (p > .42 && p < .757 && !held ? 1 : -1) * dt / .12);
  if (p > .2 && p < .8) { still('edgeB' + kind); still('ink' + kind); still('heart' + kind) }
  let [A, B, mix] = reel.at(f / 2); const stop = [0, BACK, CLOSE, OUT, LAST].find(s => Math.abs(s - f) < .01), sharp = stop !== undefined && lit && rest > .12 && still('big' + kind + String(stop).padStart(3, '0')); if (sharp) [A, B] = [sharp];
  if (!A) return; for (const q of [A, B]) if (q && !q.box) q.box = FILM[kind].crop[q.__n];
  // arriving at the top: the logo paints on behind a dark hoodie, then the light snaps on
  const open = !lit && p < .01 && t < 4000 ? still('edgeA' + kind) : 0; if (!lit && (p >= .01 || t > 4000 || (open && t > intro + 1000))) lit = t;
  const first = lit ? 1 - clamp((t - lit) / 120) : 1, glowing = dark > 0 && p > .48, rise = ease(p, .83, .9);
  // ink: lifts off the front, and lands as the print on the back. Then a lighter touch on the blue
  const amt = ease(p, .045, .135) * (1 - ease(p, .17, .285)) + .999 * ease(p, .885, .915) * (1 - ease(p, .925, .962)), near = poke.on * (1 - edge * dark) * (p > .83 && p < .9 ? 0 : 1), inky = amt > 0 || touch[2] > .01, flip = p > .8 ? 1 : 0;
  rush += (Math.min(1, Math.abs(speed) * 4.5) - rush) * (1 - Math.exp(-dt * 3)); touch[2] += (near - touch[2]) * (1 - Math.exp(-dt * 5)); if (inky) { touch[0] += (poke.x * dot - touch[0]) * (1 - Math.exp(-dt * 12)); touch[1] += (poke.y * dot - touch[1]) * (1 - Math.exp(-dt * 12)) }
  const key = [sharp ? 's' + stop : A.__n, B ? B.__n + mix.toFixed(3) : '', edge.toFixed(3), black.toFixed(3), dark.toFixed(2), first.toFixed(2), amt.toFixed(4), rise.toFixed(4), fits.toFixed(4), inky && rush.toFixed(3), inky && touch.map(v => v.toFixed(2)).join()].join(); if (key === drawn && !glowing && !(amt > 0 && ink && !calm)) return; drawn = key;
  const fw = A.width / A.box[2], fh = A.height / A.box[3], s = Math.max(W / fw, H / fh), w = fw * s, h = fh * s, x = (W - w) / 2, y = (H - h) * (.5 - .45 * rise), put = (im, a = 1) => { if (im && a > .004) { ctx.globalAlpha = a; ctx.drawImage(im, x + im.box[0] * w, y + im.box[1] * h, im.box[2] * w, im.box[3] * h); ctx.globalAlpha = 1 } };
  ctx.clearRect(0, 0, W, H); const show = first < 1 && black * dark < 1, ox = x + (W * (upright.matches ? .5 : .23) - x) * (1 - fits), oy = y + (H * .12 - y) * (1 - fits), at = [ox, oy, w * fits, h * fits];
  if (ink) ink.draw({ a: show && A, b: B, blend: mix || 0, cell: B ? [A.__n, B.__n - A.__n > 1 ? A.__n + 1 : -1] : [-1, -1], box: at, amt, scat: (.16 + .62 * rush) * (flip ? .6 : 1), T: calm ? 0 : t / 1000, pitch: dot * (kind === 'P' ? 4 * Math.sqrt(Math.max(1, w / dot / 422)) : 4.4), U: Math.min(w, h) * (kind === 'P' ? 1 : .8) * fits, flip, rise, touch }), ink.warm(reel.next()), g.at = f;
  else if (show) { const q = mix > .5 && B || A; ctx.drawImage(q, ox + q.box[0] * at[2], oy + q.box[1] * at[3], q.box[2] * at[2], q.box[3] * at[3]) }
  if (!lit && !open) return;
  if (first) put(still('edgeA' + kind), first);
  if (!dark) return;
  put(still('edgeB' + kind), edge * dark); ctx.fillStyle = '#000'; ctx.globalAlpha = black * dark; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  if (!glowing) return;
  // the heart alone, large and central, then the ribs spread out from it as everything settles back to true size
  const [hx, hy] = HEART[kind], px = x + hx * w, py = y + hy * h, back = calm ? 1 : ease(p, .57, .68) /* calm: stays put */, k = 2.2 - 1.2 * back, cx = (kind === 'P' ? .5 : .68) * W * (1 - back) + px * back, cy = (kind === 'P' ? .45 : .5) * H * (1 - back) + py * back;
  const q = (t / 1150) % 1, beat = .78 + .22 * Math.max(Math.exp(-((q - .12) ** 2) / .004), .7 * Math.exp(-((q - .36) ** 2) / .005));   // 52 a minute, a heart at rest
  ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-px, -py); ctx.globalCompositeOperation = 'lighter';
  const grow = seg(p, .572, .685), R = Math.hypot(w, h) * .62 * grow ** 1.5;
  if (!grow && p > .515) put(still('ink' + kind), .005);                        // hands the ribs to the graphics chip while the picture is still, so they can't stutter in
  if (grow) { put(still('ink' + kind), dark);
    if (grow < 1) { ctx.globalCompositeOperation = 'source-over'; const g = ctx.createRadialGradient(px, py, 0, px, py, Math.max(R, 1)); g.addColorStop(.72, '#0000'); g.addColorStop(1, '#000'); ctx.fillStyle = g; ctx.fillRect(x - w, y - h, w * 3, h * 3); ctx.globalCompositeOperation = 'lighter' } }
  put(still('heart' + kind), dark * beat * seg(p, .502, .515)); ctx.restore();
}
const on = (id, v) => $(id).classList.toggle('on', v), sizes = $('sizes'), jump = $('jump'), prints = all('.print');
function page() {                                                              // runs even when the film is off screen, so a fast jump can't leave anything stuck
  const past = scrollY > film.offsetHeight - innerHeight * .6, low = past && upright.matches, edge = sizes.getBoundingClientRect(), under = $('chart').getBoundingClientRect(), y = low ? innerHeight - 40 * unit : 36 * unit, blue = edge.top < y ? edge.bottom - (low ? 230 * unit : 0) > y : p > .889;   // on phones the button turns pale before the blue breaks into dots
 
  on('first', p < .05); const night = p > .69 && p < .755; on('heart', night); on('lights', night); stage.classList.toggle('dark', night); if (!night && held) lamp(false); c.classList.toggle('hand', want >= .955); on('truth', p > .759 && p < .836); on('order', p > .945); on('turn', p > .945);
  $('big').style.opacity = 1 - ease(p, .04, .085); const rise = ease(p, .83, .9); if (!ink) $('flood').style.transform = `translateY(${(1 - rise) * (innerWidth * .19 + 4) - rise * stage.offsetHeight}px)`;
  $('top').classList.toggle('on', p > .085 && !past && (p < .44 || p > .69)); $('top').classList.toggle('navy', blue);
  for (const e of prints) { const r = e.getBoundingClientRect(); if (r.bottom > -200 && r.top < innerHeight + 200) e.style.setProperty('--ink', clamp((innerHeight * .92 - r.top) / Math.min(innerHeight * .62, r.height + 200))) }   // photos print in from the top as they scroll up
  jump.classList.toggle('off', past ? low ? !pick() && edge.bottom >= innerHeight / 2 : under.top < 80 && under.bottom > 0 : want > .9 || (p > .44 && p < .69));   /* it keeps off the size guide: on phones until a size is chosen, elsewhere while the chart is under it */ jump.classList.toggle('low', past); jump.classList.toggle('navy', blue);
  const H = stage.offsetHeight, h = Math.max(H, innerWidth * 2), pin = H * .12, hem = (H - h) * .05 + h * .54;   // on phones, shrink the hoodie to end where the panel starts
  const size = want > .9 && long ? long / 29 : 1, short = want > .9 && upright.matches ? Math.min(1, ($('order').offsetTop - 20 * unit - pin) / (hem - pin)) : 1; sized = size * short;   // the hoodie is drawn at the chosen size's real length
}
const end = () => film.offsetHeight - stage.offsetHeight, read = () => { const e = end(); if (tall && Math.abs(e - tall) > 1 && inside) scrollTo(0, want * e); tall = e; inside = scrollY <= e + 1; want = clamp(scrollY / e) }   /* turning the phone keeps your place */, intro = performance.now();
let awake = true; const wake = () => { if (!awake) { awake = true; last = performance.now(); requestAnimationFrame(loop) } };   // below the film nothing moves, so the loop sleeps until something does
addEventListener('scroll', () => { read(); wake() }, { passive: true });
new ResizeObserver(() => { load(); fit(); read(); paint(last, 0); wake() }).observe(stage);
try { ink = Ink(g, FILM) } catch (e) { console.error(e) } stage.classList.toggle('inked', !!ink); if (ink) ink.onback = () => { paths(); drawn = '' };
load(); fit(); read(); p = want;
function loop(t) {
  const dt = Math.min(.1, Math.max(0, (t - last) / 1000)); last = t; 
  const d = p - want, k = speed + 13 * d, q = Math.exp(-13 * dt); p = want + (d + k * dt) * q; speed = (speed - 13 * k * dt) * q;   // a spring with no bounce: it starts as gently as it stops
  if (Math.abs(want - p) < 2e-5 && Math.abs(speed) < 1e-3) { p = want; speed = 0 }
  fits += (sized - fits) * (calm ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(sized - fits) < 5e-4) fits = sized;
  if (ink && speed && dt) { slow += ((dt > .026) - slow) * .05; if (slow > .6 && fine > .5) { fine -= .25; slow = 0; fit() } }   // a phone that can't keep up gets a softer picture, not a stutter
  if (want < .95) { grab = null; back(0) }
  if (!grab?.on) { spin = clamp(spin + Math.sign(spinTo - spin) * dt / 1.1); if (Math.abs(spin - spinTo) < .02) spin = spinTo }
  rest = p === want && spin === spinTo && !grab?.on ? rest + dt : 0;
  if (scrollY < film.offsetHeight || !drawn) paint(t, dt); page();
  if (scrollY >= film.offsetHeight && p === want && spin === spinTo && fits === sized && !poke.on && touch[2] < .01) awake = false; else requestAnimationFrame(loop);
}

// ---------- ordering
const NAMES = ['M', 'L', 'XL', '2XL'], form = $('order'), pick = () => form.elements.size.value;
const cells = all('tbody td').map(d => [d, +d.textContent]), chart = all('tbody tr').map(r => [...r.querySelectorAll('td')]), go = y => scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });
function back(v) { if (spinTo !== v) { spinTo = v; $('turn').textContent = v ? 'See the front' : 'See the back' } }
function update() {
  const s = pick(), n = NAMES.indexOf(s), total = form.elements.get.value === 'deliver' ? 100 : 90; form.classList.remove('nudge'); long = [26, 27, 28, 29][n] || 0;
  $('pay').textContent = !s ? 'Choose a size' : CHECKOUT ? `Buy size ${s}, RM${total}` : `Message us for size ${s}`;
  jump.textContent = (CHECKOUT ? s ? `Buy size ${s}` : 'Buy' : s ? `Size ${s}` : 'See sizes') + ', RM90';   // the hoodie's own price. The total shows where delivery is chosen
  $('note').textContent = (total === 100 ? 'RM100 with delivery.' : 'RM90, collected at Sunway Campus.') + (CHECKOUT || !s ? '' : ' We’ll copy your order to paste in our Instagram chat.');
  $('fit').textContent = s ? `Chest ${chart[0][n].textContent} ${cm ? 'cm' : 'in'}, length ${chart[1][n].textContent} ${cm ? 'cm' : 'in'}.` : 'Relaxed cut, dropped shoulders.';
  all('button[data-size]').forEach(b => b.setAttribute('aria-pressed', b.dataset.size === s));
  chart.forEach(r => r.forEach((d, i) => d.classList.toggle('on', i === n)));
  measure(); wake();
}
const KEEP = 'vyr-size';                                                     // the chosen size survives a closed tab. Private windows may refuse, which is fine
const save = () => { try { localStorage.setItem(KEEP, pick()) } catch {} };
form.onchange = () => { update(); save() };
form.onsubmit = async e => {
  e.preventDefault(); const s = pick();
  if (!s) { form.classList.add('nudge'); $('note').textContent = 'Pick a size first.'; return }
  if (!CHECKOUT) {
    const text = `Hi VYR, I’d like the Nocturnal hoodie in size ${s}, ${form.elements.get.value === 'deliver' ? 'delivered (RM100)' : 'collected at Sunway Campus (RM90)'}.`;
    try { await navigator.clipboard.writeText(text) } catch {}                  // the chat still opens if copying is refused
    location.href = `https://ig.me/m/${INSTAGRAM}`; return;
  }
  location.href = CHECKOUT.replace('{size}', encodeURIComponent(s)).replace('{get}', form.elements.get.value);
};
$('turn').onclick = () => back(spinTo ? 0 : 1);

// ---------- dragging sideways turns the hoodie, front to back and no further. Either direction works: k says which way this drag counts
c.onpointerdown = e => { if (want >= .955 && e.isPrimary && !e.button && (e.pointerType !== 'touch' || (e.clientX > 24 * unit && e.clientX < innerWidth - 24 * unit))) grab = { x: e.clientX, y: e.clientY, u: spin * spin * (3 - 2 * spin), at: e.clientX, t: e.timeStamp, v: 0 } };   // the screen edges belong to the phone's back gesture
c.onpointermove = e => {
  if (!grab || !e.isPrimary) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
  if (!grab.on) { if (Math.abs(dx) > 8 * unit && Math.abs(dx) > Math.abs(dy)) { grab.on = true; grab.k = Math.sign(dx) * (grab.u < .01 ? 1 : grab.u > .99 ? -1 : Math.sign(dx)); grab.x = e.clientX; c.setPointerCapture(e.pointerId) } else if (Math.abs(dy) > 8 * unit) grab = null; return }
  if (e.timeStamp > grab.t) grab.v = (e.clientX - grab.at) / (e.timeStamp - grab.t); grab.at = e.clientX; grab.t = e.timeStamp;
  spin = .5 - Math.sin(Math.asin(1 - 2 * clamp(grab.u + grab.k * dx / Math.min(.7 * innerWidth, 480 * unit))) / 3);   // undoes the easing in paint(), so the cloth stays under the finger
};
c.onpointerup = c.onpointercancel = c.onlostpointercapture = e => {
  const g = grab; grab = null; if (!g?.on) return; const v = e.timeStamp - g.t > 80 ? 0 : g.v * g.k;
  back(Math.abs(v) > .4 * unit ? +(v > 0) : +(spin > .5));
};

// a finger or the mouse parts the ink. Touch moves are read while the page scrolls, and never stop it
stage.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { poke.x = e.clientX; poke.y = e.clientY; poke.on = 1 } }); stage.addEventListener('mouseleave', () => { poke.on = 0 });
for (const k of ['touchstart', 'touchmove']) stage.addEventListener(k, e => { const q = e.touches[0]; if (!poke.on) { touch[0] = q.clientX * dot; touch[1] = q.clientY * dot } poke.x = q.clientX; poke.y = q.clientY; poke.on = 1 }, { passive: true });
for (const k of ['touchend', 'touchcancel']) stage.addEventListener(k, () => { poke.on = 0 }, { passive: true });

// ---------- holding the black screen puts the lights on
let fuse = 0, flash = 0;
function lamp(v) { held = v; $('lights').setAttribute('aria-pressed', v) }
stage.onpointerdown = e => { if (stage.classList.contains('dark') && e.isPrimary && !e.button) { clearTimeout(fuse); clearTimeout(flash); fuse = setTimeout(() => { fuse = 0; lamp(true) }, 120) } };
stage.onpointerup = () => { if (!stage.classList.contains('dark')) return; if (fuse) { clearTimeout(fuse); fuse = 0; lamp(true); flash = setTimeout(() => lamp(false), 500) } else lamp(false) };   // a quick tap flashes them
stage.onpointercancel = () => { clearTimeout(fuse); fuse = 0; if (held) lamp(false) };
stage.onpointerleave = e => { if (e.pointerType === 'mouse') stage.onpointercancel() };   // a lifted finger also "leaves"
addEventListener('blur', stage.onpointercancel);
stage.oncontextmenu = e => { if (stage.classList.contains('dark')) e.preventDefault() };
$('lights').onclick = e => { if (!e.detail) lamp(!held) };                     // keyboard: on and off
const cut = y => { scrollTo(0, y); read(); p = want; speed = 0; wake() };                          // a hard cut, so nobody has to sit through the film to buy
jump.onclick = e => { e.preventDefault(); cut(end()); page(); form.elements.size[0].focus({ preventScroll: true }) };
$('people').onclick = e => { e.preventDefault(); go(sizes.offsetTop); sizes.focus({ preventScroll: true }) };
all('a.brand').forEach(a => a.onclick = e => { e.preventDefault(); cut(0) });
const take = e => { form.elements.size.value = e.currentTarget.dataset.size; update(); save() };
all('button[data-size]').forEach(b => b.onclick = take);
$('send').onclick = async () => {
  const data = { title: document.title, url: location.href.split('#')[0] };
  try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(data.url); $('send').textContent = 'Link copied'; setTimeout(() => { $('send').textContent = 'Send it to a friend' }, 2500) } } catch {}
};

// ---------- size guide
let row = 'chest';
function measure(m = row) {                                                    // draws the chosen row on the hoodie
  row = m; const n = NAMES.indexOf(pick());
  all('tbody button').forEach((b, i) => {
    const sel = b.dataset.m === m, g = $('m-' + b.dataset.m); b.setAttribute('aria-pressed', sel); g.classList.toggle('on', sel);
    g.lastElementChild.textContent = n < 0 ? b.textContent : chart[i][n].textContent + (cm ? ' cm' : ' in');
  });
}
all('tbody button').forEach(b => b.onclick = () => measure(b.dataset.m));
$('unit').onclick = () => { cm = !cm; for (const [d, v] of cells) d.textContent = cm ? Math.round(v * 2.54) : v; all('#unit span').forEach((s, i) => s.classList.toggle('on', i === +cm)); update(); ruler() };

// the visitor's own hoodie against the four sizes. It compares and never recommends. Differences in cm come from the rounded numbers on show
const WIDE = chart[0].map(d => +d.textContent), mine = $('mine'), OWN = 'vyr-chest'; let own = 0;
function compare(v, cm) {
  const r = x => cm ? Math.round(x * 2.54) : x, by = d => cm ? `${d} cm` : d === .5 ? 'half an inch' : d === 1 ? '1 inch' : `${d} inches`, same = WIDE.indexOf(v), up = WIDE.findIndex(w => w > v), low = up < 0 ? WIDE.length - 1 : up - 1;
  return same >= 0 ? `Same as ${NAMES[same]}.` : [low >= 0 && `${NAMES[low]} is ${by(r(v) - r(WIDE[low]))} narrower`, up >= 0 && `${NAMES[up]} is ${by(r(WIDE[up]) - r(v))} wider`].filter(Boolean).join(', ') + '.';
}
function ruler() {
  $('yours').classList.toggle('blank', !own); if (!own) { mine.value = 22.5; $('own').textContent = ''; $('match').textContent = 'Slide to what you measured.'; mine.setAttribute('aria-valuetext', 'Not set'); return }
  const text = compare(own, cm), n = cm ? Math.round(own * 2.54) : own; mine.value = own;
  $('own').textContent = n + (cm ? ' cm' : ' in'); mine.setAttribute('aria-valuetext', `${n} ${cm ? 'centimetres' : 'inches'}. ${text}`);
  $('match').replaceChildren(...text.split(/\b(2XL|XL|L|M)\b/).map((t, i) => { if (i % 2 === 0) return t; const b = document.createElement('button'); b.type = 'button'; b.dataset.size = b.textContent = t; b.setAttribute('aria-label', `Take size ${t}`); b.onclick = take; return b }));
}
$('ticks').append(...WIDE.map((w, i) => { const s = document.createElement('span'); s.textContent = NAMES[i]; s.style.left = `calc(.12rem + (100% - .24rem) * ${(w - mine.min) / (mine.max - mine.min)})`; return s }));
const keepOwn = v => { own = v; try { localStorage.setItem(OWN, v) } catch {} ruler() };
mine.oninput = () => { keepOwn(+mine.value); measure('chest') };
mine.onpointerup = mine.oninput;                                                   // a tap on the resting spot is an answer too
let was = 0; mine.onpointerdown = () => { was = own }; mine.onpointercancel = () => keepOwn(was);                // the touch was a scroll, so put the number back
try { const v = +localStorage.getItem(OWN); if (v >= 18 && v <= 27 && v * 2 % 1 === 0) own = v } catch {}
ruler();
try { const s = localStorage.getItem(KEEP); if (NAMES.includes(s)) form.elements.size.value = s } catch {}
update();

loop(performance.now());

// phones: start the photo on the middle of the group, with people cut off on both sides to show there is more
const strip = $('reel'), middle = () => { strip.scrollLeft = strip.scrollWidth * .295 + 22 * unit }; middle(); strip.querySelector('img').onload = middle;
}
