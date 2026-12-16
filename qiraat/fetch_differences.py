"""Where the eight narrations with published text differ from Hafs, page by page, from Qurani.ai (QuranHub).
python qiraat/fetch_differences.py OUT : keeps each page in OUT, so it can be stopped and run again."""
import json, os, sys, time, urllib.request as u
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
T = ','.join('quran-' + n for n in 'warsh qaloon albazzi qunbul aldouri alsoosi shoba'.split())
for page in range(1, 605):
    f = f'{out}/{page}.json'
    if os.path.exists(f): continue
    for wait in (2, 5, 15, 40, 0):
        try:
            q = f'https://api.qurani.ai/gw/qh/v1/narrations-differences?pageNumber={page}&sourceNarrationEditionIdentifier=quran-hafs&targetNarrationsEditionsIdentifiers={T}'
            d = json.load(u.urlopen(u.Request(q, headers={'User-Agent': 'curl/8', 'Accept': 'application/json'}), timeout=40))
            json.dump(d['data'], open(f, 'w', encoding='utf-8'), ensure_ascii=False); break
        except Exception as e:
            print(page, e, flush=True)
            if not wait: raise
            time.sleep(wait)
    time.sleep(0.4)
print('pages', len(os.listdir(out)))
