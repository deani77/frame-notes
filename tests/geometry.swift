import Cocoa
import WebKit
let app=NSApplication.shared
let web=WKWebView(frame:NSRect(x:0,y:0,width:390,height:844))
let page=URL(fileURLWithPath:CommandLine.arguments[1])
web.loadFileURL(page,allowingReadAccessTo:page)
DispatchQueue.main.asyncAfter(deadline:.now()+1){
web.callAsyncJavaScript("""
const src=document.createElement('canvas');src.width=2400;src.height=1600
const ctx=src.getContext('2d'), pixels=ctx.createImageData(src.width,src.height)
let seed=7
for(let i=0;i<pixels.data.length;i+=4){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0
 pixels.data.set([seed>>>24,seed>>>16&255,seed>>>8&255,255],i)
}
ctx.putImageData(pixels,0,0)
bitmap=await createImageBitmap(src)
current={file:{name:'sample.jpg'},data:['Camera','Lens','ISO 100','f/2','1/60','35mm','Velvia']}
c.hidden=false;lock(false)
let blob,rows=[],box
download=b=>blob=b
window.FrameNotes={exportJPEG:(a,d)=>{blob=new Blob([Uint8Array.from(atob(d),v=>v.charCodeAt(0))]);window.exportFinished('')}}
const prototype=CanvasRenderingContext2D.prototype,orig=prototype.drawImage
prototype.drawImage=function(img,...args){
 if(this.canvas!==c){
 const t=this.getTransform(),[x,y,w=img.width,h=img.height]=args
 box=[x*t.a+t.e,y*t.d+t.f,w*t.a,h*t.d].map(Math.round)
 }
 return orig.call(this,img,...args)
}
const text=prototype.fillText
prototype.fillText=function(str,x,y,max){
 if(str&&this.canvas===out){
  const t=this.getTransform(),width=Math.min(max,this.measureText(str).width)
  const left=x-(this.textAlign==='center'?width/2:this.textAlign==='right'?width:0)
  const pad=parseFloat(this.font.match(/[0-9.]+px/)[0])*.6
  if(t.a*left+t.e<0||t.a*(left+width)+t.e>out.width||t.d*(y-pad)+t.f<0||t.d*(y+pad)+t.f>out.height)throw Error('label outside '+str)
 }
 return text.call(this,str,x,y,max)
}
const portraitOptions=Array.from($('#ratio').querySelector('optgroup[label="Portrait"]').children,o=>o.text+'='+o.value)
if(portraitOptions.join(',')!=='4:5=1350,3:4=1440,9:16=1920')throw Error(portraitOptions.join(','))
if($('#ratio').options.length!==7||$('#ratio').firstElementChild.text!=='Square · 1:1')throw Error('Custom list')
const landscapeOptions=Array.from($('#ratio').querySelector('optgroup[label="Landscape"]').children,o=>o.text+'='+o.value)
if(landscapeOptions.join(',')!=='3:2=720,4:3=810,16:9=607.5')throw Error(landscapeOptions.join(','))
const cases=[['0','',2494,1836],['instagram','1350',2160,2700],['instagram','607.5',2160,1215],['instagram','1080',2160,2160],['custom','1920',2160,3840],['custom','720',2160,1440],['custom','1350',2160,2700],['custom','1440',2160,2880],['custom','1080',2160,2160],['custom','810',2160,1620],['custom','607.5',2160,1215],['0','',2494,1836]]
if($('#size').value!=='0')throw Error('default')
for(const [mode,ratio,w,h] of cases){
 $('#size').value=mode
 $('#size').onchange()
 if(mode!=='0'){
  const field=mode==='instagram'?$('#instagramFit'):$('#ratio')
  field.value=ratio;field.onchange()
 }
 for(const [id,active] of [['ratioBox','custom'],['instagramBox','instagram']]){
  const box=document.getElementById(id)
  if((getComputedStyle(box).display!=='none')!==(mode===active)||box.querySelector('select').disabled===(mode===active))throw Error(id)
 }
 blob=null;await save.onclick()
 if(!blob)throw Error(info.textContent+hint.textContent)
 if(box[0]<3||box[1]<3||box[2]+box[0]+3>w||box[3]+box[1]+3>h)throw Error('edge clipped')
 if(!info.textContent.includes(w+' × '+h))throw Error('missing output size')
 const jpeg=await createImageBitmap(blob)
 rows.push([mode,c.width,c.height,jpeg.width,jpeg.height,blob.size,box].join(' '))
 jpeg.close()
}
const expected=cases.map(row=>row.slice(2))
rows.forEach((row,i)=>{
 const [,pw,ph,w,h]=row.split(' ').map(Number)
 if(Math.abs(pw/ph-w/h)>.002||w!==expected[i][0]||h!==expected[i][1])throw Error(row)
})
$('#size').value='0'
$('#signature').value='Sample'
current.monthYear='December 2026';current.place='Sample'
for(const option of $('#tone').options){
 $('#tone').value=option.value
 draw(bitmap,current,1,out)
 const [x,y,w,h]=box
 if(w!==2400||h!==1600||x<1||y<1)throw Error('resampled')
 const actual=out.getContext('2d').getImageData(x,y,w,h).data
 for(let i=0;i<actual.length;i++)if(actual[i]!==pixels.data[i])throw Error('pixel mismatch '+i)
}
for(const [w,h,large] of [[320,200,false],[2400,1600,true]]){
 const input=large?bitmap:await createImageBitmap(src,0,0,w,h)
 if(large)$('#tone').selectedIndex=1
 const result=await encode(input,current)
 if(large?result.blob.size<=5000000:result.blob.size>=1000000)throw Error('fixture '+result.blob.size)
 if(box[2]!==w||box[3]!==h)throw Error('size target resized photo')
 rows.push('Original bytes '+result.blob.size)
}
return rows.join('|')
""",arguments:[:],in:nil,in:.page){ result in
switch result {case .success(let val):print(val);exit(0);case .failure(let e):print(e);exit(1)}
}
}
DispatchQueue.main.asyncAfter(deadline:.now()+90){exit(2)}
app.run()
