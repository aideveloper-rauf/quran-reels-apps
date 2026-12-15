#!/usr/bin/env python3
"""Runs on the always-on VPS every 4 minutes. Lets the word sync continue after InstaBox's runtime limit.

It only reads the machine's state, which neither wakes it nor counts as use. It resumes the machine in one case:
InstaBox paused it at its runtime limit, so work was still going on, and the whole cooldown has passed.
A machine that paused because its work was finished (idle), or that the owner paused, is left alone.
"""
import json, os, time, uuid, urllib.request, urllib.error
from datetime import datetime
KEY = open(os.path.join(os.environ['CREDENTIALS_DIRECTORY'], 'key')).read().strip()
MEMO = os.path.join(os.environ['STATE_DIRECTORY'], 'cooldown'); API = 'https://api.instabox.sh/v1/machines'

def call(method, path='', body=None):
    q = urllib.request.Request(API + path, method=method, data=None if body is None else json.dumps(body).encode(), headers={
        'X-API-Key': KEY, 'Content-Type': 'application/json', 'User-Agent': 'curl/8.5.0', 'Idempotency-Key': 'waker-' + uuid.uuid4().hex})
    with urllib.request.urlopen(q, timeout=90) as r: return json.load(r)

def main():
    m = call('GET')['machines'][0]; state, until = m['state'], m.get('cooldownUntil')
    if until: # remember it: the field may be empty once the rest is over
        if not os.path.exists(MEMO) or open(MEMO).read() != until:
            open(MEMO, 'w').write(until); print('runtime limit reached; resting until', until)
    if not os.path.exists(MEMO): return
    end = datetime.fromisoformat(open(MEMO).read().replace('Z', '+00:00')).timestamp()
    if time.time() < end + 60: return
    if state == 'running': os.remove(MEMO); return
    if state in ('suspended', 'paused', 'stopped'):
        call('POST', f"/{m['id']}/{'start' if state == 'stopped' else 'resume'}", {}); os.remove(MEMO); print('rest is over: work continues')

try: main()
except (urllib.error.URLError, TimeoutError) as e: print('InstaBox not reached, trying again later:', e)
