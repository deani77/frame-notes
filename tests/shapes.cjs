const assert = require('node:assert/strict')
const source = require('node:fs').readFileSync('src/mobile.html','utf8')
const resolve = require('node:vm').runInNewContext(
  source.slice(source.indexOf('function mobileShape('),source.indexOf('(()=>'))+';mobileShape')
for(const [width,height,expected] of [[6000,4000,'1080'],[6240,4168,'1080'],[4000,3000,'566'],[1920,1080,'566'],[4000,6000,'instagram'],[3000,3000,'instagram']]){
  assert.equal(resolve('instagram',{width,height}),expected)
}
for(const manual of ['0','566','720','feed','810','1080']){
  assert.equal(resolve(manual,{width:6000,height:4000}),manual)
}

// Exercise the actual editor routing as well as the mobile ratio helper.
const app = require('node:fs').readFileSync('src/app.js','utf8')
const selection = {'#size':{value:'instagram'},'#ratio':{value:'720'}}
const context = {$:id=>selection[id]}
const shape = require('node:vm').runInNewContext(
  app.slice(app.indexOf('function frameShape('),app.indexOf('function updateFitHelp('))+';frameShape',context)
const landscape = {width:6000,height:4000}
assert.equal(shape(landscape),'instagram')
context.mobileShape=resolve
assert.equal(shape(landscape),'1080')
selection['#size'].value='custom'
for(const ratio of ['566','607.5','720','810','1350','1440']){
  selection['#ratio'].value=ratio
  assert.equal(shape(landscape),ratio)
}

// Auto adds a border around the whole imported image. Compare label anchors
// in preview and export coordinates, including a non-integral preview scale.
const drawSource = app.slice(app.indexOf('function draw('),app.indexOf('function lock('))
const controls = {
  '#tone': {value:'#f7f3ea',selectedIndex:0},
  '#signature': {value:'Test'},
  '#gpsMode': {value:'place'}
}
function render(img,exporting) {
  let scale=1, photo
  const labels={}
  const g={
    scale(s){scale=s},getTransform(){return {a:scale}},
    save(){},restore(){},setTransform(){},fillRect(){},beginPath(){},rect(){},clip(){},strokeText(){},
    measureText(){return {width:0}},
    drawImage(image,x,y,w,h){
      if(exporting) assert.equal(arguments.length,3)
      photo=exporting?[x,y,image.width,image.height]:[x,y,w,h]
    },
    fillText(text,x,y){labels[text]=[x*scale,y*scale]}
  }
  const canvas={getContext:()=>g}
  const draw=require('node:vm').runInNewContext(drawSource+';draw',{
    out:exporting?canvas:null,frameShape:()=>'0',$:id=>controls[id],
    locationPolicy:()=>({showPlace:true})
  })
  draw(img,{data:['Camera','Lens','ISO 200','','','',''],place:'Lake',monthYear:'March 2025'},1,canvas)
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
