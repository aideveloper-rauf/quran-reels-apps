#!/usr/bin/env python3
"""Example words for the children's lessons, taken from our verified Quran text (short surahs only, whose words can be
heard one by one). Nothing is typed by hand: each lesson has a pattern, and the words that fit it are picked.

Run from the project folder: python kids/make_examples.py  ->  apps/web/src/components/kids/examples.json
"""
import json, re
FATHA, DAMMA, KASRA, SHADDA, SUKUN, DAGGER, MADDA, IQLAB = 'َ', 'ُ', 'ِ', 'ّ', 'ْ', 'ٰ', 'ٓ', 'ۢ'
V = FATHA + DAMMA + KASRA; TAN = 'ًٌٍ'; MARK = 'ً-ٰٓۖ-ۭ'
LETTERS = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'; SUN = 'تثدذرزسشصضطظلن'
words, seen = [], set()
for s in [1, *range(114, 77, -1)]:
    for a in json.load(open(f'apps/edge/data/quran/ayahs/{s}.json', encoding='utf-8'))['ayahs']:
        lead = 4 if a['ayahNumber'] == 1 and s not in (1, 9) else 0
        W = a['words'][lead:]
        for i, w in enumerate(W):
            t = re.sub('[ۖ-ۜ۞-ۣۡ-ۭ]', '', w['tokenCanonical'])  # without the stop signs, for matching
            words.append((s, a['ayahNumber'], w['id'], w['tokenCanonical'], t, len(re.findall(f'[^{MARK}]', t)), i == len(W) - 1, i + 1 < len(W) and W[i + 1]['tokenCanonical'][0] == '\u0671', i + 1 < len(W) and bool(re.match(f'.[{V}]?{SHADDA}', W[i + 1]['tokenCanonical']))))
L = '[ء-يٱ]'
RULES = {
    'qaida-1': f'^(?:[^{MARK}{DAGGER}]{FATHA})+[^{MARK}]?', 'qaida-2': f'{L}{KASRA}', 'qaida-3': f'{L}{DAMMA}', 'qaida-4': f'[{TAN}]',
    'qaida-5': f'[^ويٱ]{SUKUN}', 'qaida-6': f'{FATHA}ا(?![{MARK}])|{DAMMA}و(?![{MARK}])|{KASRA}ي(?![{MARK}])', 'qaida-7': f'{FATHA}[وي]{SUKUN}',
    'qaida-8': f'^[^ٱ].*{SHADDA}[{V}]', 'qaida-9': DAGGER, 'qaida-10': '.',
    'tajweed-1': f'[نم]{SHADDA}', 'tajweed-2': f'[قطبجد]{SUKUN}', 'tajweed-3': MADDA, 'tajweed-4': IQLAB,
    'tajweed-5': f'^ٱل[{SUN}]{SHADDA}', 'tajweed-6': f'^ٱل{SUKUN}[^{SUN}]',
}
# Heard differently from how they are written: the last word of an ayah (the reciter stops, its last vowel is not said),
# a word that melts into the one before it (it opens with a doubled letter) or into the one after it, a long vowel before a joining alif.
good = lambda x: not x[6] and not x[8] and not re.match(f'.[{V}]?{SHADDA}', x[4])
def pick(fits, n, short=3, long=5):
    out, used = [], set()
    for s, a, i, w, t, *_ in sorted((x for x in words if good(x) and fits(x)), key=lambda x: (abs(x[5] - (short + long) / 2) > (long - short) / 2, 0)):
        if t in used: continue
        used.add(t); out.append([s, a, i, w])
        if len(out) == n: break
    return out
out = {}
for k, c in enumerate(LETTERS):
    start = {'ا': '[اأإٱآ]', 'ه': 'ه', 'ي': 'ي'}.get(c, c)
    x = pick(lambda w: re.match(start if c != 'ا' else '[أإ]', w[4]), 3) or []
    if len(x) < 3: x += [y for y in pick(lambda w: c in w[4][1:], 3) if y not in x][:3 - len(x)]
    out[f'letter-{k}'] = x
for k, r in RULES.items():
    full = k == 'qaida-1'
    out[k] = pick((lambda w: re.fullmatch(r + '$' if not full else f'(?:[^{MARK}]{FATHA})+', w[4])) if full else (lambda w: re.search(r, w[4]) and not (k in ('qaida-6', 'qaida-9') and w[7])), 8, *((6, 9) if k == 'qaida-10' else (2, 4) if full else (3, 5)))
json.dump(out, open('apps/web/src/components/kids/examples.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
for k, v in out.items(): print(k, len(v), ' '.join(f'{w}({s}:{a})' for s, a, _, w in v))
