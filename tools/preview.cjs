const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('fs'),assert=require('assert'),vm=require('vm');
let raf,clicked;
const c={window:{},document:{hidden:false},Image:class{set src(src){const setter=this;loadImage(src).then(i=>{setter.value=i;setter.onload()})}},requestAnimationFrame:f=>{raf=f;return 1},cancelAnimationFrame(){}};
vm.createContext(c);
for(const f of ['data','pixel-scene'])vm.runInContext(fs.readFileSync(f+'.js','utf8'),c);
const P=c.window.RIFT_PIXEL,D=c.window.RIFT_DATA;
const canvas=createCanvas(768,1152),g=canvas.getContext('2d'),draw=g.drawImage.bind(g);
g.drawImage=(img,...args)=>draw(img.value||img,...args);
Object.assign(canvas,{clientWidth:390,addEventListener(k,f){this.click=f},getBoundingClientRect(){return {left:0,top:0,width:390,height:585}}});
const st={editMode:false,furnitureMap:Object.fromEntries(D.FURNITURE.map(f=>[f.id,f])),seats:[],deliveringSeatIdx:-1,popups:[]};
let ms=0;
function advance(n){for(let i=0;i<n;i++){ms+=40;raf(ms)}}
const save=(f,w=768)=>{const z=createCanvas(w,w*1.5),p=z.getContext('2d');p.imageSmoothingEnabled=false;p.drawImage(canvas,0,0,w,w*1.5);fs.writeFileSync('docs/art/'+f+'.png',z.toBuffer('image/png'))};
(async()=>{
await P.ready;
const title=createCanvas(540,960),tc=title.getContext("2d"),paint=tc.drawImage.bind(tc);
tc.drawImage=(img,...args)=>paint(img.value||img,...args);
P.drawCoverArt(title);await Promise.resolve();
assert(tc.getImageData(120,80,1,1).data[3]===255);
st.layout=[{x:2,y:3,id:'f_scrap_table'},{x:5,y:3,id:'f_scrap_table'},{x:3,y:1,id:'f_barrel_stove'}];
P.createRestaurantRenderer(canvas,()=>st,(x,y)=>{clicked=[x,y]});await Promise.resolve();
advance(60);save('opening',384);
st.layout.push(...[[0,1,15],[7,1,11],[0,4,8],[7,5,14],[6,0,9],[1,0,13],[4,5,17]].map(([x,y,i])=>({x,y,id:D.FURNITURE[i].id})));
st.seats=[{phase:'eating'},{phase:'delivering',isDark:true,patienceLeft:61,patienceMax:100}];
st.deliveringSeatIdx=1;advance(57);save('service');save('phone',384);
st.editMode=true;advance(2);save('layout',384);
for(let row=0;row<6;row++)for(let col=0;col<8;col++){
 canvas.click({clientX:(24+col*90+45)*390/768,clientY:(514+row*57+28)*585/1152});
 assert.deepEqual(clicked,[col,row])
}
assert.equal(P.tileAt(384,1020),null);
st.editMode=false;st.seats=[];st.deliveringSeatIdx=-1;advance(120);
console.log('48 cells, 2 guests, delivery and departure OK')
})().catch(e=>{console.error(e);process.exitCode=1})
