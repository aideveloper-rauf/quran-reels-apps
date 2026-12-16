#!/usr/bin/env python3
"""Runs on the VPS once a day: copies MP3Quran's published word timings for the recitations we play.

MP3Quran offers them for download (docs.mp3quran.net, "Download timing releases in bulk") and allows every visitor and
developer to copy its material (mp3quran.net/eng/privacy, "Copyrights"). We keep our own copy, so the site does not depend
on theirs being reachable. New releases and corrections are taken over on the next run.

A surah is used only when its timings fit what we play: same size of recording file, every word known to our text, times in
order and inside the recording, ayah starts near the ayah timings. Otherwise it keeps ayah highlighting.
A repeated phrase stands again where it is heard again: the words of a file are in the order of time, not of the text.

import_timings.py [RECITER...]   (no names: all; with names: also when nothing is new)
"""
import collections, concurrent.futures, json, os, re, statistics, sys, time, urllib.request
from publish import AUDIO, CAT, DATA, HERE, TEXT, listing, load, log, save
API = 'https://api.mp3quran.net'; STATE = f'{DATA}/timing-releases.json'; ENOUGH = 100

def ask(url, method='GET'):
    for attempt in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(url, method=method, headers={'User-Agent': 'curl/8.5.0'}), timeout=120)
        except Exception as e:
            if getattr(e, 'code', 0) in (403, 404, 410) or attempt == 3: raise
            time.sleep(10 * (attempt + 1))
get = lambda url: json.load(ask(url))

def published():
    """recitation code -> surah -> (release, recitation number), the newest accepted one."""
    codes, u = {}, '/v4/recitations?limit=100'
    while u:
        p = get(API + u); codes.update((r['id'], r['code']) for r in p['data']); u = p['links'].get('next')
    out = collections.defaultdict(dict)
    for r in sorted(get(f'{API}/v4/timing-releases?limit=100')['data'], key=lambda r: r['created_at']):
        if r['text_source']['edition'] != 'hafs': continue  # word positions of another text
        for f in get(r['manifest_url'])['files']:
            if f['status'] == 'accepted' and f['recitation_id'] in codes: out[codes[f['recitation_id']]][str(f['surah'])] = [r['release'], f['recitation_id']]
    return out

def convert(n, e, basmala):
    """The site's words for one surah, in the order heard, and how many words of the text have no time."""
    if e['word_timings']['alignment']['text_source']['edition'] != 'hafs': raise ValueError('timed on the text of another riwayah')
    T, W = TEXT[n], e['word_timings']; lead = 0 if n in ('1', '9') else 4; dur = W['duration_ms']; at, pos = {}, {}
    for w in T[lead:]: pos[w[1]] = pos.get(w[1], 0) + 1; at[w[1], pos[w[1]]] = w[0]
    heard = []
    for a, ws in W['ayahs'].items():
        for p in sorted(map(int, ws)):
            for s, t, *_ in ws[str(p)]:
                if (n, a, p) == ('15', '7', 1): heard += [(s, (s + t) // 2, 7, 1), ((s + t) // 2, t, 7, 2)]  # one word there, two in our text
                else: heard.append((s, t, int(a), p + (n == '15' and a == '7')))
    if any((a, p) not in at for _, _, a, p in heard): raise ValueError('a word our text does not have')
    missing = len(set(at) - {(a, p) for _, _, a, p in heard})
    heard.sort(); out = []
    if lead:
        # the Bismillah is timed as a whole: its four words as this reciter divides them at the start of al-Fatiha
        b = next((x for x in e['ayah_timings']['ayahs'] if x[0] == 0), None); s, t = (b[1], b[2]) if b else (0, 0)
        for i in range(4): out.append([T[i][0], T[i][1], i + 1, round(s + (t - s) * basmala[i]), round(s + (t - s) * basmala[i + 1])])
    for s, t, a, p in heard: out.append([at[a, p], a, p + (lead if a == 1 else 0), s, t])
    for x, y in zip(out[lead:], out[lead + 1:]):  # a sound shared by two words belongs to the second
        if x[4] > y[3]: x[4] = y[3]
    if any(not 0 <= x[3] <= x[4] <= dur + 100 for x in out): raise ValueError('a time outside the recording')
    return [dict(zip(('wordId', 'ayah', 'position', 'startMs', 'endMs'), x)) for x in out], missing, lead

def fractions(bundle):
    """Where the four words of the Bismillah begin, as parts of its length."""
    try:
        w = [bundle['1']['word_timings']['ayahs']['1'][str(i)][0] for i in (1, 2, 3, 4)]; a, b = w[0][0], w[3][1]
        f = [(x[0] - a) / (b - a) for x in w] + [1]
        if f == sorted(f): return f
    except (KeyError, IndexError, ZeroDivisionError): pass
    return [0, .15, .3, .6, 1]

def take(r, want):
    bundles = {}; good, held = {}, {}; ref = load(f'{HERE}/ayah-times/{r}.json') if os.path.exists(f'{HERE}/ayah-times/{r}.json') else {}
    for rel, i in want.values():
        if (rel, i) not in bundles: bundles[rel, i] = get(f'https://cdn.mp3quran.net/timings/{rel}/recitations/{i}.json')['surahs']
    first = next((fractions(b) for b in bundles.values() if '1' in b), fractions({}))
    def size(n):
        try: return int(ask(f"{CAT[r]['url']}{int(n):03d}.mp3", 'HEAD').headers['Content-Length'])
        except Exception as e: return f'{type(e).__name__}'
    with concurrent.futures.ThreadPoolExecutor(6) as ex: sizes = dict(zip(want, ex.map(size, want)))
    for n in map(str, range(1, 115)):
        if n not in want: held[n] = 'no timings published'; continue
        try:
            e = bundles[tuple(want[n])][n]
            if sizes[n] != e['word_timings']['audio']['bytes']: held[n] = f"another recording file ({sizes[n]}, theirs {e['word_timings']['audio']['bytes']})"; continue
            W, missing, lead = convert(n, e, first)
            if missing > max(1, .02 * len(TEXT[n])): held[n] = f'{missing} words without a time'; continue
            if ref.get(n):
                s = {}
                for x in W[lead:]: s.setdefault(x['ayah'], x['startMs'])
                d = [abs(s[a] - ref[n][a - 1]) for a in s if a <= len(ref[n])]; far = sum(x > 3000 for x in d)
                if statistics.median(d) > 1500 or far > max(1, .05 * len(d)): held[n] = f'{far} of {len(d)} ayahs away from the ayah timings'; continue
            good[n] = {'reciter': r, 'surahNumber': int(n), 'durationMs': 0, 'ayahMethod': 'aligned', 'method': 'aligned', 'source': 'mp3quran.net', 'words': W}
        except (KeyError, TypeError, IndexError, ValueError) as e: held[n] = f'unreadable: {e!r}'
    if len(good) < ENOUGH: log('KEPT AS IT IS', r, len(good), 'good surahs', dict(list(held.items())[:4])); return False
    for n, f in good.items(): save(f'{DATA}/word-times/{r}/{n}.json', f)
    for n in held:  # an older, less exact file does not stay behind
        if os.path.exists(f'{DATA}/word-times/{r}/{n}.json'): os.remove(f'{DATA}/word-times/{r}/{n}.json')
    now = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    save(f'{DATA}/reports/{r}.json', {'source': 'mp3quran.net', 'finished': now, 'collected': now, 'published': True, 'surahs': len(good), 'held': held})
    log('PUBLISHED', r, len(good), 'surahs; held back:', held or 'none'); return True

if __name__ == '__main__':
    P = published(); state = load(STATE) if os.path.exists(STATE) else {}; names = sys.argv[1:]
    for r in names or CAT:
        code = re.search(r'/audio/(.+?)/?$', CAT[r]['url']); want = P.get(code[1] if code else '', {})
        if len(want) < ENOUGH or not names and state.get(r) == want: continue
        try: done = take(r, want)
        except Exception as e: log(r, 'not now:', type(e).__name__, str(e)[:200]); continue
        state[r] = want; save(STATE, state)
        if done: listing()
    log(sum(len(P.get(re.search(r'/audio/(.+?)/?$', c['url'])[1], {})) >= ENOUGH for c in CAT.values()), 'of', len(CAT), 'recitations have published timings')
