export const color = {
  bg: '#14212C', bar: '#0F1A23', card: '#22333F', line: '#2D4454', edge: '#4A6677', text: '#F1F4F2', soft: '#DCE4E6', dim: '#B6C4CC', faint: '#A9B9C2',
  action: '#FF9B70', onAction: '#1B1210', link: '#FFB596', none: '#7F929E',
};
export const font = { head: 'BricolageGrotesque_700Bold', sub: 'BricolageGrotesque_600SemiBold', body: 'Inter_400Regular', mid: 'Inter_500Medium', bold: 'Inter_600SemiBold' };
export const LEVELS = [
  { name: 'No live data', color: '#A9B9C2', dot: '#7F929E' },
  { name: 'Quiet', color: '#72E3DC', dot: '#72E3DC' },
  { name: 'Warming up', color: '#FFE263', dot: '#FFE263' },
  { name: 'Lively', color: '#FFA552', dot: '#FFA552' },
  { name: 'Packed', color: '#FF7B6B', dot: '#FF7B6B' },
] as const;
