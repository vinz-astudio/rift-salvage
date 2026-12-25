from band import *
S=Song(134,52*4); P=S.part; R=random.Random(31)
og=P('odgtr',29,pan=-.1,gain=-.5,hp=110,lp=5500,rev=.28,tight=.006,drive=1.5)
ld=P('lead',0,synth='lead',pan=.15,gain=-1.5,hp=180,lp=7500,rev=.28,duck=.4)
sb=P('synbass',0,synth='bass',gain=-1.5,hp=36,rev=.02,duck=.7)
ar=P('arp',0,synth='arp',pan=-.4,gain=-9,hp=250,rev=.26,duck=.5)
pd=P('pad',0,synth='pad',gain=-13,hp=130,rev=.4,duck=.9)
fg=P('funk',28,bank=8,pan=.6,gain=-7,hp=180,rev=.1,tight=.005)
cv=P('clav',7,pan=-.6,gain=-9,hp=180,lp=5500,rev=.1,tight=.005,drive=1.2)
kt=P('kit',16,drum=True,gain=-.5,hp=32,rev=.1,tight=.004)
el=P('ekit',25,drum=True,pan=.1,gain=-9,hp=80,rev=.14,tight=.003,drive=1.3)
pc=P('cans',48,drum=True,pan=-.45,gain=-15,hp=400,rev=.3,drive=3)
T='Dm|Dm|F|C|Dm|Dm|Bb|A'; C=Chart('|'.join(['Dm|Dm|Bb|A',T,T,T,'Bb|C|Dm|Dm|Bb|C|A|A',T,T]))
sec=['I']*4+['A']*8+['A']*8+['B']*8+['K']*8+['A']*8+['Z']*8
for i,s in enumerate(sec):
    t=i*4; r=C.at(i)[0]; b=28+(r-28)%12; th=C.at(i)[1][1]
    for x,o,w in ((0,0,1),(.75,0,.8),(1,12,.8),(1.75,0,.7),(2,0,.9),(2.5,12,.85),(2.75,7,.7),(3.25,0,.8),(3.5,th if i%2 else 12,.95)):
        if s=='K' and x not in (0,.75,2.5): continue
        sb.note(t+x,.24,b+o,54+58*w)
    v=C.voice('f',i,0,64,3)
    if s!='I':
        for x,w in ((.5,84),(1.25,62),(1.5,80),(2.75,66),(3.5,84)):
            for k,p in enumerate(v): fg.note(t+x,.13,p,w,dt=k*.004)
    if s in 'ABZ':
        for x,k in ((0,0),(.75,2),(1.5,1),(2.25,0),(2.5,2),(3.25,1)): cv.note(t+x,.18,v[k]-12,76)
    kk={'I':((0,1),(2,1)),'A':((0,1),(1.5,.85),(1.75,.6),(2.5,1)),'B':((0,1),(.75,.7),(2,1),(2.75,.8)),'K':((0,1),(2.5,.8)),'Z':((0,1),(1,.9),(2,1),(2.75,.7),(3,.9))}[s]
    for x,w in kk: kt.note(t+x,.2,36,112*w)
    if s!='I' or i>1:
        for x in (1,3): kt.note(t+x,.2,38,108); el.note(t+x,.2,39,84)
        if R.random()<.5: kt.note(t+2.25,.1,38,40)
    for k in range(16):
        if k%2==0 or s in 'BZ': kt.note(t+k/4,.1,42 if k%8!=6 else 46,(80 if k%4==0 else 56 if k%2==0 else 36)+R.randint(-5,5))
    if i%8==4: kt.note(t,3,49,100)
    if i%8==3:
        for k,p in enumerate((38,38,48,45,45,43)): kt.note(t+2.5+k/4,.2,p,78+k*5)
    pc.note(t+1.75,.2,56,78); pc.note(t+3.75,.2,56,54)
    if s in 'BKZI':
        w=C.voice('a',i,0,70,4)
        for k,x in enumerate((0,2,1,3,2,1,3,0,2,1,3,2,1,0,2,3)): ar.note(t+k/4,.18,w[x],60+(20 if k in(0,3,6,11,14) else 0))
        for p in C.voice('p',i,0,60,3): pd.note(t,3.95,p,66)
RF='D4:.5!> F4:.5! G4:.5 Ab4:.5 G4:.5 F4:.5 D4:1 | r:2 C4:.5 D4:1.5v | F4:.5!> A4:.5! C5:1 A4:.5 G4:.5 F4:1 | G4:1 E4:1 C4:2v | D4:.5!> F4:.5! G4:.5 Ab4:.5 G4:.5 F4:.5 D4:1 | r:1 A4:.5 C5:.5 D5:2v | D5:1 Bb4:.5 F4:.5 Bb4:1 D5:1 | C#5:1 E5:.5 C#5:.5 A4:2v'
LD='D5:2v F5:1 E5:1 | D5:1 A4:3v | C5:2 F5:1 A5:1 | G5:3v E5:1 | F5:2 E5:1 D5:1 | A5:3v F5:1 | D5:1 F5:1 Bb5:2v | A5:1 G5:1 E5:1 C#5:1'
og.line(16,RF,96); og.line(48,RF,98); ld.line(80,LD,94)
og.line(112,'r:2 D4:1 F4:1 | E4:2 G4:2v | A4:3v F4:1 | D4:4v | D4:1 F4:1 Bb4:2 | C5:2 G4:2 | A4:4v | C#5:2 E5:2v',88)
og.line(144,RF,100); og.line(176,RF,100); ld.line(176,LD,96); ld.line(144+4,'r:2 A5:.5 G5:.5 F5:.5 D5:.5',72); ld.line(144+20,'r:3 F5:.5 G5:.5',70)
OUT=dict(room=(1.1,1.2,.6),wet=.9,lufs=-15.5,glue=2,sat=1.1,air=1)
