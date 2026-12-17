"""Word timings for the reciters in queue.txt, the shortest surahs of all of them first, without help from any other machine.

Per surah: download the recording, run two independent speech models, align each with the verified
words, keep the starts both agree on, write the site's timing files. Everything finished is kept on
disk, so the service can be paused, stopped or restarted at any time and goes on where it was.

Ready timings come first: quran.com publishes word times for some reciters. Its recordings have other
pauses than ours, so the times are fitted to our recording ayah by ayah and used as the second source;
the second model then runs only for surahs where they do not confirm enough words.
"""
import gc, json, os, sys, time, subprocess, traceback
import numpy as np
from core import Letters, spoken, align_surah, viterbi
HOME = os.path.dirname(os.path.abspath(__file__)); os.chdir(HOME)
HZ = 50; AGREE = 200  # frames a second; ms within which both models must place a word
TEXT = json.load(open('text.json', encoding='utf-8'))  # surah -> [[wordId, ayah, word], ...]
CATALOG = json.load(open('catalog.json', encoding='utf-8'))  # recitations/catalog.json
# the shortest surahs first
ORDER = sorted(range(1, 115), key=lambda n: len(TEXT[str(n)]))
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())

def save(path, obj):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    with open(path + '.tmp', 'w') as f: json.dump(obj, f, separators=(',', ':'))
    os.replace(path + '.tmp', path)

class Models:
    def __init__(self):
        import torch
        from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
        from torchaudio.pipelines import MMS_FA
        torch.set_num_threads(int(os.environ.get('THREADS', '3'))); self.t = torch
        name = 'jonatasgrosman/wav2vec2-large-xlsr-53-arabic'
        # an old processor (our VPS) has neither int8 nor bfloat16: both models then run in full precision
        self.fast = 'fbgemm' in torch.backends.quantized.supported_engines; self.one = os.environ.get('ONE_MODEL') == '1'; self.m = {}
        self.p = Wav2Vec2Processor.from_pretrained(name)
        def b():
            m = MMS_FA.get_model().eval()
            return torch.ao.quantization.quantize_dynamic(m, {torch.nn.Linear}, dtype=torch.qint8) if self.fast else m
        # b is accurate with int8 layers but not in bfloat16; a is accurate in bfloat16
        self.make = {'a': lambda: Wav2Vec2ForCTC.from_pretrained(name).eval(), 'b': b}
        k = self.p.tokenizer; self.letters = {'a': Letters('a', k.get_vocab(), k.pad_token_id, k.word_delimiter_token_id), 'b': Letters('b', MMS_FA.get_dict(), 0)}
    def get(self, kind):
        if kind not in self.m:
            if self.one:
                # ONE_MODEL=1, for little memory: one at a time, read from disk as needed (made once by prepare())
                self.m.clear(); gc.collect(); self.m[kind] = self.t.load(f'models/{kind}.pt', mmap=True, weights_only=False)
            else: self.m[kind] = self.make[kind]()
        return self.m[kind]
    def run(self, kind, x, n=16000 * 15, c=16000 * 2):
        t, out, model = self.t, [], self.get(kind)
        for s in range(0, len(x), n):
            a = max(0, s - c); y = x[a:min(len(x), s + n + c)]
            if len(y) < 800: y = np.pad(y, (0, 800 - len(y)))
            with t.inference_mode():
                if kind == 'a':
                    with t.autocast('cpu', t.bfloat16, enabled=self.fast): l = model(self.p(y, sampling_rate=16000, return_tensors='pt').input_values).logits[0]
                else: l = model(t.from_numpy(y)[None])[0][0]
                e = t.log_softmax(l.float(), -1).numpy()
            k = (s - a) // 320; out.append(e[k:k + (n // 320 if s + n < len(x) else len(e))])
        return np.concatenate(out).astype('f4')

def prepare():
    m = Models(); os.makedirs('models', exist_ok=True)
    from torch.nn.utils import parametrize
    for k in 'ab':
        net = m.make[k]()
        for x in list(net.modules()):  # the weight of the position layer is computed on every use; store its value
            if parametrize.is_parametrized(x):
                for n in list(x.parametrizations): parametrize.remove_parametrizations(x, n)
                x._load_state_dict_pre_hooks.clear()  # only for loading old weight files, and cannot be saved
        m.t.save(net, f'models/{k}.pt'); del net, x; gc.collect()

class SourceDown(Exception): pass

def audio(reciter, n):
    """The recording the site plays. None only if the catalogue has none; a refusal stops the work instead."""
    get = lambda u, *a: subprocess.run(['curl', '-sL', '-m', '900', '--retry', '5', '--retry-delay', '10', *a, '-w', '%{http_code}', u], capture_output=True, text=True)
    url = next((f"{r['url']}{n:03d}.mp3" for r in CATALOG if r['id'] == reciter), None)
    if not url: return None
    r = get(url, '-o', 'audio.mp3')
    if r.stdout == '404': return None
    if r.stdout != '200' or os.path.getsize('audio.mp3') < 5000: raise SourceDown(f'{url} answers {r.stdout}')
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'audio.mp3', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    os.remove('audio.mp3'); return np.frombuffer(pcm, dtype=np.float32).copy()

# our reciter -> quran.com recitation
READY = {}  # off: Quran Foundation's terms (20 Nov 2026) do not allow keeping their timings over a week

def ready(reciter, n, a):
    """quran.com's word times fitted to our recording with the times of model a: [[word, ms], ...]."""
    if reciter not in READY or os.environ.get('NOREADY'): return []
    try:
        r = subprocess.run(['curl', '-sL', '-m', '60', '--retry', '3', f'https://api.quran.com/api/qdc/audio/reciters/{READY[reciter]}/audio_files?chapter={n}&segments=true'], capture_output=True).stdout
        q = {}
        for v in json.loads(r)['audio_files'][0]['verse_timings']:
            for g in v['segments']:
                if len(g) == 3: q.setdefault((int(v['verse_key'].split(':')[1]), g[0]), g[1])
    except Exception as e: print(now(), reciter, n, 'no ready timings:', e, flush=True); return []
    W, lead, seen, ayahs = TEXT[str(n)], 4 if n not in (1, 9) else 0, {}, {}
    for x in a: seen.setdefault(x[0], x[1])
    for k in range(lead, len(W)): ayahs.setdefault(W[k][1], []).append(k)
    out = []
    for y, ks in ayahs.items():
        if max([p for (v, p) in q if v == y] or [0]) > len(ks): continue  # counted differently
        t = [(k, q[(y, i + 1)]) for i, k in enumerate(ks) if (y, i + 1) in q]; d = [v - seen[k] for k, v in t if k in seen]
        # with fewer than 4 words in common the fit would confirm itself
        if len(d) >= 4: shift = int(np.median(d)); out += [[k, v - shift] for k, v in t]
    return out

def measure(models, reciter, n):
    x = audio(reciter, n)
    if x is None: return None
    W = TEXT[str(n)]; own = lambda k: k == 0 or W[k - 1][1] != W[k][1] or (W[k][1] == 1 and n not in (1, 9) and k == 4)
    words = [spoken(w[2], w[1], own(k)) for k, w in enumerate(W)]; out = {'surah': n, 'audioMs': round(len(x) / 16)}; em, ids = {}, {}
    for m in 'ab':
        if m == 'b':
            out['q'] = ready(reciter, n, out['a']); out['b'] = []
            if out['q']:
                r = finish(reciter, out, write=False)
                if r['percent'] >= 85 and r['longestGap'] <= 25: break
        L = models.letters[m]; em[m] = e, bl = L.prep(models.run(m, x)); ids[m] = [L.ids(w) for w in words]
        out[m] = [[w, a * 20, (b + 1) * 20, round(p, 2)] for w, a, b, p in align_surah(e, bl, ids[m])]
    if out['b']: retry(out, em, ids, len(W))
    return out

def agreed(N, a, b):
    """Starts by word in each source, and the words both place at the same moment (longest run in time order)."""
    A, B = {}, {}
    for src, D in ((a, A), (b, B)):
        for x in src: D.setdefault(x[0], []).append(x[1])
    c = sorted((k, max(0, min(x, y))) for k in range(N) for x in A.get(k, []) for y in B.get(k, []) if abs(x - y) < AGREE)
    best, prev = [], []
    for i, (k, t) in enumerate(c):
        b, p = 1, -1
        for j in range(max(0, i - 60), i):
            if c[j][0] < k and c[j][1] < t and best[j] + 1 > b: b, p = best[j] + 1, j
        best.append(b); prev.append(p)
    st, i = {}, int(np.argmax(best)) if best else -1
    while i >= 0: st[c[i][0]] = c[i][1]; i = prev[i]
    return A, B, st

def retry(out, em, ids, N):
    """A passage a model passed over, between two confirmed words, is aligned again with skipping made costly."""
    _, _, st = agreed(N, out['a'], out['b']); ks = sorted(st); T = len(em['a'][0])
    for i, j in zip([None] + ks, ks + [None]):
        lo, hi = (0 if i is None else i), (N if j is None else j)
        if hi - lo < 4 or i is None and hi < 7: continue
        fa, fb = (0 if i is None else st[i] // 20), (T if j is None else st[j] // 20)
        if fb - fa < 25 or fb - fa > 45000: continue
        for m in 'ab':
            have = {x[0] for x in out[m] if lo <= x[0] < hi and fa * 20 <= x[1] < fb * 20}
            if len(have) > .8 * (hi - lo): continue
            ix = [k for k in range(lo, hi) if ids[m][k]]; e, bl = em[m]
            new = [[ix[w], (fa + a) * 20, (fa + b + 1) * 20, round(p, 2)] for w, a, b, p in viterbi(e[fa:fb], bl[fa:fb], [ids[m][k] for k in ix], FWD=-80., BACK=-40., GARB=-8.)]
            if len({x[0] for x in new}) > len(have): out[m] = [x for x in out[m] if not fa * 20 <= x[1] < fb * 20] + new

def finish(reciter, r, write=True):
    """Site files (ayah and word timings) and a quality report from the two measurements."""
    n, dur, W = r['surah'], r['audioMs'], TEXT[str(r['surah'])]; N = len(W)
    A, B, st = agreed(N, r['a'], r['b'] + r.get('q', []))
    lead = 4 if n not in (1, 9) else 0  # our text opens these surahs with the Bismillah
    heard = sum(k in st for k in range(lead)) >= 2 if lead else False
    body = range(lead, N); s = [None] * N
    anchors = [(-1, 0)] + [(k, st[k]) for k in (range(N) if heard else body) if k in st] + [(N, dur)]
    for (i, a), (j, b) in zip(anchors, anchors[1:]):
        span = [k for k in range(max(i, 0), j) if heard or k >= lead]; tot = sum(len(W[k][2]) + 1 for k in span) or 1; at = 0
        for k in span:
            s[k] = st.get(k, round(a + (b - a) * at / tot)); at += len(W[k][2]) + 1
    # a word only one model heard keeps that time where it fits between its neighbours
    one = 0
    for k in range(N):
        if k in st or s[k] is None: continue
        lo = max((s[j] for j in range(max(0, k - 1), k) if s[j] is not None), default=0)
        hi = next((st[j] for j in range(k + 1, N) if j in st), dur); t = [x for x in A.get(k, []) + B.get(k, []) if lo + 60 <= x <= hi - 60]
        if t: s[k] = t[0]; one += 1
        elif s[k] <= lo: s[k] = min(lo + 60, hi)
    top = 0
    for k in range(N):
        if s[k] is not None: top = s[k] = min(max(s[k], top), dur)
    ends = {}; order = [k for k in range(N) if s[k] is not None]
    for k, q in zip(order, order[1:] + [None]): ends[k] = s[q] if q is not None else dur
    ayahs, starts = [], {}
    for k in body: starts.setdefault(W[k][1], s[k])
    ids = sorted(starts)
    for a, q in zip(ids, ids[1:] + [None]): ayahs.append({'ayah': a, 'startMs': starts[a] if a > 1 or heard else 0, 'endMs': starts[q] if q else dur})
    at = {'reciter': reciter, 'surahNumber': n, 'durationMs': dur, 'method': 'aligned', 'ayahs': ayahs}
    if heard: at['bismillah'] = {'startMs': s[0], 'endMs': starts[1]}
    pos, words = {}, []
    for k, w in enumerate(W):
        pos[w[1]] = pos.get(w[1], 0) + 1; a, b = (s[k], ends[k]) if s[k] is not None else (ayahs[0]['startMs'],) * 2
        words.append({'wordId': w[0], 'ayah': w[1], 'position': pos[w[1]], 'startMs': a, 'endMs': b})
    if write:
      save(f'results/{reciter}/timings/{n}.json', at)
      save(f'results/{reciter}/word-timings/{n}.json', {'reciter': reciter, 'surahNumber': n, 'durationMs': dur, 'ayahMethod': 'aligned', 'method': 'aligned', 'words': words})
    ok = sum(k in st for k in body); gap = max((j - i - 1 for (i, _), (j, _) in zip(anchors, anchors[1:])), default=0)
    return {'words': len(body), 'verified': ok, 'oneSource': one, 'models': 2 if r['b'] else 1, 'percent': round(100 * ok / len(body), 1), 'longestGap': gap, 'bismillah': heard}

def status(**k): save('status.json', {'updated': now(), **k})

def write_report(r, surahs, missing, name, **k):
    report = {n: finish(r, json.load(open(f'work/{r}/{n}.json')), write=name == 'report') for n in surahs}
    W = sum(x['words'] for x in report.values()); V = sum(x['verified'] for x in report.values())
    save(f'results/{r}/{name}.json', {'reciter': r, **k, 'percent': round(100 * V / max(W, 1), 1), 'missing': missing,
         'review': [n for n, x in report.items() if x['percent'] < 85 or x['longestGap'] > 25], 'surahs': report})
    return 100 * V / max(W, 1)

def main():
    """The shortest surahs of every reciter first, the long ones last. A finished surah can be published at once (partial.json)."""
    models = None; only = sys.argv[1:]  # optional: RECITER SURAH... (a test)
    have = lambda r, n, k='json': os.path.exists(f'work/{r}/{n}.{k}')
    while True:
        queue = [only[0]] if only else [l.split('#')[0].strip() for l in open('queue.txt') if l.split('#')[0].strip()]
        todo = [r for r in queue if only or not os.path.exists(f'results/{r}/report.json')]
        for r in todo if not only else []:  # everything measured: the final report
            if all(have(r, n) or have(r, n, 'missing') for n in ORDER):
                done = [n for n in ORDER if have(r, n)]
                if not done: raise SourceDown(f'no recording of {r} at all')
                v = write_report(r, done, [n for n in ORDER if not have(r, n)], 'report', finished=now())
                print(now(), 'RECITER DONE', r, f'{v:.1f}% verified', flush=True)
        todo = [r for r in todo if only or not os.path.exists(f'results/{r}/report.json')]
        nxt = next(((r, n) for n in ([int(x) for x in only[1:]] or ORDER) for r in todo if not have(r, n) and not have(r, n, 'missing')), None)
        if not nxt:
            if not only: status(state='all done', queued=0); print(now(), 'queue finished', flush=True)
            return
        r, n = nxt
        if not only: status(state='working', reciter=r, surah=n, queued=len(todo) - 1, left=sum(not have(q, k) and not have(q, k, 'missing') for q in todo for k in ORDER))
        if models is None: models = Models()
        t = time.time(); m = measure(models, r, n)
        if m is None:
            os.makedirs(f'work/{r}', exist_ok=True); open(f'work/{r}/{n}.missing', 'w').close(); print(now(), r, n, 'no recording', flush=True); continue
        save(f'work/{r}/{n}.json', m); q = finish(r, m)
        print(now(), r, n, f"audio {m['audioMs'] / 1000:.0f}s in {time.time() - t:.0f}s", q, flush=True)
        if not only: write_report(r, [k for k in ORDER if have(r, k)], [], 'partial')

if __name__ == '__main__':
    try: prepare() if sys.argv[1:] == ['prepare'] else main()
    except SourceDown as e:
        # nothing is marked as done; the service stays off until it is started again
        print(now(), 'SOURCE DOWN', e, flush=True); status(state='stopped: recordings not available', detail=str(e))
