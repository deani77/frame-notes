const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const source=process.argv[2] || path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {}),headless:true,args:['--disable-background-networking']});
 const results=[];
 try {
 for(const [platform,file] of [['web','Frame-Notes.html'],['mobile','build/assets/editor.html']]){
  const context=await browser.newContext({offline:true});
  const page=await context.newPage();
  await page.goto(pathToFileURL(path.join(source,file)).href);
  await page.evaluate('(()=>{'+fs.readFileSync(path.join(source,'tests/visibility.js'),'utf8')+'})()');
  const rows=await page.evaluate(async(platform)=>{
   await loadOverlayFonts();
   const texts=[];const old=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(text,...args){texts.push(String(text));return old.call(this,text,...args)};
   const results=[];
   const gps={lat:2.81667,lon:103.48333};
   const suggestion=nearbyName(gps);
   if(suggestion!=='Kuala Rompin, Pahang') throw Error('wrong suggestion '+suggestion);
   $('#tone').selectedIndex=0;$('#signature').value='Test';$('#gpsMode').value='label';
   for(const [mode,ratio] of [['0','1080'],['instagram','1920'],['custom','1350']]){
    for(const [w,h] of [[2400,1600],[1600,2400]]){
     $('#size').value=mode;$('#ratio').value=ratio;
     const img=document.createElement('canvas');img.width=w;img.height=h;
     const g=img.getContext('2d'),grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#66bdeb');grad.addColorStop(1,'#194e30');g.fillStyle=grad;g.fillRect(0,0,w,h);
     const pixels=g.getImageData(0,0,w,h);let seed=17;
     for(let i=0;i<pixels.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const delta=(seed>>>24)-128;for(let k=0;k<3;k++)pixels.data[i+k]=Math.max(0,Math.min(255,pixels.data[i+k]+delta/3));}
     g.putImageData(pixels,0,0);
     for(const [kind,place] of [['auto',suggestion],['manual','My own label, Malaysia']]){
      texts.length=0;
      const p={data:['FUJIFILM X-M5','25mm','ISO 200','F5.6','1/125','25mm','REALA ACE'],monthYear:'January 2027',place,gps:null};
      const enc=await encode(img,p);
      // Web Instagram intentionally retains its existing on-photo date/location layout.
      const footer=platform==='web'&&mode==='instagram'
        ? (texts.includes('January 2027')&&texts.includes(place)?place:'')
        : texts.find(x=>x==='January 2027 | '+place);
      if(!footer||!enc||enc.blob.type!=='image/jpeg') throw Error('missing footer '+mode+' '+kind+': '+texts.join(';'));
      if(kind==='auto'&&texts.some(x=>x.includes('Kuala Rompin, Malaysia'))) throw Error('country leaked');
      if(mode==='instagram'&&Math.abs(enc.w/enc.h-.8)>.001) throw Error('ratio');
      results.push({mode,orientation:w>h?'landscape':'portrait',kind,footer,result:[enc.w,enc.h]});
     }
    }
   }
   CanvasRenderingContext2D.prototype.fillText=old;
   return results;
  },platform);
  assert.equal(rows.length,12);results.push({platform,rows});await context.close();
 }
 console.log(JSON.stringify({cases:24,results},null,2));
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
