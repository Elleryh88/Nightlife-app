# Tonight (working name)

An iPhone and Android app that shows which venues are busy right now across Brisbane, the Gold Coast and the Sunshine Coast.

**Status:** first test version. Crowd levels, friends, listings and ads are sample data. There is no server yet, so nothing leaves the phone except requests for map tiles.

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
| `mobile/src/backend/` | Where data comes from. `index.ts` picks the source, `types.ts` says what a source must provide, `demo.ts` is the sample data |
| `mobile/map/` | The map and heat map. Run `npm run map` after changing it |
| `mobile/src/data/venues.json` | The venue list, made by `scripts/build_venues.py` from `launch-venues.xlsx` |

## Rules the code keeps

- One glow per venue, at the venue's level. A quiet bar beside a packed club looks quiet.
- `report` levels come from people at the venue tapping how busy it is. `src/lib/reports.ts` holds the rules: only from the venue, gone after 45 minutes, one count per person, and two customers for "Packed". A venue's own reports are labelled (`venue` levels), give way to any customer report and never show Packed.
- `live` levels are counted from phones. `estimate` levels are labelled as estimates everywhere.
- A level older than 45 minutes is treated as no data.
- Crowd counting runs only while the app is open. Background location is only for friends, and only while the person is live.
- Paid spots say "Promoted" and never change a level, a glow or the Busiest order.
- Don't list drink deals. Queensland restricts how venues advertise them.

Map data © OpenStreetMap contributors, OpenMapTiles, OpenFreeMap and Overture Maps.
