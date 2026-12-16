"""Downloads every explained hadith of HadeethEnc.com (Arabic text, subjects, titles): python hadith/fetch_hadeethenc.py OUT
Resumable. HadeethEnc allows republishing unchanged text with credit."""
import json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
OUT = sys.argv[1]; os.makedirs(OUT + '/one', exist_ok=True); B = 'https://hadeethenc.com/api/v1'
def get(path):
    for k in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(B + path, headers={'User-Agent': 'curl/8', 'Accept': 'application/json'}), timeout=60) as r: return json.load(r)
        except Exception as e:
            if k == 4: raise
            time.sleep(3 * (k + 1))
for l in ('ar', 'en'):
    f = f'{OUT}/categories-{l}.json'
    if not os.path.exists(f): json.dump(get(f'/categories/list/?language={l}'), open(f, 'w', encoding='utf-8'), ensure_ascii=False)
for l in ('ar', 'en'):
    f = f'{OUT}/titles-{l}.json'
    if os.path.exists(f): continue
    T = {}
    for root in get(f'/categories/roots/?language={l}'):
        p = 1
        while True:
            r = get(f"/hadeeths/list/?language={l}&category_id={root['id']}&page={p}&per_page=500")
            T |= {x['id']: x['title'] for x in r['data']}
            if p >= int(r['meta']['last_page']): break
            p += 1
        print(l, root['id'], len(T), flush=True)
    json.dump(T, open(f, 'w', encoding='utf-8'), ensure_ascii=False)
ids = json.load(open(OUT + '/titles-ar.json', encoding='utf-8'))
def one(i):
    f = f'{OUT}/one/{i}.json'
    if os.path.exists(f): return
    r = get(f'/hadeeths/one/?language=ar&id={i}'); json.dump(r, open(f, 'w', encoding='utf-8'), ensure_ascii=False)
with ThreadPoolExecutor(4) as ex: list(ex.map(one, ids))
print('DONE', len(ids), flush=True)
