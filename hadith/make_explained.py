"""apps/web/public/hadith/explained.json from the files of fetch_hadeethenc.py: python hadith/make_explained.py FOLDER
c: [subject, parent, English, Arabic]; h: [id, [subjects], English title ('' where there is none), Arabic title, words of the Prophetic text].
The words, without vowel marks, let the page find the explanation of a hadith by its Arabic (components/hadith/hadith.ts)."""
import json, os, re, sys
F = sys.argv[1]; load = lambda n: json.load(open(f'{F}/{n}.json', encoding='utf-8'))
def words(t):
    t = re.sub('[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]', '', t); t = re.sub('[أإآٱ]', 'ا', t).replace('ى', 'ي').replace('ة', 'ه')
    return [w for w in re.sub('[^\u0621-\u064a\\s]', ' ', t).split() if len(w) > 2]
E, A = ({c['id']: c for c in load(f'categories-{l}')} for l in ('en', 'ar')); T = load('titles-en'); H, used = [], set()
for i in sorted(load('titles-ar'), key=int):
    d = load(f'one/{i}'); t = d['hadeeth']; q = re.findall('[«"“](.+?)[»"”]', t, re.S); m = words(' '.join(q))
    if len(m) < 3: m = words(re.split(r'[:：]', t, maxsplit=1)[-1]) # no quotation marks: what follows the narrator
    cats = [int(c) for c in d['categories'] if c in A]
    for c in cats:
        while c: used.add(c); c = int(A[str(c)]['parent_id'] or 0)
    H.append([int(i), cats, (T.get(i) or '').strip(), d['title'].strip(), ' '.join(m)])
# The same hadith in other well-known words, so that its explanation is found there too: al-Bukhari's first hadith.
ALSO = [[66511, ' '.join(words('الأعمال بالنيات وإنما لكل امرئ ما نوى فمن كانت هجرته إلى دنيا يصيبها أو إلى امرأة ينكحها فهجرته إلى ما هاجر إليه'))]]
C = [[c, int(A[str(c)]['parent_id'] or 0), E.get(str(c), A[str(c)])['title'].strip(), A[str(c)]['title'].strip()] for c in sorted(used)]
f = 'apps/web/public/hadith/explained.json'; json.dump({'c': C, 'h': H, 'also': ALSO}, open(f, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
print(len(C), 'subjects', len(H), 'hadith', os.path.getsize(f), 'without English', sum(not h[2] for h in H), 'short', sum(len(h[4].split()) < 4 for h in H))
