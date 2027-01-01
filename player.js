// Plays numbered pictures by position. Downloads rough-to-fine, nearest first in the half being watched (split: turn to the back, then the rest), unpacks only the ones near the current position, off the main thread, and hands back the two either side of it.
function Player(count, url, split, gate, ahead = 7) {
  const blobs = [], ready = new Map(), busy = new Set(), todo = new Set(Array(count).keys()); let at = 0, dir = 1, loading = 0, dead = false, open = false;
  if (navigator.connection?.saveData) for (let i = 1; i < count; i += 2) todo.delete(i);
  const rank = i => {                                                          // every 8th here (every 16th in the other half), then 4th, 2nd and the rest
    const here = i < split === at < split, step = i === count - 1 || i % (here ? 8 : 16) === 0 ? 0 : i % 4 === 0 ? 1 : i % 2 === 0 ? 2 : 3, d = (i - at) * dir;
    return (step && step + (here ? 0 : 3)) * 1e4 + (d < 0 ? -3 * d : d) };
  const next = () => { let n = -1, r = Infinity; for (const i of todo) { const k = rank(i); if (k < r) { r = k; n = i } } todo.delete(n); return n };
  const download = () => { while (!dead && loading < (open ? 6 : 1) && todo.size) { const i = next(); loading++; fetch(url(i)).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { blobs[i] = b }, () => new Promise(r => setTimeout(r, 2000)).then(() => { todo.add(i) })).finally(() => { loading--; if (open) download(); unpack() }) } };
  const unpack = () => {
    const near = i => i >= at - (dir > 0 ? 3 : ahead) && i <= at + (dir > 0 ? ahead : 3);
    for (const [i, b] of ready) if (!near(i) && ready.size > 4) { b.close(); ready.delete(i) }
    if (dead || busy.size > 3) return;                                            // a stopped player must not go on unpacking
    for (let d = 0; d <= ahead; d++) for (const i of [Math.round(at) + d * dir, Math.round(at) - d * dir]) if (near(i) && blobs[i] && !ready.has(i) && !busy.has(i)) {
      busy.add(i); createImageBitmap(blobs[i]).then(b => { b.__n = i; dead ? b.close() : ready.set(i, b) }, () => { delete blobs[i] }).finally(() => { busy.delete(i); unpack() }); if (busy.size > 3) return }
    if (!ready.size && !busy.size) { let best = -1; blobs.forEach((_, i) => { if (best < 0 || Math.abs(i - at) < Math.abs(best - at)) best = i }); if (best >= 0) { busy.add(best); createImageBitmap(blobs[best]).then(b => { b.__n = best; ready.set(best, b) }, () => { delete blobs[best] }).finally(() => busy.delete(best)) } }
  };
  download(); gate.then(() => { open = true; download() });                     // the first picture, then the rest once the page has what it opens on
  return { stop() { dead = true; ready.forEach(b => b.close()); ready.clear() },
    at(f) { if (Math.abs(f - at) > .01) dir = Math.sign(f - at); at = f; unpack(); let a = -1, b = -1; for (const i of ready.keys()) { if (i <= f + 1e-3 && i > a) a = i; if (i > f && (b < 0 || i < b)) b = i }
      if (a < 0) return [ready.get(b)]; if (b < 0 || b - a > 2) return [ready.get(b >= 0 && b - f < f - a ? b : a)]; return [ready.get(a), ready.get(b), (f - a) / (b - a)] },
    next: () => ready.get(dir > 0 ? Math.floor(at) + 2 : Math.ceil(at) - 2) };
}
