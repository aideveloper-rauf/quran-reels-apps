"""Writes the Qira'at page's data to apps/web/public/qiraat from what fetch_texts.py and fetch_differences.py collected.
python qiraat/make_data.py TEXTS DIFFERENCES
  NARRATION/SURAH.json   {t: ayah texts in this narration's own numbering, h: [first, last] Hafs ayah each one covers}
  differences/SURAH.json {c: [how it is read], d: [[Hafs ayah, [word numbers], words, [narrations], index in c]]}
  times/RECITER.json     {surah: [start of ayah 1, 2, ..., end of the last] in ms}, only where the recording's ayahs
                         are those of the narration's text
  index.json             {times: {reciter: surahs}, rules: {narration: [[count, how it is read, example words, surah:ayah]]}}"""
import collections, difflib, glob, json, os, re, shutil, sys
sys.stdout.reconfigure(encoding='utf-8')
here = os.path.dirname(os.path.abspath(__file__)); src, dif = sys.argv[1:3]; out = f'{here}/../apps/web/public/qiraat'
NARR = 'warsh qaloon albazzi qunbul aldouri alsoosi shoba'.split()
AR = {'ورش عن نافع': 'warsh', 'قالون عن نافع': 'qaloon', 'البزي عن ابن كثير': 'albazzi', 'قنبل عن ابن كثير': 'qunbul', 'الدوري عن أبي عمرو': 'aldouri', 'السوسي عن أبي عمرو': 'alsoosi', 'شعبة عن عاصم': 'shoba'}
load = lambda f: json.load(open(f, encoding='utf-8'))
def save(f, d):
    os.makedirs(os.path.dirname(f'{out}/{f}'), exist_ok=True)
    json.dump(d, open(f'{out}/{f}', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
shutil.rmtree(out, ignore_errors=True)
T = {n: load(f'{src}/text-{n}.json') for n in NARR + ['hafs']}
# The consonants that all narrations share, so that a word can be found in another narration.
bone = lambda w: re.sub('[^بةتثجحخدذرزسشصضطظعغفقكلمنه]', '', w.replace('ٱ', ''))
def words(ayahs): return [(bone(w) or '-', i + 1) for i, t in enumerate(ayahs) for w in t.split() if re.search('[ء-ي]', w)]
span = {}
for n in NARR:
    for s in map(str, range(1, 115)):
        a, h = words(T[n][s]), words(T['hafs'][s]); m = difflib.SequenceMatcher(None, [x[0] for x in a], [x[0] for x in h], autojunk=False)
        at = {}
        for i, j, k in m.get_matching_blocks():
            for x in range(k): at.setdefault(a[i + x][1], []).append(h[j + x][1])
        r = [[min(at[i]), max(at[i])] if i in at else None for i in range(1, len(T[n][s]) + 1)]
        for i, x in enumerate(r):
            if x is None: p = r[i - 1][1] if i else 1; r[i] = [p, p]; print('unmatched ayah', n, s, i + 1, T[n][s][i][:40])
        # every Hafs ayah is covered, in order, without gaps of more than the next ayah
        assert all(x[0] <= y[0] and x[1] <= y[1] and y[0] - x[1] <= 1 for x, y in zip(r, r[1:])), (n, s, [(i, x, y) for i, (x, y) in enumerate(zip(r, r[1:])) if not (x[0] <= y[0] and x[1] <= y[1] and y[0] - x[1] <= 1)][:5])
        assert r[-1][1] == len(T['hafs'][s]) and r[0][0] <= 2, (n, s, r[0], r[-1])
        span[n, s] = r; save(f'{n}/{s}.json', {'t': T[n][s], 'h': r})

by = collections.defaultdict(dict); rules = collections.defaultdict(dict); skipped = 0
for p in range(1, 605):
    for x in load(f'{dif}/{p}.json'):
        if not x['words']: skipped += 1; continue
        n = AR[x['narrator_name']]; c = x['difference_content'].strip()
        seen = {tuple(map(int, w['location'].split(':'))): w['text'] for w in x['words']}; L = sorted(seen); s, a = L[0][:2]
        k = (a, tuple(l[2] for l in L if l[1] == a), ' '.join(seen[l] for l in L), c)
        by[s].setdefault(k, []).append(NARR.index(n)) if NARR.index(n) not in by[s].get(k, []) else None
        r = rules[n].setdefault(c, [0, []]); r[0] += 1
        if k[2] not in [e[0] for e in r[1]] and len(r[1]) < 3: r[1].append((k[2], f'{s}:{a}'))
total = 0
for s, d in by.items():
    C = []; rows = []
    for (a, w, t, c), ns in sorted(d.items(), key=lambda x: (x[0][0], x[0][1])):
        if c not in C: C.append(c)
        rows.append([a, list(w), t, sorted(ns), C.index(c)]); total += 1
    save(f'differences/{s}.json', {'c': C, 'd': rows})
for s in range(1, 115):
    if s not in by: save(f'differences/{s}.json', {'c': [], 'd': []}); print('no differences in', s)

cat = {r['id']: r for r in load(f'{here}/../recitations/catalog.json')}; have = {}
for f in sorted(glob.glob(f'{src}/times-*.json')):
    i = re.search('times-(.*).json', f)[1]; n = cat[i]['narrator']; t = load(f); o = {}
    for s, v in t.items():
        v = sorted((x['ayah'], x['start_time'], x['end_time']) for x in v if x['ayah'] > 0); st = [x[1] for x in v]
        if n not in T or [x[0] for x in v] != list(range(1, len(T[n][s]) + 1)) or any(b <= a for a, b in zip(st, st[1:])) or v[-1][2] <= st[-1]: continue
        # The same number of ayahs may still be divided elsewhere: reading time must go with the length of the text.
        d = [b - a for a, b in zip(st, st[1:] + [v[-1][2]])]; ln = [len(re.sub('[^ء-ي]', '', x)) for x in T[n][s]]; rate = sorted(x / max(y, 4) for x, y in zip(d, ln))[len(d) // 2]
        off = [k + 1 for k, (x, y) in enumerate(zip(d, ln)) if y >= 12 and not 0.38 < x / y / rate < 2.6]
        if off: print('left out', i, s, 'ayah', off[:6]); continue
        o[s] = st + [v[-1][2]]
    if o: save(f'times/{i}.json', o); have[i] = [int(s) for s in o]
save('index.json', {'times': have, 'rules': {n: [[k, c, [e[0] for e in ex], ex[0][1]] for c, (k, ex) in sorted(d.items(), key=lambda x: -x[1][0])[:12]] for n, d in rules.items()}})
print('differences', total, 'without words', skipped, {k: len(v) for k, v in have.items()})
