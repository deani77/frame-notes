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
