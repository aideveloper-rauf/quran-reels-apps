"""Checks a finished reciter's files against the Quran text and puts them in apps/edge/data. Any fault: nothing is copied."""
import json, os, shutil, sys, time
r, root = sys.argv[1:3]; here = os.path.join(root, 'word-sync'); src = os.path.join(here, 'results', r); data = os.path.join(root, 'apps/edge/data')
load = lambda p: json.load(open(p, encoding='utf-8'))
TEXT = load(os.path.join(here, 'server/text.json')); rep = load(os.path.join(src, 'report.json')); bad = []
for n in map(int, rep['surahs']):
    w, a, T = load(f'{src}/word-timings/{n}.json'), load(f'{src}/timings/{n}.json'), TEXT[str(n)]
    lead = 4 if n not in (1, 9) else 0; body = w['words'][lead:]
    if [(x['wordId'], x['ayah']) for x in w['words']] != [(t[0], t[1]) for t in T]: bad.append((n, 'words differ from the text'))
    if any(y['startMs'] < x['startMs'] for x, y in zip(body, body[1:])): bad.append((n, 'times go backwards'))
    if any(not 0 <= x['startMs'] <= x['endMs'] <= w['durationMs'] for x in w['words']): bad.append((n, 'time outside the recording'))
    if [x['ayah'] for x in a['ayahs']] != sorted({t[1] for t in T}): bad.append((n, 'ayahs missing'))
weak = [n for n in rep['review'] if rep['surahs'][str(n)]['percent'] < 60]
print(f"{r}: {len(rep['surahs'])} surahs, {rep['percent']}% of words confirmed by two sources; no recording: {rep['missing'] or 'none'}; to listen to: {rep['review'] or 'none'}")
if not rep['surahs'] or rep['missing']: print('NOT copied: surahs are missing'); sys.exit(1)
if bad: print('NOT copied:', bad); sys.exit(1)
if weak: print('kept as they were (under 60% confirmed):', weak)
to = f'{data}/word-times/{r}'; at = f'{data}/ayah-times/{r}.json'; old = load(at) if os.path.exists(at) else {}
if os.path.isdir(to) or old:
    b = f"{here}/backup/{time.strftime('%Y%m%d-%H%M')}"; os.makedirs(b)
    if os.path.isdir(to): shutil.copytree(to, f'{b}/{r}')
    if old: shutil.copyfile(at, f'{b}/{r}.ayah-times.json')
os.makedirs(to, exist_ok=True)
for n in rep['surahs']:
    if int(n) in weak: continue
    w, a = load(f'{src}/word-timings/{n}.json'), load(f'{src}/timings/{n}.json')['ayahs']
    w['durationMs'] = 0  # as for the ayah times: the times are those of the file itself
    json.dump(w, open(f'{to}/{n}.json', 'w'), separators=(',', ':'))
    old[n] = [x['startMs'] for x in a] + [a[-1]['endMs']]  # ayahs start exactly where their first word does
    if n not in ('1', '9') and len(w['words']) > 4 and w['words'][4]['startMs'] > 0: old[n][0] = w['words'][4]['startMs']
json.dump(old, open(at, 'w'), separators=(',', ':'))
P = load(f'{data}/prepared.json')
if r not in P['reciters'] and not rep['missing'] and not weak:
    P['reciters'].append(r); json.dump(P, open(f'{data}/prepared.json', 'w'), separators=(',', ':'))
os.makedirs(f'{here}/collected', exist_ok=True); shutil.copyfile(f'{src}/report.json', f'{here}/collected/{r}.json')
print('copied to apps/edge/data; next: build, test, publish')
