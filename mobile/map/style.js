// Our own dark map look, drawn from OpenFreeMap's free OpenStreetMap tiles.
export const C = { land: '#1A2834', park: '#1D3D37', water: '#175071', minor: '#2A3B49', mid: '#334858', major: '#42596B', motor: '#56707F', ink: '#14212C', label: '#A9B9C2' };
const width = (a, b, c) => ['interpolate', ['exponential', 1.6], ['zoom'], 9, a, 14, b, 18, c];
const road = (id, classes, color, w, minzoom = 5) => ({
  id, type: 'line', source: 'base', 'source-layer': 'transportation', minzoom,
  // Road tunnels run under the Valley. Drawn as roads, they look like a motorway through the clubs.
  filter: ['all', ['match', ['get', 'class'], classes, true, false], ['!=', ['get', 'brunnel'], 'tunnel']],
  layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': w },
});
export const FONT = ['Inter', 'Roboto', 'sans-serif'];
export const style = {
  version: 8,
  // No "glyphs" address: names are drawn with the phone's own fonts, so labels work even if the tile service is down.
  sources: { base: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap contributors, OpenMapTiles, OpenFreeMap, Overture Maps' } },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': C.land } },
    { id: 'wood', type: 'fill', source: 'base', 'source-layer': 'landcover', filter: ['match', ['get', 'class'], ['wood', 'grass'], true, false], paint: { 'fill-color': C.park, 'fill-opacity': 0.55 } },
    { id: 'park', type: 'fill', source: 'base', 'source-layer': 'park', paint: { 'fill-color': C.park } },
    { id: 'water', type: 'fill', source: 'base', 'source-layer': 'water', paint: { 'fill-color': C.water } },
    { id: 'building', type: 'fill', source: 'base', 'source-layer': 'building', minzoom: 15, paint: { 'fill-color': '#20303D' } },
    road('road-path', ['path', 'service', 'track'], C.minor, width(0, 0.4, 5), 15),
    road('road-minor', ['minor'], C.minor, width(0, 1.6, 12), 12),
    road('road-mid', ['tertiary', 'secondary'], C.mid, width(0.4, 3, 18), 9),
    road('road-major', ['primary', 'trunk'], C.major, width(0.8, 4, 22)),
    road('road-motor', ['motorway'], C.motor, width(1, 5, 26)),
    { id: 'street-name', type: 'symbol', source: 'base', 'source-layer': 'transportation_name', minzoom: 14.5, filter: ['!=', ['get', 'class'], 'motorway'],
      layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-font': FONT, 'text-size': 11 },
      paint: { 'text-color': '#8FA3AF', 'text-halo-color': C.ink, 'text-halo-width': 1.2 } },
    { id: 'place-name', type: 'symbol', source: 'base', 'source-layer': 'place', maxzoom: 14.5,
      filter: ['match', ['get', 'class'], ['city', 'town', 'suburb', 'village'], true, false],
      layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-font': FONT, 'text-size': ['match', ['get', 'class'], 'city', 17, 'town', 15, 13], 'symbol-sort-key': ['get', 'rank'] },
      paint: { 'text-color': '#DCE6EA', 'text-halo-color': C.ink, 'text-halo-width': 1.4 } },
  ],
};
