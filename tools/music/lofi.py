from band import *
S=Song(78,44*4,swing=.6); P=S.part; R=random.Random(9)
ep=P('rhodes',4,pan=-.15,gain=-3,hp=70,lp=3800,rev=.2,tight=.014,lag=.012,drive=.6)
sx=P('tenor',66,bank=17,cc2=True,pan=.12,gain=-2,hp=110,lp=5500,rev=.36,tight=.016,lag=.025)
gt=P('jazzgtr',26,pan=.3,gain=-2.5,hp=110,lp=4200,rev=.26,tight=.014,lag=.018)
vb=P('vibes',11,pan=-.4,gain=-10,hp=200,lp=5000,rev=.4,tight=.012)
bs=P('bass',32,gain=-1.5,hp=36,lp=1800,rev=.03,tight=.009,lag=.01)
kt=P('kit',32,drum=True,gain=-3.5,hp=40,lp=6500,rev=.1,tight=.007,lag=.008,drive=.7)
pd=P('pad',0,synth='pad',gain=-15,hp=140,lp=2500,rev=.4,duck=.5)
cr=P('vinyl',0,bed=noise(300,5000,.15,2,crackle=5),gain=-23,rev=0)
A='Fm9|Bb9|EbM9|Cm9|AbM9|G7|Cm9|Bbs'; B='AbM9|Gm7|Fm9|EbM9|AbM9|Abm6|EbM9|C7'
C=Chart('|'.join(['Fm9|Bb9|EbM9|C7',A,A,B,A,A])); sec=['I']*4+['A']*8+['D']*8+['B']*8+['S']*8+['Z']*8
for i,s in enumerate(sec):
    t=i*4; v=C.voice('e',i,0,61,4); b=C.bass(i,0,28); n=C.bass(i+1,0,28); fi=b+(7 if C.at(i)[1][2]==7 else 6)
    for k,p in enumerate(v): ep.note(t,1.4 if i%2 else 2.3,p,66,dt=k*.012)
    for x in ((1.5,2.75) if i%2 else (2.5,)): 
        for k,p in enumerate(v[1:]): ep.note(t+x,.8 if x>2 else .5,p,50+R.randint(-4,6),dt=k*.006)
    if i>=2 or 1: bs.note(t,1.35,b,88); bs.note(t+1.5,.45,b,62); bs.note(t+2.5,.9,fi if fi<45 else b,74); bs.note(t+3.5,.4,n+R.choice([-1,1,2]) if n>29 else n+1,58)
    if s!='I' or i>=2:
        for x,q in ((0,96),(1.75 if i%2 else 2.5,70),(2.5,84) ): kt.note(t+x,.2,36,q)
        for x in (1,3): kt.note(t+x,.2,38,86,dt=.012)
        if R.random()<.5: kt.note(t+3.75,.1,38,34)
        for k in range(8): kt.note(t+k/2,.1,42,(56 if k%2==0 else 38)+R.randint(-5,6))
        if i%4==3: kt.note(t+3.5,.4,46,50)
        if i%8==7: kt.note(t+2.5,.2,45,52); kt.note(t+3.5,.2,43,58)
    if s in 'BDZ':
        for p in C.voice('p',i,0,63,3): pd.note(t,3.95,p,60)
    if s in 'IDZ' and i%2: vb.note(t+2,1.5,v[-1]+12,56); vb.note(t+2.5,1.5,v[1]+12,48); vb.note(t+3,1.2,v[2]+12,50)
M='r:1 C5:1s Eb5:1.5v C5:.5 | D5:1.5 C5:.5 Bb4:1 F4:1 | G4:3v r:1 | r:1 G4:.5 Bb4:.5 C5:1 D5:1 | Eb5:1.5s C5:.5 Ab4:1 G4:1 | F4:1 G4:.5 B4:.5 D5:1 F5:1 | Eb5:2.5v D5:.5 C5:1 | C5:1 Bb4:2v r:1'
sx.line(16,M,80)
gt.line(48,'r:4 | r:2 F5:.5 D5:.5 Bb4:1 | r:4 | r:2 G5:.5 Eb5:.5 D5:1 | r:4 | r:4 | r:2 G5:.5 D5:.5 Eb5:1 | r:4',70)
sx.line(48,'r:1.5 C5:.5 Eb5:.5 F5:.5 G5:1sv | F5:1.5 D5:.5 Bb4:2 | r:.5 G4:.5 Bb4:.5 D5:.5 F5:1 Eb5:1 | D5:2v r:2 | r:1 C5:.5 Eb5:.5 G5:1s Eb5:1 | F5:1.5 D5:.5 B4:1 G4:1 | C5:3v r:1 | r:4',82)
sx.line(80,'C5:2v Eb5:1 G5:1 | F5:1.5 D5:.5 Bb4:2v | Ab4:1 C5:1 Eb5:1 C5:1 | D5:1 Bb4:1 G4:2v | C5:2v Eb5:1 G5:1s | F5:1 Eb5:1 B4:1 Ab4:1 | Bb4:3v G4:1 | E4:1 G4:1 Bb4:1 C5:1',80)
gt.line(112,'r:.5 Ab4:.5 C5:.5 Eb5:.5 G5:1g F5:1 | D5:.5 F5:.5 D5:.5 C5:.5 Bb4:1 r:1 | r:.5 G4:.5 Bb4:.5 D5:.5 F5:1s Eb5:1 | D5:.5 Eb5:.5 D5:.5 Bb4:.5 G4:1 r:1 | r:.5 C5:.5 Eb5:.5 G5:.5 Bb5:1g G5:1 | F5:.5 D5:.5 B4:.5 Ab4:.5 G4:1 B4:1 | C5:.5 Eb5:.5 G5:.5 D5:.5 Eb5:2 | C5:.5 Bb4:.5 F4:1 r:2',86)
sx.line(144,M,78); gt.line(144,'r:4 | r:2 F5:1 D5:1 | r:1 Bb5:.5 G5:.5 F5:1 D5:1 | r:4 | r:2 G5:1 Eb5:1 | r:4 | r:1 G5:1 Bb5:1 G5:1 | F5:3 r:1',64)
OUT=dict(room=(1.1,1.0,.5),wet=.9,lufs=-18,glue=2.2,sat=1.1)
