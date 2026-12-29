import {chromium} from 'playwright-core'
let browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-swiftshader','--no-sandbox']})
let page=await browser.newPage({viewport:{width:1280,height:760}})
page.on('console',m=>console.log(m.text().slice(0,800)));page.on('pageerror',console.error)
await page.goto('file://'+process.cwd()+'/VAYU.html')
const shot=async name=>{await page.waitForTimeout(600);await page.screenshot({path:'/tmp/'+name+'.jpg',quality:90})}
await shot('vayu')
if(process.argv[2])await eval('(async()=>{'+process.argv[2]+'})()')
await browser.close()
