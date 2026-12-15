from common import *
import torch
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
from torchaudio.pipelines import MMS_FA
torch.set_num_threads(4)
import time
m='jonatasgrosman/wav2vec2-large-xlsr-53-arabic'
P=Wav2Vec2Processor.from_pretrained(m); M=Wav2Vec2ForCTC.from_pretrained(m).eval(); F=MMS_FA.get_model().eval()
os.makedirs('em',exist_ok=True)
def run(f,x,n=16000*15,c=16000*2):
    # 30 s windows with 2 s of context each side; 320 samples per frame
    out=[]
    for s in range(0,len(x),n):
        a=max(0,s-c); b=min(len(x),s+n+c); y=x[a:b]
        if len(y)<800: y=np.pad(y,(0,800-len(y)))
        e=f(y); k=(s-a)//320; t=(min(len(x),s+n)-s)//320 if s+n<len(x) else len(e)
        out.append(e[k:k+t])
    return np.concatenate(out)
def fa(y):
    with torch.inference_mode(): return torch.log_softmax(M(P(y,sampling_rate=16000,return_tensors='pt').input_values).logits[0],-1).numpy()
def fb(y):
    with torch.inference_mode(): return torch.log_softmax(F(torch.from_numpy(y)[None])[0][0],-1).numpy()
ids=[i['id'] for i in D['items'] if os.path.exists(A+f"{i['id']}.mp3")]
miss=[i['id'] for i in D['items'] if i['id'] not in ids]; print('no own file',miss,[i['au'] for i in D['items'] if i['id'] in miss])
for k,i in enumerate(ids):
    if os.path.exists(f'em/{i}.npz'): continue
    T0=time.time(); x=audio(i); np.savez(f'em/{i}.npz',a=run(fa,x).astype('f4'),b=run(fb,x).astype('f4'),n=len(x))
    print(k,i,f"audio {len(x)/16000:.0f}s took {time.time()-T0:.0f}s",flush=True)
v=P.tokenizer.get_vocab(); json.dump({'v':v,'pad':P.tokenizer.pad_token_id,'sep':P.tokenizer.word_delimiter_token_id,'mms':MMS_FA.get_dict()},open('vocab.json','w',encoding='utf-8'),ensure_ascii=False)
print('done')
