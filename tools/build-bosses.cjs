// node tools/build-bosses.cjs out.png  (Playwright). Draws the beast king and the spice urn in the outline style of docs/art/style-card.md.
// They are cells 3 and 4 of art/bosses.webp; cells 1 and 2 were painted over since (octo and flower below are their first drafts), so only paste the new two.
const O='#43201c';
let uid=0,thin=1;   // thin: the two later bosses take the finer line and the soft shading of the painted ones
const pt=(x,y)=>x.toFixed(1)+' '+y.toFixed(1);
function part(d,base,shade,light,o={}){const id='c'+(uid++),w=o.w??11,dx=o.dx??-13,dy=o.dy??-15;
 return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${shade}"/><g clip-path="url(#${id})"><path d="${d}" fill="${base}" transform="translate(${dx} ${dy})"/>${light?`<path d="${d}" fill="none" stroke="${light}" stroke-width="${o.lw??9}" transform="translate(${o.lx??9} ${o.ly??10})" opacity=".75"/>`:''}${o.in||''}${thin<1?`<path d="${d}" fill="url(#glow)"/><path d="${d}" fill="none" stroke="#5a2418" stroke-opacity=".22" stroke-width="26" filter="url(#soft)"/>`:''}</g><path d="${d}" fill="none" stroke="${O}" stroke-width="${w*thin}" stroke-linejoin="round" stroke-linecap="round"/>`}
function spline(P,n=14){const out=[];for(let i=0;i<P.length-1;i++){const a=P[i-1]||P[i],b=P[i],c=P[i+1],d=P[i+2]||c;for(let k=0;k<n;k++){const t=k/n,q=(j)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t);out.push([q(0),q(1)])}}out.push(P.at(-1));return out}
function tube(P,r0,r1){const s=spline(P),L=[],R=[];s.forEach((p,i)=>{const a=s[Math.max(0,i-1)],b=s[Math.min(s.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,r=r0+(r1-r0)*i/(s.length-1);L.push([p[0]+nx*r,p[1]+ny*r,nx,ny,r,p]);R.push([p[0]-nx*r,p[1]-ny*r])});
 const e=r1,d='M'+L.map(p=>pt(p[0],p[1])).join('L')+`A${e} ${e} 0 0 0 ${pt(...R.at(-1))}L`+R.reverse().map(p=>pt(...p)).join('L')+'Z';return {d,L}}
function tentacle(P,r0,r1,side=1,c=['#a56cc4','#7b4a9e','#cf9be3']){const t=tube(P,r0,r1);let s='';for(let i=8;i<t.L.length-3;i+=7){const [,,nx,ny,r,p]=t.L[i];s+=`<ellipse cx="${p[0]+nx*r*.62*side}" cy="${p[1]+ny*r*.62*side}" rx="${r*.36}" ry="${r*.36}" fill="#ffd9c0" stroke="#8a4a63" stroke-width="3.5"/>`}
 return part(t.d,...c,{dx:-6,dy:-7,lw:5,lx:6,ly:7,in:s})}
const eye=(x,y,rx,ry,f)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f||'#321512'}"/><ellipse cx="${x-rx*.25}" cy="${y-ry*.38}" rx="${rx*.36}" ry="${ry*.3}" fill="#fff"/><circle cx="${x+rx*.32}" cy="${y+ry*.42}" r="${rx*.17}" fill="#fff" opacity=".8"/>`;
const line=(d,w=11,c=O)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w*(thin<1?.8:1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
const rivet=(x,y,r=7)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#e9b46c" stroke="${O}" stroke-width="4"/><circle cx="${x-2}" cy="${y-2}" r="${r*.3}" fill="#fff3cf"/>`;
const DEFS='<defs><radialGradient id="glow" cx=".32" cy=".24" r=".95"><stop offset="0" stop-color="#fff3d0" stop-opacity=".34"/><stop offset=".45" stop-color="#fff3d0" stop-opacity="0"/><stop offset="1" stop-color="#3a1220" stop-opacity=".3"/></radialGradient><filter id="soft"><feGaussianBlur stdDeviation="9"/></filter></defs>';
const wrap=s=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">${DEFS}${s}</svg>`;

function octo(){let s='';
 // ladle, fork behind
 s+=`<g transform="rotate(-24 84 150)">`+part('M74 110h20v160h-20z','#c9c2b6','#8f867e','#f3ede2',{w:9,dx:-5,dy:0,lw:3,lx:3,ly:0})+part('M36 66q48 -16 96 0q2 62 -48 62q-50 0 -48 -62z','#d8d1c4','#9a9088','#fffaf0',{w:10,dx:-8,dy:-9})+part('M36 66q48 -18 96 0q-48 20 -96 0z','#4fc3bd','#2f918f','',{w:8,dx:0,dy:-6})+`</g>`;
 s+=`<g transform="rotate(24 512 140)">`+part('M502 130h20v150h-20z','#c9c2b6','#8f867e','#f3ede2',{w:9,dx:-5,dy:0,lw:3,lx:3,ly:0})+part('M474 34q9 -8 17 0v44h13v-46q8 -8 17 0v46h13v-44q9 -8 17 0v66q-4 36 -38 36q-36 0 -39 -36z','#d8d1c4','#9a9088','#fffaf0',{w:10,dx:-6,dy:-6,lw:5})+`</g>`;
 // raised tentacles
 s+=tentacle([[190,400],[100,372],[52,300],[84,226],[134,220],[136,254],[110,262]],40,13,-1);
 s+=tentacle([[410,400],[500,372],[550,298],[516,222],[468,218],[464,252],[490,262]],40,13,1);
 // head
 const h='M300 78C196 78 142 152 144 238C146 300 172 338 178 420H422C428 338 454 300 456 238C458 152 404 78 300 78Z';
 let spots='';for(const [x,y,r] of [[196,190,17],[222,152,10],[404,182,15],[424,226,9],[180,232,8]])spots+=`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*.85}" fill="#8553a8" opacity=".7"/>`;
 s+=part(h,'#ac72cb','#7f4ca3','#d3a2e8',{dx:-20,dy:-16,lw:13,lx:15,ly:14,w:12,in:spots});
 // cheeks, face
 s+=`<ellipse cx="196" cy="306" rx="24" ry="15" fill="#f58d9b" opacity=".85"/><ellipse cx="406" cy="306" rx="24" ry="15" fill="#f58d9b" opacity=".85"/>`;
 s+=eye(238,262,25,34)+eye(362,262,25,34);
 s+=line('M192 206L262 234',17)+line('M408 206L338 234',17);
 s+=part('M252 318Q300 336 350 316Q346 366 302 368Q258 366 252 318Z','#7a2434','#561525','',{w:10,dx:0,dy:-5,in:'<ellipse cx="304" cy="362" rx="28" ry="16" fill="#f0797c"/><path d="M262 316l12 25l14 -20zM322 322l12 20l11 -24z" fill="#fff7e4" stroke="#43201c" stroke-width="5"/>'});
 // lid hat
 s+=`<g transform="rotate(-9 290 90)">`+part('M176 108Q190 42 300 38Q410 42 424 108Z','#d98a4b','#a65a33','#f8c98a',{dx:-12,dy:-10,lw:9,lx:9,ly:10,w:11,in:'<path d="M352 60q34 10 44 34l-22 4q-10 -20 -28 -26z" fill="#76b9a4"/>'})+part('M160 100H440Q452 100 452 113Q452 127 440 127H160Q148 127 148 113Q148 100 160 100Z','#e6a15d','#b36a3b','#ffdca4',{dx:0,dy:-9,lw:5,lx:0,ly:6,w:11})+part('M276 38Q270 8 300 8Q330 8 324 38Z','#5a4038','#3c2824','#94705e',{w:10,dx:-6,dy:-5,lw:5})+rivet(212,113,6)+rivet(300,113,6)+rivet(388,113,6)+`</g>`;
 // pot
 for(const [x,f] of [[196,1],[404,-1]])s+=part(`M${x-22} 548l${-8*f} 34h44l${-2*f} -34z`,'#6d5049','#4b332f','',{w:10,dx:-5,dy:0});
 s+=part('M112 448q-50 -4 -54 34q0 38 58 40l-2 -24q-28 0 -30 -16q0 -14 30 -12z','#b7a89b','#85776e','#e8ddd0',{w:10,dx:-5,dy:-5,lw:4,lx:5,ly:5});
 s+=part('M488 448q50 -4 54 34q0 38 -58 40l2 -24q28 0 30 -16q0 -14 -30 -12z','#b7a89b','#85776e','#e8ddd0',{w:10,dx:-5,dy:-5,lw:4,lx:5,ly:5});
 const rust='<path d="M96 540q50 -34 96 -14q50 18 92 0q60 -26 120 6l20 60H96z" fill="#a4512f" opacity=".55"/><path d="M400 440l74 10l-8 62l-60 -6z" fill="#76b9a4" stroke="#43201c" stroke-width="7"/><path d="M400 440l74 10l-1 14l-74 -8z" fill="#a5dcc6"/>';
 s+=part('M104 412H496Q500 508 454 566H146Q100 508 104 412Z','#d98248','#a4552f','#f4b878',{dx:-22,dy:-12,lw:12,lx:13,ly:6,w:12,in:rust})+rivet(413,455,5)+rivet(460,461,5)+rivet(414,496,5)+rivet(456,501,5);
 // rim with soup
 s+=part('M98 384H502Q518 384 518 402Q518 422 502 422H98Q82 422 82 402Q82 384 98 384Z','#eba867','#b86c3c','#ffe0ad',{dx:0,dy:-11,lw:6,lx:0,ly:7,w:12});
 s+=part('M120 380Q140 352 176 366Q206 346 236 364Q300 350 352 364Q392 344 424 366Q462 352 482 380Q488 402 462 402Q450 402 448 424Q446 446 430 444Q414 442 414 420Q412 400 392 402H232Q214 402 214 432Q212 462 194 462Q176 462 176 432Q176 402 150 402Q114 404 120 380Z','#5fd0c6','#369a98','#c3fff0',{dx:-4,dy:-10,lw:6,lx:5,ly:8,w:10});
 // front tentacles over the rim
 s+=tentacle([[286,384],[262,432],[272,488],[312,512],[344,488],[326,462]],30,11,-1);
 s+=part('M236 372Q246 350 274 356Q300 338 330 358Q352 360 350 380Q346 398 322 392Q306 414 286 396Q240 402 236 372Z','#5fd0c6','#369a98','#c3fff0',{dx:-3,dy:-9,lw:5,lx:4,ly:7,w:10});
 // bubbles
 for(const [x,y,r] of [[134,338,17],[470,340,14],[96,352,9],[506,356,9],[440,330,8]])s+=`<circle cx="${x}" cy="${y}" r="${r}" fill="#9cf0e4" stroke="${O}" stroke-width="7"/><circle cx="${x-r*.3}" cy="${y-r*.3}" r="${r*.28}" fill="#fff"/>`;
 return wrap(`<g transform="translate(18 14) scale(.94)">${s}</g>`)}

function leaf(x,y,a,l,w=.36,c=['#74ad4e','#4a7d3d','#b4dd7c']){return `<g transform="translate(${x} ${y}) rotate(${a})">`+part(`M0 0C${l*.2} ${-l*w} ${l*.7} ${-l*w} ${l} 0C${l*.7} ${l*w} ${l*.2} ${l*w} 0 0Z`,...c,{w:10,dx:-3,dy:-9,lw:5,lx:3,ly:7})+line(`M${l*.12} 0H${l*.78}`,5,'#43602c')+`</g>`}
function flower(){let s='';
 const vine=['#6fa84c','#467a3b','#aedb78'];
 const V=(P,a,b)=>{const t=tube(P,a,b);return part(t.d,...vine,{dx:-5,dy:-6,lw:5,lx:5,ly:6})};
 // rift crystals behind
 const cr=(x,y,k,a)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">`+part('M0 -44L24 -8L10 42L-14 40L-24 -6Z','#63e0de','#2f9fb4','',{w:10,dx:-10,dy:0,in:'<path d="M0 -44L-6 0L-14 40L-24 -6Z" fill="#c4fff5"/>'})+`</g>`;
 s+=cr(62,150,.8,-16)+cr(540,140,.85,18)+cr(552,330,.55,30)+cr(46,322,.5,-28);
 // arm vines
 s+=V([[270,480],[170,470],[92,430],[74,380]],19,11)+V([[330,480],[430,470],[508,436],[528,392]],19,11);
 // thorn-jaw hands
 for(const [x,y,f] of [[74,384,1],[528,396,-1]]){s+=`<g transform="translate(${x} ${y}) scale(${f} 1) rotate(-12)">`+part('M-8 8C-64 -6 -62 -72 -26 -92C-28 -58 -14 -36 6 -18Z','#c94f86','#8f2f66','#f59bbd',{w:10,dx:-5,dy:-4,lw:5,lx:5,ly:5})+part('M4 8C58 2 66 -58 38 -84C36 -52 22 -34 0 -18Z','#c94f86','#8f2f66','#f59bbd',{w:10,dx:-5,dy:-4,lw:5,lx:5,ly:5})+part('M-22 6Q0 -26 22 6Q0 26 -22 6Z',...vine,{w:9,dx:-3,dy:-4})+`</g>`}
 // stem
 s+=V([[300,540],[288,480],[304,420]],36,34);
 s+=leaf(276,500,196,118)+leaf(326,500,-14,122);
 // petals, two rings
 const petal=(a,l,w,c,r)=>`<g transform="translate(300 236) rotate(${a})">`+part(`M${r} 0C${r+l*.12} ${-w} ${r+l*.72} ${-w*1.12} ${r+l} 0C${r+l*.72} ${w*1.12} ${r+l*.12} ${w} ${r} 0Z`,...c,{w:11,dx:-4,dy:-7,lw:6,lx:4,ly:8,in:`<path d="M${r+l*.1} 0Q${r+l*.5} -7 ${r+l*.8} 0Q${r+l*.5} 7 ${r+l*.1} 0Z" fill="${c[1]}" opacity=".6"/>`})+`</g>`;
 for(let i=0;i<9;i++)s+=petal(i*40-90+20,118,42,['#7a4bb0','#54308a','#b78ae0'],96);
 for(let i=0;i<9;i++)s+=petal(i*40-90,96,42,['#e0609a','#a83a78','#ffabc9'],88);
 // face disc
 s+=part('M300 104C382 104 434 160 434 238C434 316 380 370 300 370C220 370 166 316 166 238C166 160 218 104 300 104Z','#f7c65c','#d98f36','#fff0ad',{w:12,dx:-15,dy:-15,lw:11,lx:13,ly:13,in:Array.from({length:22},(_,i)=>{const a=i*Math.PI*2/22;return `<circle cx="${300+116*Math.cos(a)}" cy="${238+115*Math.sin(a)}" r="6.5" fill="#b9692d" opacity=".75"/>`}).join('')});
 // mouth
 const teeth=(y,f,n,x0,x1,h)=>{let d='';const w=(x1-x0)/n;for(let i=0;i<n;i++){const m=(i+.5)/n,b=y+f*-Math.sin(m*Math.PI)*0;d+=`<path d="M${x0+i*w} ${b}L${x0+(i+.5)*w} ${b+f*h}L${x0+(i+1)*w} ${b}Z" fill="#fff7e4" stroke="${O}" stroke-width="6" stroke-linejoin="round"/>`}return d};
 s+=part('M206 262Q300 292 394 262Q400 346 300 352Q200 346 206 262Z','#5b1d4e','#3c0f38','',{w:12,dx:0,dy:-8,in:'<ellipse cx="300" cy="322" rx="46" ry="24" fill="#63e0de"/><ellipse cx="300" cy="318" rx="28" ry="13" fill="#d4fff8"/><path d="M200 256Q300 290 400 256L400 240H200Z" fill="#f7c65c"/>'+[218,248,282,316,350,380].map((x,i)=>{const y=[266,274,279,279,274,266][i];return `<path d="M${x-15} ${y-4}L${x+1} ${y+31}L${x+17} ${y-4}Z" fill="#fff7e4" stroke="${O}" stroke-width="6" stroke-linejoin="round"/>`}).join('')+[238,276,324,362].map((x,i)=>`<path d="M${x-15} 356L${x} ${[322,330,330,322][i]}L${x+15} 356Z" fill="#fff7e4" stroke="${O}" stroke-width="6" stroke-linejoin="round"/>`).join('')});
 s+=line('M206 262Q300 292 394 262',12);
 s+=eye(248,208,21,29)+eye(352,208,21,29)+line('M204 158L270 184',16)+line('M396 158L330 184',16);
 // third eye
 s+=part('M268 150Q300 114 332 150Q300 180 268 150Z','#d4fff8','#8fe5df','',{w:9,dx:0,dy:-5,in:'<ellipse cx="300" cy="149" rx="9" ry="19" fill="#2b7f98"/>'});
 // broken bowl
 s+=part('M130 500H470Q472 556 402 584H198Q128 556 130 500Z','#4fae9f','#2f7b76','#a8ecd4',{w:12,dx:-20,dy:-9,lw:9,lx:11,ly:4,in:'<path d="M130 536q28 -22 57 0t57 0t57 0t57 0t57 0t57 0" fill="none" stroke="#fbe3b6" stroke-width="10"/>'});
 s+=part('M120 480H480Q494 480 494 495Q494 511 480 511H120Q106 511 106 495Q106 480 120 480Z','#fbe3b6','#d6ab74','#fff8e2',{w:12,dx:0,dy:-9,lw:4,lx:0,ly:5});
 s+=line('M392 512L372 540L394 552L384 580',8);
 s+=leaf(204,492,222,52,.42)+leaf(398,490,-44,54,.42);
 return wrap(`<g transform="translate(16 12) scale(.946)">${s}</g>`)}
// Beast king: a boar with a flaming mane, a bone crown and a cleaver scar.
function boar(){let s='';thin=.62;
 const fur=['#b8623f','#85402f','#e59a68'],dark=['#8c4634','#5f2b26','#bd6f4d'],bone=['#fbeccb','#d2ac7c','#fffdf0'];
 // flaming mane
 for(const [x,y,a,k,c] of [[118,250,-62,1.1,0],[128,170,-38,1.25,0],[186,104,-20,1.3,0],[482,250,62,1.1,0],[472,170,38,1.25,0],[414,104,20,1.3,0],[300,72,0,1.35,0]])
  s+=`<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">`+part('M-46 62C-66 8 -30 -14 -34 -62C-6 -44 2 -26 6 -8C14 -22 14 -34 10 -50C48 -20 62 20 44 62Z','#f58a3c','#cf4e2c','#ffc861',{w:10,dx:-5,dy:-5,lw:6,lx:6,ly:8,in:'<path d="M-18 62C-26 30 -8 18 -8 -8C14 10 26 32 16 62Z" fill="#ffd76a"/>'})+`</g>`;
 // body, legs
 for(const x of [176,424])s+=part(`M${x-46} 468h92v82q0 18 -18 18h-56q-18 0 -18 -18z`,...dark,{w:12,dx:-9,dy:-6,in:`<path d="M${x-50} 540h100v34h-100z" fill="#4a3431"/>`})+line(`M${x} 544v22`,8);
 s+=part('M300 300C430 300 478 384 466 456C456 526 396 552 300 552C204 552 144 526 134 456C122 384 170 300 300 300Z',...fur,{w:12,dx:-20,dy:-14,lw:12,lx:14,ly:13,in:'<ellipse cx="300" cy="488" rx="104" ry="74" fill="#e8ae7d"/>'});
 // chest plate with a grill mark
 s+=part('M224 452Q300 482 376 452L364 520Q300 548 236 520Z','#a9a49c','#777068','#dcd6ca',{w:10,dx:-8,dy:-8,lw:5,lx:6,ly:6})+rivet(244,478,6)+rivet(356,478,6)+line('M274 486l10 30M296 490l8 30M318 488l10 26',7,'#6a4a40');
 // ears
 s+=part('M168 178C108 148 92 98 104 70C150 74 200 104 220 142Z',...fur,{w:11,dx:-6,dy:-6,in:'<path d="M172 162C136 140 124 114 124 94C152 102 182 122 194 142Z" fill="#f0a08c"/>'});
 s+=part('M432 178C492 148 508 98 496 70C450 74 400 104 380 142Z',...fur,{w:11,dx:-6,dy:-6,in:'<path d="M428 162C464 140 476 114 476 94C448 102 418 122 406 142Z" fill="#f0a08c"/>'});
 // head
 s+=part('M300 112C418 112 468 186 464 268C460 356 402 408 300 408C198 408 140 356 136 268C132 186 182 112 300 112Z',...fur,{w:12,dx:-20,dy:-16,lw:12,lx:14,ly:13,in:'<path d="M268 108Q300 186 332 108Z" fill="#85402f" opacity=".7"/><path d="M160 208q22 10 40 2M154 236q20 10 38 4" fill="none" stroke="#85402f" stroke-width="9" stroke-linecap="round"/>'});
 // scar, eyes
 s+=eye(222,232,24,31)+eye(378,232,24,31)+line('M170 176L254 208',18)+line('M430 176L346 208',18);
 s+=line('M398 160L426 276',7,'#f6c7a4');
 s+=`<ellipse cx="178" cy="282" rx="22" ry="13" fill="#f0797c" opacity=".7"/><ellipse cx="422" cy="282" rx="22" ry="13" fill="#f0797c" opacity=".7"/>`;
 // mouth, tusks, snout
 s+=part('M206 326Q300 362 394 326Q388 392 300 396Q212 392 206 326Z','#6d2430','#4a141f','',{w:11,dx:0,dy:-6,in:'<ellipse cx="300" cy="388" rx="46" ry="20" fill="#f0797c"/>'});
 for(const f of [1,-1])s+=`<g transform="translate(300 0) scale(${f} 1)">`+part('M-116 350C-160 336 -174 290 -156 246C-140 280 -122 300 -84 316Z',...bone,{w:10,dx:-4,dy:-4,lw:5,lx:5,ly:5})+part('M-48 346l12 28l16 -24z',...bone,{w:7,dx:-2,dy:-2,lw:0})+`</g>`;
 s+=part('M300 262C350 262 372 284 370 308C368 336 340 346 300 346C260 346 232 336 230 308C228 284 250 262 300 262Z','#f0a48b','#c8705f','#ffd2bd',{w:11,dx:-9,dy:-9,lw:7,lx:8,ly:8})+`<ellipse cx="276" cy="306" rx="12" ry="17" fill="${O}"/><ellipse cx="324" cy="306" rx="12" ry="17" fill="${O}"/>`+line('M316 268a10 10 0 0 1 34 14',8,'#e9c46c');
 // bone crown
 s+=part('M214 142L196 62L246 98L270 36L300 88L330 36L354 98L404 62L386 142Q300 116 214 142Z',...bone,{w:11,dx:-7,dy:-7,lw:6,lx:7,ly:7})+`<circle cx="300" cy="112" r="11" fill="#e8503c" stroke="${O}" stroke-width="6"/><circle cx="246" cy="120" r="7" fill="#4fc3bd" stroke="${O}" stroke-width="5"/><circle cx="354" cy="120" r="7" fill="#4fc3bd" stroke="${O}" stroke-width="5"/>`;
 return wrap(`<g transform="translate(26 26) scale(.912)">${s}</g>`)}

// Spice urn: a clay jar with a temper, spices boiling over, a pepper mill and a chilli in its hands.
function urn(){let s='';thin=.62;
 const clay=['#c9703f','#944a2c','#f0a86e'],arm=['#c9703f','#944a2c','#eda06a'];
 // cloud of spice, three colours
 for(const [x,y,r,c,d,l] of [[196,120,58,'#f0b63f','#c98526','#ffe08a'],[404,118,60,'#5fc3bb','#368f8e','#b2f2e4'],[300,84,74,'#ef6b4c','#bb3d31','#ffab84']])
  s+=part(`M${x-r} ${y+r*.5}a${r*.55} ${r*.55} 0 0 1 ${r*.2} ${-r*.95}a${r*.72} ${r*.72} 0 0 1 ${r*1.3} ${-r*.12}a${r*.55} ${r*.55} 0 0 1 ${r*.5} ${r*1.07}Z`,c,d,l,{w:11,dx:-7,dy:-8,lw:7,lx:8,ly:8});
 // star anise and peppercorns in the air
 const star=(x,y,k,a)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">`+part('M0 -34L9 -12L32 -16L17 3L30 24L7 17L-4 36L-10 14L-33 14L-16 -2L-26 -23L-6 -13Z','#a8623a','#74402a','#dd9c62',{w:9,dx:-3,dy:-3,lw:0})+`<circle r="7" fill="#f0c46a" stroke="${O}" stroke-width="5"/></g>`;
 s+=star(88,140,1.05,12)+star(520,182,.8,-20);
 for(const [x,y,r] of [[128,78,11],[486,92,12],[60,214,8],[548,120,8]])s+=`<circle cx="${x}" cy="${y}" r="${r}" fill="#4b3a3a" stroke="${O}" stroke-width="6"/><circle cx="${x-3}" cy="${y-3}" r="${r*.3}" fill="#c9b8aa"/>`;
 // arms
 const T=(P,a,b)=>{const t=tube(P,a,b);return part(t.d,...arm,{dx:-5,dy:-6,lw:5,lx:5,ly:6})};
 s+=T([[160,360],[96,372],[62,326],[84,276]],24,20)+T([[440,360],[504,372],[540,326],[516,276]],24,20);
 // pepper mill in the left hand, chilli in the right
 s+=`<g transform="translate(84 236) rotate(-14)">`+part('M-26 40L-18 -26H18L26 40Q0 52 -26 40Z','#8a5236','#5f3425','#c98a5c',{w:10,dx:-6,dy:-3,lw:5,lx:5,ly:4})+part('M-24 -26Q-26 -58 0 -60Q26 -58 24 -26Z','#e0b35a','#aa7a30','#fbe29a',{w:10,dx:-5,dy:-5,lw:5,lx:5,ly:5})+`<circle cy="-66" r="9" fill="#e0b35a" stroke="${O}" stroke-width="7"/>`+line('M-20 12H20',7)+`</g>`;
 s+=`<g transform="translate(520 236) rotate(18)">`+part('M-24 -16C-30 32 -8 66 30 78C10 50 28 22 24 -14Q0 -30 -24 -16Z','#e8483a','#a92a2c','#ff9176',{w:10,dx:-5,dy:-5,lw:6,lx:6,ly:6})+part('M-28 -12Q-26 -34 -4 -34Q-6 -52 8 -62L18 -52Q10 -46 10 -34Q30 -32 28 -10Q0 -24 -28 -12Z','#76a950','#4d7a3b','#b6dc80',{w:9,dx:-3,dy:-4,lw:0})+`</g>`;
 s+=part('M56 268a28 24 0 0 1 56 0a28 24 0 0 1 -56 0z',...arm,{w:10,dx:-4,dy:-5,lw:0})+part('M488 268a28 24 0 0 1 56 0a28 24 0 0 1 -56 0z',...arm,{w:10,dx:-4,dy:-5,lw:0});
 // feet
 for(const x of [228,372])s+=part(`M${x-40} 560q0 -26 40 -26t40 26q0 18 -40 18t-40 -18z`,'#8f4a2e','#65301f','#c4794e',{w:11,dx:-5,dy:-6,lw:0});
 // jar
 s+=part('M206 190H394C404 226 470 262 474 366C478 470 420 554 300 554C180 554 122 470 126 366C130 262 196 226 206 190Z',...clay,{w:12,dx:-24,dy:-14,lw:13,lx:15,ly:13,in:'<path d="M110 438q32 -26 64 0t64 0t64 0t64 0t64 0t64 0v30q-32 26 -64 0t-64 0t-64 0t-64 0t-64 0t-64 0z" fill="#fbe3b6"/><path d="M110 452q32 -26 64 0t64 0t64 0t64 0t64 0t64 0" fill="none" stroke="#e8583e" stroke-width="7"/><path d="M416 250l-30 34l24 26l-22 34" fill="none" stroke="#6b2f20" stroke-width="8" stroke-linejoin="round"/>'});
 // patch
 s+=part('M150 470l58 14l-8 48l-34 -10z','#8fa3a5','#647678','#cfdedd',{w:9,dx:-4,dy:-5,lw:0})+rivet(168,488,4)+rivet(192,514,4);
 // rim with sauce running over
 s+=part('M192 158H408Q426 158 426 178Q426 200 408 200H192Q174 200 174 178Q174 158 192 158Z','#e39a5c','#ab5c36','#ffd9a0',{w:12,dx:0,dy:-10,lw:6,lx:0,ly:7});
 s+=part('M200 156Q222 132 254 146Q300 126 344 146Q380 132 402 156Q408 176 386 176Q374 176 374 196Q374 222 358 222Q342 222 342 196Q342 176 326 176H262Q246 176 246 190Q246 206 232 206Q218 206 218 188Q218 176 208 176Q196 172 200 156Z','#e8583e','#a93029','#ff9c78',{w:10,dx:-4,dy:-8,lw:6,lx:5,ly:7});
 // face
 s+=eye(234,312,27,34)+eye(366,312,27,34)+line('M182 252L268 284',18)+line('M418 252L332 284',18);
 s+=`<ellipse cx="184" cy="358" rx="24" ry="14" fill="#f58d6b" opacity=".9"/><ellipse cx="416" cy="358" rx="24" ry="14" fill="#f58d6b" opacity=".9"/>`;
 s+=part('M236 360Q300 384 364 360Q362 422 300 424Q238 422 236 360Z','#5e1c22','#400f17','',{w:11,dx:0,dy:-6,in:'<ellipse cx="300" cy="416" rx="36" ry="18" fill="#f0797c"/><path d="M246 358l14 26l18 -20zM322 366l16 20l14 -26z" fill="#fff7e4" stroke="#43201c" stroke-width="5"/>'});
 return wrap(`<g transform="translate(16 18) scale(.946)">${s}</g>`)}
module.exports={octo,flower,boar,urn};
if (require.main === module) (async () => {
  const { chromium } = require('playwright'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 800, height: 400 } });
  await p.setContent('<style>body{margin:0;display:flex}svg{width:400px;height:400px}</style>' + boar() + urn());
  await p.screenshot({ path: process.argv[2], omitBackground: true });
  await b.close();
})();
