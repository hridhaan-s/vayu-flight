import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-gpu','--use-angle=gl','--ozone-platform=x11','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,1000))})
 page.on('pageerror',console.error)
 await page.goto(pathToFileURL(process.argv[2]||'VAYU.html').href)
 const renderer=await page.evaluate(()=>{let g=document.querySelector('canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
 console.log(renderer)
 await page.evaluate(()=>document.querySelector('#fly').click())
 const shot=async name=>page.screenshot({path:'/tmp/fly-'+name+'.jpg',quality:94})
 async function timing(){
 const result=await page.evaluate(()=>new Promise(resolve=>{
 let start=performance.now(),last=start,frames=[]
 const loop=t=>{
 if(t>last)frames.push(t-last);last=t;
 if(t-start<2800)requestAnimationFrame(loop)
 else resolve([document.querySelector('canvas').width,Math.round(frames.length*1000/(t-start)),Math.round(frames.sort((a,b)=>a-b)[Math.floor(frames.length*.95)])])}
 requestAnimationFrame(loop)
 }))
 console.log('Rendered width, fps, p95 frame (ms)',result)}
 await timing()
 await shot('chase')
 await page.keyboard.press('c')
 await timing()
 await shot('cockpit')
}finally{await browser.close()}
