"""One-time: our reciter list from mp3quran.net's complete recordings. Reciters the site already had keep their ids
(saved choices and links go on working). Input: match.json and r.json (old list) in the folder given. Output: catalog.json."""
import json, re, sys, os
src = sys.argv[1]; new, used = json.load(open(f'{src}/match.json', encoding='utf-8')); old = {o['identifier']: o for o in json.load(open(f'{src}/r.json', encoding='utf-8'))['reciters']}
by = {int(k): v[0] for k, v in used.items()}
by.pop(117, None); by.update({116: 'ar.muhammadabdulhakim.albazzi', 10925: 'ar.aymanswoaid.hafs', 91: 'ar.alnaehy.qaloon', 14: 'ar.aljazairi.warsh', 65: 'ar.sufi.alsoosi'})
for k in (323, 324, 325, 326, 327, 328, 329, 330, 331, 322, 321): by.pop(k, None)
by[39] = 'ar.saberabdulhakam.hafs'
NAR = [('Kisa', 'kisai'), ("Shu'bah|Sho'bah|شعبة", 'shoba'), ('Hafs|حفص', 'hafs'), ('Warsh|ورش', 'warsh'), ('Qalon|قالون', 'qaloon'), ('Albizi', 'albazzi'), ('Qunbol', 'qunbul'), ('Aldori|الدوري', 'aldouri'), ('Assosi', 'alsoosi'), ('Khalaf', 'khalaf'), ('Thakwan', 'ibndhakwan'), ('Rowis', 'yaqub')]
NOTE = {10924: '1967 recording', 320: 'Featured recitation', 10904: None, 210: 'al-Asbahani route', 301: 'al-Azraq route', 323: 'Qasr', 324: 'Tawassut', 325: 'Mujawwad, Tawassut', 326: 'Mujawwad, Qasr', 327: 'Mujawwad', 328: 'Mujawwad', 329: 'Mujawwad, 1', 330: 'Mujawwad, 2'}
out, ids = [], set()
for x in new:
    if x['mid'] == 10924: continue  # five surahs are missing on the server (16 Dec 2026)
    nar = next(n for p, n in NAR if re.search(p, x['raw'])); o = old.get(by.get(x['mid'])); style = x['style']
    if x['mid'] == 14: o = old.get('ar.aljazairi.warsh')
    note = NOTE.get(x['mid'], {'mujawwad': 'Mujawwad', 'muallim': 'Teaching recitation'}.get(style))
    if o: en, ar, i = o['englishName'], o['name'], o['identifier']
    else:
        en, ar = x['en'], x['ar'].strip(); i = f"ar.{re.sub('[^a-z]', '', en.lower())}{'' if style == 'murattal' else style}.{nar}"
        if i in ids or i in old: i = f"ar.{re.sub('[^a-z]', '', en.lower())}{x['mid']}.{nar}"
        if note: en = f'{en} ({note})'
    assert i not in ids, i; ids.add(i)
    assert nar == i.split('.')[-1], (i, nar, x['raw'])
    out.append({'id': i, 'name': ar, 'englishName': en, 'narrator': nar, 'style': 'mujawwad' if style == 'mujawwad' else 'murattal', 'nationality': o['nationality'] if o else None, 'url': x['url'], 'mp3quran': {'moshaf': x['mid'], 'read': x['read']}})
out.sort(key=lambda r: r['englishName'].lower())
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'catalog.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
from collections import Counter
print(len(out), Counter(r['narrator'] for r in out), Counter(re.match(r'https://[^/]+', r['url']).group() for r in out)); print('old ids kept', sum(i in old for i in ids), 'gone', [i for i in old if i not in ids])
