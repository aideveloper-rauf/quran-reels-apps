"""
Data of the Learn screens (apps/web/src/components/learn/data):

  tajweed.json  rules of tajweed (names and descriptions: QuranHub, Misraj AI) with example words. The places come from
                QuranHub's tajweed edition, the words themselves from our own verified text.
  courses.json  topics of HadeethEnc.com in nine languages. The lessons (hadiths with their explanation) are read when opened.
  stories.json  where the Quran tells of the prophets and of others: references only. Every reference is checked here: the
                name must stand in the passage.

    python learn/make_data.py RULES.json       RULES.json = answer of QuranHub's list of tajweed rules, "detailed"
"""
import json
import os
import re
import sys
import time
import unicodedata
import urllib.request

SITE = 'https://quranstudio.org/api/v1'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../apps/web/src/components/learn/data')


def get(url):
    for wait in (1, 4, 15, None):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (data build)'}), timeout=40) as r:
                return json.load(r)
        except Exception:
            if wait is None:
                raise
            time.sleep(wait)


_surahs = {}
def surah(n):
    if n not in _surahs:
        _surahs[n] = get(f'{SITE}/quran/surahs/{n}/ayahs')['ayahs']
    return _surahs[n]


def bare(s):
    return re.sub(r'[ٱأإآ]', 'ا', ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c) and c not in 'ـۥۦ').replace('ى', 'ي'))


def save(name, data):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')


# ---------- tajweed ----------
# group, rule keys, does the rule need the next word?
GROUPS = [
    ('noon', ['Noon Sakinah & Tanween', 'النون الساكنة والتنوين'], [('izhar', 1), ('idgham_ghunnah_noon', 1), ('idgham_ghunnah_tanween', 1), ('idgham_wo_ghunnah_noon', 1), ('idgham_wo_ghunnah_tanween', 1), ('iqlab_noon', 1), ('iqlab_tanween', 1), ('ikhafa_noon', 1), ('ikhafa_tanween', 1)]),
    ('meem', ['Meem Sakinah', 'الميم الساكنة'], [('izhar_shafawi', 1), ('idgham_shafawi', 1), ('ikhafa_shafawi', 1)]),
    ('ghunnah', ['Ghunnah', 'الغنّة'], [('noon_ghunnah', 0), ('meem_ghunnah', 0)]),
    ('qalqalah', ['Qalqalah', 'القلقلة'], [('qalqalah_sughra', 0), ('qalqalah_kubra', 0)]),
    ('madd', ['Madd (Prolongation)', 'المدود'], [('madd_normal', 0), ('madd_obligatory_mottasel', 0), ('madd_permissible', 1), ('madd_necessary', 0), ('madd_badal', 0), ('madd_silah_sughra', 1), ('madd_silah_kubra', 1), ('madd_arid_lissukun', 0), ('madd_leen', 0), ('madd_iwad', 0)]),
    ('weight', ['Heavy & Light Letters', 'التفخيم والترقيق'], [('tafkheem', 0), ('tarqeeq', 0)]),
    ('lam', ['Lam & Hamzat al-Wasl', 'اللام وهمزة الوصل'], [('laam_shamsiyah', 0), ('ham_wasl_silent', 0)]),
]
# Noon or meem without a vowel, or tanween, at the end of a word.
ENDS = re.compile('[\u0646\u0645][\u0652\u06e1\u06e2\u06ed]?$|[\u064b-\u064d\u08f0-\u08f2][^\u0621-\u064a]*[\u0627\u0649]?$')
AYAHS = [(1, a) for a in range(2, 8)] + [(2, a) for a in range(2, 27)] + [(s, None) for s in range(78, 115)]


def tajweed(path):
    raw = json.load(open(path, encoding='utf-8'))
    rules = {r['rule_key']: r for r in (raw['data'] if isinstance(raw, dict) else raw)}
    need = {k: nxt for _, _, l in GROUPS for k, nxt in l}
    found = {k: [] for k in need}
    for s, a in AYAHS:
        for v in surah(s):
            n = v['ayahNumber']
            if (a and n != a) or (n == 1 and s != 1):
                continue
            got = get(f'{SITE}/discover/tajweed/{s}:{n}')['words']
            time.sleep(0.05)
            ours = v['words']
            if len(got) != len(ours):
                continue
            for i, w in enumerate(got):
                for r in w['rules']:
                    k = r['cls']
                    if k not in need or (need[k] and i + 1 >= len(ours)):
                        continue
                    if bare(w['text']) != bare(ours[i]['tokenCanonical']):
                        continue
                    last = ours[i + 1] if need[k] else None
                    # The noon or meem may also stand inside the word: then the next word has no part in it.
                    if last and re.search('noon|tanween|izhar|shafawi', k) and not ENDS.search(ours[i]['tokenCanonical']):
                        last = None
                    text = ours[i]['tokenCanonical'] + (' ' + last['tokenCanonical'] if last else '')
                    found[k].append([s, n, ours[i]['id'], last['id'] if last else 0, text])
    out = []
    for key, name, keys in GROUPS:
        l = []
        for k, _ in keys:
            seen, few = set(), []
            for e in sorted(found[k], key=lambda e: (len(bare(e[4])), -e[0])):
                if bare(e[4]) not in seen and 3 <= len(bare(e[4])) <= 18 and sum(x[0] == e[0] for x in few) < 2:
                    seen.add(bare(e[4]))
                    few.append(e)
            # Not only the very shortest words.
            few = few[:: max(1, min(4, len(few) // 4))][:4]
            print(k, len(found[k]), [e[4] for e in few])
            if few:
                l.append({'key': k, 'name': [rules[k]['name']['en'], rules[k]['name']['ar']], 'text': [rules[k]['description']['en'], rules[k]['description']['ar']], 'ex': few})
        out.append({'key': key, 'name': name, 'rules': l})
    save('tajweed.json', out)


# ---------- courses ----------
LANGS = 'en ar ur id tr fr ta si bn'.split()
COURSES = {
    'aqeedah': [59, 60, 61, 62, 63, 64, 88, 94],
    'fiqh': [133, 134, 136, 137, 138, 135, 140, 165, 169, 126],
    'seerah': [389, 398, 400, 401, 405, 406, 735, 392, 80],
    'hadith': [44, 270, 12, 11],
    'manners': [282, 283, 286, 287, 290, 292, 293, 295, 297, 298, 311, 322, 321],
    'family': [191, 206, 273, 274, 200, 201, 204],
    'companions': [276, 275],
}


def courses():
    lists = {l: {int(c['id']): c for c in get(f'https://hadeethenc.com/api/v1/categories/list/?language={l}')} for l in LANGS}
    out = []
    for field, ids in COURSES.items():
        for i in ids:
            c = lists['en'][i]
            out.append({'id': i, 'field': field, 'count': int(c['hadeeths_count']), 'name': {l: lists[l][i]['title'].strip() for l in LANGS if i in lists[l]}})
    save('courses.json', out)


# ---------- stories ----------
P, O = 'prophets', 'others'
STORIES = [
    (P, 'adam', ['Adam', 'آدم'], 'ادم', ['2:30-39', '7:11-25', '20:115-123'], None),
    (P, 'idris', ['Idris', 'إدريس'], 'ادريس', ['19:56-57', '21:85-86'], None),
    (P, 'nuh', ['Nuh (Noah)', 'نوح'], 'نوح', ['11:25-49', '71:1-28', '23:23-30'], ['The Ark', 'السفينة']),
    (P, 'hud', ['Hud', 'هود'], 'هود', ['11:50-60', '7:65-72', '26:123-140'], ['To the people of Aad', 'إلى عاد']),
    (P, 'salih', ['Salih', 'صالح'], 'صالح', ['11:61-68', '7:73-79', '26:141-159'], ['To Thamud', 'إلى ثمود']),
    (P, 'ibrahim', ['Ibrahim (Abraham)', 'إبراهيم'], 'ابراهيم', ['21:51-73', '6:74-83', '37:83-113', '14:35-41'], ['The fire made cool', 'النار بردًا وسلامًا']),
    (P, 'lut', ['Lut (Lot)', 'لوط'], 'لوط', ['11:77-83', '26:160-175', '29:28-35'], None),
    (P, 'ismail', ['Ismail (Ishmael)', 'إسماعيل'], 'اسماعيل', ['2:125-129', '19:54-55'], ['The building of the House', 'بناء البيت']),
    (P, 'ishaq', ['Ishaq (Isaac)', 'إسحاق'], 'اسحاق', ['11:69-73', '37:112-113'], None),
    (P, 'yaqub', ['Yaqub (Jacob)', 'يعقوب'], 'يعقوب', ['2:132-133', '12:63-68', '19:49-50'], None),
    (P, 'yusuf', ['Yusuf (Joseph)', 'يوسف'], 'يوسف', ['12:4-20', '12:21-35', '12:36-57', '12:58-82', '12:83-101'], ['The dream that came true', 'الرؤيا التي تحققت']),
    (P, 'ayyub', ['Ayyub (Job)', 'أيوب'], 'ايوب', ['21:83-84', '38:41-44'], ['Patience', 'الصبر']),
    (P, 'shuayb', ['Shuayb', 'شعيب'], 'شعيب', ['11:84-95', '7:85-93', '26:176-191'], ['To Madyan', 'إلى مدين']),
    (P, 'musa', ['Musa (Moses)', 'موسى'], 'موسي', ['28:3-21', '28:22-35', '20:9-36', '26:10-51', '26:52-68'], ['The parting of the sea', 'انفلاق البحر']),
    (P, 'harun', ['Harun (Aaron)', 'هارون'], 'هارون', ['20:29-36', '20:90-94'], None),
    (P, 'dhulkifl', ['Dhul-Kifl', 'ذو الكفل'], 'الكفل', ['21:85-86', '38:45-48'], None),
    (P, 'dawud', ['Dawud (David)', 'داود'], 'داود', ['2:249-251', '34:10-11', '38:17-26'], ['Dawud and Jalut', 'داود وجالوت']),
    (P, 'sulayman', ['Sulayman (Solomon)', 'سليمان'], 'سليمان', ['27:15-28', '27:29-44', '34:12-14', '38:30-40'], ['The hoopoe and the queen', 'الهدهد والملكة']),
    (P, 'ilyas', ['Ilyas (Elijah)', 'إلياس'], 'الياس', ['37:123-132'], None),
    (P, 'alyasa', ['Al-Yasa (Elisha)', 'اليسع'], 'اليسع', ['6:83-87', '38:45-48'], None),
    (P, 'yunus', ['Yunus (Jonah)', 'يونس'], 'يونس', ['37:139-148', '10:98'], ['In the belly of the fish', 'في بطن الحوت']),
    (P, 'zakariyya', ['Zakariyya (Zechariah)', 'زكريا'], 'زكريا', ['19:2-11', '3:37-41', '21:89-90'], None),
    (P, 'yahya', ['Yahya (John)', 'يحيى'], 'يحي', ['19:7-15', '3:38-41'], None),
    (P, 'isa', ['Isa (Jesus)', 'عيسى'], 'عيسي', ['19:16-36', '3:45-55', '5:110-115'], None),
    (P, 'muhammad', ['Muhammad ﷺ', 'محمد ﷺ'], 'محمد', ['48:29', '33:40-48', '47:2'], ['The seal of the prophets', 'خاتم النبيين']),
    (O, 'cave', ['The People of the Cave', 'أصحاب الكهف'], 'الكهف', ['18:9-26'], None),
    (O, 'khidr', ['Musa and the Servant of Allah', 'موسى والعبد الصالح'], 'موسي', ['18:60-82'], None),
    (O, 'dhulqarnayn', ['Dhul-Qarnayn', 'ذو القرنين'], 'القرنين', ['18:83-98'], None),
    (O, 'gardens', ['The Man with Two Gardens', 'صاحب الجنتين'], 'جنتين', ['18:32-44'], None),
    (O, 'garden', ['The People of the Garden', 'أصحاب الجنة'], 'الجنة', ['68:17-33'], None),
    (O, 'maryam', ['Maryam (Mary)', 'مريم'], 'مريم', ['3:35-37', '3:42-47', '19:16-34'], None),
    (O, 'luqman', ['Luqman’s Advice to His Son', 'وصايا لقمان لابنه'], 'لقمان', ['31:12-19'], None),
    (O, 'qarun', ['Qarun', 'قارون'], 'قارون', ['28:76-83'], None),
    (O, 'cow', ['The Cow', 'البقرة'], 'بقرة', ['2:67-73'], None),
    (O, 'talut', ['Talut and Jalut', 'طالوت وجالوت'], 'طالوت', ['2:246-251'], None),
    (O, 'sons', ['The Two Sons of Adam', 'ابنا آدم'], 'ءادم', ['5:27-32'], None),
    (O, 'elephant', ['The People of the Elephant', 'أصحاب الفيل'], 'الفيل', ['105:1-5'], None),
    (O, 'ukhdud', ['The People of the Trench', 'أصحاب الأخدود'], 'الاخدود', ['85:1-11'], None),
]


def stories():
    out = []
    for field, key, name, word, refs, sub in STORIES:
        parts, hit = [], False
        for r in refs:
            s, ab = r.split(':')
            a, _, b = ab.partition('-')
            s, a, b = int(s), int(a), int(b or a)
            ayahs = surah(s)
            assert b <= len(ayahs), r
            text = bare(' '.join(v['textCanonical'] for v in ayahs[a - 1:b]))
            # The long a is often a small mark above the line.
            here = word.replace('ا', '') in text.replace('ا', '')
            hit = hit or here
            if not here:
                print('  name not in', key, r)
            parts.append([s, a, b])
        assert hit, key
        out.append({'field': field, 'key': key, 'name': name, 'parts': parts, **({'sub': sub} if sub else {})})
    save('stories.json', out)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    stories()
    courses()
    tajweed(sys.argv[1])
