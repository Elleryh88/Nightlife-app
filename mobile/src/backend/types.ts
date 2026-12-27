import type { RegionId } from '@/data/venues';
import type { Span } from '@/lib/time';

export type Level = 1 | 2 | 3 | 4;
/** 'report' is what customers at the venue tapped. 'venue' is only the venue's own word, and must be labelled as that. 'live' is counted from phones there. 'estimate' comes from a data provider and must be labelled as one. */
export type Source = 'report' | 'venue' | 'live' | 'estimate';
export type LiveLevel = { venueId: string; level: Level; trend: -1 | 0 | 1 | null; updatedAt: number; source: Source };
/** One tap on "How busy is it?". `by` only stops one person counting twice. It is never shown to anyone. */
export type Report = { venueId: string; level: Level; at: number; by: string; from: 'customer' | 'venue' };
/** A paid spot. It never changes a venue's level, its glow or its place in the list. */
export type Promo = { id: string; slot: 'list' | 'map'; region: RegionId | null; title: string; line: string; venueId: string | null };
export type Person = { id: string; name: string };
/** position is null unless the friend is live and lets you see them. */
export type Friend = Person & { hiddenFrom: boolean; position: { lat: number; lng: number; at: number } | null; until: number | null; live: boolean };
export type Circle = { friends: Friend[]; requests: Person[]; blocked: Person[] };
export type MyLive = { on: boolean; span: Span; until: number | null; since: number | null };
export type AddResult = { ok: true; name: string } | { ok: false; reason: string };

/** Something on tonight. Free to list. "promoted" ones are paid, labelled, and shown first. */
export type Listing = { id: string; region: RegionId | null; venueId: string | null; venueName: string; kind: 'event' | 'entry' | 'food'; title: string; detail: string; starts: number; ends: number; promoted: boolean };

export interface Backend {
  mode: 'demo' | 'live';
  /** Returns the person's name, or null if they have not set the app up yet. */
  me(): Promise<string | null>;
  signUp(name: string): Promise<void>;
  deleteAccount(): Promise<void>;
  /** True only while testing. Otherwise a report has to come from the venue. */
  reportAnywhere(): Promise<boolean>;
  levels(): Promise<LiveLevel[]>;
  promos(): Promise<Promo[]>;
  /** Tonight only: a night runs from 6 am to 6 am. */
  listings(): Promise<Listing[]>;
  /** Counts this phone toward the crowd of the venue it is in. Only called while the app is open. */
  countMe(lat: number, lng: number, accuracy: number): Promise<void>;
  /** The source must check the spot is at the venue, and replace this person's earlier report there. */
  report(venueId: string, level: Level, spot: { lat: number; lng: number; accuracy: number } | null): Promise<void>;
  circle(): Promise<Circle>;
  myLive(): Promise<MyLive>;
  goLive(span: Span, until: number | null): Promise<void>;
  stopLive(): Promise<void>;
  /** Sends the exact spot friends see. Only called while live. */
  sharePosition(lat: number, lng: number): Promise<void>;
  setHidden(friendId: string, hidden: boolean): Promise<void>;
  respond(personId: string, accept: boolean): Promise<void>;
  block(personId: string): Promise<void>;
  unblock(personId: string): Promise<void>;
  /** A fresh single-use code. The previous one stops working. */
  newCode(): Promise<string>;
  addByCode(code: string): Promise<AddResult>;
}
