from common import *
V=json.load(open('vocab.json',encoding='utf-8')); va,vb=V['v'],V['mms']
ROM=dict(zip('ابتثجحخدذرزسشصضطظعغفقكلمنهوي',"a b t th j h kh d th r z s sh s d t z ' gh f q k l m n h w y".split())); ROM.update({'أ':"a",'إ':'i','آ':'a','ى':'a','ة':'h','ؤ':"'",'ئ':"'",'ء':"'"})
def ca(w): return [va[c] for c in norm(w) if c in va]
def cb(w): return [vb[x] for c in norm(w) for x in ROM.get(c,'') if x in vb]
def prep(e,m):
    e=e.copy()
    if m=='a':
        # vowel marks and the word separator carry no letter: treat them as 'between letters'
        non=[V['pad'],V['sep']]+[i for c,i in va.items() if len(c)==1 and (unicodedata.category(c)=='Mn' or c=='ـ')]
        bl=np.logaddexp.reduce(e[:,non],axis=1)
        for g in ('اأإآ','هةت','يىئ','وؤ'):
            ix=[va[c] for c in g if c in va]
            if g=='هةت': e[:,va['ة']]=np.logaddexp.reduce(e[:,ix],axis=1)
            else:
                m_=np.logaddexp.reduce(e[:,ix],axis=1)
                for k in ix: e[:,k]=m_
    else: bl=e[:,vb['-']]
    return e,bl
FWD,BACK,GARB=-9.0,-14.0,-1.6
def viterbi(e,bl,words,FWD=FWD,BACK=BACK,GARB=GARB):
    """words: char-id lists. Returns [(word,startFrame,endFrame,meanLogp)] in time order."""
    N=len(words); T=len(e)
    col=[];kind=[];first=[];last=[]
    for w in words:
        first.append(len(col))
        for j,c in enumerate(w):
            if j: col.append(-1);kind.append(1)
            col.append(c);kind.append(0)
        last.append(len(col)-1)
    S=len(col);col=np.array(col);kind=np.array(kind);first=np.array(first);last=np.array(last)
    isf=np.zeros(S,bool);isf[first]=True
    skip=np.zeros(S,bool)
    for s in range(2,S):
        if kind[s]==0 and kind[s-1]==1 and not isf[s] and col[s]!=col[s-2]: skip[s]=True
    INF=-1e9
    d=np.full(S,INF);G=np.full(N+1,INF);Rr=np.full(N+1,INF);G[0]=0
    bp=np.zeros((T,S),np.int32);bG=np.zeros((T,N+1),np.int8);bR=np.zeros((T,N+1),np.int8)
    mx=e.max(1)
    idx=np.arange(S)
    for t in range(T):
        em=np.where(kind==1,bl[t],e[t][col])
        # leaving point L[i]: i words done
        ex=np.concatenate([[INF],d[last]])
        cand=np.stack([G,Rr,ex]); wh=cand.argmax(0); L=cand.max(0)
        # entry into word j from L[j], L[i<j]+FWD, L[i>j]+BACK
        pm=np.maximum.accumulate(L); pa=np.maximum.accumulate(np.where(L==pm,np.arange(N+1),0))
        sm=np.maximum.accumulate(L[::-1])[::-1]
        ent=L[:N].copy();src=np.arange(N)
        f=np.concatenate([[INF],pm[:N-1]])+FWD; fa=np.concatenate([[0],pa[:N-1]]); u=f>ent; ent[u]=f[u];src[u]=fa[u]
        bk=sm[1:N+1]+BACK; u=bk>ent
        if u.any():
            for j in np.nonzero(u)[0]: src[j]=j+1+int(L[j+1:].argmax())
            ent[u]=bk[u]
        o1=d; o2=np.concatenate([[INF],d[:-1]]); o2=np.where(isf,INF,o2)
        o3=np.where(skip,np.concatenate([[INF,INF],d[:-2]]) if S>1 else INF,INF)
        c=np.stack([o1,o2,o3]); k=c.argmax(0); nd=c.max(0); b=idx-k
        b[first]=first
        u=ent>nd[first]; nd[first[u]]=ent[u]; b[first[u]]=-1-(src[u]*4+wh[src[u]])
        bp[t]=b
        nG=L+bl[t]; bG[t]=wh
        r=np.stack([G,Rr,ex]); r[0]-=3; r[2]-=3; bR[t]=r.argmax(0); nR=r.max(0)+mx[t]+GARB
        d=nd+em;G=nG;Rr=nR
    ex=np.concatenate([[INF],d[last]]); end=np.stack([G,Rr,ex]); tail=np.arange(N+1)[::-1]>0
    sc=end.max(0)+np.where(tail,FWD,0); i=int(sc.argmax()); mode=int(end[:,i].argmax())
    # back-trace
    out=[];garb=0;t=T-1;st=None
    wof=np.searchsorted(first,np.arange(S),side='right')-1
    def leave(i,mode): return ('W',int(last[i-1])) if mode==2 else (('R' if mode==1 else 'G'),i)
    cur=leave(i,mode);path=[]
    while t>=0:
        a,s=cur
        if a=='W':
            path.append((t,s)); b=int(bp[t][s])
            if b<0:
                b=-1-b; w=int(wof[s]); fr=[x for x in path]; path=[]
                ch=[(x,y) for x,y in fr if kind[y]==0]
                out.append((w,fr[-1][0],fr[0][0],float(np.mean([e[x][col[y]] for x,y in ch])))); cur=leave(b//4,b%4)
            else: cur=('W',b)
        elif a=='G': cur=leave(s,int(bG[t][s])) 
        else: garb+=1; cur=leave(s,int(bR[t][s]))
        t-=1
    return out[::-1],garb
def greedy(e):
    inv={v:k for k,v in va.items()}; o='';p=-1
    for x in e.argmax(1):
        if x!=p and x!=V['pad']: o+=' ' if x==V['sep'] else inv[int(x)]
        p=x
    return ' '.join(o.split())
def item(it):
    f=re.search(r'(\d+)\.mp3',it['au'])[1]; z=np.load(f'em/{f}.npz'); tk=tokens(it); fs=z['n']/16000
    res={}
    for m,c in (('a',ca),('b',cb)):
        e,bl=prep(z[m],m); W=[c(w) for w in tk]; keep=[i for i,w in enumerate(W) if w]
        r,g=viterbi(e,bl,[W[i] for i in keep]); k=.02
        res[m]=([(keep[w],s*k,(t+1)*k,p) for w,s,t,p in r],g*k)
        r2,_=viterbi(e,bl,[W[i] for i in keep],-40.,-60.,-5.)
        res[m+'2']=[(keep[w],s*k,(t+1)*k,p) for w,s,t,p in r2]
    return tk,fs,res,greedy(z['a'])
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    import pickle
    with ProcessPoolExecutor(int(os.environ.get("NP","4"))) as ex: R=dict(zip([i['id'] for i in D['items']],ex.map(item,D['items'])))
    pickle.dump(R,open('res.pkl','wb'))
    tot=ag=0
    for i,(tk,fs,r,h) in R.items():
        A,B=r['a'][0],r['b'][0]; used=set()
        n=0
        for w,s,t,p in A:
            j=next((k for k,x in enumerate(B) if k not in used and x[0]==w and abs(x[1]-s)<.2),None)
            if j is not None: used.add(j);n+=1
        tot+=len(A);ag+=n
        print(i,f'{fs:.0f}s words {len(tk)} A {len(A)} B {len(B)} agree {n} distinct {len(set(x[0] for x in A))} garbA {r["a"][1]:.1f}s logp {np.mean([x[3] for x in A]) if A else 0:.2f}')
    print('TOTAL',tot,ag,ag/tot)
