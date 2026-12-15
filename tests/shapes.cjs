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
