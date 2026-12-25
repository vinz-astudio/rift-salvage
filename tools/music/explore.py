from band import *
S=Song(84,40*4,swing=.54,rub=.04); P=S.part; R=random.Random(41)
tw=P('twang',27,pan=-.2,gain=0,hp=75,lp=4800,rev=.6,tight=.012,drive=.8)
hm=P('harmonica',22,bank=17,cc2=True,pan=.2,gain=-1,hp=230,lp=5500,rev=.6,tight=.016)
vc=P('cello',42,bank=17,cc2=True,pan=.1,gain=-1,hp=65,rev=.55,tight=.014)
st=P('steel',25,pan=.45,gain=-6,hp=90,rev=.25,tight=.011)
dl=P('dulcimer',15,pan=-.5,gain=-11,hp=200,rev=.5,tight=.012)
bs=P('bass',35,gain=-4,hp=34,lp=1800,rev=.08,tight=.01)
pd=P('pad',0,synth='pad',gain=-7.5,hp=100,lp=3500,rev=.5)
pk=P('signal',0,synth='pluck',pan=.6,gain=-16,hp=400,rev=.7)
tk=P('drum',116,gain=-9,hp=30,lp=2500,rev=.4,tight=.01)
ct=P('cans',32,drum=True,pan=.35,gain=-17,hp=300,rev=.45,tight=.012)
wd=P('wind',0,bed=noise(220,1800,.9,17),gain=-15,rev=.1)
T='Em|Em|C|D|Em|G|Am|Bm'; C=Chart('|'.join(['Em|Em|C|Bm',T,T,'C|D|Em|Em|Am|Bm|C|D',T,'Em|C|Em|Bm']))
sec=['I']*4+['A']*8+['H']*8+['K']*8+['Z']*8+['O']*4
for i,s in enumerate(sec):
    t=i*4; b=C.bass(i,0,28); v=C.voice('s',i,0,57,4)
    for p in C.voice('p',i,0,59,3): pd.note(t,3.95,p,58 if s in 'IO' else 68)
    if s!='I': bs.note(t,2.3,b,78); bs.note(t+2.5,1.2,b+7 if s!='O' else b,60)
    if s in 'HKZ':
        for k,x in enumerate((0,2,1,3,2,1,3,1)): st.note(t+k*.5,.9,v[x],56+(16 if k in(0,3,6) else 0)+R.randint(-4,4))
    if s in 'AHKZ':
        tk.note(t,.8,41,78); tk.note(t+2.5,.6,41,52); 
        if s in 'HZ': ct.note(t+1,.1,77,60); ct.note(t+3,.1,76,66); ct.note(t+3.5,.1,76,40)
        for k in range(8): ct.note(t+k*.5,.1,70,(48 if k%2==0 else 32)+R.randint(-4,4))
    if i%4==1:
        for k in range(3): pk.note(t+2+k*.75,.2,C.voice('k',i,0,81,3)[k%3],70-k*16)
    if s in 'KO' or i%8==6:
        for k in range(12): dl.note(t+2+k/6,.2,v[k%3]+12,34+k*3)
RF='E3:.5 B3:.5 E4:3v | r:1 D4:.5 B3:.5 G3:2v | C3:.5 G3:.5 E4:2v D4:1 | D4:1 A3:1 F#3:2v | E3:.5 B3:.5 G4:2v F#4:1 | D4:2 B3:2v | C4:1 E4:1 A3:2v | B3:3v r:1'
HM='B4:3sv G4:1 | E4:4v | G4:1.5 A4:.5 G4:1 E4:1 | F#4:3v D4:1 | G4:2s B4:1 D5:1 | B4:3v A4:1 | C5:1.5s B4:.5 A4:2v | F#4:2 B4:2v'
tw.line(4,'r:2 B3:1 D4:1 | E4:3 r:1 | r:2 F#3:1 D3:1',78); tw.line(16,RF,90); hm.line(48,HM,82); tw.line(48,'r:4 | r:2 G3:.5 B3:.5 E3:1 | r:4 | r:2 A3:.5 F#3:.5 D3:1 | r:4 | r:2 D4:.5 B3:.5 G3:1 | r:4 | r:2 F#3:1 D3:1',72)
vc.line(80,'E3:2 G3:2v | F#3:1 A3:1 D4:2v | B3:3v A3:1 | G3:4v | C4:2 E4:1 C4:1 | B3:3v F#3:1 | G3:1 C4:1 E4:2v | F#4:2 D4:2v',84)
tw.line(112,RF,92); hm.line(112,HM,80); tw.line(144,'E3:.5 B3:.5 E4:3v | C3:.5 G3:.5 E4:3v | r:1 B3:1 G3:2 | F#3:2 B2:2',80); vc.line(144,'B3:4v | G3:4v | E3:4v | D3:4v',58)
OUT=dict(room=(3.0,2.0,.5),wet=1.1,lufs=-18,glue=1.5,sat=.7)
