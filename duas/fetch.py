"""Ayah texts for the Quranic duas: Arabic from our verified text, Saheeh International and transliteration from Qurani.ai."""
import json, os, subprocess, sys
R = "1:6-7 2:127-128 2:201 2:250 2:286 3:8-9 3:16 3:26 3:38 3:53 3:147 3:191-194 4:75 5:83 7:23 7:47 7:89 7:126 7:151 7:155-156 10:85-86 11:47 12:101 14:38 14:40-41 17:24 17:80 18:10 20:25-28 20:114 21:83 21:87 21:89 23:29 23:94 23:97-98 23:109 23:118 25:65 25:74 26:83-85 27:19 28:16 28:21 28:24 29:30 37:100 40:7-9 44:12 46:15 54:10 59:10 60:4-5 66:8 66:11 71:28"
T = json.load(open('word-sync/server/text.json', encoding='utf-8')); out = {}
for r in R.split():
    s, a = r.split(':'); a, b = (a.split('-') + [a])[:2]
    for y in range(int(a), int(b) + 1):
        o = {'ar': [w[2] for w in T[s] if w[1] == y]}
        if y == 1 and s not in ('1', '9'): o['ar'] = o['ar'][4:]
        for k, e in (('en', 'en.sahih'), ('tr', 'en.transliteration')):
            o[k] = json.loads(subprocess.run(['curl', '-s', '-m', '30', '--retry', '3', f'https://api.qurani.ai/gw/qh/v1/ayah/{s}:{y}/{e}'], capture_output=True).stdout)['data']['text']
        out[f'{s}:{y}'] = o
json.dump(out, open('duas/ayahs.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
