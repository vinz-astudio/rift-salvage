from band import *
# The show of a knife duel: festival drums and a shamisen riff, then a trumpet that means it.
S=Song(140,40*4); P=S.part; R=random.Random(77)
sh=P('shamisen',106,pan=-.15,gain=-1,hp=140,lp=8000,rev=.2,tight=.006,drive=1.1)
tp=P('trumpet',56,bank=17,cc2=True,pan=.12,gain=-.5,hp=190,rev=.3,tight=.009,lag=.008)
br=P('brass',61,pan=.3,gain=-6,hp=130,lp=7000,rev=.3,tight=.01)
st=P('strings',48,pan=-.3,gain=-9,hp=170,rev=.35,tight=.012)
kt2=P('koto',107,pan=.45,gain=-7,hp=180,rev=.3,tight=.008)
bs=P('bass',33,gain=-2,hp=38,lp=5000,rev=.03,tight=.005,duck=.5)
tk=P('taiko',116,gain=-3,hp=38,rev=.3,tight=.006)
kt=P('kit',0,drum=True,gain=-2.5,hp=34,rev=.12,tight=.004)
wb=P('chop',0,drum=True,pan=.35,gain=-12,hp=300,rev=.22,tight=.004)
A='Dm|Dm|Bb|C|Dm|Dm|Gm|A'; B='Bb|C|Dm|Dm|Gm|C|F|A'
C=Chart('|'.join(['Dm|A',A,B,A,'Dm|Eb|Dm|Eb|Gm|A',B])); sec=['I']*2+['A']*8+['B']*8+['A']*8+['K']*6+['B']*8
last=len(sec)-1
for i,s in enumerate(sec):
    t=i*4; b=C.bass(i,0,33); n=C.bass(i+1,0,33); v=C.voice('b',i,0,60,3)
    # drums: big skins under everything, the kit joins with the band, wood blocks chop the off-beats
    for x,p,w in {'I':((0,41,118),(.75,41,84),(1.5,45,100),(2,41,112),(2.5,45,90),(3,45,98),(3.25,45,92),(3.5,48,108),(3.75,48,112)),
                  'A':((0,41,108),(1.5,41,84),(2,41,96),(3.5,45,88)),'B':((0,41,112),(.75,41,78),(2,41,104),(3,45,84),(3.5,45,92)),
                  'K':((0,41,116),(.5,48,72),(.75,48,78),(1.5,45,98),(2,41,108),(2.75,48,80),(3,45,100),(3.5,45,92),(3.75,48,86))}[s]: tk.note(t+x,.5,p,w)
    if s in 'AB':
        for x,w in ((0,108),(1.5,84),(2,100),(2.75,76)) if s=='A' else ((0,110),(1,84),(2,106),(2.5,78),(3,88)): kt.note(t+x,.2,36,w)
        for x in (1,3): kt.note(t+x,.2,38,104)
        for k in range(8): kt.note(t+k/2,.1,42 if k!=7 else 46,(74 if k%2==0 else 52)+R.randint(-5,5))
    if s!='I':
        for x in ((.5,1.25,2.5,3.25) if i%2 else (.5,1.25,1.75,2.5,3.75)): wb.note(t+x,.1,76 if x%1==.5 else 77,70+R.randint(-6,6))
    if i in (2,10,18,32): kt.note(t,3,49,106)
    if i in (0,26): kt.note(t,4,52,96)
    if i in (9,17,25,31,last):
        for k,p in enumerate((38,38,48,48,45,45,43,43)): kt.note(t+2+k/4,.2,p,76+k*5)
    # bass: driving eighths; long notes in the break
    if s in 'AB':
        for k in range(8): bs.note(t+k/2,.42,b+(12 if k in (3,6) else 0) if k<7 else (n+(-1 if n>b else 1)),94 if k%4==0 else 78)
    else: bs.note(t,1.8,b,96); bs.note(t+2,1.7,b,84)
    if s=='A':
        for x in (0,1.5,3): 
            for p in v: br.note(t+x,.28,p,84 if x==0 else 72)
    if s=='B':
        for p in C.voice('s',i,0,69,4): st.note(t,3.95,p,74)
        for k in range(8):
            w=C.voice('k',i,0,72,4); kt2.note(t+k/2,.4,w[(0,2,1,3,2,1,3,2)[k]],66+(8 if k%4==0 else 0))
        for x in (0,2.5):
            for p in v: br.note(t+x,.4,p,70)
    if s=='K':
        for k in range(16): st.note(t+k/4,.2,C.voice('t',i,0,64,3)[(0,1,2,1)[k%4]],58+i%6*4+(12 if k%4==0 else 0))
        for x in (0,2.5): 
            for p in v: br.note(t+x,.3,p,88)
def tune(p,bar,text,v,**k): assert abs(p.line(bar*4,text,v,**k)-4*len(text.split('|')))<1e-6,(p.name,bar)
RF='D4:.5> D4:.25 F4:.25 G4:.5 A4:.5 C5:.5 A4:.5 G4:.5 F4:.5 | D4:1 r:.5 A4:.5 D5:1v C5:.5 A4:.5 | Bb4:.5> Bb4:.25 D5:.25 F5:.5 D5:.5 Bb4:.5 F4:.5 D4:.5 F4:.5 | G4:.5 C5:.5 E5:1 D5:.5 C5:.5 G4:1 | D4:.5> D4:.25 F4:.25 G4:.5 A4:.5 C5:.5 A4:.5 G4:.5 F4:.5 | A4:.5 D5:.5 F5:1v E5:.5 D5:.5 A4:1 | G4:.5> G4:.25 Bb4:.25 D5:.5 G5:.5 F5:.5 D5:.5 Bb4:.5 G4:.5 | A4:.5 C#5:.5 E5:1 G5:.5 E5:.5 C#5:1'
TH='D5:1.5> C5:.5 Bb4:1 D5:1 | E5:1.5> D5:.5 C5:1 E5:1 | F5:3sv E5:.5 F5:.5 | A5:2v F5:1 D5:1 | Bb5:1.5> A5:.5 G5:1 D5:1 | G5:1.5> F5:.5 E5:1 C5:1 | A5:1.5 G5:.5 F5:1 C5:1 | E5:2v C#5:1 A4:1'
tune(sh,0,'D4:.25 D4:.25 A4:.5> D4:.25 D4:.25 C5:.5> D5:2v | A4:.25 A4:.25 C#5:.5 E5:.5 G5:.5 A5:2v',98)
tune(sh,2,RF,98); tune(sh,18,RF,100); tune(tp,10,TH,96); tune(tp,32,TH,100)
tune(tp,20,'r:2 D5:.5! D5:.5! F5:1 | r:2 E5:.5! E5:.5! G5:1',80); tune(tp,24,'r:2 G5:.5! F5:.5! D5:1 | E5:1 G5:1 A5:2v',86)
tune(sh,26,'D5:.5> Eb5:.5 D5:.5 C5:.5 A4:1 D5:1 | Eb5:.5> F5:.5 Eb5:.5 D5:.5 Bb4:2v | D5:.5> Eb5:.5 D5:.5 C5:.5 A4:1 D5:1 | G5:1 F5:.5 Eb5:.5 Bb4:2v | D5:.5 G5:.5 Bb5:1 A5:.5 G5:.5 D5:1 | C#5:.25 E5:.25 C#5:.25 E5:.25 G5:.5 E5:.5 A5:2v',98)
tune(sh,32,'r:4 | r:4 | r:2 D5:.25 F5:.25 A5:.5 F5:1 | r:2 A5:.25 F5:.25 D5:.5 A4:1 | r:4 | r:4 | r:2 C5:.25 F5:.25 A5:.5 C6:1 | r:4',84)
OUT=dict(room=(1.0,1.1,.7),wet=.85,lufs=-15.5,glue=2,sat=1.0,air=1)
