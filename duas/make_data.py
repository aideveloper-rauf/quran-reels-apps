"""Writes the Dua Library's own data: apps/web/src/data/quranic-duas.json, from quranic.json and the timings made by cut.py.
`python duas/make_data.py FOLDER` (FOLDER = the N.json files copied from the compute server)."""
import json, os, sys
D = json.load(open('duas/quranic.json', encoding='utf-8'))
S = {s['surahNumber']: s for s in json.load(open('apps/edge/data/quran/surahs.json', encoding='utf-8'))['surahs']}
out, missing = [], []
for d in D:
    s = S[int(d['ref'].split(':')[0])]; f = f"{sys.argv[1]}/{d['id']}.json" if len(sys.argv) > 1 else ''
    o = {k: d[k] for k in ('id', 'key', 'title', 'titleAr', 'themes', 'ref', 'ar', 'en', 'tr')}
    o |= {'surah': s['nameTransliteration'], 'surahAr': s['nameArabic'], 't': []}
    r = json.load(open(f)) if os.path.exists(f) else {'ok': False}
    if r['ok']:
        last = -1
        for k, a, b in r['times']: # times must run forward and stay inside the clip
            assert last <= a < b <= r['ms'] + 60 and k < r['words'], (d['id'], k, a, b); last = a; o['t'] += [0, k, a, b]
        o['ms'] = r['ms']; assert r['words'] == sum(map(len, d['ar']))
    else: missing.append(d['ref'])
    out.append(o)
json.dump(out, open('apps/web/src/data/quranic-duas.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'duas; without audio:', missing)

# Meanings in the other languages: whole ayahs, unchanged ('part' = duas that are only a part of their ayahs).
A, T = (json.load(open(f'duas/{f}.json', encoding='utf-8')) for f in ('ayahs', 'translations'))
m = {'part': [d['id'] for d in D if any(p[1] or p[2] < len(A[p[0]]['ar']) - 1 for p in d['parts'])]}
for l, t in T.items(): m[l] = {d['id']: '\n'.join(t[p[0]] for p in d['parts']) for d in D if all(p[0] in t for p in d['parts'])}
json.dump(m, open('apps/web/src/data/quranic-dua-meanings.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
print({l: len(x) for l, x in m.items()})
