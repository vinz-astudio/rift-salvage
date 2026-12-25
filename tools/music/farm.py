from band import *
S=Song(104,56*4); P=S.part; R=random.Random(51)
fl=P('flute',73,bank=17,cc2=True,pan=.1,gain=-1,hp=230,rev=.4,tight=.01)
kl=P('kalimba',108,pan=-.2,gain=-1.5,hp=130,rev=.32,tight=.007)
mb=P('marimba',12,pan=.4,gain=-4.5,hp=110,rev=.24,tight=.006)
m2=P('marimba2',12,pan=-.5,gain=-7.5,hp=110,rev=.24,tight=.006)
pz=P('pizz',45,pan=.2,gain=-7,hp=90,rev=.3,tight=.008)
hp=P('harp',46,pan=-.35,gain=-7,hp=120,rev=.35,tight=.01)
cl=P('clarinet',71,bank=17,cc2=True,pan=-.3,gain=-5,hp=140,rev=.36,tight=.011)
pd=P('pad',0,synth='pad',gain=-11,hp=140,lp=4000,rev=.45)
bb=P('bubbles',0,synth='pluck',pan=.55,gain=-13,hp=300,rev=.45)
bs=P('bass',35,gain=-3,hp=36,lp=2500,rev=.05,tight=.006)
kt=P('kit',40,drum=True,gain=-9,hp=40,rev=.14,tight=.005)
sh=P('shaker',0,drum=True,pan=-.3,gain=-15,hp=500,rev=.15,tight=.006)
dp=P('pump',116,bank=8,gain=-11,hp=30,lp=1500,rev=.2)
wt=P('water',0,bed=noise(700,4500,.6,23),gain=-28,rev=.1)
T='DM9|DM9|Bm9|Bm9|GM9|GM9|Em9|As'; C=Chart('|'.join([T,T,T,T,T,'GM9|GM9|Em9|Em9|Bm9|Bm9|GM9|As',T]))
sec=['I']*8+['A']*16+['B']*16+['K']*8+['Z']*8
for i,s in enumerate(sec):
    t=i*4; v=C.voice('m',i,0,64,4); w=C.voice('n',i,0,55,4); b=C.bass(i,0,30)
    P1=(0,2,3,1,2,0,3,2) if i%2==0 else (1,3,2,0,3,1,2,3)
    for k,x in enumerate(P1): mb.note(t+k*.5,.4,v[x],68+(16 if k in(0,3,6) else 0)+R.randint(-4,4))
    if s!='I' or i>=4:
        for x,k in ((.25,1),(.75,2),(1.75,3),(2.25,1),(2.75,2),(3.75,0)): m2.note(t+x,.22,w[k],58+R.randint(-5,6))
    if s!='I' or i>=6: bs.note(t,1.3,b,86); bs.note(t+1.5,.8,b+(7 if b<41 else -5),68); bs.note(t+3,.8,b,74); 
    if s in 'ABZ' or i>=4:
        for k in range(16): sh.note(t+k/4,.1,70,(66 if k%4==2 else 42 if k%2==0 else 30)+R.randint(-4,4))
        dp.note(t,.4,38,64)
    if s in 'BZ' or s=='A' and i>=16:
        kt.note(t,.2,36,72); kt.note(t+2.5,.2,36,60); kt.note(t+1,.2,37,50); kt.note(t+3,.2,38,60)
        for k in range(4): kt.note(t+k+.5,.2,42,46)
    if s in 'BKZ':
        for x,k in ((0,0),(1,2),(1.5,1),(3,3)): pz.note(t+x,.3,w[k],74)
    if s in 'AKZ':
        for p in C.voice('p',i,0,62,3): pd.note(t,3.95,p,58)
    if i%2:
        for k in range(4): bb.note(t+1.5+k*.5+(.25 if k==2 else 0),.1,v[(k*3)%4]+12,58+R.randint(-14,14))
    if i%8==7 or s=='K' and i%2==0:
        for k in range(8): hp.note(t+(2 if i%8==7 else 0)+k*.25,1.2,(w+[x+12 for x in w])[k],54+k*3)
A='F#5:2 A5:1 E5:1 | D5:3 r:1 | C#5:1 D5:1 F#5:2 | B4:3 r:1 | B4:1 D5:1 F#5:1 A5:1 | G5:2 F#5:1 D5:1 | E5:2 G5:1 B5:1 | A5:3 r:1'
B='A5:1.5s F#5:.5 D5:1 E5:1 | F#5:3v r:1 | F#5:1.5 D5:.5 B4:1 C#5:1 | D5:3v r:1 | D5:1 F#5:1 B5:1 A5:1 | G5:1 F#5:1 D5:2v | G5:1 B5:1 D6:1.5s B5:.5 | A5:2v E5:2'
kl.line(32,A,82); kl.line(64,A,84); kl.line(64,A,64,tr=-12); cl.line(64,'A4:4 | F#4:3 r:1 | B4:2 A4:2 | F#4:3 r:1 | D4:2 F#4:2 | B4:3 r:1 | G4:2 B4:2 | E4:3 r:1',62)
fl.line(96,B,82); fl.line(128,B,86); cl.line(128,'F#4:2 A4:2 | A4:3v r:1 | D4:2 F#4:2 | F#4:3 r:1 | B4:2 D5:2 | B4:2 A4:2 | B4:2 G4:2 | E4:4',70); kl.line(128,'r:4 | r:1 A5:.5 F#5:.5 E5:.5 D5:.5 A4:1 | r:4 | r:1 F#5:.5 D5:.5 C#5:.5 B4:.5 F#4:1 | r:4 | r:1 B5:.5 A5:.5 F#5:.5 D5:.5 B4:1 | r:4 | r:2 B4:.5 D5:.5 E5:1',72)
cl.line(160,'B4:3v A4:1 | F#4:4v | G4:2 B4:2 | D5:3v B4:1 | C#5:2 D5:1 F#5:1 | D5:3v r:1 | B4:2 D5:2 | E5:4v',78); kl.line(192,A,84); fl.line(192,'r:4 | r:1 F#5:1 A5:1 D6:1 | C#6:2v A5:2 | F#5:3 r:1 | r:4 | B5:2v A5:2 | G5:3 r:1 | r:1 B5:1 A5:1 E5:1',70)
OUT=dict(room=(1.5,1.4,.7),wet=1,lufs=-18,glue=1.5,sat=.6)
