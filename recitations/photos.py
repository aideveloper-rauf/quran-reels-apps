"""Reciter photos from the Qurani.ai (QuranHub) catalogue, by the same reciter ids, kept as small square files of our own.
A reciter gets a photo only if the id, or the same person's id in another narration or style, is in that catalogue."""
import io, json, os, re, subprocess, sys
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '../apps/web/public/reciters'); raw = sys.argv[1]
os.makedirs(out, exist_ok=True); os.makedirs(raw, exist_ok=True)
get = lambda u: subprocess.run(['curl', '-sfL', '-m', '60', '--retry', '2', u], capture_output=True).stdout
D = []
for page in range(1, 20):
    d = json.loads(get(f'https://api.qurani.ai/gw/qh/v1/edition?format=audio&limit=200&page={page}') or '{}').get('data') or []
    new = [x for x in d if x not in D]; D += new
    if not new: break
img = {x['identifier']: (x['imageUrl'], x['name'], x['englishName']) for x in D if x.get('imageUrl')}
print('catalogue', len(D), 'editions;', len(img), 'ids with a photo;', len({v[0] for v in img.values()}), 'photos')
cat = json.load(open(f'{here}/catalog.json', encoding='utf-8')); norm = lambda s: re.sub(r'[^ء-ي]', '', re.sub('[أإآ]', 'ا', re.sub(r'\(.*?\)', '', s)).replace('ال', '').replace('ى', 'ي').replace('ة', 'ه'))
byname = {}
for i, v in img.items(): byname.setdefault(norm(v[1]), set()).add(v[0])
got, how, files = {}, {}, {}
for r in cat:
    u = img.get(r['id'], (None,))[0]; how[r['id']] = 'id'
    if not u:
        s = byname.get(norm(r['name']), set()); u = next(iter(s)) if len(s) == 1 else None; how[r['id']] = 'name'
    if not u: continue
    if u not in files:
        name = re.sub(r'[^a-z0-9-]', '-', os.path.splitext(os.path.basename(u))[0].lower()); p = f'{raw}/{name}'
        if not os.path.exists(p):
            b = get(u)
            if not b: files[u] = None; print('no file', u); continue
            open(p, 'wb').write(b)
        try:
            im = Image.open(p).convert('RGB'); w, h = im.size; s = min(w, h); top = 0 if h > w else (h - s) // 2
            im.crop(((w - s) // 2, top, (w - s) // 2 + s, top + s)).resize((192, 192), Image.LANCZOS).save(f'{out}/{name}.webp', quality=80); files[u] = name
        except Exception as e: files[u] = None; print('unreadable', u, e)
    if files[u]: got[r['id']] = files[u]
json.dump(got, open(f'{here}/photos.json', 'w'), indent=0, sort_keys=True)
print(len(got), 'of', len(cat), 'recordings with a photo;', len(set(got.values())), 'files')
print('matched by name:', [(i, got[i]) for i in got if how[i] == 'name'])
print('without:', [r['englishName'] for r in cat if r['id'] not in got])
