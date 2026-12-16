"""On the compute server, in ~/wordsync: cuts each Quranic dua out of Mishary Alafasy's recitation and times its words.
Both speech models hear the ayahs with a margin; a word's time is kept only where they agree (as for the surahs)."""
import json, os, subprocess, sys
import numpy as np
import wordsync as ws
from core import spoken, align_surah
OUT = os.path.expanduser('~/duas'); R = 'ar.alafasy.hafs'; os.makedirs(OUT + '/clips', exist_ok=True)
D = json.load(open(OUT + '/quranic.json', encoding='utf-8')); REF = json.load(open(OUT + '/ayah-times.json')); M = None; pcm = {}
for d in D:
    f = f"{OUT}/{d['id']}.json"
    if os.path.exists(f): continue
    M = M or ws.Models(); s = int(d['ref'].split(':')[0]); ays = [int(p[0].split(':')[1]) for p in d['parts']]
    if s not in pcm: pcm = {s: ws.audio(R, s)}
    full, ref = pcm[s], REF[str(s)]; a0 = max(0, ref[ays[0] - 1] - 2500); a1 = min(len(full) // 16, ref[ays[-1]] + 2500); x = full[a0 * 16:a1 * 16]
    W = [w for w in ws.TEXT[str(s)] if w[1] in ays]; lead = 4 if ays[0] == 1 and s not in (1, 9) else 0; W = W[lead:]
    words = [spoken(w[2], w[1], k == 0 or W[k - 1][1] != w[1]) for k, w in enumerate(W)]; o, em, ids = {}, {}, {}
    for m in 'ab':
        L = M.letters[m]; em[m] = e, bl = L.prep(M.run(m, x)); ids[m] = [L.ids(w) for w in words]
        o[m] = [[w, a * 20, (b + 1) * 20, round(p, 2)] for w, a, b, p in align_surah(e, bl, ids[m])]
    ws.retry(o, em, ids, len(W)); A, B, st = ws.agreed(len(W), o['a'], o['b'])
    want = []; base = 0 # indexes in W of the words of the dua
    for p, y in zip(d['parts'], ays): want += range(base + p[1], base + p[2] + 1); base += sum(w[1] == y for w in W)
    first, last = want[0], want[-1]; t0 = st.get(first); ends = [q[2] for m in 'ab' for q in o[m] if q[0] == last and last in st and abs(q[1] - st[last]) < 250]
    nxt = min([st[k] for k in st if k > last] or [len(x) // 16])
    ok = sum(k in st for k in want); res = {'id': d['id'], 'ref': d['ref'], 'words': len(want), 'confirmed': ok, 'ok': t0 is not None and bool(ends)}
    if res['ok']:
        b = max(0, t0 - (200 if first == 0 else 50)); e = min(max(ends) + 900, max(nxt - 40, max(ends)))
        times = [[k - first, st[k] - b, (min([st[j] for j in st if j > k] + [e])) - b] for k in want if k in st]
        res |= {'fromMs': a0 + b, 'ms': e - b, 'times': times}
        y = x[b * 16:e * 16].copy(); n = 16 * 40; y[:n] *= np.linspace(0, 1, n); y[-n * 3:] *= np.linspace(1, 0, n * 3)
        src = f'/tmp/dua-{s}.mp3'
        if not os.path.exists(src): subprocess.run(['curl', '-sfL', '-o', src, next(c['url'] for c in ws.CATALOG if c['id'] == R) + f'{s:03d}.mp3'], check=True)
        dur = (e - b) / 1000; F = f'atrim=start={(a0 + b) / 1000}:duration={dur},asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st={dur - .15}:d=0.15'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', F, '-map_metadata', '-1', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '80k', f"{OUT}/clips/{d['id']}.mp3"], check=True)
    json.dump(res, open(f, 'w')); print(d['id'], d['ref'], {k: v for k, v in res.items() if k not in ('times', 'id', 'ref')}, flush=True)
print('ALL DUAS DONE', flush=True)
