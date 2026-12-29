import * as T from 'three'
const {clamp}=T.MathUtils
export function controls(get,change){
 const el=id=>document.getElementById(id),area=el('flight'),lever=el('lever'),stick=el('cursor'),knob=el('knob')
 let drag=null,yaw=0,tilt=0,distance=1,mouse={x:0,y:0}
 function bind(id,act){el(id).onclick=act}
 bind('flare',()=>change('flare'));bind('burn',()=>change('burn'));bind('brake',()=>change('brake'));bind('center',reset)
 lever.oninput=()=>change('throttle',+lever.value/100)
 lever.onpointerdown=e=>e.stopPropagation()
 area.oncontextmenu=e=>e.preventDefault()
 area.onwheel=e=>{
   if(!get().active)return
   e.preventDefault()
   if(e.shiftKey||e.buttons===2)distance=clamp(distance*Math.exp(Math.sign(e.deltaY)*.10),.62,2.6)
   else change('throttle',clamp(get().throttle-Math.sign(e.deltaY)*.05,0,1))
 }
 function reset(){
   yaw=tilt=0;distance=1;mouse.x=mouse.y=0;drag=null;stick.hidden=true;el('center').hidden=true
 }
 function stop(e){
   if(e&&drag?.id!==e.pointerId)return
   mouse.x=mouse.y=0;drag=null;stick.hidden=true
 }
 area.onpointerdown=e=>{
   if(!get().active||e.target!==area||drag)return
   e.preventDefault()
   let look=e.button===2||e.shiftKey||e.pointerType==='touch'||!!get().free
   if(!look&&e.button!==0)return
   area.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,look,yaw,tilt}
   if(!look){
     stick.hidden=false;stick.style.left=drag.x+'px';stick.style.top=drag.y+'px'
     knob.style.transform='translate(0,0)'
   }
 }
 area.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return
   let dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(drag.look){
     yaw=drag.yaw-dx*5/innerWidth;tilt=clamp(drag.tilt+dy*3.6/innerHeight,-1.4,1.4)
     el('center').hidden=false
   }else{
     let d=Math.max(85,Math.hypot(dx,dy))
     let x=dx/d,y=dy/d
     knob.style.transform='translate('+x*48+'px,'+y*48+'px)'
     mouse.x=Math.abs(x)<.055?0:x;mouse.y=Math.abs(y)<.055?0:-y
   }
 }
 area.onlostpointercapture=area.onpointerup=area.onpointercancel=stop
 function sample(dt){
   const pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard')
   const axis=i=>Math.abs(pad?.axes[i]||0)>.12?pad.axes[i]:0
   if(axis(2)||axis(3)){yaw-=axis(2)*dt*2;tilt=clamp(tilt+axis(3)*dt*1.7,-1.4,1.4);el('center').hidden=false}
   if(pad){
     const power=pad.buttons[7]?.value-pad.buttons[6]?.value
     if(Math.abs(power)>.04)change('throttle',clamp(get().throttle+power*dt*.6,0,1))
   }
   return {x:mouse.x||axis(0),y:mouse.y||axis(1)}
 }
 function show({power,burn,brake,flares}){
   let n=Math.round(power*100)
   if(lever.value!=n)lever.value=n
   el('percent').textContent=n+'%'
   el('powerbar').style.setProperty('--progress',n+'%')
   el('burn').classList.toggle('lit',burn)
   el('brake').classList.toggle('lit',brake)
   el('flare').textContent='FLARE  '+flares
 }
 return {reset,stop,sample,show,get yaw(){return yaw},get tilt(){return tilt},get distance(){return distance}}
}
