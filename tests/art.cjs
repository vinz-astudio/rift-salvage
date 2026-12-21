// node tests/art.cjs after node tools/preview.cjs. npm packages pngjs, @napi-rs/canvas.
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {PNG}=require('pngjs');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const files=require('../docs/art/attribution.json');
const code=['app.js','pixel-scene.js','styles.css'].map(file=>fs.readFileSync(file,'utf8')).join('\n');
const sw=fs.readFileSync('sw.js','utf8');
const unique=new Set();
for(const {file,cols,rows} of files.assets){
  assert(sw.includes('./art/'+file+'.png'));
  assert(code.includes("'"+file+"'")||code.includes('art/'+file+'.png'));
  const im=PNG.sync.read(fs.readFileSync('art/'+file+'.png'));
  const colours=new Set();
  const w=im.width/cols,h=im.height/rows;
  if(cols>1) {
    assert.equal(w,file==='sheet'?120:96);assert.equal(h,w);
    assert.equal(rows,file==='sheet'?2:4);
  }
  for(let n=0;n<cols*rows;n++){
    const start=(n%cols)*w+Math.floor(n/cols)*h*im.width;
    let ink=0,solid=0;
    const hash=crypto.createHash('sha256');
    for(let y=0;y<h;y++){
      const offset=(start+y*im.width)*4;
      hash.update(im.data.subarray(offset,offset+w*4));
      for(let x=0;x<w;x++){
        const i=offset+4*x;
        const rgba=im.data.readUInt32BE(i),a=rgba&255;
        colours.add(rgba);
        assert(a===0||a===255);
        if(!a)continue;
        solid++;
        assert(!(im.data[i+1]>im.data[i]+50&&im.data[i+1]>im.data[i+2]+50));
        if(im.data[i]<48&&im.data[i+1]<42&&im.data[i+2]<56)ink++;
      }
    }
    const digest=hash.digest('hex');
    assert(!unique.has(digest));unique.add(digest);
    if(cols>1)assert(ink>35&&solid>w*h*.15&&solid<w*h*.92,file+' #'+n);
  }
  console.log(file,cols*rows,'images',colours.size,'colors');
  assert(colours.size<=(cols>1?192:256));
}
assert.equal(unique.size,44);
(async()=>{
 const board=createCanvas(1440,2016),ctx=board.getContext('2d');
 ctx.imageSmoothingEnabled=false;
 const bg=await loadImage('art/town.png');
 for(let i=0;i<4;i++)ctx.drawImage(bg,(i%2)*768,Math.floor(i/2)*1152);
 ctx.fillStyle='#16141dbf';ctx.fillRect(0,0,1440,2016);
 for(const [file,x,y] of [['sheet',0,0],['furn',0,480],['icons',0,1248]]){
  const image=await loadImage('art/'+file+'.png');
  ctx.drawImage(image,x,y,image.width*2,image.height*2);
  ctx.drawImage(image,image.width*2,y);
 }
 fs.writeFileSync('docs/art/contact.png',board.toBuffer('image/png'));
})().catch(e=>{console.error(e);process.exitCode=1});
