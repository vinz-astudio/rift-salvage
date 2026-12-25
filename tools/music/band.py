"""Small arranger: written parts -> humanised MIDI per player -> sampled instruments -> mix."""
import re, random, subprocess, os, numpy as np, mido, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
SF='/usr/share/sounds/sf2/MuseScore_General_Full.sf2'; SR=44100
PC={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def pitch(s):
    m=re.match(r'([A-G])([#b]?)(-?\d)$',s); return PC[m[1]]+{'#':1,'b':-1,'':0}[m[2]]+12*(int(m[3])+1)
class Part:
    def __init__(s,name,prog,bank=0,drum=False,pan=0,gain=0,hp=30,lp=None,rev=.15,tight=.008,lag=0,cc2=False,drive=0,transpose=0,synth=None,bed=None,duck=0):
        s.__dict__.update(locals()); s.notes=[]; s.cc=[]; s.rnd=random.Random(name)
    def note(s,t,d,p,v,**o): s.notes.append([t,d,p,v,o])
    def line(s,t,text,v=84,tr=0,leg=.96):
        """'A4:1.5s D5:.5' ; r rest ; flags: s scoop, g grace, > accent, . short, f fall, v extra vibrato"""
        t0=t; toks=[x for x in text.split() if x!='|']; ps=[]
        for x in toks:
            n,r=x.split(':'); m=re.match(r'([\d./]+?)([sg>!fv]*)$',r); d=eval(m[1]); ps.append((n,d,m[2]))
        hi=[pitch(n) for n,_,_ in ps if n!='r']; mid=sum(hi)/len(hi)
        for i,(n,d,fl) in enumerate(ps):
            if n!='r':
                p=pitch(n); last=i+1==len(ps) or ps[i+1][0]=='r'
                vel=v+(p-mid)*.9+(5 if abs(t%1)<1e-6 and d>=1 else 0)+(7 if abs(t%1-.5)<1e-6 and d>=1 else 0)+(12 if '>' in fl else 0)-(5 if last else 0)
                s.note(t,d*(.5 if '!' in fl else .86 if last else leg),p+tr,vel,fl=fl)
            t+=d
        return t-t0
class Song:
    def __init__(s,bpm,beats,swing=.5,rub=0): L=round(beats*60/bpm/.64)*.64; s.bpm=beats*60/L; s.beats=beats; s.sw=swing; s.rub=rub; s.parts={}
    def part(s,name,prog,**k): s.parts[name]=Part(name,prog,**k); return s.parts[name]
    def sec(s,b):
        i=np.floor(b+1e-6); f=b-i
        for a,w in ((.5,s.sw),(.25,s.sw/2),(.75,(1+s.sw)/2)):
            if abs(f-a)<1e-3: f=w
        x=i+f; return x*60/s.bpm+s.rub*(np.sin(2*np.pi*x/32)-.5*np.sin(2*np.pi*x/16)) if s.rub else x*60/s.bpm
    def midi(s,p,path,passes=2):
        ev=[]; ch=9 if p.drum else 0; L=s.sec(s.beats); drift=0; one=[]
        ns=sorted(p.notes,key=lambda n:(n[0],n[2])); lastt=None
        for t,d,pi,v,o in ns:
            if t!=lastt: drift=.7*drift+p.rnd.gauss(0,p.tight); lastt=t
            a=max(0,s.sec(t)+p.lag+drift+o.get('dt',0)+p.rnd.gauss(0,.0015)); b=s.sec(t+d)+p.lag+drift
            b=max(b,a+.04); vv=int(min(127,max(8,v+p.rnd.gauss(0,3.2)))); one.append((a,b,pi+p.transpose,vv,o.get('fl',''),d*60/s.bpm))
        for k in range(passes):
            for i,(a,b,pi,v,fl,ln) in enumerate(one):
                a2,b2=a+k*L,b+k*L
                ev.append((a2,2,mido.Message('note_on',channel=ch,note=pi,velocity=v))); ev.append((b2,0,mido.Message('note_off',channel=ch,note=pi)))
                if 'g' in fl:
                    ev.append((max(0,a2-.065),2,mido.Message('note_on',channel=ch,note=pi-1,velocity=int(v*.75)))); ev.append((a2+.005,0,mido.Message('note_off',channel=ch,note=pi-1)))
                if 's' in fl:
                    for j in range(9): ev.append((max(0,a2-.004)+j*.011,1,mido.Message('pitchwheel',channel=ch,pitch=int(-3600*(1-j/8)**1.6))))
                if 'f' in fl:
                    for j in range(9): ev.append((b2-.12+j*.013,1,mido.Message('pitchwheel',channel=ch,pitch=int(-6500*(j/8)**1.5))))
                    ev.append((b2+.1,1,mido.Message('pitchwheel',channel=ch,pitch=0)))
                if p.cc2:
                    top=min(127,52+v*.62); N=max(2,int(ln/.05))
                    for j in range(N):
                        x=j/(N-1); sh=(.80+.20*min(1,x/.45))*(1-.24*max(0,x-.6)/.4) if ln>.45 else .97
                        ev.append((a2+x*(b2-a2)*.98,1,mido.Message('control_change',channel=ch,control=2,value=int(top*sh))))
                        if ln>.45: ev.append((a2+x*(b2-a2)*.98,1,mido.Message('control_change',channel=ch,control=1,value=int((62 if 'v' in fl else 38)*min(1,max(0,(x*ln-.22)/.4))))))
                    if ln<=.45: ev.append((a2,1,mido.Message('control_change',channel=ch,control=1,value=0)))
            for t,c,val in p.cc: ev.append((s.sec(t)+k*L,1,mido.Message('control_change',channel=ch,control=c,value=int(val))))
        ev.sort(key=lambda e:(e[0],e[1]))
        mf=mido.MidiFile(ticks_per_beat=1000); tr=mido.MidiTrack(); mf.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo',tempo=1000000))
        tr.append(mido.Message('control_change',channel=ch,control=0,value=p.bank)); tr.append(mido.Message('program_change',channel=ch,program=p.prog))
        now=0
        for t,_,m in ev: k=round(t*1000); tr.append(m.copy(time=max(0,k-now))); now=max(now,k)
        tr.append(mido.MetaMessage('end_of_track',time=3000)); mf.save(path)
    def render(s,out,room,wet=1.0,lufs=-16,glue=2.0,sat=1.0,air=0):
        os.makedirs(out,exist_ok=True); L=s.sec(s.beats); n1=round(L*SR); N=2*n1
        duck=np.ones(N,'float32'); kt=s.parts.get('kit')
        if kt:
            e=1-.75*np.exp(-np.arange(int(.32*SR))/(.09*SR)); 
            for k in (0,1):
                for q in kt.notes:
                    if q[2] in (35,36):
                        a=int((s.sec(q[0])+k*L)*SR); m=min(len(e),N-a); duck[a:a+m]=np.minimum(duck[a:a+m],e[:m])
        def one(p):
            f=f'{out}/{p.name}'
            if p.bed: x=np.tile(p.bed(n1),(2,1)).astype('float32')
            elif p.synth: x=s.synth(p,n1)
            else: s.midi(p,f+'.mid')
            if not(p.bed or p.synth): subprocess.run(['fluidsynth','-ni','-g','0.6','-R','0','-C','0','-r',str(SR),'-T','wav','-O','float','-o','synth.dynamic-sample-loading=1','-o','synth.polyphony=512','-F',f+'.wav',SF,f+'.mid'],check=True,capture_output=True)
            if not(p.bed or p.synth): x,_=sf.read(f+'.wav',dtype='float32',always_2d=True); os.remove(f+'.wav')
            x=np.pad(x,((0,max(0,N-len(x))),(0,0)))[:N]
            if p.duck: x=x*duck[:,None]**p.duck
            x=sosfilt(butter(2,p.hp,'hp',fs=SR,output='sos'),x,axis=0)
            if p.drive:
                r=np.sqrt((x**2).mean())+1e-9; x=np.tanh(x/r*.35*p.drive)*r/(.35*p.drive)*1.6
            if p.lp: x=sosfilt(butter(2,p.lp,'lp',fs=SR,output='sos'),x,axis=0)
            m=x.mean(1); side=(x[:,0]-x[:,1])/2
            a=(p.pan+1)*np.pi/4; y=np.stack([m*np.cos(a)*1.414+side*.6,m*np.sin(a)*1.414-side*.6],1).astype('float32')
            # level by the loud moments, so 'gain' is a true balance in dB
            w=SR//5; r=np.sqrt((y[:len(y)//w*w]**2).mean(1).reshape(-1,w).mean(1)); r=r[r>r.max()*.03]; ref=np.percentile(r,85)
            return p,y*(10**((p.gain-20)/20)/ref)
        with ThreadPoolExecutor(4) as ex: st=list(ex.map(one,s.parts.values()))
        dry=sum(y for _,y in st); send=sum(y*p.rev for p,y in st)
        mix=dry+wet*np.stack([fftconvolve(send[:,c],room[:,c])[:N] for c in (0,1)],1)
        # glue compression, tape-like softening
        e=np.sqrt(sosfilt(butter(1,6,'lp',fs=SR,output='sos'),(mix**2).mean(1)).clip(1e-9)); th=np.percentile(e,60)
        g=np.where(e>th,(e/th)**(1/glue-1),1); mix=mix*g[:,None]
        if air: mix=mix+(10**(air/20)-1)*sosfilt(butter(1,3800,'hp',fs=SR,output='sos'),mix,axis=0)
        k=sat*.55/np.percentile(np.abs(mix),99.5); mix=np.tanh(mix*k)
        import pyloudnorm; one=mix[n1:2*n1]; g=10**((lufs-pyloudnorm.Meter(SR).integrated_loudness(one))/20)
        mix=limit(mix*g); one=mix[n1:2*n1].copy(); k=int(.03*SR); w=np.linspace(0,1,k)[:,None]; one[-k:]=one[-k:]*(1-w)+mix[n1-k:n1]*w   # the end runs into the start
        sf.write(f'{out}.wav',one,SR,subtype='PCM_16')
        return st,one,n1
SY=dict( # voices(cents), attack, release, cutoff(t,vel,dur), sub level, drive, vibrato
 bass=((-8,0,9),.004,.03,lambda t,v,d:180+v*3200*np.exp(-t/.09)+v*500,.7,2.2,0),
 growl=((-14,-4,5,13),.01,.06,lambda t,v,d:260+v*1500*(.5+.5*np.sin(2*np.pi*t*4-1.2)),.6,3.,0),
 arp=((-6,7),.003,.09,lambda t,v,d:350+v*4200*np.exp(-t/.11),0,1.2,0),
 pluck=((-3,4),.002,.25,lambda t,v,d:250+v*2200*np.exp(-t/.16),0,.6,0),
 lead=((-7,0,8),.02,.16,lambda t,v,d:1500+v*2600*np.minimum(1,t/.12),.15,1.6,1),
 brass=((-9,-2,4,10),.09,.35,lambda t,v,d:350+v*2600*np.minimum(1,t/.45)*np.exp(-t/6),0,1.0,.6),
 pad=((-11,-4,5,12),.7,1.1,lambda t,v,d:420+v*900*(1-np.cos(2*np.pi*np.minimum(1,t/max(d,.1))))/2,0,.4,.3))
from functools import lru_cache
@lru_cache(4000)
def tone(kind,p,ms,vq):
    cents,at,rl,cut,sub,drv,vib=SY[kind]; d=ms/1000; v=vq/127; n=int((d+rl*2.5)*SR); t=np.arange(n,dtype='float32')/SR; f=440*2**((p-69)/12)
    tc=np.linspace(0,n/SR,max(8,int(n/SR*250))); fc=cut(tc,v,d); K=int(min(9500/f,max(4,fc.max()*2.6/f),72)); r=np.random.default_rng(p*7+vq); out=np.zeros((n,2),'float32')
    ph=2*np.pi*f*(t+(vib*.0009*np.sin(2*np.pi*5.1*t)*np.clip((t-.25)/.4,0,1)*(261/f)**.3 if vib else 0))
    amps=[np.interp(t,tc,(1/k)*(1/np.sqrt(1+(k*f/fc)**6)+.8*np.exp(-((k*f/fc-1)*3.2)**2))).astype('float32') for k in range(1,K+1)]
    for i,c in enumerate(cents):
        y=np.zeros(n,'float32'); q=ph*2**(c/1200)
        for k in range(1,K+1): y+=amps[k-1]*np.sin(k*q+r.random()*.6*(k>1)+i*1.7*k)
        a=.5+.42*(i/(len(cents)-1)*2-1)*(1 if kind not in('bass','growl') else .5); out[:,0]+=y*(1-a); out[:,1]+=y*a
    if sub: out+=(sub*np.sin(ph if f<70 else ph/2))[:,None]
    out=np.tanh(out*drv*.5)/(drv*.5)
    env=np.minimum(1,t/at)*np.where(t<d,1,np.exp(-(t-d)/(rl/2.2)))*np.clip((n-np.arange(n))/300,0,1)
    return (out*env[:,None]*(.25+.75*v)).astype('float32')
def _synth(s,p,n1):
    N=2*n1; x=np.zeros((N+12*SR,2),'float32')
    for t,d,pi,v,o in p.notes:
        g=.92 if d<.6 else .98; y=tone(p.synth,int(pi)+p.transpose,int(round((s.sec(t+d*g)-s.sec(t))*1000)),int(min(127,max(20,round((v+p.rnd.gauss(0,3))/6)*6))))
        a=int(max(0,s.sec(t)+p.lag+o.get('dt',0)+p.rnd.gauss(0,p.tight*.3))*SR)
        for k in (0,1): x[a+k*n1:a+k*n1+len(y)]+=y[:len(x)-a-k*n1]
    return x[:N]
Song.synth=_synth
def noise(lo,hi,lfo,seed=1,crackle=0):
    def bed(n):
        r=np.random.default_rng(seed); F=np.fft.rfft(r.normal(size=(n,2)),axis=0); fr=np.fft.rfftfreq(n,1/SR)[:,None]; F*=np.exp(-((np.log(np.maximum(fr,1)/np.sqrt(lo*hi)))/np.log(hi/lo)*1.7)**2)/np.sqrt(np.maximum(fr,40)); y=np.fft.irfft(F,n,axis=0); y/=y.std()
        t=np.arange(n)/n*2*np.pi; m=1+lfo*sum(np.sin(t*k+r.random(2)*6.28 if 0 else (t*k+r.random()*6.28))/2 for k in (3,5,8)); y*=np.clip(m,.05,3)[:,None]
        if crackle:
            y*=.35; 
            for i in r.integers(0,n-200,int(n/SR*crackle)): y[i:i+40]+=(r.normal(size=(40,2))*np.exp(-np.arange(40)/7)[:,None])*r.pareto(2.2)*1.6
        return y*.1
    return bed
Q={'M7':(0,4,7,11),'M9':(0,4,7,11,14),'m7':(0,3,7,10),'m9':(0,3,7,10,14),'7':(0,4,7,10),'9':(0,4,7,10,14),'s':(0,5,7,10,14),'add9':(0,4,7,14),'':(0,4,7),'m':(0,3,7),'m6':(0,3,7,9),'6':(0,4,7,9),'o':(0,3,6,9),'h':(0,3,6,10)}
class Chart:
    def __init__(c,text):
        c.bars=[]; c.mem={}
        for b in text.replace('\n','|').split('|'):
            if not b.strip(): continue
            cs=[c.parse(x) for x in b.split()]; c.bars.append([cs[0]]*2+[cs[-1]]*2)
    def parse(c,x):
        x,_,b=x.partition('/'); m=re.match(r'([A-G][#b]?)(.*)',x); r=pitch(m[1]+'2')%12; return r,Q[m[2]],(pitch(b+'2')%12 if b else r)
    def at(c,i,b=0): return c.bars[i%len(c.bars)][int(b)]
    def bass(c,i,b=0,lo=28): return lo+(c.at(i,b)[2]-lo)%12
    def voice(c,who,i,b=0,mid=62,n=4,root=False):
        r,q,_=c.at(i,b); pcs=[(r+x)%12 for x in q]
        if len(pcs)>n and not root: pcs=pcs[1:]
        if len(pcs)>n: pcs.pop(2)
        want=c.mem.get(who,mid); best=None
        for lo in range(mid-9,mid+4):
            v=sorted(lo+(x-lo)%12 for x in pcs); cost=abs(np.mean(v)-want)+.35*abs(np.mean(v)-mid)+(3 if any(b-a==1 for a,b in zip(v,v[1:])) and v[1]-v[0]==1 else 0)+(2 if v[0]!=lo else 0)
            if best is None or cost<best[0]: best=(cost,v)
        c.mem[who]=np.mean(best[1]); v=best[1]; j=0
        while len(v)<n: v=v+[v[j]+12]; j+=1
        return v
def limit(x,ceil=.84):
    from scipy.ndimage import maximum_filter1d,uniform_filter1d
    pk=np.abs(x).max(1); need=np.minimum(1,ceil/np.maximum(maximum_filter1d(pk,265),1e-9)); return x*uniform_filter1d(need,265)[:,None]
def room(rt,size,damp,seed=3):
    r=np.random.default_rng(seed); n=int(rt*1.3*SR); t=np.arange(n)/SR; out=np.zeros((n,2))
    for lo,hi,k in ((120,500,1.1),(500,2000,1.),(2000,6000,damp),(6000,12000,damp*.6)):
        out+=sosfilt(butter(2,[lo,hi],'bp',fs=SR,output='sos'),r.normal(size=(n,2)),axis=0)*np.exp(-6.9*t/(rt*k))[:,None]
    out*=np.minimum(1,t/(size*.02))[:,None]; out/=np.sqrt((out**2).sum(0))
    for i in range(10):
        for c in (0,1): out[int((.006+r.random()*.045)*size*SR),c]+=r.choice([-1,1])*.16*.88**i
    return np.concatenate([np.zeros((int(.012*size*SR),2)),out])
