# Tonight (working name)

An iPhone and Android app that shows which venues are busy right now across Brisbane, the Gold Coast and the Sunshine Coast.

**Status:** test version. Reports, friends and live location are shared through a Supabase database in Sydney. Add `EXPO_PUBLIC_DEMO=1` before a command to use made-up crowds and friends instead, with nothing sent anywhere.

## Run it

Needs Node 22.13 or newer.

```bash
cd mobile
npm install
npm run web        # in a browser
npm run android    # on an Android phone or emulator, needs Android Studio
npm run ios        # needs a Mac with Xcode
npm test
npm run typecheck
```

## Where things are

| Path | What it is |
|---|---|
| `mobile/app/` | The screens |
| `mobile/src/backend/` | Where data comes from. `index.ts` picks the source, `types.ts` says what a source must provide, `live.ts` is the real database, `demo.ts` is the sample data |
| `supabase/migrations/` | The database: tables, privacy rules and every function a phone may call. `supabase/tests/local.sh` tests them on a throwaway copy |
| `mobile/map/` | The map and heat map. Run `npm run map` after changing it |
| `mobile/src/data/venues.json` | The venue list, made by `scripts/build_venues.py` from `launch-venues.xlsx` |

## Before launch

- Turn off reporting from anywhere: `update private.settings set report_anywhere = false`.
- Replace guest sign-in with Google and Apple. Guest accounts are easy to make in bulk, so one person could post as many.
- Limit how often one account can report.
- Change the app's name and `app.tonight.preview`.

## Rules the code keeps

- One glow per venue, at the venue's level. A quiet bar beside a packed club looks quiet.
- `report` levels come from people at the venue tapping how busy it is. `src/lib/reports.ts` holds the rules: only from the venue, gone after 45 minutes, one count per person, and two customers for "Packed". A venue's own reports are labelled (`venue` levels), give way to any customer report and never show Packed.
- `live` levels are counted from phones, and only once 20 are there. `estimate` levels are labelled as estimates everywhere.
- A level older than 45 minutes is treated as no data.
- Crowd counting runs only while the app is open. Background location is only for friends, and only while the person is live.
- Paid spots say "Promoted" and never change a level, a glow or the Busiest order.
- Don't list drink deals. Queensland restricts how venues advertise them.

Map data © OpenStreetMap contributors, OpenMapTiles, OpenFreeMap and Overture Maps.
