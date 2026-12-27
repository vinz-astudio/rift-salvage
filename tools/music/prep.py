from band import *
# Setting the moves of a knife duel: tiptoe music, light enough to think over.
S=Song(116,24*4,swing=.58); P=S.part; R=random.Random(5)
pz=P('pizz',45,pan=-.25,gain=-3,hp=110,rev=.24,tight=.008)
mb=P('marimba',12,pan=.3,gain=-5,hp=130,rev=.2,tight=.007)
cl=P('clarinet',71,bank=17,cc2=True,pan=.1,gain=0,hp=140,rev=.28,tight=.01)
sh=P('shamisen',106,pan=-.4,gain=-6,hp=150,rev=.22,tight=.007)
bs=P('bass',32,gain=-2,hp=36,lp=3800,rev=.05,tight=.006)
dr=P('kit',40,drum=True,gain=-8,hp=50,rev=.14,tight=.006)
wb=P('chop',0,drum=True,pan=.4,gain=-12,hp=300,rev=.24,tight=.005)
A='Dm|Dm|Gm|Dm|Bb|Gm|A|A'; B='Gm|C|F|Bb|Gm|Eb|A|A'
C=Chart('|'.join([A,B,A])); sec=['A']*8+['B']*8+['C']*8
for i,s in enumerate(sec):
    t=i*4; b=C.bass(i,0,33); q=C.at(i)[1]; f=b+q[2]; f=f if f<46 else f-12; n=C.bass(i+1,0,33); v=C.voice('p',i,0,62,3)
    bs.note(t,.8,b,88); bs.note(t+2,.8,f,78); bs.note(t+3.5,.4,n+(-1 if n>b else 1),66)
    if s!='A' : bs.note(t+1,.6,b+12,58)
    for x in (1,3):
        for k,p in enumerate(v): pz.note(t+x,.3,p,72,dt=k*.003)
    w=C.voice('m',i,0,69,4)
    for x,k in (((.5,0),(1.5,2),(2.5,1),(3.5,3)) if s!='B' else ((0,0),(.5,1),(1.5,3),(2,2),(2.5,1),(3.5,2))): mb.note(t+x,.35,w[k],58+R.randint(-6,8))
    for x in (0,1,2,3): dr.note(t+x,.1,42,44+(10 if x%2 else 0)+R.randint(-4,4))
    dr.note(t,.2,36,64); dr.note(t+2.5,.2,36,48)
    if s!='A' or i>3: dr.note(t+1,.2,38,46); dr.note(t+3,.2,38,50)
    # someone in the kitchen goes on chopping
    for x in ((0,.5,1,1.5) if i%4==1 else (2,2.5,3) if i%4==3 else (1.5,)): wb.note(t+x,.1,77 if x%1 else 76,62+R.randint(-6,8))
def tune(p,bar,text,v,**k): assert abs(p.line(bar*4,text,v,**k)-4*len(text.split('|')))<1e-6,(p.name,bar)
M='D4:.5! F4:.5! A4:1 G#4:.5 A4:1.5 | r:1 D5:.5! C5:.5! A4:1 F4:1 | G4:.5! Bb4:.5! D5:1 C#5:.5 D5:1.5 | A4:1 F4:1 D4:2v | F4:.5! Bb4:.5! D5:1 C5:.5 Bb4:1.5 | G4:.5! Bb4:.5! D5:1 Bb4:1 G4:1 | A4:1 C#5:1 E5:1.5g C#5:.5 | A4:3v r:1'
tune(cl,0,M,84); tune(cl,16,M,88)
tune(cl,8,'D5:1.5 Bb4:.5 G4:2v | E5:1.5 C5:.5 G4:2v | F5:1.5 E5:.5 C5:1 A4:1 | D5:2v Bb4:1 F4:1 | D5:1.5 Bb4:.5 G4:1 Bb4:1 | G5:1.5 Eb5:.5 Bb4:2v | C#5:1 E5:1 G5:1 E5:1 | A4:3v r:1',88)
tune(sh,16,'r:4 | r:3 D5:.25 F5:.25 A5:.5 | r:4 | r:2 D5:.5 A4:.5 D5:1 | r:4 | r:3 G5:.25 F5:.25 D5:.5 | r:4 | r:1 E5:.5 C#5:.5 A4:.5 C#5:.5 E5:1',78)
OUT=dict(room=(.9,1.0,.7),wet=.85,lufs=-18,glue=1.6,sat=.7)
