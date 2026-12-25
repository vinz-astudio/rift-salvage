from band import *
S=Song(74,40*4,swing=.54,rub=.05); P=S.part; R=random.Random(3)
pn=P('piano',0,bank=8,pan=-.1,gain=-1,hp=45,lp=9000,rev=.3,tight=.012)
pl=P('pianolow',0,bank=8,pan=-.2,gain=-5,hp=40,lp=5000,rev=.28,tight=.012)
vn=P('violin',40,bank=18,cc2=True,pan=.25,gain=-2.5,hp=190,lp=8000,rev=.5,tight=.014)
vc=P('cello',42,bank=17,cc2=True,pan=.3,gain=-1.5,hp=60,lp=7000,rev=.42,tight=.014)
st=P('strings',49,pan=0,gain=-9.5,hp=110,lp=6000,rev=.5,tight=.03)
gt=P('nylon',24,pan=-.45,gain=-7,hp=90,rev=.28,tight=.012)
ce=P('celesta',8,pan=.45,gain=-11,hp=300,rev=.5,tight=.012)
bs=P('bass',32,gain=-6,hp=36,lp=2500,rev=.1,tight=.01)
wd=P('rain',0,bed=noise(500,6000,.5,5),gain=-25,rev=.05)
C=Chart('FM9|C/E|FM9|Gs| FM9|C/E|Dm9|Cadd9|FM9|G6|Am9|Am9|Dm9|G9|CM7|A7/C#|Dm9|Fm6|Cadd9|Gs| Am9|Em7|FM9|C/E|Am9|D9|FM9|G9| FM9|C/E|Dm9|Cadd9|FM9|G6|Am9|Gs| FM9|C/E|Fm6|Cadd9')
for i in range(40):
    t=i*4; v=C.voice('p',i,0,57,4); b=C.bass(i,0,36); sec='I' if i<4 else 'A' if i<20 else 'B' if i<28 else 'C' if i<36 else 'O'
    fifth=b+7 if C.at(i)[2]==C.at(i)[0] and C.at(i)[1][2]==7 else b+12
    pl.note(t,3.8,b,60)
    fig=(fifth,v[1],v[2],v[3],v[2],v[1],v[2]) if i%2==0 else (fifth,v[2],v[1],v[3],v[1],v[2],v[0])
    if sec!='B':
        for k,p in enumerate(fig): pl.note(t+.5+k*.5,1.1,p,(48 if k%2 else 40)+R.randint(-3,4)-(4 if sec in 'IO' else 0))
    if sec in 'BC' or i>=12:
        for k,p in enumerate((v[0],v[2],v[3],v[1],v[3],v[2],v[1],v[2])):
            if R.random()<.86: gt.note(t+k*.5,.9,p,58+(8 if k in(0,3,6) else 0))
    if i>=12 and sec!='O' or i==36:
        for p in C.voice('s',i,0,64,3): st.note(t,3.98,p,52 if sec!='C' else 66)
    if i>=8 and sec!='O': bs.note(t,2.4,C.bass(i,0,28) if C.bass(i,0,28)>=28 else b,66); bs.note(t+3,.9,C.bass(i,0,28)+(7 if C.at(i)[1][2]==7 else 0),50)
T1='E5:1.5 D5:.5 C5:1 A4:1 | G4:3 r:1 | F4:1 A4:1 D5:1 C5:.5 D5:.5 | E5:3 r:1 | E5:1.5 F5:.5 G5:1 C5:1 | B4:1 D5:1 G5:1 F5:.5 D5:.5 | E5:3 r:1 | r:2 C5:1 D5:1'
T2='F5:1.5s E5:.5 D5:1 A4:1 | B4:2 D5:1 F5:1 | E5:2.5v D5:.5 B4:1 | C#5:2 E5:1 G5:1 | F5:2v E5:1 D5:1 | C5:1.5 D5:.5 Ab4:2v | G4:4v | r:4'
pn.line(0,'r:4 | r:2 G5:1 E5:1 | C5:3 r:1 | r:1 D5:1 C5:1 G4:1',50); pn.line(16,T1,70); vn.line(48,T2,78); pn.line(48,'r:2 A5:1 C6:1 | r:4 | r:1 G5:.5 B5:.5 E6:2 | r:4 | r:2 C6:1 A5:1 | r:4 | r:1 E5:.5 G5:.5 C6:2 | D5:1 C5:1 D5:1 G5:1',46)
vc.line(80,'A3:1 C4:1 E4:2v | D4:1.5 B3:.5 G3:2v | A3:1 C4:1 F4:1.5 E4:.5 | E4:3v r:1 | E4:1 A4:1 B4:1 C5:1v | A4:1.5 F#4:.5 D4:2v | C5:2v A4:1 F4:1 | D4:2 G4:1 B4:1',84)
pn.line(80,'r:2 G5:.5 E5:.5 B4:1 | r:4 | r:2 G5:1 C6:1 | r:1 G5:1 E5:1 C5:1 | r:4 | r:2 E5:.5 F#5:.5 A5:1 | r:4 | r:1 F5:1 D5:1 B4:1',50)
vn.line(112,'E5:1.5s D5:.5 C5:1 A4:1 | G4:2 C5:2v | F5:1 A5:1 D6:1 C6:.5 A5:.5 | G5:3v r:1 | E5:1.5 F5:.5 G5:1 C6:1v | B5:1 D5:1 G5:1 F5:.5 D5:.5 | E5:4v | D5:3v r:1',86)
pn.line(112,T1.rsplit('|',1)[0],60,tr=0); vc.line(112,'A3:2 C4:2 | E4:3 r:1 | D4:2 F4:2 | G4:2 E4:2 | C4:2 E4:2 | D4:2 B3:2 | C4:3 B3:1 | G3:4',62)
pn.line(144,'r:1 E5:1 C5:1 A4:1 | G4:3 r:1 | r:1 C5:1 Ab4:1 F4:1 | E4:4',50); ce.line(144,'r:2 E6:1 C6:1 | r:1 G5:1 C6:2 | r:2 D6:1 C6:1 | r:1 G5:1 E6:2',56); ce.line(32,'r:4 | r:4 | r:2 E6:.5 C6:.5 B5:1 | G5:2 r:2',52)
OUT=dict(room=(2.4,1.6,.55),wet=1.1,lufs=-18,glue=1.4,sat=.6)
