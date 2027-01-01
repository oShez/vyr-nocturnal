// Plays numbered pictures by position. Downloads rough-to-fine, unpacks only the ones near the current position, off the main thread, and blends neighbours.
function Player(count, url, ahead = 14) {
  const blobs = [], ready = new Map(), busy = new Set(), order = []; let at = 0, dir = 1, loading = 0, dead = false;
  for (const s of [16, 8, 4, 2, 1]) for (let i = 0; i < count; i += s) if (!order.includes(i)) order.push(i);
  const download = () => { while (!dead && loading < 6 && order.length) { const i = order.shift(); loading++; fetch(url(i)).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { blobs[i] = b }, () => { order.push(i); return new Promise(r => setTimeout(r, 2000)) }).finally(() => { loading--; download(); unpack() }) } };
  const unpack = () => {
    const near = i => i >= at - (dir > 0 ? 5 : ahead) && i <= at + (dir > 0 ? ahead : 5);
    for (const [i, b] of ready) if (!near(i) && ready.size > 4) { b.close(); ready.delete(i) }
    if (busy.size > 3) return;
    for (let d = 0; d <= ahead; d++) for (const i of [Math.round(at) + d * dir, Math.round(at) - d * dir]) if (near(i) && blobs[i] && !ready.has(i) && !busy.has(i)) {
      busy.add(i); createImageBitmap(blobs[i]).then(b => { b.__n = i; dead ? b.close() : ready.set(i, b) }, () => { delete blobs[i] }).finally(() => { busy.delete(i); unpack() }); if (busy.size > 3) return }
    if (!ready.size && !busy.size) { let best = -1; blobs.forEach((_, i) => { if (best < 0 || Math.abs(i - at) < Math.abs(best - at)) best = i }); if (best >= 0) { busy.add(best); createImageBitmap(blobs[best]).then(b => { b.__n = best; ready.set(best, b) }, () => { delete blobs[best] }).finally(() => busy.delete(best)) } }
  };
  download();
  return { stop() { dead = true; ready.forEach(b => b.close()); ready.clear() },
    at(f) { if (Math.abs(f - at) > .01) dir = Math.sign(f - at); at = f; unpack(); let a = -1, b = -1; for (const i of ready.keys()) { if (i <= f + 1e-3 && i > a) a = i; if (i > f && (b < 0 || i < b)) b = i }
      if (a < 0) return [ready.get(b)]; if (b < 0 || b - a > 2) return [ready.get(b >= 0 && b - f < f - a ? b : a)]; return [ready.get(a), ready.get(b), (f - a) / (b - a)] } };
}
