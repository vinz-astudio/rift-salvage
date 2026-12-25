from band import *
S=Song(120,64*4,swing=.54); P=S.part; R=random.Random(5)
wh=P('whistle',78,bank=17,cc2=True,pan=0,gain=-2.5,hp=300,rev=.26,tight=.009)
fl=P('flute',73,bank=17,cc2=True,pan=.2,gain=-1.5,hp=230,rev=.28,tight=.009)
uk=P('ukulele',24,bank=8,pan=-.45,gain=-4,hp=170,rev=.12,tight=.006)
gt=P('steel',25,pan=.5,gain=-7,hp=130,rev=.12,tight=.007)
gk=P('glock',9,pan=.35,gain=-12,hp=500,rev=.35,tight=.006)
pz=P('pizz',45,pan=.25,gain=-6,hp=110,rev=.26,tight=.007)
mb=P('marimba',12,pan=-.25,gain=-7,hp=130,rev=.22,tight=.006)
ac=P('accordion',21,bank=18,pan=-.3,gain=-12,hp=200,lp=6500,rev=.22,tight=.012)
for t in np.arange(0,256,.25): ac.cc.append((t,2,64+20*np.sin(np.pi*(t%4)/4)))
bs=P('bass',32,gain=-3,hp=38,lp=4500,rev=.05,tight=.005)
kt=P('kit',40,drum=True,gain=-7,hp=40,rev=.12,tight=.005)
cp=P('claps',8,drum=True,pan=.15,gain=-14,hp=200,rev=.25,tight=.008)
A1='G|D/F#|Em7|C|G|D|C|D'; A2='G|D/F#|Em7|C|G/B|D7|G|G'; B1='C|G/B|Am7|D|Bm7|Em7|A9|D7'; B2='C|G/B|Am7|D|Em7|A9|C|D7'
C=Chart('|'.join(['G|C|G|D7',A1,A2,B1,B2,'Em7|C|G/B|D|Em7|C|A9|D7',A1,A2,'C|D7|G|D7']))
assert len(C.bars)==64
sec=['I']*4+['A']*16+['B']*16+['K']*8+['Z']*16+['O']*4
for i,s in enumerate(sec):
    t=i*4; b=C.bass(i,0,31); n=C.bass(i+1,0,31)
    for x,ac_,up in ((0,1,0),(1,0,0),(1.5,0,1),(2.5,1,1),(3,0,0),(3.5,0,1)):
        if s=='K' and x not in(0,1.5,3): continue
        v=C.voice('u',i,x,66,4,root=True)
        for k,p in enumerate(reversed(v) if up else v): uk.note(t+x,.42 if x!=1.5 else .8,p,74+ac_*16-up*10-k*2,dt=k*.007)
    if s in 'BZ':
        v=C.voice('g',i,0,57,4)
        for k,x in enumerate((0,1,2,3,2,1,3,2)): gt.note(t+k*.5,.6,v[x],64+(12 if k%4==0 else 0))
    if s!='K' and not(s=='I' and i<2):
        bs.note(t,1.3,b,92); bs.note(t+1.5,.5,b+7 if C.at(i)[2]==C.at(i)[0] else b+12,70); bs.note(t+2,1.2,b if i%2 else (b+7 if b+7<48 else b-5),84); 
        if n!=b: bs.note(t+3.5,.45,n+(-2 if n>b else 2),70)
    elif s=='K': bs.note(t,.5,b,80); bs.note(t+1.5,.5,b,72); bs.note(t+3,.5,b+7,72)
    if s in 'ABZO':
        for x in (0,2,2.5) if i%2 else (0,1.5,2): kt.note(t+x,.2,36,74 if x in(0,2) else 58)
        for x in (1,3): kt.note(t+x,.2,38,72); 
        if s!='A' or i>=12:
            for x in (1,3): cp.note(t+x,.2,39,70)
        for k in range(8): kt.note(t+k/2,.2,42 if s!='B' else 51,(56 if k%2==0 else 42)+R.randint(-4,4))
        if i%8==3: 
            for k,p in enumerate((45,45,43,41)): kt.note(t+2+k/2,.2,p,60+k*5)
        if i in (4,20,44): kt.note(t,2,49,72)
    else:
        for k in range(4): cp.note(t+k,.2,39 if k%2 else 37,60)
        for k in range(8): kt.note(t+k/2,.1,70 if 0 else 42,36+8*(k%2==0))
    if s in 'KBZ':
        v=C.voice('z',i,0,67,3,root=True)
        for k,x in enumerate((0,.5,1.5,2,3) if s=='K' else (0,1.5,3)): pz.note(t+x,.3,v[(k*2)%3]-(12 if k==0 else 0),76)
    if s in 'KZ':
        v=C.voice('m',i,0,71,4)
        for k,x in enumerate((0,2,1,3,2,1,3,1)): mb.note(t+k*.5,.4,v[x],62+(14 if k in(0,3,6) else 0))
    if s in 'BZ':
        for p in C.voice('a',i,0,62,3): ac.note(t,3.9,p,62)
M1='r:.5 D5:.5 G5:.5 A5:.5 B5:1 G5:1 | A5:1.5 F#5:.5 D5:2 | r:.5 B4:.5 E5:.5 F#5:.5 G5:1 E5:1 | E5:1.5 D5:.5 C5:1 E5:1 | D5:.5 G5:.5 B5:.5 D6:.5 B5:1! G5:1 | A5:1 F#5:.5 A5:.5 D6:2s | C6:.5 B5:.5 A5:.5 G5:.5 E5:1! G5:1 | A5:3v r:1'
M2='r:.5 D5:.5 G5:.5 A5:.5 B5:1 G5:1 | A5:1.5 F#5:.5 D5:2 | r:.5 E5:.5 G5:.5 B5:.5 D6:1s B5:1 | C6:1.5 B5:.5 A5:1 G5:1 | B5:1! G5:.5 B5:.5 D6:1 B5:1 | C6:.5 A5:.5 F#5:.5 A5:.5 D5:1! F#5:1! | G5:3v r:1 | r:4'
N1='E5:1.5 G5:.5 C6:1 G5:1 | D5:1.5 G5:.5 B5:2v | C5:.5 E5:.5 A5:1 G5:.5 E5:.5 C5:1 | F#5:1.5 E5:.5 D5:2 | D5:.5 F#5:.5 B5:1 A5:1! F#5:1! | G5:1.5 F#5:.5 E5:2v | C#5:.5 E5:.5 G5:1 B5:1 A5:1 | A5:2v F#5:1 D5:1'
N2=' | '.join(N1.split(' | ')[:4])+' | E5:.5 G5:.5 B5:1 D6:1 B5:1 | C#6:1.5 B5:.5 A5:1 G5:1 | E5:1 G5:1 C6:1 E6:1 | D6:2v C6:.5 A5:.5 F#5:1'
gk.line(0,'r:.5 G5:.5 B5:.5 D6:.5 G6:2 | r:.5 E6:.5 C6:.5 G5:.5 E5:2 | r:.5 G5:.5 B5:.5 D6:.5 G6:1 B5:1 | A5:.5 F#5:.5 A5:.5 C6:.5 D6:2',70)
wh.line(16,M1,82); wh.line(48,M2,84); mb.line(48,'r:4 | r:2 F#5:.5 A5:.5 D6:1 | r:4 | r:2 E5:.5 G5:.5 C6:1 | r:4 | r:4 | r:1 B5:.5 D6:.5 B5:.5 G5:.5 D5:1 | r:.5 D5:.5 G5:.5 B5:.5 D6:1 r:1',72)
fl.line(80,N1,84); fl.line(112,N2,86); gk.line(80+4,'r:2 G6:.5 D6:.5 B5:1 | r:4 | r:2 A6:.5 F#6:.5 D6:1',58)
gk.line(144,'E6:1 B5:.5 G5:.5 E5:1 r:1 | r:1 G5:.5 C6:.5 E6:1 G6:1 | D6:1 B5:.5 G5:.5 D5:1 r:1 | r:1 F#5:.5 A5:.5 D6:2 | E6:.5 G6:.5 E6:.5 B5:.5 G5:1 r:1 | C6:.5 E6:.5 C6:.5 G5:.5 E5:1 r:1 | r:.5 C#6:.5 E6:.5 G6:.5 B6:1 A6:1 | F#6:.5 D6:.5 C6:.5 A5:.5 F#5:1 r:1',70)
wh.line(176,M1,84); fl.line(176,M1,74,tr=-12 if 0 else 0); wh.line(208,M2,86); fl.line(208,'B5:3 r:1 | D5:2 F#5:2 | G5:3 r:1 | E5:2 C5:2 | D5:2 G5:2 | F#5:2 A5:2 | B5:3 r:1 | r:4',66)
gk.line(240,'E6:1 C6:1 G5:2 | F#6:1 D6:1 A5:2 | G6:1 D6:.5 B5:.5 G5:2 | D6:.5 C6:.5 A5:.5 F#5:.5 D5:2',66); wh.line(240,'G5:1 E5:1 C6:2v | A5:1 F#5:1 D6:2v | B5:3 r:1 | r:4',76)
OUT=dict(room=(.9,1.1,.8),wet=.9,lufs=-17,glue=1.6,sat=.7,air=1.5)
