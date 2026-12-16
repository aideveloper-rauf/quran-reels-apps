"""apps/web/public/hadith/{malik,nawawi,qudsi}.json from the public-domain hadith-api (github.com/fawazahmed0/hadith-api).
python hadith/make_small_books.py FOLDER   (FOLDER holds ara-X.min.json and eng-X.min.json saved as ara-X.json, eng-X.json)"""
import json, os, re, sys
os.makedirs('apps/web/public/hadith', exist_ok=True)
for b in ('malik', 'nawawi', 'qudsi'):
    a, e = (json.load(open(f'{sys.argv[1]}/{l}-{b}.json', encoding='utf-8')) for l in ('ara', 'eng'))
    E = {h['hadithnumber']: h for h in e['hadiths']}
    clean = lambda s: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', s)).strip()
    H = []
    for h in a['hadiths']:
        t = clean(E.get(h['hadithnumber'], {}).get('text', ''))
        if not h['text'].strip() and not t: continue
        g = [f"{x['grade']} ({x['name']})" for x in h.get('grades', []) if x.get('grade')]
        H.append([h['hadithnumber'], clean(h['text']), t, h['reference']['book'], g[0] if g else ''])
    S = {k: v for k, v in e['metadata']['sections'].items() if v}
    json.dump({'s': S, 'h': H}, open(f'apps/web/public/hadith/{b}.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    print(b, len(H), len(S), os.path.getsize(f'apps/web/public/hadith/{b}.json'), set(x[4] for x in H[:60]))
