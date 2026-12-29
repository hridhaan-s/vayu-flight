import {createServer} from 'node:http'
import {readFileSync,statSync} from 'node:fs'
const file=new URL('VAYU.html',import.meta.url)
const host='127.0.0.1',port=8787
const version=()=>Math.round(statSync(file).mtimeMs).toString()
createServer((req,res)=>{
 if(req.headers.host!==host+':'+port||req.method!=='GET'){res.writeHead(403);res.end();return}
 res.setHeader('Cache-Control','no-store')
 if(req.url==='/version'){res.end(version());return}
 if(req.url!=='/'){res.writeHead(404);res.end();return}
 const stamp=version()
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.end(readFileSync(file,'utf8')+`<script>
 document.title='VAYU • Live preview'
 const update=document.createElement('button')
 update.textContent='Update available · Reload'
 update.style.cssText='position:fixed;top:15px;left:50%;transform:translateX(-50%);background:#ff9b4d;color:#0b1d32;z-index:50;font-size:14px'
 update.onclick=()=>location.reload()
 const timer=setInterval(async()=>{
  try{
   if((await (await fetch('/version')).text())==='${stamp}')return
   if(!document.querySelector('main').hidden&&!document.querySelector('dialog').open)location.reload()
   else if(!update.isConnected)document.body.append(update)
  }catch{clearInterval(timer)}
 },2000)
 </script>`)
}).listen(port,host,()=>console.log('VAYU live at http://'+host+':'+port))
