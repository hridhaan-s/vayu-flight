import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import fs from 'node:fs'
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-swiftshader']})
try{
let page=await browser.newPage({viewport:{width:900,height:560}})
page.on('pageerror',console.error)
let js=fs.readFileSync('main.js','utf8').replace('requestAnimationFrame(frame)\nconst map','void 0\nconst map')+`
window.runTests=()=>{
sound=false
let results=[]
function tick(code,n=1){
 keys={};if(code)keys[code]=1
 for(let i=0;i<n&&state==="air";i++)physics(1/90)
}
for(lesson=0;lesson<5;lesson++){
 mode=1;start()
 for(let i=0;i<2300&&state==="air";i++){
 let k=""
 if(lesson<2){
 let sign=lesson?-1:1
 if(step===0)k=lesson?"ArrowUp":"ArrowDown"
 if(step===1)k="KeyD"
 if(step===3)k=lesson?"ArrowDown":"ArrowUp"
 }else k=lesson===2||step===1?"KeyD":"ArrowDown"
 tick(k)}
 results.push([lessons[lesson],step,state,dialog.querySelector("h2")?.textContent,coach.textContent]);dialog.close()
}
mode=2;start();tick("",600);results.push(["gates",passed,"terrain margin",...gates.children.map(o=>Math.round(o.position.y-Math.max(0,height(o.position.x,o.position.z))))]);flight(.016);render()
mode=0;start();tick("Space",500);results.push(["boost",speed]);tick("ArrowUp",195);tick("",1400);results.push(["crash",state,dialog.querySelector("h2")?.textContent])
dialog.close()
earth={angle:0,base:230,height:()=>230,surface:(x,z)=>Math.abs(x)<28&&z<=0&&z>-4000}
env.earth(earth)
for(let i=0;i<4;i++){
choosePlane(i)
chosen={start:"final"};start();tick("",4600)
results.push([spec.name,"final",grounded,Math.round(speed),Math.round(pos.z),vs.toFixed(2),state,touchdown]);dialog.close()
chosen.start="ground";start();tick("Space",980)
keys={Space:1,ArrowDown:1}
for(let j=0;j<200;j++)physics(1/90)
results.push(["takeoff",!grounded,Math.round(speed),Math.round(agl),state])
chosen.start="over";start();tick("ArrowUp",120);tick("",450)
results.push(["dive",speed,vs,agl])
}
chosen=null;earth=null;env.earth(null);choosePlane(0);start()
pilot={x:.65,y:.28};tick("",135);pilot={x:0,y:0}
if(!(pos.x>1&&pos.y>141&&pos.z<-240&&yaw>.015))throw Error('Steering did not change all three axes')
results.push(['3D steering',pos.toArray().map(Math.round)])
let ends=[]
for(let value of [0,.55,1]){start();changeControl('throttle',value);tick("",900);ends.push(Math.round(speed))}
if(!(ends[0]<ends[1]&&ends[1]<ends[2]))throw Error('Throttle response')
results.push(['Idle, 55%, 100% speed m/s after 10s',ends])
if(results.slice(0,5).some(r=>r[3]!=='Lesson complete')||results.some(r=>r[1]==='final'&&!r[2]||r[0]==='takeoff'&&!r[1]))throw Error('Regression in flight modes')
return results}
`
let bundled=(await build({stdin:{contents:js,resolveDir:process.cwd()},bundle:true,write:false})).outputFiles[0].text
await page.setContent(fs.readFileSync('index.html','utf8').replace('src="game.js"',''))
await page.addScriptTag({content:bundled})
console.log(await page.evaluate(()=>window.runTests()))
}finally{await browser.close()}
