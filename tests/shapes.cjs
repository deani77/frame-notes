const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const app = fs.readFileSync('src/app.js','utf8')
const page = fs.readFileSync('src/page.html','utf8')
const mobile = fs.readFileSync('src/mobile.html','utf8')
const selection = {
  '#size':{value:'0'}, '#instagramFit':{value:'566'}, '#ratio':{value:'1080'},
  '#instagramBox':{}, '#ratioBox':{}
}
const {shape,sync} = vm.runInNewContext(
  app.slice(app.indexOf('function frameShape('),app.indexOf('function updateFitHelp('))+
  ';({shape:frameShape,sync:syncSelectors})',{$:id=>selection[id]})
const options = (id, html=page) =>
  [...html.match(new RegExp('<select id='+id+'(?: [^>]*)?>([\\s\\S]*?)</select>'))[1]
     .matchAll(/<option value=([^ >]+)/g)].map(m=>m[1])
assert.deepEqual(options('size'),['0','instagram','custom'])
assert.ok(page.includes('#instagramBox[hidden],#ratioBox[hidden]{display:none!important}'), 'CSS must override the generic div grid rule for inactive ratio selectors')
assert.deepEqual(options('instagramFit'),['566','607.5','1350','1440'])
assert.deepEqual(options('ratio'),['1080','720','810','607.5','1350','1440','1920'])
assert.ok(!mobile.includes('mobileShape'), 'No hidden mobile auto-ratio override')
assert.equal(shape(),'0')
for(const mode of ['0','instagram','custom']) {
  selection['#size'].value=mode
  for(const locked of [false,true]) {
    sync(locked)
    assert.equal(selection['#instagramBox'].hidden,mode!=='instagram')
    assert.equal(selection['#ratioBox'].hidden,mode!=='custom')
    assert.equal(selection['#instagramFit'].disabled,locked||mode!=='instagram')
    assert.equal(selection['#ratio'].disabled,locked||mode!=='custom')
  }
  if(mode!=='0') {
    const id=mode==='instagram'?'instagramFit':'ratio'
    for(const ratio of options(id)) {
      selection['#'+id].value=ratio
      assert.equal(shape({width:6000,height:4000}),ratio)
      assert.equal(shape({width:4000,height:6000}),ratio)
    }
  } else assert.equal(shape(),'0')
}

// Auto adds a border around the whole imported image. Compare label anchors
// in preview and export coordinates, including a non-integral preview scale.
// Exercise the renderer shipped in the offline web editor.
const web = require('node:fs').readFileSync('Frame-Notes.html','utf8')
const renderer = source => source.slice(source.indexOf('function draw('),source.indexOf('function lock('))
const drawSource = renderer(web)
assert.ok(drawSource === renderer(app), 'Rebuild Frame-Notes.html with sh build.sh')
const controls = {
  '#tone': {value:'#f7f3ea',selectedIndex:0},
  '#signature': {value:'Test'},
  '#gpsMode': {value:'place'}
}
function render(img,exporting) {
  let scale=1, photo
  const labels={}, fonts={}
  const g={
    scale(s){scale=s},getTransform(){return {a:scale}},
    save(){},restore(){},setTransform(){},fillRect(){},beginPath(){},rect(){},clip(){},strokeText(){},
    measureText(){return {width:0}},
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
    out:exporting?canvas:null,frameShape:()=>'0',$:id=>controls[id],
    locationPolicy:()=>({showPlace:true})
  })
  draw(img,{data:['Camera','Lens','ISO 200','','','',''],place:'Lake',monthYear:'March 2025'},1,canvas)
  assert.equal(fonts.Lake,'normal 26px "Frame Open Sans", Arial, sans-serif')
  assert.equal(fonts['March 2025'],'normal 24px "Frame Open Sans", Arial, sans-serif')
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
  const preview=render(img,false)
  render(img,true).forEach((n,i)=>assert.ok(Math.abs(n-preview[i])<1e-6))
}


// All approved explicit ratios use the same renderer on web and mobile.
for (const id of ['size','instagramFit','ratio']) assert.deepEqual(options(id,web),options(id))
function fixed(img,ratio) {
  let a=1,tx=0,ty=0,photo
  const g={
    scale(s){a*=s},translate(x,y){tx+=x*a;ty+=y*a},getTransform(){return {a}},
    save(){},restore(){},setTransform(){},fillRect(){},beginPath(){},rect(){},clip(){},strokeText(){},
    measureText(){return {width:0}},fillText(){},
    drawImage(image,x,y,w,h){photo=[tx+x*a,ty+y*a,w*a,h*a]}
  }
  const canvas={getContext:()=>g}
  const draw=vm.runInNewContext(drawSource+';draw',{
    out:canvas,frameShape:()=>ratio,$:id=>controls[id],locationPolicy:()=>({showPlace:true})
  })
  draw(img,{data:['Camera','Lens','ISO 200','','','',''],place:'Lake',monthYear:'March 2025'},2,canvas)
  assert.ok(Math.abs(canvas.width/canvas.height-1080/Number(ratio))<.002,ratio)
  assert.ok(Math.abs(photo[2]/photo[3]-img.width/img.height)<1e-8,ratio+' full image aspect')
  assert.ok(photo[0]>=0&&photo[1]>=0&&photo[0]+photo[2]<=canvas.width+.01&&photo[1]+photo[3]<=canvas.height+.01,ratio+' fits canvas')
}
for(const ratio of new Set([...options('instagramFit'),...options('ratio')]))
  for(const img of [{width:6240,height:4160},{width:4160,height:6240},{width:3000,height:3000}]) fixed(img,ratio)
console.log('PASS: approved shape menu, selector visibility/locking and all fixed ratios with complete photo fit.')
