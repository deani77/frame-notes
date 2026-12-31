const menu=document.querySelector('#size')
if(document.querySelector('#instagramBox,#instagramFit'))throw Error('Instagram selector still exists')
const boxes=[document.querySelector('#ratioBox')]
const visible=box=>getComputedStyle(box).display!=='none'&&box.getBoundingClientRect().height>0
const report=[]
for(const [mode,expected] of [['0',[false]],['instagram',[false]],['custom',[true]],['instagram',[false]],['0',[false]]]){
 menu.value=mode;menu.dispatchEvent(new Event('change'))
 let seen=boxes.map(visible);report.push({mode,seen})
 if(seen.some((x,i)=>x!==expected[i]))throw Error('Selector rendered visibility mismatch '+JSON.stringify(report))
}
return JSON.stringify(report)
