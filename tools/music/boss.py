from band import *
# wasteland + cyberpunk: baritone twang over a machine bass, no orchestra, no choir
S=Song(124,72*4); P=S.part; R=random.Random(21)
tw=P('twang',27,pan=-.12,gain=0,hp=75,lp=5200,rev=.55,tight=.007,lag=.004,drive=1.3)
ld=P('lead',0,synth='lead',pan=.12,gain=-1.5,hp=180,lp=7500,rev=.3,duck=.4)
br=P('brass',0,synth='brass',pan=0,gain=-4,hp=130,rev=.45,duck=.5)
vc=P('cello',42,bank=17,cc2=True,pan=.15,gain=0,hp=65,rev=.55,tight=.012,drive=.8)
sb=P('machine',0,synth='bass',gain=-1.5,hp=36,lp=5200,rev=.02,duck=.8)
gw=P('growl',0,synth='growl',gain=-5,hp=45,lp=4500,rev=.06,duck=.9)
ar=P('arp',0,synth='arp',pan=.35,gain=-9,hp=250,rev=.3,duck=.6)
pd=P('pad',0,synth='pad',gain=-12,hp=120,rev=.4,duck=.9)
gl=P('gtrL',30,pan=-.9,gain=-5.5,hp=90,lp=6000,rev=.05,tight=.005,drive=1.8)
gr=P('gtrR',29,pan=.9,gain=-5.5,hp=90,lp=6000,rev=.05,tight=.006,lag=.007,drive=2.6)
kt=P('kit',16,drum=True,gain=0,hp=30,rev=.12,tight=.003,drive=1.1)
el=P('ekit',24,drum=True,pan=.1,gain=-7,hp=60,rev=.18,tight=.003,drive=1.6)
tk=P('toms',117,bank=8,pan=-.25,gain=-7,hp=40,rev=.3,tight=.005,drive=1.5)
me=P('scrap',48,drum=True,pan=.45,gain=-13,hp=400,lp=7000,rev=.45,drive=4)
an=P('pipes',14,pan=-.5,gain=-15,hp=200,lp=4500,rev=.6,drive=3)
wd=P('wind',0,bed=noise(250,2200,.8,8),gain=-19,rev=.1)
TH='Em|Em|C|D|Em|G|Am|B'
C=Chart('|'.join(['Em|Em|Em|Em',TH,TH,TH,TH,'C|D|Em|Em|Am|C|B|B',TH,TH,TH,'Em|C|Am|B']))
sec=['I']*4+['R']*8+['A']*8+['B']*16+['K']*8+['U']*8+['Z']*16+['O']*4
assert len(sec)==72==len(C.bars)
for i,s in enumerate(sec):
    t=i*4; r=C.at(i)[0]; b=28+(r-28)%12; q=C.at(i)[1]; e8=sec[(i+1)%72]!=s or i%8==3
    # machine bass, sixteenths with holes
    pat=[(0,0,1),(.5,0,.7),(.75,0,.8),(1,12,1),(1.5,0,.8),(1.75,0,.6),(2,0,.95),(2.25,0,.6),(2.75,7,.85),(3,0,.9),(3.25,12,.7),(3.5,q[1] if i%2 else 10 if q[1]==3 else 12,.95)]
    if s in 'RABUZ' :
        for x,o,w in pat:
            if s=='U' and x%1 and i%8<4: continue
            sb.note(t+x,.22 if x%1 else .3,b+o,56+58*w)
    if s in 'IO': gw.note(t,3.9,b,70+(i%4)*6)
    if s=='K': gw.note(t,3.8,b,52)
    if s in 'BZ': gw.note(t,1.4,b,92); gw.note(t+1.5,1.2,b,84); gw.note(t+3,.9,b,92)
    # guitars: a broken riff, long chords under the tune
    if s in 'RZB' :
        g=b+12 if b<35 else b; hits=((0,.6),(.75,.6),(1.5,.9),(2.75,.25),(3,.9)) if s in 'RZ' else ((0,3.8),)
        for x,d in hits:
            for G in (gl,gr):
                for p in (g,g+7,g+12): G.note(t+x,d,p,102 if d>.3 else 84)
        if s=='R':
            for x in (.5,1.25,2.5): gl.note(t+x,.12,g,64); gr.note(t+x,.12,g,64)
    # drums
    if s in 'RABZ':
        for x,w in {'R':((0,1),(.75,.8),(2.5,1),(2.75,.7)),'A':((0,1),(1.5,.8),(2.5,1)),'B':((0,1),(1,.9),(2,1),(3,.9),(3.75,.6)),'Z':((0,1),(1,.9),(1.75,.6),(2,1),(3,.9),(3.5,.7))}[s]: kt.note(t+x,.2,36,118*w)
        for x in (1,3): kt.note(t+x,.2,38,116); el.note(t+x,.2,40,104)
        if i%2: kt.note(t+3.75,.1,38,62)
        for k in range(16):
            if k%4==2: el.note(t+k/4,.3,46,78)
            elif s!='A' or k%2==0: el.note(t+k/4,.1,42,(66 if k%4==0 else 44)+R.randint(-5,5))
        if i%8==4: kt.note(t,3,49,110)
        if e8:
            for k,p in enumerate((60,60,57,57,53,53,48,48)): tk.note(t+2+k/4,.3,p-5,82+k*5)
    if s in 'IOK':
        for x,w in ((0,100),(2.75,64),(3,84)) if s!='K' else ((0,72),): tk.note(t+x,.5,40,w)
        if s!='K' or i%2: el.note(t+1.5,.2,37,58); el.note(t+3.5,.2,37,44)
    if s=='U':
        for x in (0,1,2,3): kt.note(t+x,.2,36,96+(i%8)*3)
        n=4 if i%8<4 else 8 if i%8<6 else 16
        for k in range(n): kt.note(t+k*4/n,.1,38,50+(i%8)*7+k*18/n)
    # scrap metal answers the snare, pipes toll
    if s in 'RZUI': me.note(t+.75,.3,56,92); me.note(t+2.25,.3,56,66); 
    if s in 'RZ' and i%2: me.note(t+3.25,.3,56,84); 
    if i%4==0 : an.note(t,3,40+(r-40)%12,86)
    # neon: arpeggio and pad
    if s in 'ABUZ':
        v=C.voice('a',i,0,69,4)
        for k,x in enumerate((0,1,2,3,1,2,3,0,2,3,1,2,0,3,2,1)):
            if s=='A' and k%2: continue
            ar.note(t+k/4,.2,v[x],62+(22 if k in(0,3,6,10,13) else 0)+(i%8)*2*(s=='U'))
    if s in 'KUA' or s=='I' and i>1:
        for p in C.voice('p',i,0,59,3): pd.note(t,3.95,p,70)
    if s in 'ZU':
        for p in C.voice('b',i,0,62,3): br.note(t,3.8,p,72 if s=='U' else 84)
RIFF='E3:.5 B3:.5 E4:3v | r:1 D4:.5 B3:.5 G3:2v | C3:.5 G3:.5 E4:2v D4:1 | D4:1 A3:1 F#3:2v | E3:.5 B3:.5 G4:2v F#4:1 | D4:2 B3:2v | C4:1 E4:1 A3:2v | B3:3v r:1'
L1='E5:1.5> G5:.5 F#5:1 E5:1 | B4:3v D5:1 | C5:1.5> E5:.5 D5:1 C5:1 | A4:2 D5:1 F#5:1 | G5:1.5> F#5:.5 E5:1 B4:1 | D5:3v B4:1 | C5:1 E5:1 A5:1.5v G5:.5 | F#5:2 D#5:2v'
L2='B5:1.5> A5:.5 G5:1 E5:1 | G5:3v F#5:1 | E5:1.5> G5:.5 F#5:1 E5:1 | D5:2 F#5:1 A5:1 | B5:2> G5:1 E5:1 | D5:1 G5:1 B5:2v | C6:1.5> B5:.5 A5:1 E5:1 | F#5:1 D#5:1 B4:2v'
tw.line(0,'r:4 | r:2 B3:1 D4:1 | E4:4 | r:2 G3:1 F#3:1',86)
tw.line(16+0,'r:4 | r:2 E3:.5 G3:.5 A3:.5 B3:.5 | r:4 | r:2 A3:.5 F#3:.5 D3:1 | r:4 | r:2 B3:.5 A3:.5 G3:1 | r:4 | r:1 D#4:1 B3:1 F#3:1',90)
tw.line(48,RIFF,100); ld.line(80,L1,92); ld.line(112,L2,96); tw.line(112,RIFF,84)
vc.line(144,'E3:2 G3:2 | F#3:1.5 A3:.5 D4:2v | E4:3v D4:1 | B3:4v | C4:2 A3:1 E3:1 | G3:2 E4:2v | D#4:3v F#4:1 | B3:4v',90)
tw.line(144,'r:4 | r:4 | r:3 B4:1 | G4:2 E4:2 | r:4 | r:4 | r:2 B4:1 F#4:1 | D#4:4',70)
br.line(176,'E4:4 | G4:4 | G4:4 | A4:4 | B4:4 | D5:4 | C5:2 E5:2 | D#5:4',86)
ld.line(208,L1,98); ld.line(240,L2,104); tw.line(208,RIFF,98); tw.line(240,RIFF,98)
tw.line(272,'E3:.5 B3:.5 E4:3v | C4:1 G3:1 E3:2 | A3:1 C4:1 E4:2v | D#4:2 B3:2',90)
OUT=dict(room=(1.9,1.7,.5),wet=1,lufs=-14.5,glue=2.2,sat=1.25,air=1.5)
