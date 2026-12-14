const assert = require('node:assert/strict')
const source = require('node:fs').readFileSync('src/app.js','utf8')
const resolve = require('node:vm').runInNewContext(
  source.slice(source.indexOf('function resolvedShape('),source.indexOf('function draw('))+';resolvedShape')
for(const [width,height,expected] of [[6000,4000,'1080'],[6240,4168,'1080'],[4000,3000,'566'],[1920,1080,'566'],[4000,6000,'instagram'],[3000,3000,'instagram']]){
  assert.equal(resolve('instagram',{width,height}),expected)
}
for(const manual of ['0','566','720','feed','810','1080']){
  assert.equal(resolve(manual,{width:6000,height:4000}),manual)
}
