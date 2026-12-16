"""The seven narrations other than Hafs, as published by Qurani.ai (QuranHub), and MP3Quran's ayah times of their recordings.
python qiraat/fetch_texts.py OUT"""
import json, os, sys, time, urllib.request as u
out = sys.argv[1]; os.makedirs(out, exist_ok=True); here = os.path.dirname(os.path.abspath(__file__))
def get(q):
    for w in (2, 6, 20, 60, 0):
        try: return json.load(u.urlopen(u.Request(q, headers={'User-Agent': 'curl/8', 'Accept': 'application/json'}), timeout=60))
        except Exception as e:
            if not w: raise
            print(q[-60:], e, flush=True); time.sleep(w)
for n in 'warsh qaloon albazzi qunbul aldouri alsoosi shoba hafs'.split():
    f = f'{out}/text-{n}.json'
    if os.path.exists(f): continue
    d = {}
    for s in range(1, 115):
        x = get(f'https://api.qurani.ai/gw/qh/v1/surah/{s}/quran-{n}?limit=300')['data']
        a = x['ayahs']; assert len(a) == x['numberOfAyahs'] and [y['numberInSurah'] for y in a] == list(range(1, len(a) + 1)), (n, s)
        d[s] = [y['text'] for y in a]; time.sleep(0.15)
    json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False); print(n, sum(map(len, d.values())), flush=True)
cat = [r for r in json.load(open(f'{here}/../recitations/catalog.json', encoding='utf-8')) if r['narrator'] != 'hafs']
key = lambda q: q.split('mp3quran.net/')[-1].replace('audio/', '').strip('/')
reads = {key(r['folder_url']): r['id'] for r in get('https://mp3quran.net/api/v3/ayat_timing/reads')}
print(cat[0])
for r in cat:
    f = f"{out}/times-{r['id']}.json"; rid = next((reads[k] for k in [key(str(v)) for v in r.values()] if k in reads), None)
    if rid is None: print('no times', r['id']); continue
    if os.path.exists(f): continue
    json.dump({s: get(f'https://mp3quran.net/api/v3/ayat_timing?surah={s}&read={rid}') for s in range(1, 115)}, open(f, 'w')); print('times', r['id'], flush=True)
print('done')
