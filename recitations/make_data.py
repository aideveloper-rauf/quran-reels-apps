"""Writes the site's data from catalog.json and the collected ayah timings: apps/edge/data/recitations.json and
apps/edge/data/ayah-times/ID.json = {surah: [start of ayah 1, 2, ..., end of the last ayah]} in ms.
A surah is left out when its timings are incomplete or out of order: the page then plays without highlighting."""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); data = os.path.join(here, '../apps/edge/data'); src = sys.argv[1]
TX = json.load(open(os.path.join(here, '../word-sync/server/text.json'), encoding='utf-8')); AY = {n: len({w[1] for w in W}) for n, W in TX.items()}
photos = json.load(open(f'{here}/photos.json'))  # photos.py
cat = json.load(open(f'{here}/catalog.json', encoding='utf-8')); os.makedirs(f'{data}/ayah-times', exist_ok=True); out, bad = [], {}
for f in os.listdir(f'{data}/ayah-times'): os.remove(f'{data}/ayah-times/{f}')
for r in cat:
    T = {}
    if r['narrator'] == 'hafs' and r['mp3quran']['read']:
        for n, c in AY.items():
            try: v = sorted(x for x in json.load(open(f"{src}/{r['mp3quran']['moshaf']}-{n}.json")) if x[0] > 0)
            except OSError: v = []
            s = [x[1] for x in v]
            if [x[0] for x in v] != list(range(1, c + 1)) or any(b <= a for a, b in zip(s, s[1:])) or v[-1][2] <= s[-1]: bad.setdefault(r['id'], []).append(int(n)); continue
            T[n] = s + [v[-1][2]]
        if T: json.dump(T, open(f"{data}/ayah-times/{r['id']}.json", 'w'), separators=(',', ':'))
    out.append({k: r[k] for k in ('id', 'name', 'englishName', 'narrator', 'style', 'nationality', 'url')} | {'ayahSync': len(T) >= 100, 'photo': photos.get(r['id'])})
json.dump({'source': {'name': 'mp3quran.net', 'url': 'https://www.mp3quran.net'}, 'reciters': out}, open(f'{data}/recitations.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump({'reciters': []}, open(f'{data}/prepared.json', 'w'))
print(len(out), 'recordings,', sum(o['ayahSync'] for o in out), 'with ayah sync; left out:', sum(map(len, bad.values())), 'surahs', {k: v if len(v) < 8 else len(v) for k, v in bad.items()})
