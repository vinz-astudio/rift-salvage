from band import *
S=Song(126,60*4); P=S.part; R=random.Random(13)
ng=P('nylonlead',24,pan=.08,gain=-1,hp=100,rev=.22,tight=.009)
gt=P('bossagtr',24,pan=-.4,gain=-6,hp=95,lp=6500,rev=.14,tight=.006)
tp=P('trumpet',56,bank=17,cc2=True,pan=.18,gain=-3,hp=190,lp=6000,rev=.36,tight=.01,lag=.01)
fl=P('flute',73,bank=17,cc2=True,pan=.3,gain=-2,hp=230,rev=.3,tight=.009)
mb=P('marimba',12,pan=.4,gain=-7,hp=130,rev=.22,tight=.007)
st=P('strings',49,pan=0,gain=-13,hp=160,lp=6000,rev=.4,tight=.02)
bs=P('bass',32,gain=-2.5,hp=36,lp=4000,rev=.04,tight=.005)
dr=P('hands',0,drum=True,pan=-.1,gain=-6.5,hp=70,rev=.16,tight=.006)
A='Am9|Am9|D9|D9|Dm7|G9|CM9|CM9|Bh|E7|Am9|Am9|Bh|E7|Am9|E7'; B='Dm7|G9|CM9|FM9|Bh|E7|Am9|A7|Dm7|G9|CM9|FM9|Bh|E7|Am9|E7'
C=Chart('|'.join(['Am9|D9|Am9|E7',A,B,A,'Bh|E7|Am9|FM9|Bh|E7|Am9|E7'])); sec=['I']*4+['A']*16+['B']*16+['C']*16+['O']*8
for i,s in enumerate(sec):
    t=i*4; v=C.voice('g',i,0,58,4); b=C.bass(i,0,33); q=C.at(i)[1]; f=b+q[2]; f=f if f<46 else f-12; n=C.bass(i+1,0,33)
    for x in ((0,1,2.5,3.5) if i%2==0 else (.5,1.5,2.5)):
        for k,p in enumerate(v): gt.note(t+x,.42,p,68+(8 if x in(0,2.5) else 0)+k,dt=k*.003)
    if i>=1: bs.note(t,1.4,b,90); bs.note(t+1.5,.45,f,66); bs.note(t+2,1.4,f,84); bs.note(t+3.5,.45,n if i%2 else b,68)
    # shaker, rim clave over two bars, congas
    if i>=2:
        for k in range(8): dr.note(t+k/2,.1,82,(62 if k%4==0 else 44)+R.randint(-5,5)); 
        for x in ((0,1.5,3) if i%2==0 else (1,2.5)): dr.note(t+x,.1,37,66)
        for x,p,w in ((0,64,46),(1,62,60),(2,64,50),(3,63,72),(3.5,63,64)): dr.note(t+x,.2,p,w+R.randint(-4,4))
        dr.note(t,.2,36,56); dr.note(t+2,.2,36,48)
    if i%8==3 and i>4: 
        for k in range(4): dr.note(t+2+k*.5,.2,(65,66,65,66)[k],60+k*6)
    if s in 'BC':
        for p in C.voice('s',i,0,64,3): st.note(t,3.98,p,60)
    if s=='C' or s=='O':
        w=C.voice('m',i,0,69,4)
        for x,k in ((.5,0),(1,2),(1.5,3),(2.5,1),(3,3),(3.5,2)): mb.note(t+x,.4,w[k],62+R.randint(-5,8))
M='r:.5 E5:1g D5:.5 C5:1 B4:1 | A4:.5 C5:1 E5:2.5 | r:.5 F#5:1g E5:.5 D5:1 C5:1 | A4:.5 D5:1 F#5:2.5 | r:.5 F5:1g E5:.5 D5:1 C5:1 | B4:.5 D5:1 A5:1.5 G5:1 | G5:.5 E5:1 D5:.5 B4:2 | r:4 | r:.5 D5:1 F5:.5 A5:1 G5:1 | G#5:.5 F5:1 D5:.5 B4:2 | C5:.5 E5:1 A5:2.5 | G5:1 E5:1 C5:2 | r:.5 B4:1 D5:.5 F5:1 E5:1 | D5:.5 B4:1 G#4:2.5 | A4:4 | r:4'
ng.line(0,'A4:.5 C5:.5 E5:1 B5:2 | r:.5 A5:.5 F#5:1 E5:2 | A4:.5 C5:.5 E5:1 G5:2 | G#5:.5 F5:.5 D5:.5 B4:.5 G#4:2',78); ng.line(16,M,86)
fl.line(16+28,'r:.5 G5:.5 B5:.5 D6:.5 E6:2v',62); fl.line(16+60,'r:1 B4:.5 D5:.5 G#5:1 B5:1',64)
tp.line(80,'A4:1 D5:1 F5:2v | E5:1.5 D5:.5 B4:2v | G4:1 C5:1 E5:2v | D5:1.5 C5:.5 A4:2v | F5:1s D5:1 B4:1 A4:1 | G#4:1.5 B4:.5 E5:2v | C5:3v B4:1 | A4:1 C#5:1 E5:1 G5:1 | F5:2sv A5:1 F5:1 | E5:1 D5:1 B4:1 G4:1 | E5:2v G5:1 E5:1 | D5:1 C5:1 A4:2v | D5:1 F5:1 A5:1 F5:1 | E5:1.5 D5:.5 B4:1 G#4:1 | A4:3v r:1 | r:4',82)
ng.line(80+28,'r:2 E5:.5 G5:.5 C#6:1 | r:2 D5:.5 F5:.5 A5:1',64); ng.line(80+56,'r:1 E5:.5 G5:.5 B5:1 A5:1 | G#5:.5 F5:.5 E5:.5 D5:.5 B4:2',72)
fl.line(144,M,84); ng.line(144,'r:2 A4:1 E4:1 | r:2 G4:.5 A4:.5 C5:1 | r:4 | r:2 A4:1 C5:1 | r:4 | r:4 | r:1 E4:.5 G4:.5 B4:2 | r:.5 D5:.5 E5:.5 G5:.5 E5:2',66)
ng.line(208,'r:.5 D5:1 F5:.5 A5:1 F5:1 | E5:.5 D5:1 B4:2.5 | C5:.5 E5:1 B5:2.5 | A5:1 G5:.5 E5:.5 C5:2 | r:.5 B4:1 D5:.5 F5:1 A5:1 | G#5:1 E5:1 D5:1 B4:1 | A4:4 | r:4',84); tp.line(208,'F4:3 r:1 | G#4:3 r:1 | G4:3v r:1 | A4:3 r:1 | D5:3 r:1 | B4:3 r:1 | C5:4v | B4:2 r:2',62)
OUT=dict(room=(1.1,1.1,.75),wet=.9,lufs=-17,glue=1.6,sat=.7)
