"""Turns launch-venues.xlsx into the app's venue list.

Rows with "No" in the "Keep?" column are dropped, so the spreadsheet stays the
place to correct the list. Usage: python3 scripts/build_venues.py <xlsx>
"""
import json, re, sys, unicodedata
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
TYPES = {  # one venue can carry several filter tags
    'Bar': ['bar'], 'Pub': ['pub'], 'Nightclub': ['club'], 'LGBTQ+ venue': ['lgbtq'],
    'Live music or comedy': ['live'], 'Rooftop bar': ['roof', 'bar'], 'Brewery or distillery': ['brew'],
}
EXTRA = {'the-beat-megaclub': ['club'], 'the-wickham': ['pub'], 'sportsman-hotel': ['pub'], 'come-to-daddy': ['bar']}
AREAS = {
    4000: 'Brisbane City', 4001: 'Brisbane City', 4005: 'New Farm', 4006: 'Fortitude Valley area', 4007: 'Hamilton and Ascot',
    4008: 'Pinkenba', 4010: 'Albion', 4012: 'Nundah', 4013: 'Northgate', 4030: 'Windsor and Lutwyche', 4031: 'Kedron',
    4032: 'Chermside', 4051: 'Alderley and Newmarket', 4053: 'Everton Park and Stafford', 4054: 'Keperra', 4059: 'Kelvin Grove and Red Hill',
    4060: 'Ashgrove', 4061: 'The Gap', 4064: 'Paddington and Milton', 4066: 'Toowong', 4068: 'Indooroopilly', 4069: 'Kenmore',
    4075: 'Sherwood', 4101: 'West End and South Bank', 4102: 'Woolloongabba', 4103: 'Annerley', 4104: 'Yeronga', 4105: 'Moorooka',
    4106: 'Rocklea', 4107: 'Salisbury', 4111: 'Nathan', 4120: 'Greenslopes', 4121: 'Holland Park', 4122: 'Mount Gravatt',
    4151: 'Coorparoo', 4152: 'Camp Hill and Carindale', 4169: 'Kangaroo Point and East Brisbane', 4170: 'Morningside and Cannon Hill',
    4171: 'Bulimba', 4172: 'Murarrie', 4209: 'Coomera', 4210: 'Oxenford', 4211: 'Nerang', 4212: 'Hope Island', 4213: 'Mudgeeraba',
    4214: 'Ashmore and Molendinar', 4215: 'Southport', 4216: 'Runaway Bay', 4217: 'Surfers Paradise', 4218: 'Broadbeach', 4219: 'West Burleigh',
    4220: 'Burleigh Heads', 4221: 'Palm Beach', 4223: 'Currumbin', 4224: 'Tugun', 4225: 'Coolangatta', 4226: 'Robina',
    4227: 'Varsity Lakes', 4230: 'Robina', 4551: 'Caloundra', 4553: 'Mooloolah Valley', 4556: 'Buderim', 4557: 'Mooloolaba',
    4558: 'Maroochydore', 4559: 'Diddillibah', 4560: 'Nambour', 4564: 'Marcoola', 4565: 'Tewantin', 4566: 'Noosaville',
    4567: 'Noosa Heads', 4572: 'Alexandra Headland', 4573: 'Coolum and Peregian', 4575: 'Kawana',
}
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFKD', s.replace('’', '').replace("'", '')).encode('ascii', 'ignore').decode().lower()).strip('-')

rows = openpyxl.load_workbook(sys.argv[1], data_only=True)['Venues'].iter_rows(min_row=2, values_only=True)
venues, seen = [], set()
for region, name, kind, address, postcode, check, keep, _notes, lat, lng, *_ in rows:
    if not name or str(keep or '').strip().lower() == 'no':
        continue
    base = slug(name)
    vid = base
    n = 2
    while vid in seen:
        vid, n = f'{base}-{n}', n + 1
    seen.add(vid)
    venues.append({
        'id': vid, 'name': name.strip(), 'region': {'Brisbane': 'bne', 'Gold Coast': 'gc', 'Sunshine Coast': 'sc'}[region],
        'area': AREAS.get(int(postcode)) if postcode else None, 'types': TYPES[kind] + EXTRA.get(base, []),
        'address': address, 'lat': lat, 'lng': lng, 'checked': check == 'Looks right' or str(keep or '').strip().lower() == 'yes',
    })
    venues[-1]['area'] = venues[-1]['area'] or region

(ROOT / 'mobile/src/data/venues.json').write_text(json.dumps(venues, ensure_ascii=False, separators=(',', ':')))
print(len(venues), 'venues')
