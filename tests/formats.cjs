const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const source = fs.readFileSync('src/mobile.html','utf8')
const run = source.slice(source.indexOf('async function run('), source.indexOf('save.onclick='))
const sent = [], closed = []
const env = {
  busy:false, bitmap:null, current:null, gallery:'Gallery', hint:{},
  photos:['bad','good','large','last'].map(name=>({file:{name}})),
  lock(on){env.busy=on},
  async read(){},
  async createImageBitmap({name}){
    if(name==='bad')throw Error('Unsupported')
    return {name,close(){closed.push(name)}}
  },
  async encode({name}){
    if(name==='large')throw Error('Size')
    return {blob:name}
  },
  async send(blob){sent.push(blob)}
}
async function test(){
  const save = vm.runInNewContext(run+';run',env)
  await save('save',true)
  assert.deepEqual(sent,['good','last'])
  assert.deepEqual(closed,['good','large','last'])
  assert.match(env.hint.textContent,/2 saved.*bad, large/)
  env.send=async()=>{throw Error('Permission denied')}
  await save('save',true)
  assert.match(env.hint.textContent,/0 saved.*good.*Permission denied/)
  assert.equal(env.busy,false)
}
test().catch(error=>{console.error(error);process.exitCode=1})

// Mock metadata, never allocate an oversized bitmap. Exercise the picker/drop
// gate and verify rejected entries cannot reach the editor or batch export.
async function testImports(){
  const app=fs.readFileSync('src/app.js','utf8')
  const gate=app.slice(app.indexOf('const importCount='),app.indexOf("$('#add').onclick="))
  const ctx={busy:false,info:{},list:{replaceChildren(){}},all:{},Option:class {},
    lock(on){ctx.busy=on},show(){ctx.info.textContent='Preview'}}
  vm.runInNewContext(gate,ctx)
  const {fitsPhoto,load}=ctx
  assert.ok(fitsPhoto(6240,4160) && fitsPhoto(4160,6240))
  assert.ok(fitsPhoto(8000,4000) && fitsPhoto(8192,100))
  assert.ok(!fitsPhoto(8000,4001) && !fitsPhoto(100,8193) && !fitsPhoto(0,100))
  const checked=[]
  ctx.photoDimensions=async file=>{checked.push(file.name); return file.dimensions}
  const camera={name:'camera.jpg',size:32000000,dimensions:[6240,4160]}
  await load(Array(5).fill(camera))
  assert.match(ctx.info.textContent,/4 photos/)
  assert.equal(checked.length,0)
  await load([{name:'too-big',size:32000001},camera,
    {name:'too-wide',size:500,dimensions:[8193,100]},{...camera,name:'last'}])
  assert.deepEqual(checked,['camera.jpg','too-wide','last'])
  assert.deepEqual(Array.from(ctx.photos,p=>p.file.name),['camera.jpg','last'])
  assert.match(ctx.info.textContent,/too-big.*32 MB.*too-wide.*32 megapixels/)
  const previous=ctx.photos
  await load([{name:'over',size:32000001}])
  assert.equal(ctx.photos,previous)
  assert.equal(ctx.busy,false)
}
testImports().catch(error=>{console.error(error);process.exitCode=1})
