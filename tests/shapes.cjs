const assert=require('node:assert/strict')
const app=require('node:fs').readFileSync('src/app.js','utf8')
const controls={'#size':{value:'0'},'#ratio':{value:'720'},'#instagramFit':{value:'1350'},'#ratioBox':{},'#instagramBox':{}}
const {frameShape,syncSelectors}=require('node:vm').runInNewContext(
 app.slice(app.indexOf('function frameShape('),app.indexOf('function updateFitHelp('))+';({frameShape,syncSelectors})',{$:id=>controls[id]})
for(const mode of ['0','custom','instagram','0']){
 controls['#size'].value=mode
 syncSelectors(false)
 assert.equal(controls['#ratioBox'].hidden,mode!=='custom')
 assert.equal(controls['#instagramBox'].hidden,mode!=='instagram')
 for(const manual of ['1080','1350','1440','1920','720','810','607.5']){
  controls['#ratio'].value=manual
  for(const fit of ['1350','607.5','1080']){
   controls['#instagramFit'].value=fit
   assert.equal(frameShape(),mode==='0'?'0':mode==='custom'?manual:fit)
  }
 }
}
