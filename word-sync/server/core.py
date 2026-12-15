"""Forced alignment of Quran words with a recording, from the letter probabilities of a speech model."""
import re, unicodedata
import numpy as np
LET = re.compile('[ء-غف-يٱ]')
ROM = dict(zip('ابتثجحخدذرزسشصضطظعغفقكلمنهوي', "a b t th j h kh d th r z s sh s d t z ' gh f q k l m n h w y".split()))
ROM.update({'أ': 'a', 'إ': 'i', 'آ': 'a', 'ى': 'a', 'ة': 'h', 'ؤ': "'", 'ئ': "'", 'ء': "'"})
# The disjoined letters are recited by name.
NAME = dict(ا='الف', ل='لام', م='ميم', ص='صاد', ر='را', ك='كاف', ه='ها', ي='يا', ع='عين', ط='طا', س='سين', ح='حا', ق='قاف', ن='نون')
MUQ = {'الم', 'المص', 'الر', 'المر', 'كهيعص', 'طه', 'طسم', 'طس', 'يس', 'ص', 'حم', 'عسق', 'ق', 'ن'}

def norm(w):
    w = unicodedata.normalize('NFC', w.replace('ٱ', 'ا'))
    return ''.join(c for c in w if LET.match(c))

def spoken(word, ayah, first_in_ayah):
    t = norm(word)
    return ''.join(NAME[c] for c in t) if first_in_ayah and ayah in (1, 2) and t in MUQ else t

class Letters:
    """Maps words to model letters and prepares the model's output. kind 'a' Arabic letters, 'b' romanised."""
    def __init__(self, kind, vocab, pad, sep=None):
        self.kind, self.v, self.pad, self.sep = kind, vocab, pad, sep
    def ids(self, t):
        if self.kind == 'a': return [self.v[c] for c in t if c in self.v]
        return [self.v[x] for c in t for x in ROM.get(c, '') if x in self.v]
    def prep(self, e):
        if self.kind == 'b': return e, e[:, self.pad]
        e = e.copy(); v = self.v
        # vowel marks and the word separator carry no letter: they count as 'between letters'
        non = [self.pad, self.sep] + [i for c, i in v.items() if len(c) == 1 and (unicodedata.category(c) == 'Mn' or c == 'ـ')]
        blank = np.logaddexp.reduce(e[:, non], axis=1)
        for g in ('اأإآ', 'يىئ', 'وؤ'):
            ix = [v[c] for c in g if c in v]; m = np.logaddexp.reduce(e[:, ix], axis=1)
            for k in ix: e[:, k] = m
        e[:, v['ة']] = np.logaddexp.reduce(e[:, [v[c] for c in 'هةت']], axis=1)
        return e, blank

def viterbi(e, bl, words, FWD=-25., BACK=-18., GARB=-3., open_end=False):
    """Best path through the words, with a cost for skipping ahead, going back (a repeated phrase) and
    for speech that is not in the text. Returns [(word, startFrame, endFrame, meanLogProb)] in time order."""
    N, T = len(words), len(e)
    col, kind, first, last = [], [], [], []
    for w in words:
        first.append(len(col))
        for j, c in enumerate(w):
            if j: col.append(-1); kind.append(1)
            col.append(c); kind.append(0)
        last.append(len(col) - 1)
    S = len(col); col, kind, first, last = map(np.array, (col, kind, first, last))
    isf = np.zeros(S, bool); isf[first] = True; skip = np.zeros(S, bool)
    skip[2:] = (kind[2:] == 0) & (kind[1:-1] == 1) & ~isf[2:] & (col[2:] != col[:-2])
    INF = -1e9; d = np.full(S, INF); G = np.full(N + 1, INF); R = np.full(N + 1, INF); G[0] = 0
    bp = np.zeros((T, S), np.int32); bG = np.zeros((T, N + 1), np.int8); bR = np.zeros((T, N + 1), np.int8)
    mx = e.max(1); idx = np.arange(S); ar = np.arange(N + 1)
    for t in range(T):
        em = np.where(kind == 1, bl[t], e[t][col])
        ex = np.concatenate([[INF], d[last]]); cand = np.stack([G, R, ex]); wh = cand.argmax(0); L = cand.max(0)
        pm = np.maximum.accumulate(L); pa = np.maximum.accumulate(np.where(L == pm, ar, 0)); sm = np.maximum.accumulate(L[::-1])[::-1]
        ent = L[:N].copy(); src = np.arange(N)
        f = np.concatenate([[INF], pm[:N - 1]]) + FWD; fa = np.concatenate([[0], pa[:N - 1]]); u = f > ent; ent[u] = f[u]; src[u] = fa[u]
        bk = sm[1:N + 1] + BACK; u = bk > ent
        if u.any():
            for j in np.nonzero(u)[0]: src[j] = j + 1 + int(L[j + 1:].argmax())
            ent[u] = bk[u]
        o2 = np.where(isf, INF, np.concatenate([[INF], d[:-1]])); o3 = np.where(skip, np.concatenate([[INF, INF], d[:-2]])[:S], INF)
        c = np.stack([d, o2, o3]); k = c.argmax(0); nd = c.max(0); b = idx - k; b[first] = first
        u = ent > nd[first]; nd[first[u]] = ent[u]; b[first[u]] = -1 - (src[u] * 4 + wh[src[u]]); bp[t] = b
        r = np.stack([G - 3, R, ex - 3]); bG[t] = wh; bR[t] = r.argmax(0)
        d = nd + em; G = L + bl[t]; R = r.max(0) + mx[t] + GARB
    end = np.stack([G, R, np.concatenate([[INF], d[last]])])
    if open_end: # the window may stop anywhere, also inside a word
        sc = end.max(0); i = int(sc.argmax()); s = int(d.argmax()); inside = d[s] > sc[i]
    else:
        sc = end.max(0) + np.where(ar < N, FWD, 0); i = int(sc.argmax()); inside = False
    leave = lambda i, m: ('W', int(last[i - 1])) if m == 2 else (('R' if m == 1 else 'G'), i)
    cur = ('W', s) if inside else leave(i, int(end[:, i].argmax()))
    wof = np.searchsorted(first, idx, side='right') - 1; out = []; path = []; t = T - 1
    while t >= 0:
        a, s = cur
        if a == 'W':
            path.append((t, s)); b = int(bp[t][s])
            if b < 0:
                b = -1 - b; lp = [e[x][col[y]] for x, y in path if kind[y] == 0]
                out.append((int(wof[s]), path[-1][0], path[0][0], float(np.mean(lp)))); path = []; cur = leave(b // 4, b % 4)
            else: cur = ('W', b)
        elif a == 'G': cur = leave(s, int(bG[t][s]))
        else: cur = leave(s, int(bR[t][s]))
        t -= 1
    return out[::-1]

def align_surah(e, bl, words, win=4500, commit=.6, ahead=330):
    """Whole surah in overlapping 90 s windows, so no ayah times are needed. Words: letter-id lists."""
    T, N, f, i, out = len(e), len(words), 0, 0, []
    while f < T and i < N:
        stop = min(T, f + win); final = stop == T
        ix = [k for k in range(i, min(N, i + ahead)) if words[k]]
        if not ix: break
        r = viterbi(e[f:stop], bl[f:stop], [words[k] for k in ix], open_end=True)
        r = [(ix[w], f + a, f + b, p) for w, a, b, p in r]
        if final: out += r; break
        cut = f + int((stop - f) * commit); keep = [x for x in r if x[2] < cut]
        if not keep: f = cut; continue
        out += keep; f = keep[-1][2] + 1; i = keep[-1][0] + 1
    return out
