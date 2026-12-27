// The map, running inside a web view on phones and a frame on the web.
// It draws what the app sends and reports taps. It keeps no data and makes no
// network calls except for map tiles.
import maplibregl, { Map as GLMap, Marker, setWorkerUrl } from 'maplibre-gl';
import workerSource from 'worker-source';
import { style, FONT, C } from './style.js';
import { LUT, SPAN, sprite, addNeighbours } from './heat.js';

const COLORS = ['#7F929E', '#72E3DC', '#FFE263', '#FFA552', '#FF7B6B'];
const LEVELS = ['No live data', 'Quiet', 'Warming up', 'Lively', 'Packed'];
const say = m => { const s = JSON.stringify(m); window.ReactNativeWebView ? window.ReactNativeWebView.postMessage(s) : parent.postMessage(s, '*'); };
addEventListener('error', e => say({ type: 'error', message: String(e.message) }));
setWorkerUrl(URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' })));

const start = window.START;
const map = new GLMap({ container: 'map', style, center: start.center, zoom: start.zoom, minZoom: 7, maxZoom: 19.5, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: 120,
  maxBounds: [[151.4, -29.2], [154.6, -25.6]] });
map.touchZoomRotate.disableRotation();
map.keyboard.disableRotation();

let venues = [], levels = {}, estimates = new Set(), types = [], selected = null, pad = { top: 150, bottom: 170 };
const shown = v => !types.length || v.types.some(t => types.includes(t));

// ---- heat, painted at a third of the screen's size and stretched, then coloured by density
const heat = document.createElement('canvas');
const ctx = heat.getContext('2d', { willReadFrequently: true });
const corners = () => { const { clientWidth: w, clientHeight: h } = map.getContainer(); return [[0, 0], [w, 0], [w, h], [0, h]].map(p => map.unproject(p).toArray()); };
function paintHeat() {
  const w = heat.width, h = heat.height, k = w / map.getContainer().clientWidth;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighten'; // neighbours blend without adding up
  const perMetre = 512 * 2 ** map.getZoom() / (40075017 * Math.cos(map.getCenter().lat * Math.PI / 180));
  for (const v of venues) {
    const level = levels[v.id];
    if (!level || !shown(v)) continue;
    const size = Math.max(SPAN * perMetre, 34 + level * 9) * k, p = map.project([v.lng, v.lat]);
    const x = p.x * k - size / 2, y = p.y * k - size / 2;
    if (x > w || y > h || x + size < 0 || y + size < 0) continue;
    ctx.drawImage(sprite(v, level), x, y, size, size);
  }
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const c = d[i] * 4; d[i] = LUT[c]; d[i + 1] = LUT[c + 1]; d[i + 2] = LUT[c + 2]; d[i + 3] = LUT[c + 3]; }
  ctx.putImageData(img, 0, 0);
}
function sizeHeat() { const el = map.getContainer(); heat.width = Math.max(1, Math.round(el.clientWidth / 3)); heat.height = Math.max(1, Math.round(el.clientHeight / 3)); }
function refreshHeat() {
  const src = map.getSource('heat');
  if (!src || !map.getContainer().clientWidth || !map.getContainer().clientHeight) return; // hidden behind another tab
  paintHeat();
  src.setCoordinates(corners());
  src.play();
  map.once('render', () => src.pause()); // upload once, then let the phone rest
}

const features = () => ({ type: 'FeatureCollection', features: venues.filter(shown).map(v => {
  const l = levels[v.id] || 0;
  return { type: 'Feature', geometry: { type: 'Point', coordinates: [v.lng, v.lat] }, properties: { id: v.id, name: v.name, level: l, text: LEVELS[l] + (estimates.has(v.id) ? ' (estimate)' : ''), est: estimates.has(v.id), sort: v.id === selected ? -9 : -l } };
}) });
function refresh() {
  const src = map.getSource('venues');
  if (!src) return;
  src.setData(features());
  map.setFilter('venue-picked', ['==', ['get', 'id'], selected || '']);
  refreshHeat();
}

const byLevel = ['match', ['get', 'level'], 1, COLORS[1], 2, COLORS[2], 3, COLORS[3], 4, COLORS[4], COLORS[0]];
// "style.load", not "load": venues and heat must still appear if the street tiles can't be reached.
map.once('style.load', () => {
  sizeHeat();
  map.addSource('heat', { type: 'canvas', canvas: heat, coordinates: corners(), animate: false });
  map.addLayer({ id: 'heat', type: 'raster', source: 'heat', paint: { 'raster-fade-duration': 0 } }, map.getLayer('street-name') ? 'street-name' : undefined);
  map.addSource('venues', { type: 'geojson', data: features() });
  const r = (a, b) => ['interpolate', ['linear'], ['zoom'], 9, a * 0.35, 12, a * 0.6, 15, a, 18, b];
  map.addLayer({ id: 'venue-dot', type: 'circle', source: 'venues', layout: { 'circle-sort-key': ['get', 'level'] }, paint: { 'circle-color': ['case', ['get', 'est'], C.ink, byLevel], 'circle-radius': r(4.5, 7), 'circle-stroke-color': ['case', ['get', 'est'], byLevel, C.ink], 'circle-stroke-width': r(1.6, 2) } });
  map.addLayer({ id: 'venue-picked', type: 'circle', source: 'venues', filter: ['==', ['get', 'id'], ''], paint: { 'circle-color': byLevel, 'circle-radius': 8, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 3 } });
  map.addLayer({ id: 'venue-name', type: 'symbol', source: 'venues', minzoom: 13,
    layout: {
      'text-field': ['step', ['zoom'], ['get', 'name'], 16.6, ['format', ['get', 'name'], {}, '\n', {}, ['get', 'text'], { 'text-color': byLevel, 'font-scale': 0.92 }]],
      'text-font': FONT, 'text-size': 13, 'text-max-width': 14, 'symbol-sort-key': ['get', 'sort'], 'text-padding': 1, 'text-justify': 'auto',
      'text-variable-anchor': ['left', 'right', 'top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right'], 'text-radial-offset': 0.65,
    },
    paint: { 'text-color': '#FFFFFF', 'text-halo-color': C.ink, 'text-halo-width': 1.6 } });
  refresh();
  say({ type: 'ready' });
});
map.on('move', refreshHeat);
map.on('resize', () => { sizeHeat(); refreshHeat(); });

// ---- "14 more names": names that would overlap wait until you zoom in, and we say so
map.on('idle', () => {
  if (!map.getLayer('venue-name')) return;
  const el = map.getContainer(), box = [[0, pad.top], [el.clientWidth, el.clientHeight - pad.bottom]];
  const ids = layer => new Set(map.queryRenderedFeatures(box, { layers: [layer] }).map(f => f.properties.id));
  const dots = ids('venue-dot'), names = map.getZoom() >= 13 ? ids('venue-name') : new Set();
  const c = map.getCenter();
  say({ type: 'view', venues: dots.size, unnamed: [...dots].filter(d => !names.has(d)).length, zoom: map.getZoom(), center: [c.lng, c.lat] });
});

// ---- taps: the nearest venue within a finger's width wins
map.on('click', e => {
  const r = 22, near = map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['venue-dot', 'venue-name'] });
  let best = null, dist = Infinity;
  for (const f of near) {
    const p = map.project(f.geometry.coordinates), exact = f.layer.id === 'venue-name' && map.queryRenderedFeatures(e.point, { layers: ['venue-name'] }).some(q => q.properties.id === f.properties.id);
    const d = exact ? -1 : Math.hypot(p.x - e.point.x, p.y - e.point.y);
    if (d < dist && (exact || d < 28)) { best = f.properties.id; dist = d; }
  }
  say(best ? { type: 'venue', id: best } : { type: 'clear' });
});

// ---- you and your friends
let me = null;
const mates = new Map();
function setMe(p) {
  if (!p) { me?.remove(); me = null; return; }
  if (!me) {
    const el = document.createElement('button');
    el.className = 'me'; el.setAttribute('aria-label', 'You are here'); el.innerHTML = '<span></span>';
    el.addEventListener('click', e => { e.stopPropagation(); say({ type: 'me' }); });
    me = new Marker({ element: el }).setLngLat(p).addTo(map);
  } else me.setLngLat(p);
}
function setFriends(list) {
  const keep = new Set(list.map(f => f.id));
  for (const [id, m] of mates) if (!keep.has(id)) { m.remove(); mates.delete(id); }
  for (const f of list) {
    let m = mates.get(f.id);
    if (!m) {
      const el = document.createElement('button');
      el.className = 'mate';
      const badge = document.createElement('b'), name = document.createElement('i');
      el.append(badge, name, document.createElement('u'));
      el.addEventListener('click', e => { e.stopPropagation(); say({ type: 'friend', id: f.id }); });
      m = new Marker({ element: el, anchor: 'bottom' }).setLngLat([f.lng, f.lat]).addTo(map);
      mates.set(f.id, m);
    }
    const el = m.getElement();
    el.setAttribute('aria-label', f.name);
    el.style.setProperty('--c', f.stale ? '#8FA1AB' : f.color);
    el.children[0].textContent = [...f.name][0].toUpperCase(); // names are typed by people, so never treat them as markup
    el.children[1].textContent = f.name;
    m.setLngLat([f.lng, f.lat]);
  }
}

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const go = o => map[still ? 'jumpTo' : 'easeTo']({ duration: 600, ...o });
const handlers = {
  venues: m => { venues = m.venues; addNeighbours(venues); refresh(); },
  levels: m => { levels = m.levels; estimates = new Set(m.estimates); refresh(); },
  types: m => { types = m.types; refresh(); },
  select: m => { selected = m.id; refresh(); },
  pad: m => { pad = m.pad; },
  me: m => setMe(m.at),
  friends: m => setFriends(m.friends),
  fly: m => go({ center: m.center, zoom: m.zoom ?? map.getZoom(), padding: pad }),
  zoom: m => go({ zoom: map.getZoom() + m.by, duration: 250 }),
};
const receive = e => { let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : null; } catch { return; } if (m && Object.hasOwn(handlers, m.type)) handlers[m.type](m); };
addEventListener('message', receive);
document.addEventListener('message', receive); // Android web view
window.testMap = map;
say({ type: 'boot' });
