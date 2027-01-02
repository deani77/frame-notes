const $=s=>document.querySelector(s), c=$('canvas'),g=c.getContext('2d'), info=$('#status'),list=$('#list'),save=$('#save'),all=$('#all')
let photos=[],current,bitmap,busy=false
// The packaged native editor also uses the split footer in Instagram mode.
let mobileFrameLayout=false
$('#fields').innerHTML=['Camera','Lens','ISO','Aperture','Shutter speed','Focal length','Film simulation'].map((s,i)=>(i===2?'<div>':i===6?'</div>':'')+'<label>'+s+'<input disabled></label>').join('')
const inputs=[...document.querySelectorAll('#fields input')]
// X-M5 still-photo modes, including the six monochrome filter variants.
const filmChoices=['PROVIA','Velvia','ASTIA','Classic Chrome','REALA ACE',
 'PRO Neg. Hi','PRO Neg. Std','Classic Neg.','Nostalgic Neg.','ETERNA','ETERNA Bleach Bypass',
 'ACROS','ACROS + Ye','ACROS + R','ACROS + G',
 'Monochrome','Monochrome + Ye','Monochrome + R','Monochrome + G','Sepia']
const filmNames={PROVIA:'PROVIA / Standard',Velvia:'Velvia / Vivid',ASTIA:'ASTIA / Soft',ETERNA:'ETERNA / Cinema'}
const filmMenu=document.createElement('select')
filmMenu.id='filmMenu'
filmMenu.disabled=true
filmMenu.add(new Option('From photo','detect'))
filmMenu.add(new Option('Hide label','hide'))
filmMenu.add(new Option('Camera Auto','AUTO'))
for(const name of filmChoices)filmMenu.add(new Option(filmNames[name]||name,name))
filmMenu.add(new Option('Custom name…','custom'))
const customFilm=inputs[6]
customFilm.parentElement.htmlFor=filmMenu.id
customFilm.parentElement.append(filmMenu)
$('#fields').append(customFilm)
customFilm.setAttribute('aria-label','Custom film name')
customFilm.placeholder='Enter film name'
customFilm.style.display='none'
function showFilm(photo){
 filmMenu.options[0].text='From photo · '+(photo.detectedFilm||'Not detected')
 filmMenu.value=photo.filmChoice||'detect'
 customFilm.style.display=filmMenu.value==='custom'?'block':'none'
 customFilm.value=photo.customFilm||''
}
filmMenu.onchange=()=>{
 if(!current||!bitmap)return
 const choice=current.filmChoice=filmMenu.value
 current.data[6]=choice==='detect'?current.detectedFilm||'':choice==='hide'?'':choice==='custom'?current.customFilm||'':choice
 showFilm(current)
 if(choice==='custom')customFilm.focus()
 updateMetadataNotice(current)
 draw()
}
const metadataNotice=document.createElement('p')
metadataNotice.setAttribute('role','status')
info.after(metadataNotice)
function updateMetadataNotice(photo){
 const values=photo?.data
 const required=['Camera','Lens','ISO','Aperture','Shutter speed','Focal length']
 const missing=values?required.filter((_,i)=>!values[i]):[]
 if(values && /^\s*FUJIFILM\b/i.test(values[0]) && !values[6] && photo.filmChoice!=='hide')missing.push('Fujifilm film simulation')
 metadataNotice.textContent=missing.length?'Missing: '+missing.join(', ')+'. Try the original camera JPEG via Browse.':''
}
function film(m){
if(!m||String.fromCharCode(...m.slice(0,8))!=='FUJIFILM')return ''
let v=new DataView(m.buffer,m.byteOffset,m.byteLength),u=i=>v.getUint16(i,true),a=v.getUint32(8,true),t={}
for(let i=0;i<u(a);i++){let j=a+2+i*12;t[u(j)]=u(j+8)}
return ({768:'Monochrome',769:'Monochrome + Ye',770:'Monochrome + R',771:'Monochrome + G',784:'Sepia',1280:'ACROS',1281:'ACROS + Ye',1282:'ACROS + R',1283:'ACROS + G'})[t[0x1003]]??({0:'PROVIA',0x100:'F1',0x200:'Velvia',0x300:'ASTIA',0x400:'Velvia',0x500:'PRO Neg. Std',0x501:'PRO Neg. Hi',0x600:'Classic Chrome',0x700:'ETERNA',0x800:'Classic Neg.',0x900:'ETERNA Bleach Bypass',0xa00:'Nostalgic Neg.',0xb00:'REALA ACE'})[t[0x1401]]??''
}
function sourceLocation(meta){
 const {latitude:lat,longitude:lon}=meta
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null
 const ns=lat<0?'S':'N',ew=lon<0?'W':'E'
 return {lat,lon,ns,ew,label:Math.abs(lat).toFixed(5)+'° '+ns+'  '+Math.abs(lon).toFixed(5)+'° '+ew}
}
// Little-endian TIFF GPS directory in a JPEG APP1. Copy only coordinates.
function gpsSegment(loc){
 const bytes=new Uint8Array(150)
 bytes.set([255,225,0,148,69,120,105,102,0,0,73,73])
 const v=new DataView(bytes.buffer,10)
 const u16=(i,x)=>v.setUint16(i,x,true),u32=(i,x)=>v.setUint32(i,x,true)
 function tag(i,id,type,count,value){
  u16(i,id);u16(i+2,type);u32(i+4,count);u32(i+8,value)
 }
 u16(2,42);u32(4,8);u16(8,1);tag(10,0x8825,4,1,26)
 u16(26,5);tag(28,0,1,4,0x0302)
 function coordinate(i,id,offset,value,ref){
  tag(i,id,2,2,ref.charCodeAt(0));tag(i+12,id+1,5,3,offset)
  const ticks=Math.round(Math.abs(value)*3600000000)
  u32(offset,Math.floor(ticks/3600000000));u32(offset+4,1)
  u32(offset+8,Math.floor(ticks/60000000)%60);u32(offset+12,1)
  u32(offset+16,ticks%60000000);u32(offset+20,1000000)
 }
 coordinate(40,1,92,loc.lat,loc.ns)
 coordinate(64,3,116,loc.lon,loc.ew)
 return bytes
}
async function addGPS(blob,loc){
 const bytes=new Uint8Array(await blob.arrayBuffer())
 if(bytes[0]!==255||bytes[1]!==216)throw Error('JPEG required for location.')
 let at=2,inserted=false
 const parts=[bytes.subarray(0,2)]
 const segment=gpsSegment(loc)
 while(at+4<bytes.length&&bytes[at]===255){
  const marker=bytes[at+1]
  if(marker===218||marker===217)break
  const end=at+2+bytes[at+2]*256+bytes[at+3]
  if(end<at+4||end>bytes.length)throw Error('Invalid JPEG header.')
  if(marker!==224&&!inserted){parts.push(segment);inserted=true}
  // Safari can add an empty EXIF block. Avoid duplicate EXIF directories.
  if(!(marker===225&&String.fromCharCode(...bytes.subarray(at+4,at+10))==='Exif\0\0'))parts.push(bytes.subarray(at,end))
  at=end
 }
 if(!inserted)parts.push(segment)
 parts.push(bytes.subarray(at))
 return new Blob(parts,{type:'image/jpeg'})
}

// Unknown modes fail closed: no caption and no embedded coordinates.
function locationPolicy(mode){
 return {showPlace:mode==='label'||mode==='both',keepGPS:mode==='file'||mode==='both'}
}
function exportLocation(blob,loc,mode){
 return loc&&locationPolicy(mode).keepGPS?addGPS(blob,loc):blob
}
function gpsInfo(){
 const {showPlace,keepGPS}=locationPolicy($('#gpsMode').value)
 $('#placeBox').hidden=!showPlace||!current
 $('#placeName').value=current?.place||''
 $('#placeHint').textContent=!current?.gps?'Type a place to show it at bottom left. This does not add GPS coordinates.':current?.suggestion?'Nearest listed place (approximate). Review the label before sharing.':'No town found within 25 km. Enter a name to show it on the photo.'
 $('#gpsInfo').textContent=!showPlace&&!keepGPS?'No place name or GPS will be included.':!current?'Uses location data from the original photo.':!current.gps?'No GPS was available in the selected copy. Try the original camera file.':keepGPS?'Exact GPS is embedded in the JPEG and visible to recipients.':'Only the visible place name is shared. Exact GPS is not embedded.'
}
async function read(p){
if(p.data)return
let x=await exifr.parse(p.file,{makerNote:true}).catch(()=>({}))||{},s=x.ExposureTime,f=''
const captured=[x.DateTimeOriginal,x.CreateDate].find(d=>d instanceof Date&&Number.isFinite(d.getTime()))
p.monthYear=captured?captured.toLocaleDateString('en-US',{month:'long',year:'numeric'}):''
p.gps=sourceLocation(x)
if(!p.gps){
 try{p.gps=sourceLocation(await exifr.gps(p.file)||{})}catch{}
}
p.suggestion=''
try{p.suggestion=nearbyName(p.gps)}catch{}
p.place=p.suggestion
try{f=film(x.makerNote)}catch{}
let model=x.Model||'',make=x.Make||''
p.detectedFilm=f
p.data=[(model.toUpperCase().startsWith(make.toUpperCase())?'':make+' ')+model,x.LensModel||'',x.ISO?'ISO '+x.ISO:'',x.FNumber?'f/'+x.FNumber:'',s?(s<=.5?'1/'+Math.round(1/s):+s.toFixed(2))+' s':'',x.FocalLength?Math.round(x.FocalLength)+' mm':'',f]
}
// Scallops are drawn in frame units at every export size.
function stampBorder(g,w,h){
 g.save()
 const paper='#fff9e9', ground='#201c19'
 g.fillStyle=paper
 g.fillRect(14,14,w-28,h-28)
 for(const flip of [false,true]){
  g.save()
  if(flip){g.translate(w,h);g.rotate(Math.PI)}
  g.fillStyle=ground
  for(const horizontal of [true,false]){
   const length=horizontal?w:h
   const count=Math.round((length-64)/36)
   for(let i=0;i<=count;i++){
    const t=32+i*(length-64)/count
    g.beginPath()
    if(horizontal)g.arc(t,14,10,0,2*Math.PI)
    else g.arc(14,t,10,0,2*Math.PI)
    g.fill()
   }
  }
  g.restore()
 }
 g.restore()
}
function draw(img=bitmap,p=current,scale=1,c=window.document.querySelector("canvas")){
const g=c.getContext("2d")
if(!img)return
const shape=frameShape(img)
const instagram=$('#size').value==='instagram'
const splitFooter=!instagram||mobileFrameLayout
const wide=shape==='566'
const autoHeight=img.width>img.height?810:img.width===img.height?1080:1350
const w=1080
let h=wide?810:Number(shape)||autoHeight
const dark=$('#tone').value==='#171817',stamp=$('#tone').value==='stamp',classic=stamp||$('#tone').selectedIndex===0,signature=$('#signature').value.trim()
let [camera,lens,...rest]=p.data,sim=rest.pop(),spec=rest.filter(Boolean).join('   ·   '),top=classic?(camera||lens?50:20):camera||lens?90:36,bot=classic?(spec||sim?52:20):spec&&sim?138:spec||sim?92:36
const locationLabel=locationPolicy($('#gpsMode').value).showPlace&&p.place
const footerSpecs=[spec,sim].filter(Boolean).join('   ·   ')
const footerPlace=[p.monthYear,locationLabel].filter(Boolean).join(' | ')
if(splitFooter)bot=footerSpecs||footerPlace?classic?52:64:classic?20:36
if(stamp){top=camera||lens?116:80;bot=splitFooter?(footerSpecs||footerPlace?116:80):spec||sim?116:80}
const original=shape==='0'
const photoWidth=stamp?908:classic?1040:1008
const unit=img.width/photoWidth
const side=Math.ceil((w-photoWidth)*unit/2)
const above=Math.ceil(top*unit)
const fullW=img.width+2*side,fullH=img.height+above+Math.ceil(bot*unit)
if(original){
 // Preview is a scaled view of the same integer layout. Export draws at 1:1.
 h=w*fullH/fullW
 scale=c===out?fullW/w:Math.min(1,1920/h)
}
const frameHeight=wide?566:h
// Integer multiples of 16:9 at preview and export resolutions.
if(shape==='607.5')scale=Math.round(scale*67.5)/67.5
c.width=Math.round(w*scale);c.height=Math.round(frameHeight*scale)
g.scale(scale,scale)
g.fillStyle=stamp?'#201c19':$('#tone').value
g.fillRect(0,0,w,frameHeight)
if(wide){
 // Fit the full 4:3 composition inside 1080 x 566. A centered 16:9,
 // 3:2 or 4:3 crop can remove side padding without clipping labels.
 const fit=frameHeight/h
 g.translate((w-w*fit)/2,0)
 g.scale(fit,fit)
}
if(stamp)stampBorder(g,w,h)
// Instagram centres the photo itself, reserving equal room for metadata.
const verticalRoom=instagram?h-2*Math.max(top,bot):h-top-bot
const r=original?w/fullW:Math.min(photoWidth/img.width,verticalRoom/img.height)
const a=img.width*r,b=img.height*r,y=original?above*r:instagram?(h-b)/2:top+(h-top-bot-b)/2
// Three black pixels at 1080px output width, independent of frame shape.
const edge=3*scale/g.getTransform().a
g.fillStyle='#000'
g.fillRect((w-a)/2-edge,y-edge,a+2*edge,b+2*edge)
if(original&&c===out){
 g.save()
 g.setTransform(1,0,0,1,0,0)
 g.drawImage(img,side,above)
 g.restore()
}else{
 g.imageSmoothingQuality='high'
 g.drawImage(img,(w-a)/2,y,a,b)
}
// Stroke first so the cream lettering keeps its full weight.
function photoLabel(lines,right,limit){
 g.save()
 g.beginPath();g.rect((w-a)/2,y,a,b);g.clip()
 g.textAlign=right?'right':'left';g.textBaseline='middle';g.letterSpacing='0px'
 const maxWidth=Math.max(1,limit)
 const x=right?(w+a)/2-21:(w-a)/2+21
 const lastY=y+b-27
 g.strokeStyle='#000';g.lineWidth=2;g.lineJoin='round'
 g.fillStyle='#fff6df'
 lines.forEach(([text,font],i)=>{
  g.font=font
  const baseline=lastY-(lines.length-1-i)*28
  g.strokeText(text,x,baseline,maxWidth)
  g.fillText(text,x,baseline,maxWidth)
 })
 g.restore()
}
const details=[]
if(!splitFooter){
 if(locationLabel)details.push([locationLabel,'normal 26px "Frame Open Sans", Arial, sans-serif'])
 if(p.monthYear)details.push([p.monthYear,'normal 24px "Frame Open Sans", Arial, sans-serif'])
}
if(details.length)photoLabel(details,false,signature?(a-76)*.52:a-42)
if(signature){
 const font='italic 24px "Frame Inter", Arial, sans-serif'
 photoLabel([[signature,font]],true,details.length?(a-76)*.48:Math.min(a-42,a*.65))
}
// Fixed-ratio portraits can use the otherwise empty side margins for text.
// Auto already uses the whole source width; the signature remains on the photo.
const portraitFooter=splitFooter&&!original&&img.height>img.width
const left=portraitFooter?(w-photoWidth)/2:(w-a)/2,right=w-left,textSpan=right-left
// One footer row, two disjoint text areas tied to the photo or portrait margins.
function drawSplitFooter(ink,base){
 g.fillStyle=ink;g.textBaseline='middle';g.letterSpacing='0px'
 const span=right-left,gap=footerSpecs&&footerPlace?Math.min(20,span*.04):0
 const available=Math.max(1,span-gap)
 const leftFont='500 19px "Frame Open Sans", Arial, sans-serif'
 const rightFont='normal 19px "Frame Open Sans", Arial, sans-serif'
 g.font=leftFont;const leftMeasured=footerSpecs?g.measureText(footerSpecs).width:0
 g.font=rightFont;const rightMeasured=footerPlace?g.measureText(footerPlace).width:0
 const leftRoom=footerSpecs&&footerPlace?available*Math.max(.45,Math.min(.66,leftMeasured/Math.max(1,leftMeasured+rightMeasured))):footerSpecs?available:0
 const rightRoom=available-leftRoom
 if(footerSpecs){g.font=leftFont;g.textAlign='left';g.fillText(footerSpecs,left,base,Math.max(1,leftRoom))}
 if(footerPlace){g.font=rightFont;g.textAlign='right';g.fillText(footerPlace,right,base,Math.max(1,rightRoom))}
}
if(classic){
function label(s,x,y,font,align,color,tracking=0){
g.fillStyle=color;g.textBaseline='middle';g.textAlign=align;g.font=font;g.letterSpacing=tracking+'px';g.fillText(s,x,y,camera && lens ? textSpan*(align==="right" ? .55 : .41) : textSpan)}
let ink='#282925',olive=({'Classic Neg.':'#9b603e','Velvia':'#a63c53','ASTIA':'#a87579','PROVIA':'#385c87','ACROS':'#333333'})[sim]||'#51665e'
if(stamp)olive=ink
label(camera,left,y-19,'bold 21px Helvetica Neue','left',ink,1.4)
label(lens.replace(/^([A-Z]+)(\d)/,'$1 $2').replace(/(\d)-(\d)/g,'$1–$2').replace(/mmF/,'mm  F').replace(' OIS','  OIS'),right,y-19,'19px Helvetica Neue','right',ink,.4)

let base=y+b+19, span=right-left
if(splitFooter){drawSplitFooter(ink,base);return}
g.textAlign='left';g.textBaseline='middle'
g.font='bold 16px Helvetica Neue';g.letterSpacing='1.5px'
let filmName=sim.toUpperCase(), filmWidth=Math.min(g.measureText(filmName).width,span*.4)
if(sim){
g.fillStyle=olive
g.beginPath();g.arc(right-filmWidth-17,base,5.5,0,Math.PI*2);g.fill()
g.fillText(filmName,right-filmWidth,base+1,filmWidth)
}
if(spec){
g.fillStyle=ink;g.font='500 21px Helvetica Neue';g.letterSpacing='.4px'
g.fillText(spec.replace(' s ','s '),left,base,Math.max(1,span-(sim?filmWidth+40:0)))
}
return
}
function line(str,x,y,font,align,max,soft=false){g.fillStyle=soft?(dark?'#ccc':'#565650'):(dark?'white':'#171717');g.textBaseline='middle';g.textAlign=align;g.font=font+' Arial';g.fillText(str,x,y,max)}
line(camera,left,y-27,'bold 33px','left',lens?textSpan*.4:textSpan)
line(lens,right,y-27,'28px','right',camera?textSpan*.57:textSpan,true)
if(splitFooter){drawSplitFooter(dark?'white':'#171717',y+b+27);return}
line(spec,w/2,y+b+27,'bold 32px','center',a)
line(sim,w/2,y+b+(spec?63:27),'29px','center',a,true)
}
function lock(on){busy=on;for(let e of document.querySelectorAll('select,input,button'))e.disabled=on;share.disabled=save.disabled=on||!bitmap;filmMenu.disabled=on||!bitmap;inputs.forEach(e=>e.disabled=on||!bitmap);syncSelectors(on)}
async function loadOverlayFonts(){
 const fonts=await Promise.all([document.fonts.load('26px "Frame Open Sans"'),document.fonts.load('italic 24px "Frame Inter"')])
 if(fonts.some(f=>!f.length||f.some(face=>face.status!=='loaded')))throw Error('Overlay fonts failed to load')
}
async function show(firstLoad=false){
lock(true);bitmap?.close();bitmap=null
const skipped=[]
try{
do{
current=photos[list.selectedIndex];updateMetadataNotice();info.textContent='Reading photo…'
try{await loadOverlayFonts();await read(current);gpsInfo();bitmap=await createImageBitmap(current.file);inputs.forEach((e,i)=>e.value=current.data[i]);showFilm(current);updateMetadataNotice(current);draw();c.hidden=false;$('#drop').hidden=true;info.textContent=current.file.name+' · '+c.width+' × '+c.height+' preview'+(skipped.length?' · Cannot open '+skipped.join(', '):'');return}
catch{
 bitmap?.close();bitmap=null;c.hidden=true
 skipped.push(current.file.name)
 if(!firstLoad||list.selectedIndex+1>=photos.length)break
 list.selectedIndex++
}
}while(true)
$('#drop').hidden=false
info.textContent='Cannot open '+skipped.join(', ')+'. Try a JPEG or PNG copy.'
}finally{lock(false)}
}
// Check the File before EXIF reads or bitmap allocation. JPEG dimensions come
// from the frame header, not EXIF (which can describe a different image).
const importCount=4, importBytes=32000000
const sizeWarning='Maximum 32 MB per photo.'
const pixelWarning='Maximum 32 megapixels and 8192 pixels per side.'
function fitsPhoto(w,h){
 return w>0 && h>0 && w<=8192 && h<=8192 && w*h<=32000000
}
async function photoDimensions(file){
 const bytes=new DataView(await file.slice(0,1048576).arrayBuffer())
 const u8=i=>bytes.getUint8(i), u16=i=>bytes.getUint16(i)
 if(u16(0)===0xffd8){
  // Walk length-prefixed segments within a bounded prefix, stopping before scans.
  let i=2
  while(i<bytes.byteLength && u8(i++)===255){
   while(u8(i)===255)i++
   const marker=u8(i++)
   if(marker===0xda || marker===0xd9)break
   const length=u16(i)
   if(length<2)break
   if(marker>=0xc0 && marker<=0xcf && ![0xc4,0xc8,0xcc].includes(marker))
    return [u16(i+5),u16(i+3)]
   i+=length
  }
  throw Error('Missing JPEG dimensions')
 }
 if(bytes.getUint32(0)===0x89504e47)return [bytes.getUint32(16),bytes.getUint32(20)]
 if(bytes.getUint32(0)===0x47494638)return [bytes.getUint16(6,true),bytes.getUint16(8,true)]
 // For other browser formats use intrinsic dimensions. The browser may
 // decode internally before reporting these, so enforce file size first.
 const image=new Image(), url=URL.createObjectURL(file)
 try{
  return await new Promise((resolve,reject)=>{
   image.onload=()=>resolve([image.naturalWidth,image.naturalHeight])
   image.onerror=reject
   image.src=url
  })
 }finally{image.removeAttribute('src');URL.revokeObjectURL(url)}
}
async function load(files){
 if(busy||!files.length)return
 if(files.length>importCount){info.textContent='Choose up to 4 photos at a time.';return}
 // FileList may be cleared by the picker or drop event after the first await.
 const batch=Array.from(files), accepted=[], skipped=[]
 lock(true)
 try{
  for(const file of batch){
   let reason=''
   if(file.size>importBytes)reason=sizeWarning
   else try{
    if(!fitsPhoto(...await photoDimensions(file)))reason=pixelWarning
   }catch{reason='Cannot read dimensions. Try a JPEG or PNG copy.'}
   if(reason)skipped.push(file.name+' — '+reason)
   else accepted.push({file})
  }
 }finally{lock(false)}
 if(accepted.length){
  photos=accepted
  list.replaceChildren(...photos.map((p,i)=>new Option((i+1)+' / '+photos.length+'   '+p.file.name,i)))
  list.hidden=all.hidden=photos.length<2
  await show(true)
 }
 if(skipped.length)info.textContent=(accepted.length?info.textContent+' · ':'')+'Skipped '+skipped.join(' ')
}
$('#add').onclick=$('#drop').onclick=()=>$('#files').click()
$('#files').onchange=e=>{load(e.target.files);e.target.value=''}
window.ondragover=e=>e.preventDefault();window.ondrop=e=>{e.preventDefault();load(e.dataTransfer.files)}
list.onchange=()=>show()
inputs.forEach((e,i)=>e.oninput=()=>{current.data[i]=e.value.trim();if(i===6)current.customFilm=current.data[i];updateMetadataNotice(current);draw()})
function frameShape(){
 const mode=$('#size').value
 if(mode==='instagram')return '1350'
 if(mode==='custom')return $('#ratio').value
 return '0'
}
function syncSelectors(locked){
 const mode=$('#size').value
 $('#ratioBox').hidden=mode!=='custom'
 $('#ratio').disabled=locked||mode!=='custom'
}
function updateFitHelp(){
 const mode=$('#size').value
 syncSelectors(busy)
 const help=$('#fitHelp')
 const messages={0:'Keeps imported dimensions and adds the border outside. JPEG size varies.',instagram:'Centres the whole photo in a portrait 4:5 frame, without cropping.',custom:'Fits the whole photo inside your selected ratio.'}
 help.textContent=messages[mode]||''
 help.hidden=!help.textContent
}
updateFitHelp()
$('#signature').oninput=$('#size').onchange=$('#ratio').onchange=$('#tone').onchange=()=>{updateFitHelp();draw();if(bitmap)info.textContent=current.file.name+' · '+c.width+' × '+c.height+' preview'}
$('#placeName').oninput=()=>{if(current){current.place=$('#placeName').value.trim();draw()}}
$('#gpsMode').onchange=()=>{gpsInfo();draw()}
const out=document.createElement('canvas')
async function encode(img,p){
let best=null
try{
await loadOverlayFonts()
const shape=frameShape(img)
if(shape==='0'){
 const failure='Cannot export at original resolution on this device. Choose a smaller preset.'
 draw(img,p,1,out)
 if(!out.getContext('2d').getImageData(0,0,1,1).data[3])throw Error(failure)
 const jpeg=await new Promise(resolve=>out.toBlob(resolve,'image/jpeg',.96))
 if(!jpeg)throw Error(failure)
 const blob=await exportLocation(jpeg,p.gps,$('#gpsMode').value)
 if(blob.size>32000000 && (window.FrameNotes||window.webkit?.messageHandlers?.photos))throw Error(failure)
 return {blob,w:out.width,h:out.height}
}
const landscape=shape==='566'
const scales=landscape?[3,3.5,4,4.5]:shape==='1920'?[2,2.5,2.75]:[2,2.5,3]
for(let scale of scales){
draw(img,p,scale,out)
let lo=.45,hi=1,q=.99
for(let n=0;n<10;n++){
let blob=await new Promise(resolve=>out.toBlob(resolve,'image/jpeg',q))
if(!blob)throw Error('Encoding failed')
blob=await exportLocation(blob,p.gps,$('#gpsMode').value)
if(blob.size<=5000000&&(!best||best.blob.size<blob.size))best={blob,w:out.width,h:out.height}
if(best?.blob.size>=1000000)return best
if(blob.size<1000000){if(q===1)break;lo=q;q=n===0?1:(hi+lo)/2}
else{hi=q;q=(lo+hi)/2}
}
}
throw Error('Could not reach 1–5 MB. Try a larger original or another frame shape.')
}finally{out.width=out.height=1}
}
const nameFor=p=>p.file.name.replace(/\.[^.]+$/,'')+'-framed.jpg'
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
save.onclick=async()=>{
lock(true);info.textContent='Preparing JPEG…'
try{let {blob,w,h}=await encode(bitmap,current);download(blob,nameFor(current));info.textContent=nameFor(current)+' · '+w+' × '+h+' px · '+(blob.size/1e6).toFixed(2)+' MB'}
catch(e){info.textContent=e.message}finally{lock(false)}
}
all.onclick=async()=>{
lock(true);let data={},failed=[]
try{for(let [i,p] of photos.entries()){
info.textContent='Exporting '+(i+1)+' / '+photos.length
let im
try{await read(p);im=await createImageBitmap(p.file);let {blob}=await encode(im,p);data[(i+1)+'-'+nameFor(p)]=new Uint8Array(await blob.arrayBuffer())}catch{failed.push(p.file.name)}finally{im?.close()}}
if(Object.keys(data).length)download(new Blob([fflate.zipSync(data,{level:0})],{type:'application/zip'}),'Photo Frame.zip')
info.textContent=failed.length?'Skipped (unable to read or export) · '+failed.join(', '):photos.length+' JPEGs prepared'
}catch{info.textContent='Export failed. Try a smaller batch.'}finally{draw();lock(false)}}

const share=$('#share'),hint=$('#hint'),initialHint=hint.textContent
let readyPhoto
function resetShare(){
readyPhoto=null
share.textContent='Share photo via AirDrop'
hint.textContent=initialHint
}
document.addEventListener('input',resetShare,true)
document.addEventListener('change',resetShare,true)
window.addEventListener('drop',()=>{if(!busy)resetShare()},true)
async function photoPayload(){
const {blob}=await encode(bitmap,current)
return {files:[new File([blob],nameFor(current),{type:'image/jpeg'})]}
}
share.onclick=async()=>{
if(!bitmap||busy)return
lock(true)
try{
hint.textContent='Preparing framed JPEG…'
readyPhoto??=await photoPayload()
if(!navigator.share||navigator.canShare&&!navigator.canShare(readyPhoto)){
hint.textContent='Sharing is unavailable here. Save JPEG, then select the photo in Finder and choose Share → AirDrop.'
return
}
if(navigator.userActivation?.isActive===false){
share.textContent='Open sharing menu'
hint.textContent='Photo ready. Click again and choose AirDrop.'
return
}
hint.textContent='Choose AirDrop, then select your iPhone.'
await navigator.share(readyPhoto)
hint.textContent='Check Photos on your iPhone. If the JPEG opened in Files, tap Share → Save Image.'
share.textContent='Share photo via AirDrop'
}catch(e){
hint.textContent=e.name==='AbortError'?'Sharing cancelled.':e.name==='NotAllowedError'?'Click again to share the prepared JPEG. If blocked, use Save JPEG and share from Finder.':e.message+' Try Save JPEG and share from Finder.'
}finally{lock(false)}
}
