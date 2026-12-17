#!/usr/bin/env python3
"""Runs on the VPS once an hour: fetches reciters the word-sync server has finished, checks every surah and publishes
the good ones. Also lists the recitations whose copy on this server is complete. The site reads both from ready.json.

A surah is held back (it keeps ayah highlighting) when a check fails: words must equal the Quran text one for one, times must
go forwards and stay inside the recording, two independent models must confirm 85% of the words, and the ayah starts
must agree with MP3Quran's own ayah timings. A reciter with fewer than 100 good surahs waits for a person.

Without the file /etc/recitation-publish/auto, a checked reciter only waits in DATA/waiting/ for approval.
The word-sync server is never woken: it is contacted only while it is running, and not once everything is collected.
"""
import io, json, os, re, statistics, subprocess, sys, tarfile, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.environ.get('DATA', '/srv/recitation-data'); AUDIO = os.environ.get('AUDIO', '/srv/recitations')
CRED = os.environ.get('CREDENTIALS_DIRECTORY', ''); AUTO = os.path.exists('/etc/recitation-publish/auto')
load = lambda p: json.load(open(p, encoding='utf-8'))
log = lambda *a: print(*a, flush=True)
TEXT = load(f'{HERE}/text.json'); CAT = {r['id']: r for r in load(f'{HERE}/catalog.json')}

def save(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + '.tmp', 'w') as f: json.dump(obj, f, separators=(',', ':'))
    os.chmod(path + '.tmp', 0o644); os.replace(path + '.tmp', path)

def check(n, w, q, ref):
    """(site file, None) or (None, reason)."""
    T, lead = TEXT[n], 0 if n in ('1', '9') else 4; W, dur = w['words'], w['durationMs']
    if [(x['wordId'], x['ayah']) for x in W] != [(t[0], t[1]) for t in T]: return None, 'words differ from the text'
    S = [x['startMs'] for x in W[lead:]]
    if not all(type(x[k]) is int and 0 <= x[k] <= dur for x in W for k in ('startMs', 'endMs')): return None, 'time outside the recording'
    if any(b < a for a, b in zip(S, S[1:])) or any(x['endMs'] < x['startMs'] for x in W): return None, 'times go backwards'
    if q['percent'] < 85: return None, f"{q['percent']}% confirmed"
    if ref:
        s = {}
        for x in W[lead:]: s.setdefault(x['ayah'], x['startMs'])
        d = [abs(s[a] - ref[a - 1]) for a in s]; far = sum(x > 3000 for x in d)
        if statistics.median(d) > 1500 or far > max(1, .05 * len(d)): return None, f'{far} of {len(d)} ayahs away from the ayah timings'
    pos, out = {}, []
    for x in W: pos[x['ayah']] = pos.get(x['ayah'], 0) + 1; out.append({'wordId': x['wordId'], 'ayah': x['ayah'], 'position': pos[x['ayah']], 'startMs': x['startMs'], 'endMs': x['endMs']})
    return {'surahNumber': int(n), 'durationMs': 0, 'ayahMethod': 'aligned', 'method': 'aligned', 'words': out}, None

def take(r, files):
    rep = files['report.json']; ref = load(f'{HERE}/ayah-times/{r}.json') if os.path.exists(f'{HERE}/ayah-times/{r}.json') else {}
    good, held = {}, {}
    for n in map(str, range(1, 115)):
        if n not in rep['surahs'] or f'word-timings/{n}.json' not in files: held[n] = 'not measured'; continue
        try: f, why = check(n, files[f'word-timings/{n}.json'], rep['surahs'][n], ref.get(n))
        except (KeyError, TypeError, IndexError, ValueError) as e: f, why = None, f'unreadable: {e!r}'
        if f: good[n] = {'reciter': r, **f}
        else: held[n] = why
    to = 'word-times' if AUTO and len(good) >= 100 else 'waiting'
    for n, f in good.items(): save(f'{DATA}/{to}/{r}/{n}.json', f)
    save(f'{DATA}/reports/{r}.json', {'finished': rep['finished'], 'percent': rep['percent'], 'published': to == 'word-times', 'surahs': len(good), 'held': held, 'collected': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})
    log('RECITER', r, 'PUBLISHED' if to == 'word-times' else 'WAITING FOR APPROVAL', f"{len(good)} surahs, {rep['percent']}% of words confirmed; held back:", held or 'none')

def parts(source, lines, get):
    """Reciters still being measured: their good surahs go live at once; the others keep ayah highlighting."""
    if not AUTO: return
    p = f'{DATA}/parts.json'; seen = load(p) if os.path.exists(p) else {}
    for l in lines:
        r, n = l.split()
        if r not in CAT or os.path.exists(f'{DATA}/reports/{r}.json') or seen.get(r) == n: continue
        files = unpack(get(r)); rep = files['partial.json']; ref = load(f'{HERE}/ayah-times/{r}.json') if os.path.exists(f'{HERE}/ayah-times/{r}.json') else {}
        have = set(os.listdir(f'{DATA}/word-times/{r}')) if os.path.isdir(f'{DATA}/word-times/{r}') else set(); new, held = [], {}
        for k in rep['surahs']:
            if f'{k}.json' in have or f'word-timings/{k}.json' not in files: continue
            try: f, why = check(k, files[f'word-timings/{k}.json'], rep['surahs'][k], ref.get(k))
            except (KeyError, TypeError, IndexError, ValueError) as e: f, why = None, f'unreadable: {e!r}'
            if f: save(f'{DATA}/word-times/{r}/{k}.json', {'reciter': r, **f}); new.append(k)
            else: held[k] = why
        seen[r] = n; save(p, seen); log('PART', source, r, len(new), 'new surahs live; held back:', held or 'none')

def box(cmd):
    user = open(f'{CRED}/ssh-user').read().strip()
    return subprocess.run(['ssh', '-F', '/dev/null', '-T', '-p', '2222', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30', '-o', 'StrictHostKeyChecking=yes', '-o', f'UserKnownHostsFile={HERE}/known_hosts', f'{user}@ssh.instabox.sh', cmd], capture_output=True, check=True, timeout=600).stdout

LOCAL = '/opt/wordsync/results' # reciters measured on this server itself (word-sync/vps)
def collect_local():
    for r in sorted(os.listdir(LOCAL)) if os.path.isdir(LOCAL) else []:
        if r not in CAT or os.path.exists(f'{DATA}/reports/{r}.json') or not os.path.exists(f'{LOCAL}/{r}/report.json'): continue
        take(r, {'report.json': load(f'{LOCAL}/{r}/report.json'), **{f'word-timings/{f}': load(f'{LOCAL}/{r}/word-timings/{f}') for f in os.listdir(f'{LOCAL}/{r}/word-timings') if re.fullmatch(r'\d{1,3}\.json', f)}})

def unpack(tar):
    files = {}
    with tarfile.open(fileobj=io.BytesIO(tar)) as t:
        for m in t: # read in memory, by exact name only
            if m.isfile() and m.size < 5e6 and re.fullmatch(r'(?:report|partial)\.json|word-timings/\d{1,3}\.json', m.name): files[m.name] = json.load(t.extractfile(m))
    return files

SECOND = 'collector@135.126.87.94' # the second VPS (word-sync/vps2); its key there can only run serve.sh
def collect_second():
    ask = lambda cmd: subprocess.run(['ssh', '-F', '/dev/null', '-T', '-i', f'{CRED}/vps2-key', '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30', '-o', 'StrictHostKeyChecking=yes', '-o', f'UserKnownHostsFile={HERE}/known_hosts', SECOND, cmd], capture_output=True, check=True, timeout=600).stdout
    for r in ask('list').decode().split():
        if r in CAT and not os.path.exists(f'{DATA}/reports/{r}.json'): take(r, unpack(ask(f'get {r}')))
    parts('vps2', ask('parts').decode().splitlines(), lambda r: ask(f'part {r}'))

def collect():
    if os.path.exists(f'{DATA}/all-collected'): return
    q = urllib.request.Request('https://api.instabox.sh/v1/machines', headers={'X-API-Key': open(f'{CRED}/key').read().strip(), 'User-Agent': 'curl/8.5.0'})
    if json.load(urllib.request.urlopen(q, timeout=60))['machines'][0]['state'] != 'running': return
    o = box('cd ~/wordsync/results && for f in */report.json; do [ -f "$f" ] && echo "$f"; done; echo "== $(cat ../status.json)"').decode(); names, state = o.split('== ')
    early()
    for r in [x.split('/')[0] for x in names.split()]:
        if r not in CAT or os.path.exists(f'{DATA}/reports/{r}.json'): continue
        take(r, unpack(box(f'cd ~/wordsync/results/{r} && tar cf - report.json word-timings')))
    under = box('cd ~/wordsync/results && for f in */partial.json; do r="${f%/partial.json}"; [ -f "$f" ] && [ ! -f "$r/report.json" ] && echo "$r $(ls "$r/word-timings" | wc -l)"; done; true').decode().splitlines()
    parts('instabox', under, lambda r: box(f'cd ~/wordsync/results/{r} && tar cf - partial.json word-timings'))
    if json.loads(state).get('state') == 'all done': save(f'{DATA}/all-collected', True); log('every reciter is collected')

def early():
    """The reciter named in /etc/recitation-publish/early: finished surahs go live one by one, for the owner to test."""
    p = '/etc/recitation-publish/early'; r = open(p).read().strip() if os.path.exists(p) else ''
    if r not in CAT or os.path.exists(f'{DATA}/reports/{r}.json'): return
    ref = load(f'{HERE}/ayah-times/{r}.json'); have = set(os.listdir(f'{DATA}/word-times/{r}')) if os.path.isdir(f'{DATA}/word-times/{r}') else set()
    files, pct = {}, {}
    with tarfile.open(fileobj=io.BytesIO(box(f'cd ~/wordsync/results/{r} && tar cf - word-timings'))) as t:
        for m in t:
            k = re.fullmatch(r'word-timings/(\d{1,3})\.json', m.name)
            if k and m.isfile() and m.size < 5e6 and f'{k[1]}.json' not in have: files[k[1]] = json.load(t.extractfile(m))
    for l in box(f"grep -F ' {r} ' ~/wordsync/log").decode().splitlines():
        k = re.search(r" (\d+) audio .*'percent': ([\d.]+)", l)
        if k: pct[k[1]] = float(k[2]) # the last measurement counts
    for n, w in files.items():
        f, why = check(n, w, {'percent': pct.get(n, 0)}, ref.get(n))
        if f: save(f'{DATA}/word-times/{r}/{n}.json', {'reciter': r, **f})
        log('early', r, n, why or 'published')

def listing():
    ls = lambda p: sorted(os.listdir(p)) if os.path.isdir(p) else []
    done = lambda r: os.path.exists(f'{DATA}/reports/{r}.json') and load(f'{DATA}/reports/{r}.json')['published']
    W = [r for r in ls(f'{DATA}/word-times') if r in CAT]; new = {'words': [r for r in W if done(r)], 'early': [r for r in W if not done(r)], 'audio': [r for r in ls(AUDIO) if r in CAT and os.path.exists(f'{AUDIO}/{r}/ready')]}
    p = f'{DATA}/ready.json'
    if not os.path.exists(p) or load(p) != new: save(p, new); log('site list:', len(new['words']), 'reciters with words,', len(new['audio']), 'copied recitations')

if __name__ == '__main__':
    if sys.argv[1:2] == ['approve']: # publish a waiting reciter
        r = sys.argv[2]; rep = load(f'{DATA}/reports/{r}.json')
        for f in os.listdir(f'{DATA}/waiting/{r}'): save(f'{DATA}/word-times/{r}/{f}', load(f'{DATA}/waiting/{r}/{f}'))
        save(f'{DATA}/reports/{r}.json', {**rep, 'published': True})
    else:
        collect_local()
        for f in (collect_second, collect):
          try: f()
          except Exception as e: log(f.__name__, 'failed, trying again in an hour:', type(e).__name__, str(e)[:200] if not isinstance(e, subprocess.SubprocessError) else '')
    listing()
