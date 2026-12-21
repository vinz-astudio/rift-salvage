// node tools/build-art.cjs <source-folder> (Node, sharp, pngjs).
// Source sheets and cell order are documented in docs/art.
const fs=require('node:fs'), path=require('node:path'), sharp=require('sharp');
const {PNG}=require('pngjs');
const input=process.argv[2] || 'docs/art/source';
const read=k=>fs.readFileSync(path.join(input,k+'.png'));
fs.mkdirSync('art',{recursive:true});
async function plate(name,w,h){
  await sharp(read(name)).resize(w,h,{fit:'fill',kernel:'nearest'}).png({palette:true,colours:256,dither:0,effort:8}).toFile('art/'+name+'.png');
}
async function atlas(name,nx,ny,size){
  const src=PNG.sync.read(read(name));
  const grid=new PNG({width:nx*size,height:ny*size});
  const green=(i)=>src.data[i+1]>Math.max(src.data[i],src.data[i+2])*1.26+12;
  const idx=(x,y)=>(y*src.width+x)*4;
  for(let n=0;n<nx*ny;n++){
    const col=n%nx,row=Math.floor(n/nx);
    const x0=Math.round(src.width*col/nx),x1=Math.round(src.width*(col+1)/nx);
    const y0=Math.round(src.height*row/ny),y1=Math.round(src.height*(row+1)/ny);
    let l=x1,t=y1,r=x0,b=y0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      if(green(idx(x,y)) || (name==='icons'&&row===2&&y>921))continue;
      l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
    }
    const scale=(size-6)/Math.max(r-l+1,b-t+1);
    const w=Math.round((r-l+1)*scale),h=Math.round((b-t+1)*scale);
    const dx=col*size+Math.floor((size-w)/2);
    const dy=row*size+(name==='icons'?Math.floor((size-h)/2):size-3-h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=idx(l+Math.floor((x+.5)/scale),t+Math.floor((y+.5)/scale));
      if(green(i))continue;
      const j=((y+dy)*grid.width+x+dx)*4;
      const [R,G,B]=src.data.subarray(i,i+3);
      grid.data.set([R,Math.min(G,Math.max(R,B)+9),B,255],j);
    }
  }
  const copy=Buffer.from(grid.data),stride=grid.width*4;
  for(let p=0;p<copy.length;p+=4){
    if(!copy[p+3]&&[-4,4,-stride,stride].some(d=>copy[p+d+3]))grid.data.set([26,21,28,255],p);
  }
  // The PNG writer rounds palette depth to a power of two. Merge the closest
  // pairs explicitly to retain fine light accents at the requested budget.
  const image=PNG.sync.read(await sharp(PNG.sync.write(grid)).png({palette:true,colours:256,dither:0,effort:9}).toBuffer());
  const counts=new Map();
  for(let i=0;i<image.data.length;i+=4){
    const key=image.data.readUInt32BE(i);
    counts.set(key,(counts.get(key)||0)+1);
  }
  const colours=Array.from(counts,([k,n])=>({k,n,r:k>>>24,g:k>>>16&255,b:k>>>8&255,keys:[k]}));
  while(colours.length>128){
    let best=Infinity,keep,remove;
    for(const a of colours)for(const b of colours){
      if(a===b||a.n<b.n||!(a.k&255)||!(b.k&255))continue;
      const score=(2*(a.r-b.r)**2+3*(a.g-b.g)**2+(a.b-b.b)**2)*b.n;
      if(score<best){best=score;keep=a;remove=b}
    }
    keep.n+=remove.n;keep.keys.push(...remove.keys);
    colours.splice(colours.indexOf(remove),1);
  }
  const remap=new Map(colours.flatMap(c=>c.keys.map(k=>[k,c.k])));
  for(let i=0;i<image.data.length;i+=4)image.data.writeUInt32BE(remap.get(image.data.readUInt32BE(i)),i);
  fs.writeFileSync('art/'+name+'.png',PNG.sync.write(image));
}
(async()=>{
  await plate('town',768,1152);
  await plate('cover',540,960);
  await atlas('sheet',3,2,120);
  await atlas('furn',5,4,96);
  await atlas('icons',4,4,96);
})().catch(e=>{console.error(e);process.exitCode=1});
