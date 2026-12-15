from common import *
import pickle
R=pickle.load(open('res.pkl','rb')); out={}; tot=0; low=[]; nt=0
for it in D['items']:
    i=it['id']; tk,fs,r,h=R[i]; fs=float(fs)
    A=r['a'][0]; B=r['b'][0]; chk=B+r['b2']+(r['a2'])
    spoken={x[0] for x in A}|{x[0] for x in B}
    # candidates: A's timing confirmed by B (free or strict); else B's timing confirmed by strict A
    ev=[]
    for w,s,e,p in A:
        c=[y for y in B+r['b2'] if y[0]==w and abs(y[1]-s)<.2]
        if c: ev.append([w,s,max(e,s+.04)])
    for w,s,e,p in B:
        if any(x[0]==w and abs(x[1]-s)<.2 for x in ev): continue
        if any(y[0]==w and abs(y[1]-s)<.2 for y in r['a2']): ev.append([w,s,max(e,s+.04)])
    ev.sort(key=lambda x:x[1])
    # contiguous runs; drop spoken titles: short runs that the reading later jumps back over, and stray words
    runs=[]
    for x in ev:
        if runs and 0<x[0]-runs[-1][-1][0]<=3 and x[1]-runs[-1][-1][2]<2.5: runs[-1].append(x)
        else: runs.append([x])
    keep=[]
    for k,q in enumerate(runs):
        later_back=k+1<len(runs) and runs[k+1][0][0]<=q[-1][0]
        if later_back and len(q)<=4 and q[0][1]<.3*fs: continue
        if len(q)==1 and len(tk)>4 and len(runs)>1: continue
        keep+=q
    # end of each word: hold until the next word when the gap is short, so the light doesn't flicker
    t=[]
    for k,(w,s,e) in enumerate(keep):
        n=keep[k+1][1] if k+1<len(keep) else fs
        e=n if n-e<.45 else e+.25
        if k+1<len(keep): e=min(e,n)
        s=max(0,s-.03)
        t.append((w,round(s*1000),round(e*1000)))
    for k in range(len(t)-1): t[k]=(t[k][0],t[k][1],min(t[k][2],t[k+1][1]))
    # flat index -> part:word
    mp=[]
    for pi,p in enumerate(re.split(r'\{\{q(\d+)\}\}',it['ar'])):
        ws=[x for x in (qwords(it['q'][int(p)]) if pi%2 else p.split()) if LET.search(x)]; mp+=[(pi,j) for j in range(len(ws))]
    assert len(mp)==len(tk)
    cov=len({x[0] for x in t}); nt+=cov; tot+=len(tk); sp=len(spoken)
    assert all(a[1]<a[2] for a in t) and all(a[2]<=b[1] for a,b in zip(t,t[1:])),i
    if sp and cov/sp<.85: low.append((i,cov,sp,len(tk)))
    if t and cov/max(sp,1)>=.6: out[str(i)]=[v for w,s,e in t for v in (*mp[w],s,e)]
    else: print('NO TIMING',i,cov,sp,len(tk))
print('dhikr with timing',len(out),'of',len(D['items']),'words timed',nt,'of',tot); print('low',low)
open(R_OUT:=os.environ.get('HISN_ROOT','E:/wamp64/www/quran-reels-app')+'/apps/web/src/data/hisn-timings.json','w').write(json.dumps(out,separators=(',',':'))); print(os.path.getsize(R_OUT))
