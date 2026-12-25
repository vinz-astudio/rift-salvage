from band import *
S=Song(116,76*4,swing=.63)
cl=S.part('clarinet',71,bank=17,cc2=True,pan=-.18,gain=-2,hp=140,rev=.22,lag=.012,tight=.010)
tp=S.part('mutetrumpet',59,bank=17,cc2=True,pan=.28,gain=-3,hp=200,lp=9000,rev=.24,lag=.016,tight=.010)
vn=S.part('violin',40,bank=17,cc2=True,pan=.15,gain=-2.5,hp=190,lp=9500,rev=.30,lag=.010,tight=.011)
g1=S.part('pompe',25,pan=-.55,gain=-6.5,hp=120,rev=.10,tight=.006)
g2=S.part('pompe2',24,pan=.55,gain=-8,hp=120,rev=.10,tight=.008,lag=.006)
gs=S.part('gtrsolo',25,pan=-.1,gain=-2.5,hp=120,rev=.18,tight=.008)
vb=S.part('vibes',11,pan=.35,gain=-3,hp=150,rev=.28,tight=.008)
pn=S.part('piano',3,bank=0,pan=.42,gain=-6.5,hp=130,rev=.16,tight=.009,lag=.006)
ac=S.part('accordion',21,bank=17,cc2=False,pan=-.38,gain=-10,hp=180,lp=7000,rev=.22,tight=.012)
bs=S.part('bass',32,pan=0,gain=-3.5,hp=38,lp=5000,rev=.05,tight=.006,lag=.004)
dr=S.part('brushes',40,drum=True,pan=0,gain=-6,hp=35,rev=.12,tight=.005)
kt=S.part('kitchen',32,drum=True,pan=.3,gain=-14,hp=250,rev=.25,tight=.007)
R=random.Random(7)
Q={'m6':(0,3,7,9),'7':(0,4,7,10),'m7':(0,3,7,10),'6':(0,4,7,9),'o':(0,3,6,9),'h':(0,3,6,10)}
def ch(s): m=re.match(r'([A-G][#b]?)(.*)',s); return pitch(m[1]+'2')%12,Q[m[2]]
A='Dm6|Dm6|Gm6|A7|Dm6|Bb7 A7|Dm6|E7 A7|D7|Gm6|C7|F6|Bb7|Dm6|E7 A7|Dm6'.split('|')
B='F6|D7|Gm7|C7|F6|F7|Bb6|Bbm6|F6|Abo|Gm7|C7|Am7 D7|Gm7 C7|E7|A7'.split('|')
I='Dm6|Bb7 A7|Dm6|E7 A7'.split('|')
bars=I+A+B+A+A+I+I          # 4+16+16+16+16+4+4
SEC=['I']*4+['A']*16+['B']*16+['S']*16+['T']*16+['X']*4+['Y']*4
def chords(i):
    c=bars[i%len(bars)].split(); return [ch(c[0])]*2+[ch(c[-1])]*2
def voicing(root,q,lo):
    ps=sorted({lo+((root+x-lo)%12) for x in q}); return ps
prev=None
for i,sec in enumerate(SEC):
    c4=chords(i); t=i*4; nx=chords(i+1)[0][0]
    # rhythm guitars: "la pompe", short low strum on 1 and 3, chopped accent on 2 and 4
    if not(sec=='I' and i<2) and sec!='Y' :
        for b in range(4):
            r,q=c4[b]; acc=b%2; v=voicing(r,q,52)
            for k,p in enumerate(v): 
                g1.note(t+b,.34 if acc else .5,p,(84 if acc else 60)-k*2,dt=k*.007)
            if sec in 'BT':
                w=voicing(r,q,57)
                for k,p in enumerate(reversed(w)): g2.note(t+b,.30 if acc else .42,p,(74 if acc else 52),dt=k*.006)
            if acc and R.random()<.22:
                for k,p in enumerate(reversed(v)): g1.note(t+b+.5,.2,p,46,dt=k*.006)
    # bass: two-feel in the themes, walking under the solos
    r,q=c4[0]; r2,q2=c4[2]; rt=28+(r-28)%12; rt2=28+(r2-28)%12
    if sec in 'SX' or (sec=='T' and i%16>=12):
        up=rt+q[1] if R.random()<.6 else rt+q[2]
        n3=(rt2 if c4[0]!=c4[2] else rt+q[2]); tgt=28+(nx-28)%12
        n4=tgt+R.choice([1,-1,-1])
        if n4<28: n4+=2
        for b,p in enumerate((rt,up,n3,n4)): bs.note(t+b,.9,p,88+(4 if b%2 else 0))
        if R.random()<.25: bs.note(t+2.5,.3,n3,58)
    elif sec=='Y': 
        bs.note(t,1.6,rt,86); bs.note(t+2,1.4,rt2 if c4[0]!=c4[2] else rt+7,80)
    else:
        bs.note(t,1.5,rt,92); p3=rt2 if c4[0]!=c4[2] else (rt+7 if rt+7<46 else rt-5); bs.note(t+2,1.2,p3,84)
        if i%2 or R.random()<.35: 
            tgt=28+(nx-28)%12; bs.note(t+3.5 if i%4!=3 else t+3,.45,tgt+R.choice([1,-1]) if tgt>28 else 29,72)
    # brushes
    if sec!='Y' or i%4<2:
        if not(sec=='I' and i==0):
            for b in range(4):
                dr.note(t+b,.3,51 if sec in 'SX' else 42,(58 if b%2 else 46)); 
                if b%2: dr.note(t+b+.5,.3,51 if sec in 'SX' else 42,38+R.randint(-4,6)); dr.note(t+b,.3,44,56); dr.note(t+b,.3,38,60 if sec in 'IA' else 70)
                else: dr.note(t+b,.3,36,58 if b==0 else 48)
                if R.random()<.3: dr.note(t+b+.5,.2,38,30+R.randint(0,10))
        if i%8==7:
            for k,x in enumerate((3,3+1/3,3+2/3)): dr.note(t+x,.2,(38,38,45)[k],62+k*9)
        if i in (4,20,36,52,68): dr.note(t,2,49,62)
    # kitchen corner: spoons, a pan, a bottle
    if sec in 'AT' and i%2==0: kt.note(t+1.5,.1,76,60); kt.note(t+3.5,.1,77,52)
    if sec in 'BS' and i%4==3: kt.note(t+2,.1,56,48); kt.note(t+2.5,.1,56,36)
    if sec=='T': kt.note(t+1,.1,85,46); kt.note(t+3,.1,85,52)
MEL=['r:.5 A4:.5 D5:.5 F5:.5 E5:.5 D5:.5 B4:1','A4:1.5 G#4:.5 A4:1 r:1','r:.5 Bb4:.5 D5:.5 G5:.5 F5:.5 E5:.5 D5:1','C#5:1.5s D5:.5 E5:1 r:1',
 'r:.5 A4:.5 D5:.5 F5:.5 A5:1s F5:1!','Ab5:.5> F5:.5 D5:1! G5:.5> E5:.5 C#5:1!','D5:1.5 E5:.5 F5:.5 E5:.5 D5:1','B4:1g G#4:1 A4:1 r:1',
 'r:.5 F#5:.5 A5:.5 F#5:.5 Eb5:.5 D5:.5 C5:1','Bb4:1.5 C5:.5 D5:2v','r:.5 E5:.5 G5:.5 E5:.5 D5:.5 C5:.5 Bb4:1','A4:1.5 Bb4:.5 C5:1! F5:1s',
 'F5:.5 D5:.5 F5:.5 Ab5:.5 G5:.5 F5:.5 D5:1','A5:1.5sv F5:.5 D5:1 A4:1','B4:.5 D5:.5 G#4:.5 B4:.5 A4:.5 C#5:.5 E5:.5 G5:.5','F5:.5> E5:.5 D5:1! r:2']
VIO='A5:2.5sv G5:.5 F5:1 | F#5:2 r:.5 A5:.5 C6:1 | Bb5:2.5v A5:.5 G5:1 | E5:3v r:1 | F5:.5 G5:.5 A5:1 C6:2v | Eb6:1.5s D6:.5 C6:1 A5:1 | D6:3sv Bb5:1 | Db6:2v Bb5:1 G5:1 | C6:2.5v A5:.5 F5:1 | B5:1.5s Ab5:.5 F5:1 D5:1 | Bb5:2v G5:1 D5:1 | C5:.5 D5:.5 E5:.5 G5:.5 Bb5:2v | A5:1 G5:1 F#5:1 A5:1 | G5:1 F5:1 E5:1 D5:1 | G#5:1.5s B5:.5 D6:2v | C#6:2v A5:.5 G5:.5 E5:1'
GT='D5:.5 F5:.5 A5:.5 B5:.5g A5:.5 F5:.5 D5:.5 B4:.5 A4:.5 G#4:.5 A4:.5 D5:.5 F5:1s r:1 G5:.5g F5:.5 E5:.5 D5:.5 Bb4:.5 A4:.5 G4:.5 Bb4:.5 A4:.5 C#5:.5 E5:.5 G5:.5 Bb5:1s A5:1 D5:1/3 F5:1/3 A5:1/3 D6:1s C#6:.5 D6:.5 A5:1 Ab5:.5> F5:.5 D5:.5 Bb4:.5 G5:.5> E5:.5 C#5:.5 A4:.5 D5:.5 E5:.5 F5:.5 G#5:.5 A5:1s F5:.5 D5:.5 E5:.5 D5:.5 B4:.5 G#4:.5 A4:1 r:1'
VB='r:.5 C6:.5 A5:.5 F#5:.5 D5:.5 F#5:.5 A5:.5 C6:.5 Bb5:1.5 G5:.5 D5:1 r:1 r:.5 Bb5:.5 G5:.5 E5:.5 C5:.5 E5:.5 G5:.5 Bb5:.5 A5:1.5 F5:.5 C5:1 r:1 F5:1/3 Ab5:1/3 D6:1/3 Bb5:1 Ab5:.5 F5:.5 D5:1 F5:.5 A5:.5 D6:.5 F6:.5 E6:.5 D6:.5 A5:1 G#5:.5 B5:.5 D6:.5 B5:.5 C#6:.5 A5:.5 G5:.5 E5:.5 D5:1 r:1 A5:.5 B5:.5 C#6:1'
# intro: bass alone, then piano answers
for t,x in ((8,'A5:.5 F5:.5 D5:1! r:2'),(12,'r:.5 B4:.5 D5:.5 G#5:.5 G5:.5 E5:.5 C#5:.5 A4:.5')): pn.line(t,x,78); pn.line(t,x,66,tr=-12)
a=16
for i,m in enumerate(MEL): cl.line(a+i*4,m,84)
# answers in the holes of the tune
for bar,x in ((1,'r:2.5 F5:.5 G#5:.5 A5:.5'),(3,'r:2.5 G5:.5 Bb5:.5 A5:.5'),(7,'r:2.5 E5:.5 G5:.5 C#6:.5'),(15,'r:2 C5:.5 E5:.5 G5:.5 Bb5:.5')): pn.line(a+bar*4,x,74); 
for bar,x in ((9,'r:2 G4:1 Bb4:1'),(11,'r:2 A4:.5 C5:.5 D5:1')): vb.line(a+bar*4,x,66)
b=a+64; vn.line(b,VIO,86)
for i in range(16):       # accordion breathes under the violin; clarinet counter line in the second half
    c4=chords(20+i)
    for h in ((0,4),) if c4[0]==c4[2] else ((0,2),(2,2)):
        r,q=c4[h[0]]
        for k,p in enumerate(voicing(r,q,58)): ac.note(b+i*4+h[0],h[1]*.95,p,64,dt=k*.012)
    for x in range(0,41): ac.cc.append((b+i*4+x*.1,2,62+28*np.sin(np.pi*x/40)))
cl.line(b+32,'r:1 A4:1 C5:1 A4:1 | B4:2 D5:2 | D5:1.5 C5:.5 Bb4:2 | E4:1 G4:1 C5:2 | C5:2 D5:1 C5:1 | Bb4:2 G4:1 E4:1 | D5:2 B4:2 | E5:3 r:1',64)
vb.line(b+12,'r:1 C5:.5 E5:.5 G5:.5 Bb5:.5 D6:1',64); vb.line(b+28,'r:2 F5:.5 G5:.5 Bb5:1',62)
s=b+64; gs.line(s,GT,90); vb.line(s+32,VB,86)
for i in range(16):       # off-beat piano comping behind the solos
    c4=chords(36+i)
    for bt in ((1.5,),(.5,2.5),(1.5,3),(2.5,))[i%4]:
        r,q=c4[int(bt)]
        for k,p in enumerate(voicing(r,q,59)): pn.note(s+i*4+bt,.3,p,62+R.randint(-6,8),dt=k*.004)
T=s+64
for i,m in enumerate(MEL):
    if i<8: tp.line(T+i*4,m,88); 
    else: cl.line(T+i*4,m,90); vn.line(T+i*4,m,78,tr=12 if i not in(9,13,14) else 0)
for x,m in ((1,'r:2 E5:.5 F5:.5 G#5:.5 A5:.5'),(3,'r:2 A5:.5 G5:.5 E5:.5 C#5:.5'),(4,'A4:4v'),(6,'F4:2 A4:1 B4:1'),(7,'r:3 E5:1/3 G5:1/3 A5:1/3')): cl.line(T+x*4,m,74)
tp.line(T+32,'C5:2 A4:2 | G4:2 Bb4:1 r:1 | Bb4:2 G4:2 | F4:2 A4:1 r:1 | Ab4:1.5 F4:.5 Ab4:2 | A4:3 r:1 | G#4:1! r:1 G4:1! r:1 | A4:.5> G4:.5 F4:1! r:2',70)
X=T+64
cl.line(X,'r:.5 A4:.5 D5:.5 F5:.5 E5:.5 D5:.5 B4:1 | Ab5:1! F5:1! G5:1! E5:1! | r:.5 A4:.5 D5:.5 F5:.5 A5:1sv B5:1 | G#5:1 E5:1 A5:2vf',86)
tp.line(X,'F4:2 D4:2 | D5:1! D5:1! C#5:1! C#5:1! | A4:2 D5:2 | D5:1 B4:1 C#5:2v',74)
vn.line(X,'A5:3v r:1 | Bb5:2 A5:2 | D6:4v | B5:2 G5:2v',66)
pn.line(X+16,'r:.5 A5:.5 D6:.5 F6:.5 E6:.5 D6:.5 B5:1 | Ab5:.5 F5:.5 D5:1! G5:.5 E5:.5 C#5:1! | D5:1 r:3 | r:4',72)
vb.line(X+24,'r:1 A5:1 F5:1 D5:1 | B4:.5 D5:.5 G#5:1 C#5:.5 E5:.5 A5:1',62)
OUT=dict(room=(.75,1.0,.75),wet=.9,lufs=-17,glue=1.7,sat=.8)
