"""Word meanings (English) for our verified text, from GlobalQuran's quran-wordbyword.json (docs.globalquran.com).
Writes apps/edge/data/quran/meanings/N.json: {ayah: [[number of our words, meaning], ...]}, leaving out the Bismillah that
opens ayah 1. An ayah whose words do not match ours one for one is left out, so a meaning never stands under another word.

  python apps/edge/scripts/word-meanings.py path/to/quran-wordbyword.json   (from the repository root)
"""
import difflib, json, os, re, sys, unicodedata
S='apps/edge/data/quran/ayahs/'
src=list(json.load(open(sys.argv[1],encoding='utf-8'))['quran']['quran-wordbyword'].values())
def f(s):
    s=''.join(c for c in unicodedata.normalize('NFD',s) if unicodedata.category(c) not in('Mn','Me','Cf','Lm') and c not in 'ٱ')
    return re.sub('[^ء-ي]','',s.replace('ى','ي').replace('ٱ','').replace('ة','ه')).translate(str.maketrans('','','اءأإآؤئوي')) or '-'
G={}
for v in src:G[(v['surah'],v['ayah'])]=[w.split('|') for w in v['verse'].split('$') if w.strip()]
O='apps/edge/data/quran/meanings/';os.makedirs(O,exist_ok=True)
good=0;miss=[]
for s in range(1,115):
    d=json.load(open(f'{S}{s}.json',encoding='utf-8'));d=d.get('ayahs',d);o={}
    for a in d:
        W=[f(w['tokenCanonical']).replace('-','') for w in a['words']][(4 if a['ayahNumber']==1 and s not in(1,9) else 0):]
        g=G.get((s,a['ayahNumber']),[]);i=0;r=[];ok=True
        if len(W)==len(g): r=[[1,x[1].strip()] for x in g]; sim=sum(difflib.SequenceMatcher(None,w,f(x[0]).replace('-','')).ratio()>=.5 or w==f(x[0]).replace('-','') for w,x in zip(W,g)); ok=sim>=len(W)*.8
        else:
            # monotone match: each source group covers 1..5 of our words
            INF=1e9;best={(0,0):(0,None)}
            for j,x in enumerate(g):
                t=f(x[0]).replace('-','')
                for i in range(len(W)+1):
                    if (i,j) not in best: continue
                    c=best[(i,j)][0]
                    for k in range(1,6):
                        if i+k>len(W):break
                        u=''.join(W[i:i+k]);cost=0 if u==t else 1-difflib.SequenceMatcher(None,u,t).ratio()+.01
                        if cost>.45: continue
                        if c+cost<best.get((i+k,j+1),(INF,))[0]: best[(i+k,j+1)]=(c+cost,(i,k))
            e=best.get((len(W),len(g)))
            if not e or e[0]>max(1,.1*len(g)): ok=False
            else:
                i,j=len(W),len(g)
                while j: p=best[(i,j)][1];r.append([p[1],g[j-1][1].strip()]);i,j=p[0],j-1
                r.reverse()
        if ok and all(x[1] for x in r): o[a['ayahNumber']]=r;good+=1
        else: miss.append((s,a['ayahNumber']))
    json.dump(o,open(f'{O}{s}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('glossed',good,'missing',len(miss),miss[:40])
