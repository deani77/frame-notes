const menu=document.querySelector('#size')
const boxes=['#instagramBox','#ratioBox'].map(id=>document.querySelector(id))
const visible=box=>getComputedStyle(box).display!=='none'&&box.getBoundingClientRect().height>0
const report=[]
for(const [mode,expected] of [['0',[false,false]],['instagram',[true,false]],['custom',[false,true]],['0',[false,false]]]){
 menu.value=mode;menu.dispatchEvent(new Event('change'))
 let seen=boxes.map(visible);report.push({mode,seen})
 if(seen.some((x,i)=>x!==expected[i]))throw Error('Selector rendered visibility mismatch '+JSON.stringify(report))
}
return JSON.stringify(report)
