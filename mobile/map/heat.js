// One glow per venue. Each venue peaks at its own level, and its glow stops at
// the venue next door, so a quiet bar beside a packed club still looks quiet.
// The uneven shape is decoration seeded by the venue's id. It never shows where
// anyone is standing, because the server only sends a level per venue.
export const STRENGTH = [0, 0.3, 0.5, 0.72, 0.98];
const RAMP = [[0, 70, 226, 214, 0], [0.07, 70, 226, 214, 0], [0.18, 70, 226, 214, 0.55], [0.34, 150, 236, 120, 0.72], [0.48, 255, 232, 60, 0.85], [0.66, 255, 150, 35, 0.92], [0.82, 236, 40, 25, 0.95], [1, 140, 6, 16, 0.97]];
export const LUT = new Uint8ClampedArray(1024);
for (let i = 0; i < 256; i++) {
  const x = i / 255, j = Math.max(1, RAMP.findIndex(p => p[0] >= x)), a = RAMP[j - 1], b = RAMP[j], f = (x - a[0]) / (b[0] - a[0]);
  for (let c = 0; c < 4; c++) LUT[i * 4 + c] = (a[c + 1] + (b[c + 1] - a[c + 1]) * f) * (c === 3 ? 255 : 1);
}

export const SPAN = 84; // metres across one glow
const N = 56;           // samples across one glow
const seeded = id => { let s = 2166136261; for (const ch of id) s = Math.imul(s ^ ch.charCodeAt(0), 16777619) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

/** Density (0 to 1) on an N by N grid of metres around the venue. neighbours: [eastMetres, southMetres][] */
export function glow(id, level, neighbours) {
  const rnd = seeded(id), g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
  const knots = Array.from({ length: 4 }, (_, k) => { const a = 6.2832 * rnd(), d = k ? 6 + 8 * rnd() : 3 * rnd(); return [Math.cos(a) * d, Math.sin(a) * d, 2 + 3 * rnd()]; });
  const pts = Array.from({ length: 40 }, () => { const u = rnd(), k = knots[u < 0.42 ? 0 : u < 0.68 ? 1 : u < 0.87 ? 2 : 3]; return [k[0] + g() * k[2], k[1] + g() * k[2]]; });
  const out = new Float32Array(N * N), sig = 5.4, q = 1 / (2 * sig * sig), step = SPAN / N;
  let top = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const mx = (x + 0.5) * step - SPAN / 2, my = (y + 0.5) * step - SPAN / 2;
    let d = 0;
    for (const p of pts) d += Math.exp(-((mx - p[0]) ** 2 + (my - p[1]) ** 2) * q);
    // fade to nothing before the square's edge, so no glow is ever cut off straight
    d *= Math.min(1, Math.max(0, (SPAN / 2 - Math.hypot(mx, my)) / 8));
    out[y * N + x] = d;
    if (d > top) top = d;
  }
  const scale = STRENGTH[level] / (top || 1);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const mx = (x + 0.5) * step - SPAN / 2, my = (y + 0.5) * step - SPAN / 2, own = Math.hypot(mx, my);
    let d = out[y * N + x] * scale;
    for (const o of neighbours) d *= Math.min(1, Math.max(0, 0.5 + (Math.hypot(mx - o[0], my - o[1]) - own) / 7));
    out[y * N + x] = d;
  }
  return out;
}

const cache = new Map();
export function sprite(v, level) {
  const key = v.id + level;
  let cv = cache.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N), d = glow(v.id, level, v.near);
  for (let i = 0; i < d.length; i++) { const c = d[i] * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = c; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  cache.set(key, cv);
  return cv;
}

export function addNeighbours(venues) {
  const metres = venues.map(v => [v.lng * 111320 * Math.cos(v.lat * Math.PI / 180), -v.lat * 110574]);
  venues.forEach((v, i) => {
    v.near = [];
    venues.forEach((_, j) => {
      const dx = metres[j][0] - metres[i][0], dy = metres[j][1] - metres[i][1], d = Math.hypot(dx, dy);
      if (j !== i && d > 1.5 && d < 70) v.near.push([dx, dy]); // same doorway: nothing to separate
    });
  });
}
