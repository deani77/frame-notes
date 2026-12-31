const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const app = fs.readFileSync('src/app.js','utf8')
const page = fs.readFileSync('src/page.html','utf8')
const mobile = fs.readFileSync('src/mobile.html','utf8')
const selection = {
  '#size':{value:'0'}, '#ratio':{value:'1080'},
  '#ratioBox':{}
}
const {shape,sync} = vm.runInNewContext(
  app.slice(app.indexOf('function frameShape('),app.indexOf('function updateFitHelp('))+
  ';({shape:frameShape,sync:syncSelectors})',{$:id=>selection[id]})
const options = (id, html=page) =>
  [...html.match(new RegExp('<select id='+id+'(?: [^>]*)?>([\\s\\S]*?)</select>'))[1]
     .matchAll(/<option value=([^ >]+)/g)].map(m=>m[1])
assert.deepEqual(options('size'),['0','instagram','custom'])
assert.ok(page.includes('#ratioBox[hidden]{display:none!important}'), 'CSS must override the generic div grid rule for inactive ratio selectors')
assert.ok(!page.includes('instagramFit') && !page.includes('instagramBox'), 'Instagram has no aspect selector')
assert.ok(!app.includes('instagramFit') && !app.includes('instagramBox'), 'No obsolete Instagram selector references')
assert.deepEqual(options('ratio'),['1080','720','810','607.5','1350','1440','1920'])
assert.ok(!mobile.includes('mobileShape'), 'No hidden mobile auto-ratio override')
assert.ok(mobile.includes('mobileFrameLayout=true') && app.includes('let mobileFrameLayout=false'), 'Only the packaged editor enables the phone footer')
assert.equal(shape(),'0')
for(const mode of ['0','instagram','custom']) {
  selection['#size'].value=mode
  for(const locked of [false,true]) {
    sync(locked)
    assert.equal(selection['#ratioBox'].hidden,mode!=='custom')
    assert.equal(selection['#ratio'].disabled,locked||mode!=='custom')
  }
  for(const ratio of options('ratio')) {
    selection['#ratio'].value=ratio
    const expected=mode==='instagram'?'1080':mode==='custom'?ratio:'0'
    assert.equal(shape({width:6000,height:4000}),expected)
    assert.equal(shape({width:4000,height:6000}),expected)
    assert.equal(shape({width:3000,height:3000}),expected)
  }
}

// Auto adds a border around the whole imported image. Compare label anchors
// in preview and export coordinates, including a non-integral preview scale.
// Exercise the renderer shipped in the offline web editor.
const web = require('node:fs').readFileSync('Frame-Notes.html','utf8')
const renderer = source => source.slice(source.indexOf('function stampBorder('),source.indexOf('function lock('))
const drawSource = renderer(web)
assert.ok(drawSource === renderer(app), 'Rebuild Frame-Notes.html with sh build.sh')
const controls = {
  '#size':selection['#size'],
  '#tone': {value:'#f7f3ea',selectedIndex:0},
  '#signature': {value:'Test'},
  '#gpsMode': {value:'place'}
}
function render(img,exporting,phone=false) {
  let scale=1, photo
  const labels={}, fonts={}
  const g={
    scale(s){scale=s},getTransform(){return {a:scale}},
    save(){},restore(){},setTransform(){},fillRect(){},beginPath(){},rect(){},clip(){},strokeText(){},
    measureText(text){return {width:text.length*10}},
    drawImage(image,x,y,w,h){
      if(exporting) assert.equal(arguments.length,3)
      photo=exporting?[x,y,image.width,image.height]:[x,y,w,h]
    },
    fillText(text,x,y){
      labels[text]=[x*scale,y*scale]
      fonts[text]=this.font
    }
  }
  const canvas={getContext:()=>g}
  const draw=require('node:vm').runInNewContext(drawSource+';draw',{
    out:exporting?canvas:null,mobileFrameLayout:phone,frameShape:()=>'0',$:id=>controls[id],
    locationPolicy:()=>({showPlace:true})
  })
  draw(img,{data:['Camera','Lens','ISO 200','','','',''],place:'Lake',monthYear:'March 2025'},1,canvas)
  assert.equal(fonts.Lake,'normal 26px "Frame Open Sans", Arial, sans-serif')
  assert.equal(fonts['March 2025'],'normal 24px "Frame Open Sans", Arial, sans-serif')
  assert.ok(!fonts['March 2025 | Lake'],'Auto retains original metadata layout')
  assert.equal(fonts.Test,'italic 24px "Frame Inter", Arial, sans-serif')
  assert.ok(Math.abs(labels['March 2025'][1]-labels.Lake[1]-28*scale)<1e-6)
  const [x,y,w,h]=photo
  assert.ok(x>0 && y>0 && x+w<canvas.width && y+h<canvas.height)
  for(const key of ['Lake','March 2025']){
    const [left,top]=labels[key]
    assert.ok(left>x && left<x+w*.1 && top>y+h*.8 && top<y+h)
  }
  assert.ok(labels.Test[0]>x+w*.9 && labels.Test[1]<y+h)
  assert.ok(labels['ISO 200'][1]>y+h)
  return Object.values(labels).flat().map(n=>n/scale)
}
for(const img of [{width:1200,height:1600},{width:1800,height:1200}]){
  const preview=render(img,false,false)
  for(const phone of [false,true]) {
    render(img,false,phone).forEach((n,i)=>assert.ok(Math.abs(n-preview[i])<1e-6))
    render(img,true,phone).forEach((n,i)=>assert.ok(Math.abs(n-preview[i])<1e-6))
  }
}


// All approved explicit ratios use the same renderer on web and mobile.
for (const id of ['size','ratio']) assert.deepEqual(options(id,web),options(id))
assert.ok(!web.includes('instagramFit') && !web.includes('instagramBox'), 'Offline editor has no Instagram ratio selector')
function fixed(img,ratio,phone=false,meta={},showPlace=true) {
  let a=1,tx=0,ty=0,photo
  const labels={}, stack=[]
  const g={
    scale(s){a*=s},translate(x,y){tx+=x*a;ty+=y*a},getTransform(){return {a}},
    save(){stack.push([a,tx,ty])},restore(){[a,tx,ty]=stack.pop()},setTransform(){},fillRect(){},beginPath(){},rect(){},clip(){},strokeText(){},
    measureText(text){return {width:text.length*10}},fillText(text,x,y,max){labels[text]=[tx+x*a,ty+y*a,max*a,this.textAlign]},
    arc(){},fill(){},rotate(){},
    drawImage(image,x,y,w,h){photo=[tx+x*a,ty+y*a,w*a,h*a]}
  }
  const canvas={getContext:()=>g}
  const draw=vm.runInNewContext(drawSource+';draw',{
    out:canvas,mobileFrameLayout:phone,frameShape:()=>ratio,$:id=>controls[id],locationPolicy:()=>({showPlace})
  })
  const p={data:['Camera','Lens','ISO 200','','','','PROVIA'],place:'Lake',monthYear:'March 2025',...meta}
  draw(img,p,2,canvas)
  assert.ok(Math.abs(canvas.width/canvas.height-1080/Number(ratio))<.002,ratio)
  assert.ok(Math.abs(photo[2]/photo[3]-img.width/img.height)<1e-8,ratio+' full image aspect')
  assert.ok(photo[0]>=0&&photo[1]>=0&&photo[0]+photo[2]<=canvas.width+.01&&photo[1]+photo[3]<=canvas.height+.01,ratio+' fits canvas')
  const phoneFooter=phone&&selection['#size'].value==='instagram'&&ratio==='1080'
  if(ratio==='1080'||phoneFooter){
    const [x,y,w,h]=photo
    if(selection['#size'].value==='instagram'){
      assert.ok(Math.abs(x+w/2-canvas.width/2)<.01,'Exactly horizontally centred Instagram photo')
      assert.ok(Math.abs(y+h/2-canvas.height/2)<.01,'Exactly vertically centred Instagram photo')
    }
    for(const label of ['Camera','Lens']) assert.ok(labels[label][1]<y && y-labels[label][1]<60,'Camera/lens hug the photo top')
    if(!phoneFooter){
      for(const label of ['ISO 200','PROVIA']) assert.ok(labels[label][1]>y+h && labels[label][1]-y-h<130,'Specs hug the photo bottom, not the frame edge')
      if(img.width>img.height) assert.ok(canvas.height-labels['PROVIA'][1]>=100,'Landscape leaves blank square padding below metadata')
    }else{
      const parts=p.data.slice(2,6).filter(Boolean).join('   ·   ')
      const settings=[parts,p.data[6]].filter(Boolean).join('   ·   ')
      const rightText=[p.monthYear,showPlace&&p.place].filter(Boolean).join(' | ')
      const leftLabel=settings&&labels[settings], rightLabel=rightText&&labels[rightText]
      const spread=selection['#size'].value==='instagram'&&img.height>img.width
      const frameMargin=controls['#tone'].value==='stamp'?86:controls['#tone'].selectedIndex===0?20:36
      const textLeft=spread?frameMargin*2:x,textRight=spread?canvas.width-frameMargin*2:x+w
      assert.ok(Math.abs(labels.Camera[0]-textLeft)<.01 && Math.abs(labels.Lens[0]-textRight)<.01,'Mobile camera and lens align to footer width')
      if(settings){
        assert.ok(leftLabel,'Mobile camera settings including optional film')
        assert.equal(leftLabel[3],'left')
        assert.ok(Math.abs(leftLabel[0]-textLeft)<.01)
        assert.ok(leftLabel[1]>y+h && leftLabel[1]-y-h<130)
      }
      if(rightText){
        assert.ok(rightLabel,'Mobile date and location')
        assert.equal(rightLabel[3],'right')
        assert.ok(Math.abs(rightLabel[0]-textRight)<.01)
        assert.ok(rightLabel[1]>y+h && rightLabel[1]-y-h<130)
      }
      if(leftLabel&&rightLabel){
        assert.equal(leftLabel[1],rightLabel[1],'Single footer row')
        assert.ok(leftLabel[0]+leftLabel[2]<rightLabel[0]-rightLabel[2]+.01,'Footer labels cannot overlap')
      }
      assert.ok(!labels.Lake || rightText==='Lake','No location-only photo overlay')
      assert.ok(!labels['March 2025'] || rightText==='March 2025','No date-only photo overlay')
      assert.ok(labels.Test[0]>x+w*.9 && labels.Test[1]<y+h && labels.Test[1]>y,'Signature stays in bottom-right of photo')
      if(!showPlace)assert.ok(!Object.keys(labels).some(text=>text.includes('Lake')),'Hidden location is not rendered')
    }
  }
  if(!phoneFooter){assert.ok(labels.Lake && labels['March 2025'],'Custom and web retain original overlay');assert.ok(!labels['March 2025 | Lake'],'No mobile footer outside Instagram')}
}
for(const ratio of options('ratio'))
  for(const img of [{width:6240,height:4160},{width:4160,height:6240},{width:3000,height:3000}]) {fixed(img,ratio);fixed(img,ratio,true)}
selection['#size'].value='instagram'
selection['#ratio'].value='1920' // Custom's previous choice cannot leak into Instagram.
for(const [value,selectedIndex] of [['#f7f3ea',0],['#ffffff',1],['#f6f1e6',2],['#171817',3],['stamp',4]]) {
  controls['#tone']={value,selectedIndex}
  for(const img of [{width:6240,height:4160},{width:4160,height:6240},{width:3000,height:3000}]) {fixed(img,shape(img)); fixed(img,shape(img),true)}
}
controls['#tone']={value:'#f7f3ea',selectedIndex:0}
const portrait={width:4160,height:6240}
fixed(portrait,shape(portrait),true,{data:['Camera','Lens','ISO 200','','','','']})
fixed(portrait,shape(portrait),true,{monthYear:''})
fixed(portrait,shape(portrait),true,{place:''})
fixed(portrait,shape(portrait),true,{},false)
fixed(portrait,shape(portrait),true,{data:['Camera','Lens','','','','',''],monthYear:'',place:''})
fixed(portrait,shape(portrait),true,{data:['Camera','Lens','','','','','']})
console.log('PASS: square Instagram, selector visibility, full image and phone-only metadata footer, privacy and signature.')
