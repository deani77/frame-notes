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
assert.ok(mobile.includes('mobileFrameLayout=true') && app.includes('let mobileFrameLayout=false'), 'Only the packaged editor opts into the split Instagram footer')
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
    const expected=mode==='instagram'?'1350':mode==='custom'?ratio:'0'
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
selection['#size'].value='0'
function render(img,exporting,phone=false,meta={},showPlace=true) {
  let scale=1, photo
  const labels={}, fonts={}
  const g={
    scale(s){scale=s},getTransform(){return {a:scale}},
    save(){},restore(){},setTransform(){},fillRect(){},beginPath(){},rect(){},clip(){},strokeText(){},arc(){},fill(){},rotate(){},translate(){},
    measureText(text){return {width:text.length*10}},
    drawImage(image,x,y,w,h){
      if(exporting) assert.equal(arguments.length,3)
      photo=exporting?[x,y,image.width,image.height]:[x,y,w,h]
    },
    fillText(text,x,y,max){
      labels[text]=[x*scale,y*scale,max*scale,this.textAlign]
      fonts[text]=this.font
    }
  }
  const canvas={getContext:()=>g}
  const draw=require('node:vm').runInNewContext(drawSource+';draw',{
    out:exporting?canvas:null,mobileFrameLayout:phone,frameShape:()=>'0',$:id=>controls[id],
    locationPolicy:()=>({showPlace})
  })
  const p={data:['Camera','Lens','ISO 200','','','','PROVIA'],place:'Lake',monthYear:'March 2025',...meta}
  draw(img,p,1,canvas)
  const [x,y,w,h]=photo
  assert.ok(x>0 && y>0 && x+w<canvas.width && y+h<canvas.height)
  assert.equal(fonts.Test,'italic 24px "Frame Inter", Arial, sans-serif')
  assertSplitFooter(labels,p,showPlace,photo,x,x+w)
  if(exporting){
    assert.equal(w,img.width,'Auto export preserves original width')
    assert.equal(h,img.height,'Auto export preserves original height')
  }
  return Object.values(labels).flatMap(([x,y])=>[x/scale,y/scale])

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
function assertSplitFooter(labels,p,showPlace,photo,textLeft,textRight) {
  const [x,y,w,h]=photo
  const parts=p.data.slice(2,6).filter(Boolean).join('   ·   ')
  const settings=[parts,p.data[6]].filter(Boolean).join('   ·   ')
  const rightText=[p.monthYear,showPlace&&p.place].filter(Boolean).join(' | ')
  const leftLabel=settings&&labels[settings],rightLabel=rightText&&labels[rightText]
  if(settings){
    assert.ok(leftLabel,'Camera settings including optional film')
    assert.equal(leftLabel[3],'left')
    assert.ok(Math.abs(leftLabel[0]-textLeft)<.02)
    assert.ok(leftLabel[1]>y+h && leftLabel[1]-y-h<200)
  }
  if(rightText){
    assert.ok(rightLabel,'Date and location')
    assert.equal(rightLabel[3],'right')
    assert.ok(Math.abs(rightLabel[0]-textRight)<.02)
    assert.ok(rightLabel[1]>y+h && rightLabel[1]-y-h<200)
  }
  if(leftLabel&&rightLabel){
    assert.equal(leftLabel[1],rightLabel[1],'Single footer row')
    assert.ok(leftLabel[0]+leftLabel[2]<rightLabel[0]-rightLabel[2]+.02,'Footer labels cannot overlap')
  }
  assert.ok(!labels.Lake || rightText==='Lake','No location-only photo overlay')
  assert.ok(!labels['March 2025'] || rightText==='March 2025','No date-only photo overlay')
  assert.ok(labels.Test[0]>x+w*.85 && labels.Test[1]<y+h && labels.Test[1]>y,'Signature stays bottom-right of photo')
  if(!showPlace)assert.ok(!Object.keys(labels).some(text=>text.includes('Lake')),'Hidden location is not rendered')
}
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
  const instagram=selection['#size'].value==='instagram'
  const split=!instagram||phone
  const [x,y,w,h]=photo
  if(instagram){
    assert.ok(Math.abs(x+w/2-canvas.width/2)<.01,'Exactly horizontally centred Instagram photo')
    assert.ok(Math.abs(y+h/2-canvas.height/2)<.01,'Exactly vertically centred Instagram photo')
  }
  for(const label of ['Camera','Lens']) assert.ok(labels[label][1]<y && y-labels[label][1]<60,'Camera/lens hug the photo top')
  if(split){
    const spread=img.height>img.width
    const frameMargin=controls['#tone'].value==='stamp'?86:controls['#tone'].selectedIndex===0?20:36
    const textLeft=spread?frameMargin*2:x,textRight=spread?canvas.width-frameMargin*2:x+w
    assert.ok(Math.abs(labels.Camera[0]-textLeft)<.01 && Math.abs(labels.Lens[0]-textRight)<.01,'Camera and lens align to metadata width')
    assertSplitFooter(labels,p,showPlace,photo,textLeft,textRight)
  }else{
    for(const label of ['ISO 200','PROVIA']) assert.ok(labels[label][1]>y+h && labels[label][1]-y-h<150,'Legacy web Instagram specs hug the photo')
    if(img.width>img.height) assert.ok(canvas.height-labels['PROVIA'][1]>=100,'Landscape leaves blank portrait-frame padding below metadata')
    assert.ok(labels.Lake && labels['March 2025'],'Web Instagram retains original overlay')
    assert.ok(!labels['March 2025 | Lake'],'No split footer on web Instagram')
  }

}
selection['#size'].value='custom'
for(const ratio of options('ratio'))
  for(const img of [{width:6240,height:4160},{width:4160,height:6240},{width:3000,height:3000}]) {fixed(img,ratio);fixed(img,ratio,true)}
selection['#size'].value='instagram'
selection['#ratio'].value='1920' // Custom's previous choice cannot leak into Instagram.
for(const [value,selectedIndex] of [['#f7f3ea',0],['#ffffff',1],['#f6f1e6',2],['#171817',3],['stamp',4]]) {
  controls['#tone']={value,selectedIndex}
  for(const img of [{width:6240,height:4160},{width:4160,height:6240},{width:3000,height:3000}]) {fixed(img,shape(img)); fixed(img,shape(img),true)}
}
controls['#tone']={value:'#f7f3ea',selectedIndex:0}
assert.equal(shape(), '1350', 'Instagram is always 4:5 regardless of Custom selection')
const portrait={width:4160,height:6240}
fixed(portrait,shape(portrait),true,{data:['Camera','Lens','ISO 200','','','','']})
fixed(portrait,shape(portrait),true,{monthYear:''})
fixed(portrait,shape(portrait),true,{place:''})
fixed(portrait,shape(portrait),true,{},false)
fixed(portrait,shape(portrait),true,{data:['Camera','Lens','','','','',''],monthYear:'',place:''})
fixed(portrait,shape(portrait),true,{data:['Camera','Lens','','','','','']})
// Cover absent fields, privacy and a long combined label in Auto and Custom on both paths.
for(const phone of [false,true]){
  const variants=[{data:['Camera','Lens','ISO 200','','','','']},{monthYear:''},{place:''},{data:['Camera','Lens','','','','',''],monthYear:'',place:''},{data:['Camera','Lens','','','','','']},{place:'Lake Near A Very Long Township Name In Malaysia',data:['Camera','Lens','ISO 12800','F1.2','1/1000','75mm','ETERNA Bleach Bypass']}]
  selection['#size'].value='0'
  for(const variant of variants) render(portrait,false,phone,variant)
  render(portrait,true,phone,{},false)
  selection['#size'].value='custom'
  for(const ratio of options('ratio')){
    for(const variant of variants) fixed(portrait,ratio,phone,variant)
    fixed(portrait,ratio,phone,{},false)
  }
}
// Every tone, orientation and Custom ratio on both platforms.
for(const [value,selectedIndex] of [['#f7f3ea',0],['#ffffff',1],['#f6f1e6',2],['#171817',3],['stamp',4]]){
  controls['#tone']={value,selectedIndex}
  for(const phone of [false,true]){
    for(const img of [{width:1200,height:1600},{width:1800,height:1200},{width:1200,height:1200}]){
      selection['#size'].value='0'
      render(img,false,phone)
      render(img,true,phone)
      selection['#size'].value='custom'
      for(const ratio of options('ratio')) fixed(img,ratio,phone)
    }
  }
}
console.log('PASS: 4:5 Instagram, unchanged Auto/Custom ratios and cross-platform metadata footer, privacy and signature.')
