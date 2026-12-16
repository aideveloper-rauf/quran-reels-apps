"""Meanings of the Quranic duas' ayahs in the site's languages, from Qurani.ai, unchanged: duas/translations.json."""
import json, subprocess
from concurrent.futures import ThreadPoolExecutor
E = {'ur': 'ur.jalandhry', 'id': 'id.indonesian', 'tr': 'tr.diyanet', 'fr': 'fr.hamidullah', 'ta': 'ta.tamil', 'si': 'si.naseemismail', 'bn': 'bn.bengali', 'ar': 'ar.muyassar'}
refs = sorted({p[0] for d in json.load(open('duas/quranic.json', encoding='utf-8')) for p in d['parts']}, key=lambda r: tuple(map(int, r.split(':'))))
def get(x):
    l, r = x; b = subprocess.run(['curl', '-s', '-m', '30', '--retry', '4', f'https://api.qurani.ai/gw/qh/v1/ayah/{r}/{E[l]}'], capture_output=True).stdout
    d = json.loads(b)['data']; assert d['edition']['identifier'] == E[l], (l, r); return l, r, (d['text'] or '').strip(), d['edition']['englishName']
out = {l: {'edition': E[l]} for l in E}
with ThreadPoolExecutor(4) as ex:
    for l, r, t, n in ex.map(get, [(l, r) for l in E for r in refs]):
        out[l]['by'] = n
        if t: out[l][r] = t
        else: print('empty at the source:', l, r)
json.dump(out, open('duas/translations.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=0)
for l in out: print(l, out[l]['edition'], out[l]['by'], len(out[l]) - 2, out[l]['20:114'][:120], '|', out[l]['14:41'][:90])
