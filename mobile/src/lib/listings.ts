import type { Listing } from '@/backend/types';
import type { RegionId } from '@/data/venues';
import { next6am } from './time';

/** Tonight's listings that haven't finished: paid ones first, then by start time. */
export const tonightOnly = (all: Listing[], region: RegionId, now: number) =>
  all.filter(x => (!x.region || x.region === region) && x.ends > now && x.starts < next6am(now)).sort((a, b) => Number(b.promoted) - Number(a.promoted) || a.starts - b.starts);
