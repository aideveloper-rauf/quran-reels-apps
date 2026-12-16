#!/usr/bin/env python3
"""Our own copy of every recording, made on the VPS: two at a time, at low priority.

Original MP3s (415 GB) do not fit the disk, so each is stored as Opus, 30 kbit/s mono (about 84 GB in all).
WebM, not Ogg: it has an index at the front, without which a jump in a long surah took seconds. The time line
stays the same, which is checked for every file. Finished files are never made again; it can be stopped at any time.
"""
import concurrent.futures, json, os, shutil, subprocess, sys, time, urllib.request
OUT = '/srv/recitations'; KEEP_FREE = 14e9
FIRST = ['ar.alafasy.hafs', 'ar.abdulbasitmurattal.hafs', 'ar.husary.hafs', 'ar.minshawi.hafs', 'ar.abdurrahmaansudais.hafs', 'ar.mahermuaiqly.hafs', 'ar.saoodshuraym.hafs', 'ar.yasseraldossari.hafs', 'ar.ghamdi.hafs', 'ar.ahmedajamy.hafs']
C = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'catalog.json'), encoding='utf-8'))
C.sort(key=lambda r: (FIRST.index(r['id']) if r['id'] in FIRST else 99, r['narrator'] != 'hafs', r['englishName'].lower()))
log = lambda *a: print(time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), *a, flush=True)

def length(f):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True, check=True).stdout)

def make(r, n):
    d = f"{OUT}/{r['id']}"; to = f'{d}/{n:03d}.webm'
    if os.path.exists(to): return True
    os.makedirs(d, exist_ok=True); src, tmp = f'{d}/.{n:03d}.mp3', f'{d}/.{n:03d}.tmp.webm'
    for attempt in range(4):
        try:
            subprocess.run(['curl', '-sfL', '-m', '3600', '--retry', '3', '--limit-rate', '12M', '-o', src, f"{r['url']}{n:03d}.mp3"], check=True)
            # the decoded length is the reference: headers of some MP3s give a wrong one
            e = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-progress', '-', '-i', src, '-map', '0:a:0', '-map_metadata', '-1', '-ac', '1', '-c:a', 'libopus', '-b:a', '30k', '-vbr', 'constrained', '-frame_duration', '60', '-cluster_time_limit', '5000', '-cues_to_front', '1', tmp], capture_output=True, text=True, check=True)
            a, b = int([l for l in e.stdout.splitlines() if l.startswith('out_time_us=')][-1].split('=')[1]) / 1e6, length(tmp)
            if e.stderr.strip(): log(r['id'], n, 'note:', e.stderr.strip().splitlines()[0][:150])
            if abs(a - b) > .1: raise RuntimeError(f'length differs: {a:.2f} and {b:.2f}')
            os.chmod(tmp, 0o644); os.replace(tmp, to); os.remove(src); return True
        except Exception as e: log(r['id'], n, 'try', attempt + 1, e); time.sleep(60 * (attempt + 1))
    return False

for r in C:
    if os.path.exists(f"{OUT}/{r['id']}/ready"): continue
    t = time.time(); bad = []
    def step(n): return None if shutil.disk_usage(OUT).free < KEEP_FREE else make(r, n)
    with concurrent.futures.ThreadPoolExecutor(2) as ex: res = dict(zip(range(1, 115), ex.map(step, range(1, 115))))
    if None in res.values(): log('STOPPED: the disk is nearly full'); sys.exit(0)
    bad = [n for n, ok in res.items() if not ok]
    if not bad: open(f"{OUT}/{r['id']}/ready", 'w').close()
    size = sum(os.path.getsize(f"{OUT}/{r['id']}/{f}") for f in os.listdir(f"{OUT}/{r['id']}"))
    log('RECITER', r['id'], 'missing ' + str(bad) if bad else 'complete', f'{size / 1e6:.0f} MB in {(time.time() - t) / 60:.0f} min')
log('ALL DONE')
