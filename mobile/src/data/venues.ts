import raw from './venues.json';

export type RegionId = 'bne' | 'gc' | 'sc';
export type TypeId = 'lgbtq' | 'club' | 'pub' | 'bar' | 'live' | 'roof' | 'brew';
export type Venue = { id: string; name: string; region: RegionId; area: string; types: TypeId[]; address: string | null; lat: number; lng: number; checked: boolean };

export const VENUES = raw as Venue[];
export const venueById = new Map(VENUES.map(v => [v.id, v]));
export const TYPES: { id: TypeId; label: string; one: string }[] = [
  { id: 'lgbtq', label: 'LGBTQ+', one: 'LGBTQ+' }, { id: 'club', label: 'Nightclubs', one: 'nightclub' }, { id: 'pub', label: 'Pubs', one: 'pub' },
  { id: 'bar', label: 'Bars', one: 'bar' }, { id: 'live', label: 'Live music', one: 'live music' }, { id: 'roof', label: 'Rooftop bars', one: 'rooftop' }, { id: 'brew', label: 'Breweries', one: 'brewery' },
];
export const REGIONS: Record<RegionId, { name: string; in: string; center: [number, number]; zoom: number }> = {
  bne: { name: 'Brisbane', in: 'in Brisbane', center: [153.0347, -27.4581], zoom: 16.3 },
  gc: { name: 'Gold Coast', in: 'on the Gold Coast', center: [153.4287, -28.0015], zoom: 14.6 },
  sc: { name: 'Sunshine Coast', in: 'on the Sunshine Coast', center: [153.1195, -26.6815], zoom: 14.4 },
};
export const typeText = (v: Venue) => {
  const s = v.types.map(t => TYPES.find(x => x.id === t)!.one).join(', ');
  return s[0].toUpperCase() + s.slice(1);
};
export const matches = (v: Venue, types: TypeId[]) => !types.length || v.types.some(t => types.includes(t));
