"""Quranic duas: which words of which ayahs, and how each is called. `python duas/quranic.py` writes duas/quranic.json.

Arabic comes from our verified text, the meaning and transliteration are unchanged excerpts (Saheeh International /
Qurani.ai transliteration): the script stops if an excerpt is not found word for word.
Only plain typing mistakes of the transliteration are corrected (FIX)."""
import json, re
A = json.load(open('duas/ayahs.json', encoding='utf-8'))
R, M = ('Our Lord', 'Rabb'), ('My Lord', 'Rabb')
# id | title | Arabic title | themes | passages: (ayah, first word, last word) | English from / to | transliteration from / to
D = [
 ('guidance-straight-path', 'Dua for the Straight Path', 'دعاء الهداية إلى الصراط المستقيم', 'guidance', [('1:6', 0, None), ('1:7', 0, None)], None, None),
 ('acceptance', 'Dua for Acceptance', 'دعاء قبول العمل', 'worship', [('2:127', 7, None)], ('Our Lord', None), ('Rabbanaa', None)),
 ('submission', 'Dua for a Muslim Family and Repentance', 'دعاء الثبات على الإسلام للذرية', 'family forgiveness', [('2:128', 0, None)], None, None),
 ('good-both-worlds', 'Dua for Good in Both Worlds', 'دعاء خير الدنيا والآخرة', 'daily', [('2:201', 3, None)], ('Our Lord', None), ('rabbanaaa', None)),
 ('patience-firmness', 'Dua for Patience and Firmness', 'دعاء الصبر والثبات', 'guidance', [('2:250', 'ربنا', None)], ('Our Lord', None), ('Rabbanaaa', None)),
 ('ease-and-pardon', 'Dua for Ease, Pardon and Mercy', 'دعاء التخفيف والعفو والرحمة', 'forgiveness', [('2:286', 'ربنا', None)], ('Our Lord', None), ('Rabbanaa', None)),
 ('steadfast-heart', 'Dua for a Steadfast Heart', 'دعاء ثبات القلب', 'guidance', [('3:8', 0, None)], ('Our Lord', None), None),
 ('forgiveness-believers', 'Dua of the Believers for Forgiveness', 'دعاء المؤمنين بالمغفرة', 'forgiveness', [('3:16', 2, None)], ('Our Lord', None), ('Rabbanaaa', None)),
 ('owner-of-sovereignty', 'Praising the Owner of Sovereignty', 'دعاء مالك الملك', 'worship', [('3:26', 1, None)], ('O Allah', None), ('laahumma', None)),
 ('righteous-child-zakariyya', 'Dua of Zakariyya for a Good Child', 'دعاء زكريا بالذرية الطيبة', 'family', [('3:38', 5, None)], ('My Lord', None), ('Rabbi hab', None)),
 ('among-witnesses', 'Dua of the Disciples', 'دعاء الحواريين', 'guidance', [('3:53', 0, None)], None, None),
 ('forgiveness-and-firmness', 'Dua for Forgiveness', 'دعاء المغفرة والنصر', 'forgiveness', [('3:147', 6, None)], ('Our Lord', None), ('Rabbanagh', None)),
 ('people-of-understanding', 'Dua of the People of Understanding', 'دعاء أولي الألباب', 'forgiveness protection', [('3:191', 12, None), ('3:192', 0, None), ('3:193', 0, None), ('3:194', 0, None)], ('Our Lord', None), ('Rabbanaa maa', None)),
 ('oppressed', 'Dua of the Oppressed', 'دعاء المستضعفين', 'protection', [('4:75', 'ربنا', None)], ('Our Lord', None), ('Rabbanaaa', None)),
 ('we-have-believed', 'Dua upon Hearing the Truth', 'دعاء من عرف الحق', 'guidance', [('5:83', 16, None)], ('Our Lord', None), ('Rabbanaaa', None)),
 ('adam-hawwa', 'Dua of Adam and Hawwa', 'دعاء آدم وحواء', 'forgiveness', [('7:23', 1, None)], ('Our Lord', None), ('Rabbanaa', None)),
 ('not-with-wrongdoers', 'Dua Not to Be with the Wrongdoers', 'دعاء النجاة من صحبة الظالمين', 'protection', [('7:47', 'ربنا', None)], ('Our Lord', None), ('Rabbanaa', None)),
 ('just-decision', 'Dua of Shuayb for a Just Decision', 'دعاء شعيب بالحكم العدل', 'protection', [('7:89', 33, None)], ('Our Lord, decide', None), ('Rabbanaf', None)),
 ('die-as-muslims', 'Dua for Patience and a Good End', 'دعاء الصبر وحسن الخاتمة', 'guidance', [('7:126', 10, None)], ('Our Lord, pour', None), ('Rabbanaaa afrigh', None)),
 ('musa-brother', 'Dua of Musa for Himself and His Brother', 'دعاء موسى لنفسه ولأخيه', 'family forgiveness', [('7:151', 1, None)], ('My Lord', None), ('Rabbigh', None)),
 ('our-protector', 'Dua of Musa for Mercy and Good', 'دعاء موسى بالرحمة والحسنة', 'forgiveness', [('7:155', 33, None), ('7:156', 0, 10)], ('You are our Protector', 'turned back to You'), ('Anta waliyyunaa', 'hudnaaa ilaik')),
 ('not-a-trial', 'Dua for Safety from Oppression', 'دعاء النجاة من الظالمين', 'protection', [('10:85', 4, None), ('10:86', 0, None)], ('Our Lord', None), ('Rabbanaa', None)),
 ('nuh-refuge', 'Dua of Nuh for Forgiveness', 'دعاء نوح بالمغفرة', 'forgiveness', [('11:47', 1, None)], ('My Lord', None), ('rabbi', None)),
 ('yusuf-good-end', 'Dua of Yusuf for a Good End', 'دعاء يوسف بحسن الخاتمة', 'guidance', [('12:101', 0, None)], None, None),
 ('establish-prayer', 'Dua to Establish Prayer', 'دعاء إقامة الصلاة', 'worship family', [('14:40', 0, None)], None, None),
 ('parents-and-believers', 'Dua for Parents and All Believers', 'دعاء للوالدين والمؤمنين', 'family forgiveness', [('14:41', 0, None)], None, None),
 ('mercy-on-parents', 'Dua for Parents', 'دعاء الرحمة للوالدين', 'family', [('17:24', 7, None)], ('My Lord', None), ('Rabbir', None)),
 ('sound-entrance', 'Dua for a New Beginning', 'دعاء مدخل الصدق ومخرجه', 'travel guidance', [('17:80', 1, None)], ('My Lord', None), ('Rabbi', None)),
 ('youths-of-the-cave', 'Dua of the Youths of the Cave', 'دعاء أصحاب الكهف', 'guidance', [('18:10', 6, None)], ('Our Lord', None), ('Rabbanaaa', None)),
 ('musa-ease', 'Dua of Musa for Ease and Clear Speech', 'دعاء موسى بانشراح الصدر وتيسير الأمر', 'knowledge', [('20:25', 1, None), ('20:26', 0, None), ('20:27', 0, None), ('20:28', 0, None)], ('My Lord', None), ('Rabbish', None)),
 ('increase-knowledge', 'Dua for Knowledge', 'دعاء زيادة العلم', 'knowledge', [('20:114', 14, None)], ('My Lord', None), ('Rabbi', None)),
 ('ayyub-healing', 'Dua of Ayyub in Illness', 'دعاء أيوب في المرض', 'health', [('21:83', 4, None)], ('Indeed, adversity', None), ('annee', None)),
 ('yunus-distress', 'Dua of Yunus in Distress', 'دعاء يونس في الكرب', 'forgiveness health', [('21:87', 14, None)], ('There is no deity', None), ('laaa ilaaha', None)),
 ('not-alone', 'Dua of Zakariyya Not to Be Left Alone', 'دعاء زكريا ألا يُترك فردًا', 'family', [('21:89', 4, None)], ('My Lord', None), ('Rabbi', None)),
 ('blessed-landing', 'Dua for a Blessed Arrival', 'دعاء المنزل المبارك', 'travel', [('23:29', 1, None)], ('My Lord', None), ('Rabbi', None)),
 ('not-among-wrongdoers', 'Dua to Be Kept from the Wrongdoers', 'دعاء البعد عن القوم الظالمين', 'protection', [('23:94', 0, None)], None, None),
 ('refuge-from-devils', 'Dua for Refuge from the Devils', 'دعاء الاستعاذة من همزات الشياطين', 'protection', [('23:97', 1, None), ('23:98', 0, None)], ('My Lord', None), ('Rabbi', None)),
 ('believers-mercy', 'Dua for Mercy', 'دعاء طلب الرحمة', 'forgiveness', [('23:109', 6, None)], ('Our Lord', None), ('Rabbanaaa', None)),
 ('forgive-and-have-mercy', 'Short Dua for Forgiveness and Mercy', 'دعاء المغفرة والرحمة', 'forgiveness', [('23:118', 1, None)], ('My Lord', None), ('Rabbigh', None)),
 ('avert-hell', 'Dua for Protection from Hell', 'دعاء النجاة من عذاب جهنم', 'protection', [('25:65', 2, None)], ('Our Lord', None), ('Rabbanas', None)),
 ('family-comfort', 'Dua for Spouse and Children', 'دعاء قرة العين في الأزواج والذرية', 'family', [('25:74', 2, None)], ('Our Lord', None), ('Rabbanaa', None)),
 ('ibrahim-righteous', 'Dua of Ibrahim for Wisdom and Paradise', 'دعاء إبراهيم بالحكم والجنة', 'knowledge', [('26:83', 0, None), ('26:84', 0, None), ('26:85', 0, None)], ('My Lord', None), None),
 ('sulayman-gratitude', 'Dua of Sulayman for Gratitude', 'دعاء سليمان بشكر النعمة', 'rizq family', [('27:19', 5, None)], ('My Lord', None), ('Rabbi', None)),
 ('musa-forgive-me', 'Dua of Musa for Forgiveness', 'دعاء موسى بالمغفرة', 'forgiveness', [('28:16', 1, 6)], ('My Lord', 'so forgive me'), ('Rabbi', 'faghfir lee')),
 ('musa-save-me', 'Dua of Musa for Safety', 'دعاء موسى بالنجاة', 'protection travel', [('28:21', 5, None)], ('My Lord', None), ('Rabbi', None)),
 ('musa-in-need', 'Dua for Sustenance', 'دعاء موسى في طلب الخير', 'rizq', [('28:24', 7, None)], ('My Lord', None), ('Rabbi', None)),
 ('lut-support', 'Dua of Lut for Support', 'دعاء لوط بالنصر', 'protection', [('29:30', 1, None)], ('My Lord', None), ('Rabbin', None)),
 ('ibrahim-child', 'Dua of Ibrahim for a Righteous Child', 'دعاء إبراهيم بالولد الصالح', 'family', [('37:100', 0, None)], None, None),
 ('angels-for-believers', 'Dua of the Angels for the Believers', 'دعاء الملائكة للمؤمنين', 'forgiveness family', [('40:7', 13, None), ('40:8', 0, None), ('40:9', 0, None)], ('Our Lord', None), ('Rabbanaa wasi', None)),
 ('gratitude-offspring', 'Dua for Gratitude and Righteous Offspring', 'دعاء الشكر وصلاح الذرية', 'family', [('46:15', 21, None)], ('My Lord', None), ('Rabbi', None)),
 ('nuh-overpowered', 'Dua of Nuh When Overpowered', 'دعاء نوح عند الغلبة', 'protection', [('54:10', 2, None)], ('Indeed, I am', None), ('annee', None)),
 ('love-for-believers', 'Dua for a Heart Free of Resentment', 'دعاء سلامة الصدر للمؤمنين', 'forgiveness', [('59:10', 'ربنا', None)], ('Our Lord', None), ('Rabbanagh', None)),
 ('ibrahim-reliance', 'Dua of Ibrahim for Reliance on Allah', 'دعاء إبراهيم بالتوكل', 'protection guidance', [('60:4', 45, None), ('60:5', 0, None)], ('Our Lord', None), ('rabbanaa', None)),
 ('perfect-our-light', 'Dua for Light and Forgiveness', 'دعاء تمام النور', 'forgiveness guidance', [('66:8', 'ربنا', None)], ('Our Lord', None), ('rabbanaaa', None)),
 ('house-in-paradise', 'Dua for a House in Paradise', 'دعاء امرأة فرعون', 'protection', [('66:11', 'رب', None)], ('My Lord', None), ('rabbibni', None)),
 ('nuh-forgive-all', 'Dua of Nuh for Parents and Believers', 'دعاء نوح للوالدين والمؤمنين', 'family forgiveness', [('71:28', 0, 9)], ('My Lord', 'believing women'), ('Rabbigh', "mu'minaati")),
]
FIX = {'zaalimneen': 'zaalimeen', "aqzi'neee": "awzi'neee", 'warhammnnaa': 'warhamnaa', 'hasanatawn': 'hasanatanw', "inn 'azaabahaa": "inna 'azaabahaa", 'rahmantanw': 'rahmatanw',
       'sabqoonaa': 'sabaqoonaa', "'annnaa": "'annaa", 'Jannnatin': 'Jannatin', 'innnaa': 'innaa', 'Rabbannaa wa adkhilhum': 'Rabbanaa wa adkhilhum', 'rabbannaaa': 'Rabbanaaa'}
bare = lambda s: re.sub('[^ء-يٱ]', '', s)
def cut(t, span, who):
    if not span: return t
    i = t.find(span[0]); assert i >= 0, (who, span); t = t[i:]
    if span[1]: j = t.find(span[1]); assert j >= 0, (who, span); t = t[:j + len(span[1])]
    return t
def tidy(t):
    """One line an ayah, without the quotation marks and commas of the surrounding sentence."""
    L = [re.sub(r'\s+', ' ', re.sub(r'^\[[^\]]*\],?\s*"', '', x)).strip(' "“”') for x in t.split('\n')]
    L[-1] = L[-1].rstrip(' ,;?-"'); return '\n'.join(x[0].upper() + x[1:] for x in L)
out = []
for i, (key, en, ar, themes, P, e, t) in enumerate(D):
    parts = []; 
    for a, w0, w1 in P:
        W = A[a]['ar']
        if isinstance(w0, str): w0 = next(k for k, w in enumerate(W) if bare(w) == w0)
        parts.append([a, w0, len(W) - 1 if w1 is None else w1])
    E, T = '\n'.join(A[p[0]]['en'] for p in P), '\n'.join(A[p[0]]['tr'] for p in P)
    s, f, l = P[0][0].split(':')[0], P[0][0].split(':')[1], P[-1][0].split(':')[1]
    tr = re.sub('^Laahumma', 'Allaahumma', tidy(cut(T, t, key)))
    for a, b in FIX.items(): tr = tr.replace(a, b)
    out.append({'id': i + 1, 'key': key, 'title': en, 'titleAr': ar, 'themes': themes.split(), 'ref': f'{s}:{f}' + (f'-{l}' if l != f else ''), 'parts': parts,
                'ar': [A[a]['ar'][x:y + 1] for a, x, y in parts], 'en': tidy(cut(E, e, key)), 'tr': tr})
json.dump(out, open('duas/quranic.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for o in out: print(o['id'], o['ref'], o['title'], '|', ' ۝ '.join(' '.join(x) for x in o['ar']), '|', o['en'], '|', o['tr'])
