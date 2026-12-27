import sys,importlib,numpy as np
from band import *
import band
from scipy.signal import spectrogram
name=sys.argv[1]; m=importlib.import_module(name); S=m.S
o=dict(m.OUT); ro=o.pop("room")
st,one,n=S.render('/tmp/chk_'+name,room(*ro),**o)
tot=sum(y for _,y in st)[n:2*n]
print(name,'len',n/SR,'peak',abs(one).max(),'L/R',np.sqrt((one**2).mean(0)))
print('seam jump',np.abs(one[0]-one[-1]).max(),'typical step p99',np.percentile(np.abs(np.diff(one,axis=0)),99))
f,t,X=spectrogram(one.mean(1),SR,nperseg=4096,noverlap=2048)
e=[X[(f>=a)&(f<b)].sum() for a,b in((20,80),(80,250),(250,800),(800,2500),(2500,6000),(6000,16000))]; print('bands dB',np.round(10*np.log10(np.array(e)/sum(e)),1))
for p,y in st:
    y=y[n:2*n].mean(1); onsets=[]; lat=[]; bad=[]
    if not p.drum and not p.bed:
        for nt in p.notes:
            a=int(S.sec(nt[0])*SR); d=S.sec(nt[0]+nt[1])-S.sec(nt[0])
            if d<.18: continue
            seg=y[a+int(.05*SR):a+int(min(d,.6)*SR)]
            if len(seg)<4000: continue
            w=np.abs(np.fft.rfft(seg*np.hanning(len(seg)),65536)); fr=440*2**((nt[2]-69)/12); fq=np.arange(len(w))*SR/65536
            on=w[(fq>fr*.972)&(fq<fr*1.028)].max(); h2=w[(fq>2*fr*.972)&(fq<2*fr*1.028)].max(); 
            if max(on,h2)<.05*w.max(): bad.append((nt[0]//4,nt[2]))
            en=np.sqrt(np.convolve(y[a:a+int(.3*SR)]**2,np.ones(220)/220,'same')); lat.append(np.argmax(en>.5*en.max())/SR*1000)
    if p.bed: continue
    ps=[q[2]+p.transpose for q in p.notes]
    print(f'{p.name:12s} notes {len(p.notes):5d} range {min(ps)}-{max(ps)} rms {20*np.log10(np.sqrt((y**2).mean())+1e-9):6.1f} attack50 {np.median(lat) if lat else 0:5.0f}ms missing {len(bad)} {bad[:4]}')
# is the lead on top? energy near lead harmonics vs everything else, 300-5000 Hz
leads={"diner":["clarinet","mutetrumpet","violin","gtrsolo","vibes"],"heal":["piano","violin","cello"],"fresh":["whistle","flute"],"lofi":["tenor","jazzgtr"],"latin":["nylonlead","trumpet","flute"],"boss":["twang","lead","cello","brass"],"fight":["odgtr","lead"],"explore":["twang","harmonica","cello"],"farm":["flute","kalimba"],"duel":["shamisen","trumpet"],"prep":["clarinet"]}[name]
def bp(x): return sosfilt(butter(3,[300,5000],'bp',fs=SR,output='sos'),x)
L=bp(sum(y for p,y in st if p.name in leads)[n:2*n].mean(1)); O=bp(sum(y for p,y in st if p.name not in leads)[n:2*n].mean(1))
bl=int(S.sec(16)*SR); k=n//bl
print('lead minus rest dB per 4 bars',[round(float(20*np.log10((np.sqrt((L[i*bl:(i+1)*bl]**2).mean())+1e-6)/(np.sqrt((O[i*bl:(i+1)*bl]**2).mean())+1e-6))),1) for i in range(k)])
mm=one.mean(1); print('level per 4 bars',[round(float(20*np.log10(np.sqrt((mm[i*bl:(i+1)*bl]**2).mean()))),1) for i in range(k)])

if hasattr(m,'C') and hasattr(m.C,'at'):
    bad=[]
    for p in S.parts.values():
        if p.name in leads:
            for t,d,pi,v,o in p.notes:
                if d<.8: continue
                r,q,_=m.C.at(int(t//4),t%4); pcs={(r+x)%12 for x in q}
                if pi%12 not in pcs and (pi-1)%12 in pcs: bad.append((p.name,int(t//4)+1,t%4,pi,round(d,1)))
    print('half step above a chord tone, held:',bad)
