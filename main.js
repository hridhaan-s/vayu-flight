import {engineSound} from './sound'
import {Aircraft,Rotorcraft,rotorBook} from './src/sim/fdm.js'
import {specs as airframes,rotors} from './src/sim/specs.js'
import {atmosphere} from './src/sim/atmosphere.js'
import {crashFx} from './src/fx/crash.js'
import {ejection} from './src/fx/eject.js'
import {controls as flightInput} from './input'
import {displayFlares} from './effects'
import * as T from 'three'
import {fleet,reflections,hostile,friendly} from './jet'
import {traffic} from './src/sim/traffic.js'
import {chopper} from './src/models/heli.js'
import {rotorSound} from './src/fx/rotor.js'
import {arena} from './src/combat/arena.js'
import {combatFx} from './src/combat/fx.js'
import {gci} from './src/combat/gci.js'
import {jukebox,OWN} from './src/ui/music.js'
import {trouble,FAILURES,ROTARY} from './src/sim/trouble.js'
import {picker,station as posting} from './atlas'
import {world as realm} from './src/world/world.js'
import {afloat} from './src/sim/boat.js'
import {statue} from './src/world/base.js'
import {missions,MISSIONS} from './src/missions/ops.js'
import {RIG,rig,book,bench,tag} from './src/sim/testbed.js'
import {createHud} from './src/ui/hud.js'
import {minimap} from './src/ui/minimap.js'
import {radio,controller} from './src/ui/radio.js'
import {voicePack} from './src/ui/voice.js'
import {panel} from './src/ui/panel.js'
import ports from './src/world/airports.json'
import {airportsNear} from './src/world/terrain.js'
import {PLACES} from './src/world/places.js'
import {scenery,height} from './scenery'
const $=q=>document.querySelector(q),world=$('#world'),hud=$('#hud'),ctx=hud.getContext('2d'),scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.45,42000),renderer=new T.WebGLRenderer({canvas:world,antialias:true}),env=scenery(scene),planes=[...fleet(),chopper()],V=T.Vector3
let {jet,flames,spec,gear,plumes}=planes[0]
const mist=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{amount:{value:0}},
 vertexShader:'varying vec2 u;varying vec3 n;varying vec3 e;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);e=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
 fragmentShader:'uniform float amount;varying vec2 u;varying vec3 n;varying vec3 e;void main(){float body=pow(1.-u.y,1.7)*smoothstep(0.,.12,u.y);float rim=.3+.7*pow(1.-abs(dot(normalize(n),e)),1.4);gl_FragColor=vec4(vec3(1.),body*rim*amount);}'})
for(const p of planes)p.jet.traverse(o=>{if(o.isMesh&&!o.material.transparent&&o.material.blending===T.NormalBlending&&!p.flames.includes(o))o.layers.enable(2)})
for(const p of planes){
 p.cone=new T.Mesh(new T.ConeGeometry(p.spec.span*.5,p.spec.length*.42,28,1,true),mist)
 p.cone.rotation.x=-Math.PI/2;p.cone.position.z=p.spec.length*.06;p.cone.visible=false;p.cone.frustumCulled=false;p.jet.add(p.cone)
}
const skies=[['Clear skies',0],['Few clouds',.5],['Scattered clouds',1],['Broken clouds',1.4]]
let weather=2,airborne=0,landing=null,report=null,reportAt=0,strain=0,redout=0,vapour=0,machWas=0
reflections(scene,false)
scene.add(jet)
let w,h,mode=0,zone=0,day=false,state='home'
let inspect=0,elevation=0,inspectDrag=null
const menu=$('main')
menu.onpointerdown=e=>{
 if(e.target!==menu||e.button!==0)return
 menu.setPointerCapture(e.pointerId)
 inspectDrag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:inspect,tilt:elevation}
}
menu.onpointermove=e=>{
 if(e.pointerId!==inspectDrag?.id)return
 inspect=inspectDrag.yaw+(e.clientX-inspectDrag.x)*6/w
 elevation=clamp(inspectDrag.tilt+(e.clientY-inspectDrag.y)*4/h,-1.18,1.18)
}
menu.onlostpointercapture=()=>inspectDrag=null
menu.ondblclick=e=>{if(e.target===menu)inspect=elevation=0}
let hudMode=0,handX=0,handY=0,handR=0,padX=0,padY=0,padR=0,dim=1
const crisis=trouble()
const tunes=jukebox({audio:()=>audio,enabled:()=>sound,say:t=>{note=t;noteUntil=elapsed+3},changed:()=>{if($('#songline'))$('#songline').textContent=tunes.song}})
const deck=panel($('#flight'),{
 command:c=>{if(state==='air')command(c,1)},
 hold:(c,on)=>{if(c==='Enter'){if(state==='air'||!on)fight.trigger(on);return}if(state==='air'||!on)keys[c]=on?1:0},
 stick:(x,y)=>{padX=x;padY=y},
 rudder:v=>{padR=v},
 throttle:(which,v,burn)=>{if(state==='air')levers(which,v,burn)},
 flaps:n=>{if(state==='air'&&!mode&&sim.spec.flapCl)flaps=n},
 knob:(name,n)=>{if(state==='air')knob(name,n)},
 eject:()=>{if(state==='air')command('Backspace',1)}
})
try{deck.show(localStorage.vayuDeck!=='0');hudMode=+localStorage.vayuHud||0;dim=+localStorage.vayuDim||1;deck.mode(localStorage.vayuPanel||'')}catch{}
function trim(){
 const f=$('#flight')
 f.style.setProperty('--deck',deck.height+'px');f.classList.toggle('decked',deck.shown);$('#deck').hidden=deck.shown||innerWidth<(deck.touch?900:980)
 try{localStorage.vayuDeck=deck.shown?'1':'0';localStorage.vayuHud=hudMode;localStorage.vayuDim=dim;localStorage.vayuPanel=deck.pick}catch{}
 shelf()
}
$('#deck').onclick=()=>{deck.show(true);trim()}
function resize(){
 w=innerWidth;h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2500000/(w*h))));renderer.setSize(w,h)
 hud.width=w;hud.height=h;cam.aspect=w/h;cam.updateProjectionMatrix();deck.layout(w);trim()
}
onresize=()=>{resize();shelf()};resize()
env.configure(zone,day)
function hangar(t){
 const tall=h>w,small=!tall&&h<=480,bay=tall?0:small?Math.min(.46*w,340)+14:Math.min(410,Math.max(300,w*.31))+28,wide=!tall&&w>=1180
 const left=bay+(tall?20:34),right=wide?w-354:w-(tall?20:34),cx=(left+right)/2,cy=tall?h*.2:wide?h*.47:small?h*.36:h*.3,fit=Math.max(160,right-left)
 jet.position.set(0,zone?1180:2980,0);jet.rotation.set(.045,.04*Math.sin(t*.23),.32)
 cam.fov=tall?51:43;cam.setViewOffset(w,h,w/2-cx,h/2-cy,w,h)
 cam.position.set(-22,3.3+Math.sin(t*.42)*.55,-13).multiplyScalar(Math.max(tall?1.28:small?1.5:wide?1.25:1.1,(tall?.832:1.007)*h/fit)*spec.length/21.94*(spec.chase||1)).add(jet.position)
 if(inspect||elevation){
   let radius=cam.position.distanceTo(jet.position)
   cam.position.setFromSphericalCoords(radius,Math.PI/2-.13-elevation,-2.105+inspect).add(jet.position)
 }
 cam.lookAt(jet.position);plumes(0,0,0);if(heli)planes[plane].spin(1,t*32.9,.016,1)
}
let frameTime=.016
function render(){
 const spy=window.vayu?.spy
 if(typeof spy==='function'){spy(cam,state==='home'?jet.position:pos,state==='home'?jet.quaternion:rot,frameTime);cam.updateMatrixWorld()}
 else if(spy){cam.position.set(spy[0],spy[1],spy[2]);cam.up.set(0,1,0);if(spy.length<6){cam.position.applyQuaternion(rot).add(pos);cam.lookAt(pos)}else cam.lookAt(spy[3],spy[4],spy[5]);cam.updateMatrixWorld()}
 const eye=window.vayu?.eye
 if(eye&&fight.bandits[eye[0]]){const b=fight.bandits[eye[0]].sim;cam.position.set(eye[1],eye[2],eye[3]).applyQuaternion(b.quat).add(b.pos);cam.up.set(0,1,0);cam.lookAt(b.pos);cam.updateMatrixWorld()}
 env.update(cam.position)
 if(earth){
 const s=earth.shared,flying=state==='air'||state==='photo'&&!wreckAt&&!seat.active
 s.haze.value.copy(scene.fog.color);s.sun.value.copy(env.sun);s.glow.value.set(night?0x0a1626:day?0x5a5a5a:0xb86a2c)
 earth.tick(cam,flying||state==='crash'?pos:cam.position,state==='air'?speed:0,flying&&(view!==1||state==='photo')&&!spy?cam.position.distanceTo(pos)+spec.length*.8:1.2,state==='photo'?0:frameTime)
 earth.shadow(renderer,cam,flying?{jet,pos,agl,floor:height(pos.x,pos.z)}:null)
 }
 renderer.render(scene,cam)
}
hangar(0);render()
const dialog=$('dialog'),coach=$('#coach'),bases=[['VILH','Leh  ·  Ladakh',0,1],['VOGO','Goa  ·  Konkan coast',1,0],['VIJO','Jodhpur  ·  Thar desert',2,0],['VIAM','Ambala  ·  Haryana',2,0],['VIGR','Gwalior  ·  Madhya Pradesh',2,0],['VISR','Srinagar  ·  Kashmir',0,0],['VETZ','Tezpur  ·  Assam',1,0],['VAPO','Pune  ·  Maharashtra',1,0],['VIDP','New Delhi',2,0]],lessons=['High yo-yo','Low yo-yo','Aileron roll','Inside loop','Immelmann'],coarse=matchMedia('(pointer:coarse)').matches
let base=0,lesson=0,view=0,sound=true,audio,gain,bus,mixTap,wind,updateAudio,keys={},sx=0,sy=0
let pos=jet.position,rot=jet.quaternion
let speed,throttle,pitch,bank,yaw,rollRate,pitchRate,elapsed,boost,gForce,agl,step,progress,startY,originHeading,assist=false,level=false,passed=0
const forward=new V(),up=new V(),right=new V(),follow=new T.Quaternion(),clamp=T.MathUtils.clamp,damp=T.MathUtils.damp,pi=Math.PI,deg=180/pi
let fuel=0,capacity=0,online=true,parking=false,cold=false,windSpeed=0,aviation=false,aoa=0,sideslip=0,gearFraction=0,flapFraction=0

const fireworks=displayFlares(scene)
let flares=12,lastBurst=-10,lockedBurn=false,airbrake=false,pilot={x:0,y:0},followerBank=0
function changeControl(action,value){
 if(state!=='air')return
 if(action==='throttle'){throttle=value;sprung=false;if(heli)hold=null;lockedBurn=false;leverBurn=[false,false];if(value>.03)airbrake=false}
 if(action==='burn'){lockedBurn=!lockedBurn;leverBurn=[false,false];if(lockedBurn)airbrake=false}
 if(action==='brake'){airbrake=!airbrake;if(airbrake){lockedBurn=false;leverBurn=[false,false]}}
 if(action==='flare'&&flares>0&&elapsed-lastBurst>1.08){
   fireworks.launch();lastBurst=elapsed;flares--
   if(sound&&audio){
     let pop=audio.createBufferSource(),filter=audio.createBiquadFilter(),g=audio.createGain(),t=audio.currentTime
     pop.buffer=wind.buffer;filter.frequency.setValueAtTime(1700,t);filter.frequency.exponentialRampToValueAtTime(160,t+.24)
     g.gain.value=1.5;g.gain.exponentialRampToValueAtTime(.001,t+.38)
     pop.connect(filter).connect(g).connect(gain);pop.start();pop.stop(t+.4)
   }
 }
}
const input=flightInput(()=>({active:state==='air'||state==='eject',free:state==='eject',throttle}),changeControl)
let split=[0,0],engOn=[true,true],leverBurn=[false,false],apAlt=0,apHdg=0,altPinAt=-99,hdgPinAt=-99,hdgHold=false,ejectAt=-99
const lever=i=>clamp(throttle+split[i],0,1)
function levers(which,v,burn){
 const n=mode?1:sim.spec.engines
 lockedBurn=false;sprung=false;if(heli)hold=null
 if(which===2||n<2){throttle=v;split=[0,0];leverBurn=[burn,burn];if(v>.03)airbrake=false}
 else{const other=lever(1-which);throttle=(v+other)/2;split[which]=v-throttle;split[1-which]=other-throttle;leverBurn[which]=burn}
}
function power(i){
 if(mode||fuel<=0)return
 const n=sim.spec.engines
 if(i<0){const any=engOn.slice(0,n).some(Boolean);engOn=[!any,!any]}
 else if(i<n)engOn[i]=!engOn[i]
 else return
 online=engOn.slice(0,n).some(Boolean)
 if(n>1&&i>=0){note=(i?'RIGHT':'LEFT')+' ENGINE  ·  '+(engOn[i]?'START':'SHUT DOWN');noteUntil=elapsed+2.5}
}
function knob(name,n){
 if(name==='brt'){dim=clamp(dim+n*.05,.25,1);trim();return}
 if(name==='comm'){tune(comm+n);return}
 if(name==='music'){tunes.set(tunes.station+n);save();return}
 if(mode)return
 if(name==='alt'){const st=aviation?30.48:50;apAlt=clamp((Math.round(apAlt/st)+n)*st,0,20000);altPinAt=elapsed;if(hold!==null)hold=apAlt}
 if(name==='hdg'){apHdg=((Math.round(apHdg)+n)%360+360)%360;hdgPinAt=elapsed}
}
let earth=null,pending=null,chosen=null,grounded=false,gearDown=false,flaps=0,spool=0,stall=false,vs=0,braking=false,night=false,hold=null,touchdown='',groundHeight=0
const boom=crashFx(scene),seat=ejection(scene),boat=afloat({say:(who,text,kind,extra)=>comms.tx(who,text,kind,extra)})
const over=()=>{const b=earth&&earth.ship&&earth.ship.deck(pos.x,pos.z)!==null?earth.ship:null;return Math.hypot(sim.vel.x-(b?b.vx:0),sim.vel.z-(b?b.vz:0))}
let ghost=null,punchOut=null
const where=p=>earth?{dist:Math.hypot(p.x-earth.x,p.z-earth.z),bearing:(Math.atan2(p.x-earth.x,-(p.z-earth.z))*deg+360)%360}:{}
const air={
 ground(x,z){return Math.max(0,height(x,z))},
 surface(x,z){return earth?[0,1,2,0][earth.kind(x,z)]:height(x,z)<0?2:1},
 carry(x,z,v){const b=earth&&earth.ship;if(!b||b.deck(x,z)===null)return false;v.x-=b.vx;v.z-=b.vz;return true},
 wind(v,p,t){
  v.set(windSpeed*(1+.08*Math.sin(t*1.2)+.05*Math.sin(t*3.9)),0,0)
  const b=earth&&earth.ship
  if(b&&p.y<b.height+90){
   b.local(p.x,p.z,wash)
   const a=wash.z-b.length/2,k=a<140?(a-20)/120:(480-a)/340,g=1-(Math.abs(wash.x)-20)/40
   if(k>0&&g>0)v.y=-(burble+.05*windSpeed)*Math.min(1,k)*Math.min(1,g)*Math.min(1,(b.height+90-p.y)/50)
  }
  return v
 }
}
const wash={x:0,z:0}
let burble=1.85
const frames=[...airframes,...rotors],sims=planes.map((p,i)=>p.heli?new Rotorcraft(frames[i],air):new Aircraft(frames[i],air))
let sim=sims[0],ias=0,note='',noteUntil=0,wreckAt=null,crashTime=0
const war=combatFx(scene),blips=[],missilesIn=[],aimPoint=new V()
let perch=0,shipBriefed=false,circuit=false,onSpeed=83,seaTrim=new Map,tutor=true,briefed=false,endless=false,raid=false,tense=0,hull=100,hydr=false,doomAt=0,doomed=false,doomRoll=0,jolt=0,gunNode=null,seek=null,beepAt=0,smokeAt=0
const fight=arena({scene,world:air,specs:airframes,hostile,fx:war,flares:fireworks,unlimited:()=>endless,sound:{gun:gunSound,tone:seekTone,boom:farBoom,far:farGun,launch:whoosh}})
const ctl={pitch:0,roll:0,yaw:0,throttle:0,ab:false,brake:0,airbrake:0,gear:false,flaps:0,parking:false,engine:true,assist:false,autoLevel:false,hold:null,level:false,turn:null}
const velDir=new V(0,0,-1),air0={}
window.vayu={spy:null,get skyway(){return skyway},get atc(){return atc},get bound(){return bound},get zones(){return zones},get tower(){return towerState},set warp(v){warp=v},get voices(){return voices},get mix(){return audio?{audio,...mixTap}:null},get heli(){return heli},get ops(){return ops},get lab(){return lab},get tunes(){return tunes},get crisis(){return crisis},get landing(){return landing},get marks(){return marks},get fight(){return fight},get hull(){return hull},get seat(){return seat},get ghost(){return ghost},get report(){return report},get deck(){return deck},get boat(){return boat},set burble(v){burble=v},set wind(v){windSpeed=v},get talk(){return talking.map(l=>l.who+': '+l.text)},get cue(){return comms.cue&&comms.cue.text},get sim(){return sim},get state(){return state},get mode(){return mode},get earth(){return earth},get cam(){return cam},get scene(){return scene},get draw(){return render},brief(){return {s:state,m:mode,at:(chosen&&chosen.name||'').slice(0,40),alt:Math.round(pos.y),agl:Math.round(agl),kmh:Math.round(speed*3.6),view,gear:+gearDown,gnd:+grounded,msg:(state==='crash'?coach.textContent:touchdown||'').slice(0,70)}}}
function lighting(){
 env.configure(zone,day,night);reflections(scene,night);earth?.show(night);labels()
}
function cycle(){
 if(day){day=false;night=true}else if(night)night=false;else day=true
 lighting()
}
let plane=0,heli=false,lastJet=0,direct=false,rotorAudio=null,sprung=false,washAt=0
const statues=[]
function choosePlane(i){
 plane=i;scene.remove(jet);({jet,flames,spec,gear,plumes}=planes[i]);scene.add(jet);sim=sims[i]
 pos=jet.position;rot=jet.quaternion;gear.visible=false;heli=!!planes[i].heli;if(!heli)lastJet=i;labels();keep()
}
function setup(back){
 modal('Simulator setup','<p>Applies to free flight and world map flights. Academy and time trial keep their assisted controls.</p>',[
 ['Return',back],
 ['Runway start  ·  '+(cold?'Cold & dark':'Engines running'),()=>{cold=!cold;setup(back)}],
 ['Wind from west  ·  '+(windSpeed?windSpeed+' m/s':'Calm'),()=>{windSpeed=(windSpeed+4)%16;setup(back)}],
 ['Auto level on release  ·  '+(assist?'On':'Off'),()=>{assist=!assist;setup(back)}],
 ['Helicopter controls  ·  '+(direct?'Direct':'Fly-by-wire'),()=>{direct=!direct;setup(back)}],
 ['Sound, radio and music',()=>mixer(()=>setup(back))],
 ['Flight units  ·  '+(aviation?'Knots / feet':'km/h / metres'),()=>{aviation=!aviation;setup(back)}],
 ['Ammunition  ·  '+(endless?'Unlimited':'Real load'),()=>{endless=!endless;setup(back)}],
 ['Combat coach  ·  '+(tutor?'On':'Off'),()=>{tutor=!tutor;setup(back)}],
 ['Cockpit panel  ·  '+({'':'Auto',desk:'Desktop',touch:'Tablet'})[deck.pick],()=>{deck.mode(deck.pick===''?'touch':deck.pick==='touch'?'desk':'');trim();setup(back)}]
 ])
}
$('#setup').onclick=()=>setup(()=>{})
const safe=t=>String(t).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))
function mixer(back){
 modal('Sound, radio and music','<p>The music is live from Radio Paradise (radioparadise.com), an ad-free station paid for by its listeners. It needs internet, about 1 MB a minute. Change station here, with the MUSIC dial or with the ; key.</p><p id="songline">'+safe(tunes.song)+'</p>',[
 ['Return',back],
 ['All sound  ·  '+(sound?'On':'Off'),()=>{sound=!sound;labels();if(sound)engine();mixer(back)}],
 ['Radio  ·  '+['Off','All channels','Tower only','Fighter controller only'][comm],()=>{tune(comm+1,1);mixer(back)}],
 ['Music  ·  '+station(),()=>{tunes.set(tunes.station+1,1);if(sound)engine();save();labels();mixer(back)}],
 ['Music volume  ·  '+Math.round(tunes.volume*100)+'%',()=>{tunes.volume=tunes.volume>=.99?.2:tunes.volume+.2;save();mixer(back)}],
 ['My music  ·  '+(tunes.count?tunes.count+' loaded, choose again':'Choose audio files'),()=>{ownMusic(()=>{if(dialog.open)mixer(back)});mixer(back)}],
 ...(tunes.station===OWN&&tunes.count>1?[['Next track  ·  '+tunes.label,()=>{tunes.skip();mixer(back)}]]:[])
 ])
}
function changeGear(){
 if(mode||grounded)return
 if(heli){note='GEAR IS FIXED';noteUntil=elapsed+2;return}
 gearDown=!gearDown;ding(gearDown?330:560)
}
function depart(spot,back=()=>{}){
 engine()
 if(state==='home'&&sortie().key==='carrier'&&!spot.ship)spot={name:'Carrier  ·  Arabian Sea',lat:15.38,lon:73.45,ship:true,start:choice.cstart?'final':'ground',circuit:choice.cstart===2}
 else if(state==='home'&&spot.combat===undefined&&duel())spot={...spot,start:duel().setup===3?'ground':'over',combat:duel()}
 else if(state==='home'&&spot.crisis===undefined&&plight()&&spot.airport){const r=plight(),far=crisis.plan(r.kind,heli);spot={...spot,start:far.ground?'ground':'far',crisis:{...r,plan:far}}}
 else if(state==='home'&&spot.mission===undefined&&tasking()&&spot.airport){const j=tasking();spot={...spot,start:j.start,mission:j.key,far:j.far}}
 else if(state==='home'&&spot.rig===undefined&&trial())spot={...spot,rig:trial()}
 else if(state!=='home'&&chosen&&chosen.rig&&spot.rig===undefined)spot={...spot,rig:chosen.rig}
 if(spot.mission){const j=MISSIONS.find(m=>m.key===spot.mission);if(j&&j.night&&!night){before={day,night,weather};day=false;night=true;if(j.cover!=null)weather=j.cover;lighting()}}
 const newEarth=realm(scene,spot,{anisotropy:Math.min(8,renderer.capabilities.getMaxAnisotropy()),renderer,cover:()=>skies[weather][1],parked:i=>{if(!statues[i]){const m=planes[i],a=m.sweep&&m.sweep();if(a)m.sweep(.28);statues[i]=statue(m);if(a)m.sweep(a)}return statues[i]},type:()=>plane,fleet:()=>planes.length,wind:()=>({x:windSpeed,z:0})})
 pending=newEarth
 function stop(){pending=null;newEarth.dispose();back()}
 modal('Loading '+spot.name.replace(/\s+·.*/,''),'<p>Fetching elevation and satellite imagery…</p>',[['Cancel',stop]])
 newEarth.prepare(spot.start==='ground'?-28:spot.start==='final'?3500:spot.start==='far'?(spot.far||spot.crisis.plan).dist:2600,spot.start==='ground',spot.start==='far'?(spot.far||spot.crisis.plan).side:0).then(()=>{
 if(pending!==newEarth)return
 pending=null;dialog.close();earth?.dispose();earth=newEarth;chosen=spot;mode=0;env.earth(earth);earth.show(night);labels();start()
 },()=>{
 if(pending!==newEarth)return
 pending=null;newEarth.dispose()
 modal('Terrain unavailable','<p>Could not load elevation or imagery. Check your connection, or fly the offline training range.</p>',[['Try another location',trip],['Training range',()=>{earth?.dispose();earth=null;chosen=null;env.earth(null);mode=0;start()}],['Back',back]])
 })
}
function trip(){
 let back=state==='home'?()=>{}:resume
 const live=state==='air'&&!mode&&earth&&!earth.ship&&!ops.live&&!crisis.live?{lat:geo.lat,lon:geo.lon}:null
 if(state==='air'||state==='crash'||state==='eject')screen('paused')
 picker(dialog,chosen,spot=>{if(spot.start==='nav'){back();setBound(spot)}else depart(spot,back)},back,live)
}
let bound=null,fieldAt=0,swapAt=-99,zones=[]
const skyway=traffic({scene,jet:i=>friendly(i),ground:(x,z)=>Math.max(0,height(x,z)),say:(who,text,kind,extra)=>comms.tx(who,text,kind,{ch:'TWR',...extra}),light:()=>night?.12:day?1:.85,feet:()=>aviation})
let gasOn=false
function gas(){
 if(state!=='air'||mode||!skyway.live||!skyway.tanker||$('#fuel').hidden)return
 if(spec.noProbe&&!skyway.job){note='NO REFUELLING PROBE ON THE '+spec.name.toUpperCase();noteUntil=elapsed+4;return}
 if(comm===0||comm===3)tune(1,1)
 if(skyway.job){skyway.cancel();atc.point({ask:'we are done with the tanker.',reply:'roger, the tanker is leaving you.'});ding(880);return}
 const r=skyway.request({pos,vel:sim.vel,hdg:yaw,grounded,fuel:sim.fuel,capacity,k:sim.cas/Math.max(1,sim.tas)})
 if(r){atc.point({ask:'request the tanker.',reply:r});ding(880)}
 else{note='THE TANKER MEETS YOU IN THE AIR  ·  TAKE OFF FIRST';noteUntil=elapsed+4}
}
function skyEvent(e){
 if(e.type==='note'){note=e.text;noteUntil=elapsed+e.secs}
 else if(e.type==='fuel')sim.fuel=Math.min(capacity,sim.fuel+e.add)
 else if(e.type==='tow'){sim.pos.add(e.move);sim.vel.lerp(e.vel,e.k)}
 else if(e.type==='wreck'){if(state==='air')wreck(e.why)}
 else if(e.type==='call')atc.radar(e.text)
 else if(e.type==='spot'){journal.spots=(journal.spots||0)+1;logSave();note='UP CLOSE  ·  '+({liner:'AIRLINER',cargo:'TRANSPORT',tanker:'TANKER',pair:'FIGHTER PAIR'}[e.role]||'TRAFFIC')+'  ·  '+e.call.toUpperCase();noteUntil=elapsed+4}
 else if(e.type==='tanked'){note='TANKS FULL  ·  '+e.kg+' KG TAKEN';noteUntil=elapsed+5;journal.tanks=(journal.tanks||0)+1;if(entry){entry.r='Refuelled in the air';logKeep()}}
}
const mapPt={x:0,z:0},h3=v=>String(Math.round(v)%360||360).padStart(3,'0'),fieldName=row=>(row[3]||row[2]).split(/[,(\/]/)[0].replace(/\b(International|Intl|Domestic|Civil|Airport|Air Force Station|Air Force Base|Air Base|Airbase|Airfield|Aerodrome|Airstrip|Air Station)\b/gi,'').replace(/\s+/g,' ').trim()||row[1]||row[0]
const bearTo=(x,z)=>(Math.atan2(x-pos.x,-(z-pos.z))*deg+360)%360,swing=(a,b)=>((b-a)%360+540)%360-180
function setBound(g){
 if(!earth||mode)return
 earth.land.frame.local(g.lat,g.lon,mapPt)
 const row=g.airport||null,name=row?fieldName(row):String(g.name||'Map pin').split('·').pop().trim()
 bound={name,row,x:mapPt.x,z:mapPt.z,y:row?row[7]:0,tag:name.toUpperCase().slice(0,22)}
 const far=Math.hypot(bound.x-pos.x,bound.z-pos.z)
 if(comm===0||comm===3)tune(1,1)
 atc.point({ask:'request steer for '+name+'.',reply:'steer '+h3(bearTo(bound.x,bound.z))+' for '+name+', '+Math.max(1,Math.round(far/1000))+' km.'})
 note='DESTINATION  ·  '+bound.tag;noteUntil=elapsed+3
}
function handoff(p){
 let best=null
 p.strips.forEach((st,i)=>{for(const end of [0,1]){
  const k=end?-1:1,hx=k*st.ux,hz=k*st.uz,dx=(end?st.bx:st.ax)-pos.x,dz=(end?st.bz:st.az)-pos.z,dl=Math.hypot(dx,dz)||1
  const score=st.len/1000+(st.paved?3:0)+(windSpeed>0?-hx*windSpeed*.5:(dx*hx+dz*hz)/dl*1.2)
  if(!best||score>best.score)best={score,i,end}
 }})
 earth.aim(p,best.i,best.end)
 const dx=pos.x-earth.x,dz=pos.z-earth.z,name=fieldName(p.row)
 atc.move({name,runway:earth.ident,heli,glide:sim.spec.glide,wind:{dir:270,kt:windSpeed*1.944}},{dist:Math.hypot(dx,dz),bearing:(Math.atan2(dx,-dz)*deg+360)%360})
 if(bound&&bound.row===p.row)bound=null
 swapAt=elapsed;marks=null
 note='NOW WITH '+name.toUpperCase()+'  ·  RWY '+earth.ident;noteUntil=elapsed+4
}
function fieldWatch(){
 if(mode||!earth||earth.ship||state!=='air'||!atc.field||crisis.live||ops.live||fight.active&&fight.left)return
 const pads=earth.land.pads
 let pick=null
 if(bound&&bound.row){
  const p=pads.find(q=>q.row===bound.row&&q.ready)
  if(p&&Math.hypot(p.x-pos.x,p.z-pos.z)<40000){if(p.row===earth.port){bound=null;note='BACK WITH '+atc.field.name.toUpperCase();noteUntil=elapsed+3}else pick=p}
 }else if(bound&&Math.hypot(bound.x-pos.x,bound.z-pos.z)<2500){
  atc.radar('you are overhead '+bound.name+'.');note='OVERHEAD  ·  '+bound.tag;noteUntil=elapsed+4;bound=null
 }else if(!bound&&!grounded&&!atc.busy&&elapsed-swapAt>60){
  const here=earth.length?Math.hypot(earth.x-pos.x,earth.z-pos.z):1e9
  if(here>32000){let near=20000;for(const p of pads){if(!p.ready||p.row===earth.port||!p.strips.some(st=>st.paved&&st.len>1400))continue;const d=Math.hypot(p.x-pos.x,p.z-pos.z);if(d<near){near=d;pick=p}}}
 }
 if(pick)handoff(pick)
}
function zoneWatch(){
 if(mode||!earth||boat.live||state!=='air'||!atc.field||crisis.live||ops.live||fight.active&&fight.left)return
 const hdg=(yaw*deg+360)%360
 for(const z of zones){
  const dx=pos.x-z.x,dz=pos.z-z.z,d=Math.hypot(dx,dz),low=agl<3000&&!grounded,inside=d<z.r&&low,to=bearTo(z.x,z.z)
  const side=a=>{const d=swing(hdg,a);return 'turn '+(d>0?'right':'left')+' heading '+h3(a)}
  z.far=d;z.to=to
  if(inside&&z.state<2){
   z.state=2;z.at=elapsed
   journal.busts=(journal.busts||0)+1;if(entry){entry.r='Airspace violation';logKeep()}
   atc.radar('you are inside the '+z.name+' prohibited area. '+side((to+180)%360)[0].toUpperCase()+side((to+180)%360).slice(1)+' and leave now. This is being reported.',{now:true,pitch:1.12,rate:1.12})
  }else if(inside&&elapsed-z.at>26){
   z.at=elapsed;atc.radar('leave the prohibited area immediately! '+side((to+180)%360)[0].toUpperCase()+side((to+180)%360).slice(1)+'!',{panic:true,pitch:1.22,rate:1.2})
  }else if(!inside&&z.state===2&&(d>z.r+400||!low)){
   z.state=3;atc.radar('you are clear of the prohibited area. Do not do that again.')
  }else if(z.state===0&&low&&d<z.r+9000&&(sim.vel.x*-dx+sim.vel.z*-dz)/Math.max(1,d)>30){
   const a=(to+90)%360,b=(to+270)%360
   z.state=1;atc.radar('prohibited area ahead, '+Math.max(1,Math.round((d-z.r)/1000))+' km, '+z.name+'. '+side(Math.abs(swing(hdg,a))<Math.abs(swing(hdg,b))?a:b)[0].toUpperCase()+side(Math.abs(swing(hdg,a))<Math.abs(swing(hdg,b))?a:b).slice(1)+'.',{pitch:1.06})
  }else if(z.state&&z.state!==2&&d>z.r+15000)z.state=0
 }
}
let taxi=null
function taxiTip(tap){
 const d=taxi.den,at=earth.yard.lane(pos.x,pos.z),left=d.hold-at.along,across=Math.abs(earth.across(pos.x,pos.z)),along=earth.along(pos.x,pos.z)
 const straight=forward.x*Math.sin(earth.angle)-forward.z*Math.cos(earth.angle)
 if(!grounded||across<earth.width/2&&along>-60&&Math.abs(straight)>.95){taxi=null;return''}
 if(left<12)taxi.near=true
 const slow=tap?'BRAKE':coarse?'tap BRK':'hold B',go=tap?'A little throttle, the rudder bar steers':coarse?'Slide THR up a little, the stick steers':'Tap W for a little power  ·  Q / E steer'
 if(speed>8.5)return'Too fast for the taxiway  ·  '+(tap?'Hold BRAKE':coarse?'Tap BRK':'Hold B to brake')
 if(left<-4)return'RWY '+earth.ident+' is yours  ·  Turn '+(d.turn||(d.turn=d.fx*Math.cos(earth.angle)+d.fz*Math.sin(earth.angle)>0?'left':'right'))+' and line up on the centre line'
 if(at.off>14)return'Off the taxiway  ·  Steer back to the yellow line'
 return go+'  ·  Follow the yellow line, '+Math.max(10,Math.round(left/10)*10)+' m to RWY '+earth.ident
}
function freeStart(){
 {const want=earth&&chosen&&chosen.rig?fitted(plane,chosen.rig):frames[plane];if(sim.spec!==want){sim.spec=want;sim.build()}}
 const runway=chosen?.start==='ground'&&!!earth,final=!!earth&&chosen.start==='final',p=sim.spec,combat=earth&&chosen.combat||null,risk=earth&&chosen.crisis||null,job=earth&&chosen.mission&&MISSIONS.find(m=>m.key===chosen.mission)||null,far=earth&&chosen.start==='far'?(risk?risk.plan:chosen.far):null
 hull=100;hydr=false;doomAt=0;doomed=false;jolt=0;tense=0
 capacity=p.fuelMax;online=!!risk||!!job||!(runway&&(combat&&combat.cold!=null?combat.cold:cold));parking=!online;engOn=[online,online];split=[0,0];leverBurn=[false,false];hdgHold=false;altPinAt=hdgPinAt=ejectAt=-99
 gearDown=runway||final||heli;flaps=p.flapCl?(final?2:runway?1:0):0;flapFraction=flaps;hold=null;touchdown='';note='';noteUntil=0
 let a=earth?.angle||0,d=runway?-28:final?3500:far?far.dist:earth?2600:0,x=(earth?.x||0)-Math.sin(a)*d+(far?Math.cos(a)*far.side:0),z=(earth?.z||0)+Math.cos(a)*d+(far?Math.sin(a)*far.side:0)
 let y=final?Math.max(earth.base+202,height(x,z)+170):far?Math.max(earth.base+far.over,height(x,z)+(far.clear||500)):earth?Math.max(height(x,z),earth.base)+(combat?4000:chosen.airport?365:900):zone?430:138,v=far?far.speed:earth?(combat?250:216):268
 if(far){let top=-1e9;for(let i=0;i<=24;i++){const f=i/24;top=Math.max(top,height(x+(earth.x-x)*f,z+(earth.z-z)*f)-earth.base-far.over*(1-f))}y+=Math.max(0,top+(far.clear||500)*.56)}
 let hdg=far?Math.atan2(earth.x-x,-(earth.z-z))+far.off:a
 raid=false
 boat.reset()
 if(heli)v=final?45:55
 const den=runway&&chosen.hangar&&earth.yard.den||null
 taxi=den&&!heli?{den,told:false}:null
 if(den){const out=heli?40:3;x=den.x+den.fx*out;z=den.z+den.fz*out;hdg=den.heading;parking=true}
 const sea=earth&&earth.ship||null,loop=!!sea&&final&&!heli&&!!chosen.circuit
 if(sea){
  sea.place(0,0,Math.PI*1.5,10.3)
  const l=sea.lane,q=runway?heli?sea.pad:sea.spot:loop?{x:-2550,z:-300}:{x:l.x-l.dx*2250,z:l.z-l.dz*2250},at=sea.world(q.x,q.z,{})
  x=at.x;z=at.z;hdg=runway?sea.heading:loop?sea.heading+Math.PI:sea.heading-sea.cant+.017
  if(!runway)y=loop?183:sea.height+(2250+l.aim)*Math.tan(l.slope)+(heli?2:3.4)
 }
 circuit=loop
 if(final&&!heli){
  atmosphere(y,air0)
  v=Math.sqrt(2*(p.empty+p.payload+p.fuelStart)*9.80665/(air0.rho*p.area*sim.lift(.175,.2,flaps/2,1)))
 }
 throttle=heli?(runway?0:final?.35:.5):runway?0:final?.34:far?far.throttle:combat?.95:.78
 if(sea&&!heli){atmosphere(60,air0);onSpeed=Math.sqrt(2*(p.empty+p.payload+p.fuelStart)*9.80665/(air0.rho*p.area*sim.lift(.175,.2,1,1)))}
 if(loop){v*=1.05;const at=sea.world(-2*v*v/5.664,-300,{});x=at.x;z=at.z}
 const gam=loop?0:sea&&final&&!heli?-Math.atan((v-(sea.speed+windSpeed)*Math.cos(sea.cant))*Math.tan(sea.lane.slope)/v):-.0548
 const still={...ctl,pitch:0,roll:0,yaw:0,ab:[false,false],brake:0,airbrake:0,gear:true,flaps:flaps/2,parking:false,engine:[true,true],fbw:true,assist,autoLevel:assist,hold:null,level:false,turn:null}
 if(loop){
  const key='c|'+p.name+'|'+windSpeed
  let th=seaTrim.get(key)
  if(th==null){
   let lo=.1,hi=.8
   for(let i=0;i<6;i++){
    th=(lo+hi)/2;still.throttle=[th,th]
    sim.reset({x,z,y,heading:hdg,speed:v,gamma:0,ground:false,gear:true,flaps:flaps/2,throttle:th,engine:true})
    sim.vel.x+=windSpeed
    for(let k=0;k<480;k++)sim.update(1/60,still)
    if(sim.tas>v)hi=th;else lo=th
    sim.events.length=0
   }
   th=(lo+hi)/2;seaTrim.set(key,th)
  }
  throttle=th
 }
 if(sea&&final&&!heli&&!loop){
  const key=p.name+'|'+windSpeed+'|'+assist,l=sea.lane,T=Math.round(1650/(v-(sea.speed+windSpeed)*Math.cos(sea.cant))),tan=Math.tan(l.slope)
  let fix=seaTrim.get(key)
  if(!fix){
   let turn=0
   const c=still
   const run=th=>{
    c.throttle=[th,th]
    sim.reset({x,z,y,heading:hdg+turn,speed:v,gamma:gam,ground:false,gear:true,flaps:flaps/2,throttle:th,engine:true})
    sim.vel.x+=windSpeed
    for(let k=0;k<T*60;k++)sim.update(1/60,c)
    const at=sea.local(sim.pos.x-sea.vx*T,sim.pos.z-sea.vz*T,{}),ax=at.x-l.x,az=at.z-l.z,back=-(ax*l.dx+az*l.dz)
    turn-=(az*l.dx-ax*l.dz)/(2250-back)
    sim.events.length=0
    return sim.pos.y-(sea.height+(back+l.aim)*tan+3.4)
   }
   let lo=.1,hi=.6,el=run(lo),eh=run(hi),th=.3
   for(let i=0;i<3;i++){
    th=el<0&&eh>0?clamp(lo-el*(hi-lo)/(eh-el),lo+.02*(hi-lo),hi-.02*(hi-lo)):(lo+hi)/2
    const e=run(th)
    if(e>0){hi=th;eh=e}else{lo=th;el=e}
   }
   fix={throttle:el<0&&eh>0?lo-el*(hi-lo)/(eh-el):th,turn}
   seaTrim.set(key,fix)
  }
  throttle=fix.throttle;hdg+=fix.turn
 }
 sim.reset({x,z,y,heading:hdg,speed:v,gamma:final?sea?gam:-.05236:0,ground:runway,gear:gearDown,flaps:flaps/2,throttle,engine:online})
 if(sea&&final&&!heli)sim.vel.x+=windSpeed
 if(sea&&runway){sim.vel.set(sea.vx,0,sea.vz);sim.chock=!heli;if(heli){sim.drift=sea;sim.fx=sea.vx;sim.fz=sea.vz}}
 ctl.pitch=ctl.roll=ctl.yaw=0
 sync();follow.copy(rot);mapX=Infinity
 if(combat)fight.begin({sim,spec:p,count:combat.count,skill:combat.skill,setup:combat.setup,heading:a,floor:earth.base-60,goal:{x:earth.x,z:earth.z},bearing:a+(Math.random()-.5)*2.2,far:combat.setup===3?40000:0,alt:combat.setup===3?earth.base+5200:0})
 else fight.range({sim,spec:p})
 if(risk)crisis.begin({kind:risk.kind,sim});else crisis.reset()
 if(job){if(job.fuel)sim.fuel=Math.min(job.fuel,p.fuelMax);ops.begin(job.key,{sim,spec:p,earth,hdg,capacity,name:chosen.call||'Base',side:earth.yard.stats.find(q=>q.code===chosen.airport?.[0])?.side||1})}else ops.reset()
 if(earth&&chosen.rig)lab.begin({name:p.name,tag:tag(chosen.rig),spec:p,field:earth.base,custom:p.custom});else lab.stop()
 $('#credits').textContent=earth?'Powered by Esri · Imagery © Esri, Maxar, Earthstar Geographics & contributors  ·  Elevation © Mapzen  ·  Map data © OpenStreetMap, OpenFreeMap  ·  OurAirports':''
}
function sync(){
 pos.copy(sim.pos);rot.copy(sim.quat)
 forward.set(0,0,-1).applyQuaternion(rot);up.set(0,1,0).applyQuaternion(rot);right.set(1,0,0).applyQuaternion(rot)
 bank=Math.atan2(right.y,up.y);pitch=Math.asin(clamp(forward.y,-1,1));yaw=Math.atan2(forward.x,-forward.z)
 speed=sim.wow&&earth&&earth.ship?Math.hypot(sim.vel.x-earth.ship.vx,sim.vel.z-earth.ship.vz):sim.tas;ias=sim.cas;gForce=sim.nz;aoa=sim.alpha;sideslip=sim.beta;vs=sim.vel.y;agl=sim.agl
 grounded=sim.wow;stall=sim.stall;fuel=sim.fuel;gearFraction=sim.gearPos;flapFraction=sim.flap*2
 spool=clamp((sim.rpm-.62)/.38,0,1)+sim.ab*.45
 if(sim.vel.lengthSq()>400)velDir.copy(sim.vel).normalize();else velDir.copy(forward)
}
function dynamics(dt,a,p,r){
 if(doomed){a=doomRoll;p=doomAt?-.2:-.55;r=0}else if(hydr){a*=.5;p*=.62}
 if(p||a||r){if(!heli)hold=null;level=false;hdgHold=false}
 const ease=(v,t)=>v+clamp(t-v,-dt*7,dt*7)*(Math.abs(t)>Math.abs(v)?.55:1)
 ctl.pitch=ease(ctl.pitch,p);ctl.roll=ease(ctl.roll,a);ctl.yaw=ease(ctl.yaw,r)
 const brake=key('KeyB')||airbrake?1:0
 ctl.throttle=[boost?1:lever(0),boost?1:lever(1)];ctl.ab=[boost||leverBurn[0],boost||leverBurn[1]];ctl.brake=brake;ctl.airbrake=brake;ctl.gear=gearDown;ctl.flaps=flaps/2
 ctl.parking=parking;ctl.engine=engOn;ctl.fbw=!direct;ctl.assist=ctl.autoLevel=assist;ctl.hold=hold;ctl.level=level
 ctl.turn=hdgHold?-clamp((((apHdg-yaw*deg)%360+540)%360-180)*.08,-.7,.7):null
 const bot=window.vayu.auto&&fight.active&&!fight.free&&!doomed&&fight.auto(window.vayu.auto,dt)
 if(earth&&earth.ship){earth.ship.advance(dt);if(heli)sim.drift=boat.live&&boat.range<320&&pos.y<earth.ship.height+90?earth.ship:null}
 if(bot){if(bot.flare)changeControl('flare');sim.update(dt,bot.c)}else sim.update(dt,ctl)
 sync()
 battle(dt,true)
 if(ops.live&&state==='air')for(const e of ops.step(dt,{pos,vel:sim.vel,fwd:forward,right,up,agl,grounded,fuel,tap:coarse}))tasked(e)
 if(skyway.live&&state==='air'){skyway.update(dt,{pos,vel:sim.vel,hdg:yaw,fwd:forward,right,up,grounded,busy:atc.busy,fuel:sim.fuel,capacity,length:sim.spec.length,tip:spec.probe,k:sim.cas/Math.max(1,sim.tas)});for(const e of skyway.drain())skyEvent(e);if(gasOn!==!!skyway.job){gasOn=!gasOn;$('#fuel').classList.toggle('lit',gasOn)}}
 if(lab.live&&state==='air'){lab.step(dt,{x:pos.x,z:pos.z,y:pos.y,tas:sim.tas,ias:sim.cas,mach:sim.mach,g:sim.nz,aoa:sim.alpha,yaw,vs:sim.vel.y,agl:sim.agl,grounded:sim.wow,throttle});while(lab.events.length)tested(lab.events.shift())}
 if(crisis.active&&state==='air')for(const e of crisis.step(dt,{grounded,agl,airborne,over:earth?pos.y-earth.base:agl,dist:earth?Math.hypot(pos.x-earth.x,pos.z-earth.z):0,engOn,gear:gearDown,fuel,speed}))mishap(e)
 if(boat.live&&state==='air')for(const e of boat.step(dt,{pos,vel:sim.vel,grounded,gear:gearDown&&gearFraction>.9,fuel,ride:sim.ride}))shipped(e)
 if(doomAt&&elapsed>doomAt&&state==='air'){doomAt=0;jolt=1.6;war.blast(pos,sim.vel,1.5);burst(700,50,4,2.2);doomRoll=Math.sign(doomRoll)}
 if(fuel<=0){online=false;engOn=[false,false]}
 for(const e of sim.events)happen(e)
 sim.events.length=0
 if(state==='air'&&env.hit(pos))wreck('Bridge strike')
 if(state==='air'&&earth&&!grounded&&agl<450&&(earth.hit(pos.x,pos.y,pos.z)||earth.hit(pos.x+forward.x*9,pos.y+forward.y*9,pos.z+forward.z*9)))wreck('Hit a building')
 if(state==='air'&&earth&&earth.ship){const what=earth.ship.hit(pos.x,pos.y,pos.z)||earth.ship.hit(pos.x+forward.x*8,pos.y+forward.y*8,pos.z+forward.z*8);if(what)wreck('Hit '+what)}
 if(state==='air'&&earth&&agl<70){const what=earth.strike(pos.x,pos.y,pos.z)||earth.strike(pos.x+forward.x*8,pos.y+forward.y*8,pos.z+forward.z*8);if(what)wreck('Hit '+what)}
}
function afloatMark(){const b=earth.ship,a=b.world(0,131,{}),c=b.world(0,-131,{});return {code:'MOTHER',home:true,x:b.x-pos.x,z:b.z-pos.z,strips:[[a.x-pos.x,a.z-pos.z,c.x-pos.x,c.z-pos.z]]}}
function shipped(e){
 if(e.type==='note'){if(e.text.startsWith('BOLTER')&&entry){journal.bolters++;entry.r='Bolter';logKeep()}note=e.text;noteUntil=elapsed+e.secs;ding(e.text.startsWith('CHOCKS')?880:300)}
 else if(e.type==='trap'){jolt=1.3;squeal()}
 else if(e.type==='card'){report=boat.report();reportAt=elapsed;ding(880)}
}
function decktip(tap){
 const k=boat.stage
 if(k==='spot')return online&&sim.rpm>=.6?(tap?'Push both throttles all the way up into A/B':coarse?'Slide THR to the top, tap AB':'Hold Space for full afterburner')+'  ·  The chocks drop at full power':null
 if(k==='run')return grounded?'Let the ramp throw you  ·  Hold the nose 10 to 15° up  ·  Do not haul back':null
 if(k==='hook'||k==='wire')return 'WIRE  ·  HOLD ON'
 if(k==='stop')return 'Trapped  ·  Throttle to idle'+(coarse?'':'  ·  R  fly again  ·  Esc  menu')
 if(k!=='air'||grounded)return null
 if(note&&elapsed<noteUntil)return note
 const b=boat.lens
 if(b&&(b.lined||b.off))return b.off?'WAVE OFF  ·  FULL POWER  ·  GO AROUND':!gearDown?'GEAR DOWN  ·  '+(coarse?'tap GEAR':'G'):(b.ball<-.55?'LOW  ·  ADD POWER':b.ball>.55?'HIGH  ·  EASE THE POWER':Math.abs(b.line)>.9?(b.line>0?'COME LEFT':'COME RIGHT'):'ON THE BALL')+'  ·  No flare  ·  Full power the moment you touch'
 if(boat.range<9000&&!heli){
  const at=earth.ship.local(pos.x,pos.z,wash),rel=Math.cos(yaw-earth.ship.heading),low=aviation?'350 ft':'110 m',top=aviation?'600 ft':'180 m',pace=aviation?Math.round(onSpeed*1.944/5)*5+' kt':Math.round(onSpeed*3.6/10)*10+' km/h'
  if(rel<-.6&&at.x<-500)return at.z<650?'DOWNWIND  ·  '+top+'  ·  '+pace+'  ·  Gear down, flaps full  ·  The ship slides down your left side':'TURN LEFT NOW  ·  30° of bank  ·  Ease down to '+low
  if(rel>=-.6&&(rel<.9||b)&&at.z>300&&at.x<400)return 'Keep the turn coming  ·  Roll out behind the ship at '+low
  if(rel>.5&&at.z<-150&&airborne>12)return (speed>onSpeed*1.3?'Throttle back  ·  ':'')+'Turn left, back down the port side  ·  Level at '+top
 }
 if(boat.range<1500)return ''
 if(airborne>20)return 'Mother  ·  '+(boat.range/1000).toFixed(1)+' km  ·  Come back from astern  ·  Gear down, flaps full, about '+(aviation?'500 ft':'150 m')
 return null
}
function happen(e){
 if(e.type==='crash')wreck(doomed?(crisis.live?'Lost to the fire':'Shot down'):e.kind==='water'?'Hit the water':e.part==='rotor'?'Rotor strike':e.part==='ramp'?'Ramp strike':e.part==='gear'?'Came down too hard':earth&&earth.ship&&earth.ship.deck(pos.x,pos.z)!==null?'Hit the ship':'Hit the ground',e.kind==='water')
 else if(e.type==='touchdown'){
  let k=e.sink;note='';touchdown=(e.belly?'On the belly':'Touchdown')+'  ·  '+k.toFixed(1)+' m/s  ·  '+(k<1?'Butter':k<2.2?'Smooth':k<4?'Firm':'Hard');noteUntil=elapsed+10
  const caught=boat.live&&!heli?boat.touch(e,{pos,vel:sim.vel,gear:gearDown}):null
  if(caught)for(const x of caught)shipped(x)
  if(landing)landing.hops++
  else if(earth&&!mode&&airborne>4&&!(boat.live&&!heli))landing={sink:k,kmh:(heli?over():speed)*3.6,r:earth.runway(pos.x,pos.z,sim.vel.x,sim.vel.z),x:pos.x,z:pos.z,hops:0,roll:0,belly:!!e.belly}
  airborne=0
 }
 else if(e.type==='wheel'){if(e.speed>18){boom.puff(e.x,e.y,e.z,e.kind===1);squeal()}}
 else if(e.type==='gear'){note='GEAR COLLAPSED';noteUntil=elapsed+8;ding(170)}
 else if(e.type==='scrape'){note=e.part==='tail'?'TAIL STRIKE':'AIRFRAME ON THE GROUND';noteUntil=elapsed+5}
 else if(e.type==='sparks')boom.sparks(e.x,e.y,e.z)
}
function debrief(){
 const l=landing,r=l.r,rows=[],q=v=>v>.75?0:v>.4?1:2,soft=clamp(1-(l.sink-1)/3.5,0,1)
 if(heli){
  const drift=clamp(1-(l.kmh-5)/45,0,1),on=!!(r&&r.on),score=Math.min(sim.damaged?30:100,Math.round(62*soft+38*drift))
  return {title:'LANDING  ·  '+spec.name.toUpperCase(),score,grade:sim.damaged?'Airframe damaged':score>=90?'Feather touch':score>=75?'Good landing':score>=55?'Firm, but down':'Needs work',rows:[['Sink rate',l.sink.toFixed(1)+' m/s  ·  '+Math.round(l.sink*196.85)+' fpm',q(soft)],[earth&&earth.ship&&earth.ship.deck(pos.x,pos.z)!==null?'Speed over the deck':'Speed over the ground',Math.round(l.kmh)+' km/h',q(drift)],['Where',on?'Runway '+r.ident:earth&&earth.ship&&earth.ship.deck(pos.x,pos.z)!==null?'Flight deck':air.surface(pos.x,pos.z)===1?'Open ground':'Hard standing',0]],stayed:true}
 }
 rows.push(['Sink rate',l.sink.toFixed(1)+' m/s  ·  '+Math.round(l.sink*196.85)+' fpm',q(soft)],['Touchdown speed',Math.round(l.kmh)+' km/h',0])
 let score=null,title='FIELD LANDING',grade=sim.damaged?'Airframe damaged':l.sink<2.2?'Down in one piece':'Rough arrival'
 if(r){
  const centre=clamp(1-(Math.abs(r.across)-1.5)/Math.max(4,r.half-1.5),0,1),aim=Math.min(450,r.length*.14)
  const spot=r.past<0?0:clamp(1-Math.max(0,Math.abs(r.past-aim)-150)/Math.max(300,r.length*.3),0,1),end=earth.runway(pos.x,pos.z,sim.vel.x,sim.vel.z),stayed=end&&end.on?1:0
  rows.push(['Centreline',Math.abs(r.across).toFixed(1)+' m off',q(centre)],['Touchdown point',r.past<0?Math.round(-r.past)+' m short':Math.round(r.past)+' m past threshold',q(spot)],['Roll-out',Math.round(l.roll)+' m'+(stayed?'':'  ·  left the runway'),stayed?0:2])
  if(l.hops)rows.push(['Bounces',String(l.hops),1])
  if(l.belly)rows.push(['Landing gear','Up',crisis.belly?1:2])
  score=Math.max(0,Math.round(40*soft+25*centre+25*spot+10*stayed-Math.min(10,l.hops*5)))
  if(sim.damaged)score=Math.min(score,30)
  title='LANDING  ·  RWY '+r.ident+'  ·  '+r.code
  grade=l.belly?'Belly landing':sim.damaged?'Airframe damaged':score>=90?'Textbook':score>=75?'Good landing':score>=55?'Acceptable':'Needs work'
 }
 return {title,score,grade,rows,stayed:!!(r&&earth.runway(pos.x,pos.z,sim.vel.x,sim.vel.z)?.on)}
}
function rescue(){
 const d=landing?debrief():{rows:[],score:null,stayed:false},t=Math.round(crisis.since),l=landing,on=!!(l&&l.r),belly=!!(l&&l.belly)
 const rows=[['Failure to full stop',Math.floor(t/60)+':'+String(t%60).padStart(2,'0'),0]],dry=crisis.kind==='leak'||crisis.kind==='damage'
 if(crisis.kind==='fire')rows.push(['Burning engine shut down',crisis.shut<0?'Never':Math.round(crisis.shut)+' s after it lit',crisis.shut<0?2:crisis.shut<20?0:1])
 if(heli){
  const soft=l?clamp(1-(l.sink-1)/3.5,0,1):0,paved=on||air.surface(pos.x,pos.z)!==1,dead=sim.eng.every(e=>e.out||!e.run),score=l?Math.min(sim.damaged?30:100,Math.round(72*soft+28*(on?1:paved?.8:.5))):null
  if(l)rows.push(['Sink rate',l.sink.toFixed(1)+' m/s  ·  '+Math.round(l.sink*196.85)+' fpm',soft>.75?0:soft>.4?1:2],['Touchdown speed',Math.round(l.kmh)+' km/h'+(l.kmh>30?'  ·  running landing':''),0],['Where',on?'Runway '+l.r.ident:paved?'Hard standing':'Open ground',0])
  if(sim.fail.tail)rows.push(['Tail rotor','Gone',0])
  if(dry)rows.push(['Fuel left',fuel<=0?'None':Math.round(fuel)+' kg',fuel<=0?1:0])
  rows.push(['Aircraft',sim.damaged?'Damaged':'In one piece',sim.damaged?1:0])
  return {title:'EMERGENCY  ·  '+crisis.title,score,keep:60,done:true,grade:sim.damaged?'Bent, but you walked away':paved?(score>=75?'Saved the aircraft':'Down safe'):dead?'Autorotation, walked away':'Down in one piece, off the field',rows,belly:false,bent:sim.damaged,off:!paved}
 }
 rows.push(...d.rows.filter(r=>r[0]!=='Landing gear'&&r[0]!=='Touchdown speed'))
 if(dry)rows.push(['Fuel left',fuel<=0?'None':Math.round(fuel)+' kg',fuel<=0?1:0])
 rows.push(['Aircraft',belly?'On its belly':sim.damaged?'Damaged':'In one piece',belly||sim.damaged?1:0])
 const grade=belly?(on&&d.stayed?'Belly landing, on the runway':'Belly landing, walked away'):sim.damaged?'Bent, but you walked away':on?(d.stayed?(d.score>=75?'Saved the jet':'Down safe'):'Down, off the end'):'Down in one piece, off the field'
 return {title:'EMERGENCY  ·  '+crisis.title,score:on&&!belly?d.score:null,keep:60,done:true,grade,rows,belly,bent:sim.damaged,off:!on||!d.stayed}
}
function burst(cut,end,level,time,curve='lowpass'){
 if(!sound||!audio)return
 let b=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain(),t=audio.currentTime
 b.buffer=wind.buffer;f.type=curve;f.frequency.setValueAtTime(cut,t);f.frequency.exponentialRampToValueAtTime(end,t+time*.6)
 g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.001,t+time)
 b.connect(f).connect(g).connect(bus);b.start(t,Math.random()*2);b.stop(t+time+.05)
}
const squeal=()=>burst(2600,1500,.5,.22,'bandpass')
function gunSound(on,rate){
 if(gunNode){const n=gunNode;gunNode=null;n.out.gain.setTargetAtTime(0,audio.currentTime,.015);setTimeout(()=>{try{n.src.stop();n.lfo.stop();n.saw.stop()}catch{}},140)}
 if(!on||!sound||!audio)return
 const t=audio.currentTime,src=audio.createBufferSource(),band=audio.createBiquadFilter(),chop=audio.createGain(),lfo=audio.createOscillator(),depth=audio.createGain(),saw=audio.createOscillator(),low=audio.createBiquadFilter(),body=audio.createGain(),out=audio.createGain()
 src.buffer=wind.buffer;src.loop=true;band.type='bandpass';band.frequency.value=900;band.Q.value=.55
 lfo.type='square';lfo.frequency.value=rate;depth.gain.value=.5;chop.gain.value=.5;lfo.connect(depth).connect(chop.gain)
 saw.type='sawtooth';saw.frequency.value=rate;low.type='lowpass';low.frequency.value=480;body.gain.value=.55
 src.connect(band).connect(chop).connect(out);saw.connect(low).connect(body).connect(out);out.gain.value=.0001;out.gain.setTargetAtTime(.55,t,.008);out.connect(bus)
 src.start(t,Math.random()*2);lfo.start();saw.start();gunNode={src,lfo,saw,out}
}
function seekTone(level){
 if(!audio)return
 if(!seek){const o=audio.createOscillator(),g=audio.createGain(),l=audio.createOscillator(),d=audio.createGain();g.gain.value=0;d.gain.value=0;l.frequency.value=13;l.connect(d).connect(g.gain);o.connect(g).connect(bus);o.start();l.start();seek={o,g,d}}
 const t=audio.currentTime,on=sound&&level
 seek.o.type=level===2?'square':'sawtooth';seek.o.frequency.setTargetAtTime(level===2?1180:210,t,.02)
 seek.d.gain.setTargetAtTime(on&&level===1?.011:0,t,.03);seek.g.gain.setTargetAtTime(on?(level===2?.014:.013):0,t,.03)
}
const later=(dist,fn)=>setTimeout(fn,Math.min(9000,dist/.34))
function farBoom(dist,size){if(dist<14000)later(dist,()=>burst(520,40,clamp(5*size/(1+dist/450),.05,5),2.6))}
function farGun(dist){if(dist<2600)later(dist,()=>{for(let i=0;i<6;i++)setTimeout(()=>burst(1300,500,clamp(1.4/(1+dist/300),.05,1.4),.07,'bandpass'),i*42)})}
function whoosh(){burst(3400,420,2.6,1.5,'bandpass');burst(260,70,2.2,.9)}
function lose(){
 doomed=true;doomAt=elapsed+7+Math.random()*4;doomRoll=(Math.random()<.5?-1:1)*(.5+Math.random()*.4);hydr=true
 for(const g of sim.eng){g.out=true;g.fire=true}
 note=heli?'AIRCRAFT LOST':'AIRCRAFT LOST  ·  EJECT  ·  EJECT';noteUntil=elapsed+12
}
function mishap(e){
 const tap=deck.shown&&deck.touch,side=i=>i?'RIGHT':'LEFT',tell=(t,s=8)=>{note=t;noteUntil=elapsed+s},betty=(k,t,l=3)=>comms.call(k,t,{gap:3,level:l,show:''})
 if(e.type==='bang'){jolt=Math.max(jolt,e.size);burst(170,45,3.6*e.size,.3);burst(2400,900,1.2*e.size,.08,'bandpass')}
 else if(e.type==='fire'){ding(1240);betty('efire','Engine fire. Engine fire.')}
 else if(e.type==='bird'){tell(e.twin?'BIRD STRIKE  ·  '+side(e.engine)+' ENGINE GONE  ·  LAND':'BIRD STRIKE  ·  ENGINE DAMAGED  ·  HALF THRUST  ·  LAND');betty('ebird','Engine failure.')}
 else if(e.type==='flameout'){tell(e.rotary?'BOTH ENGINES OUT  ·  AUTOROTATE  ·  STEER FOR FLAT GROUND':e.twin?'DOUBLE FLAMEOUT  ·  NO RELIGHT':'FLAMEOUT  ·  NO RELIGHT');betty('eout','Engine failure. Engine failure.')}
 else if(e.type==='hyd'){hydr=true;tell(e.spread?'HYDRAULICS GONE  ·  HEAVY CONTROLS  ·  NO FLAPS':'HYDRAULIC FAILURE  ·  HEAVY CONTROLS  ·  NO FLAPS  ·  NO AIRBRAKE',9);betty('ehyd','Hydraulic pressure.');ding(1240)}
 else if(e.type==='leak'){tell('FUEL LEAK  ·  '+Math.round(e.fuel)+' KG AND FALLING  ·  LAND NOW',9);betty('eleak0','Fuel leak. Bingo fuel.');ding(1240)}
 else if(e.type==='damage'){hull=e.hull;tell(e.twin?side(e.engine)+' ENGINE OUT  ·  LEAKING FUEL  ·  GET IT HOME':'ENGINE DAMAGED  ·  LEAKING FUEL  ·  GET IT HOME',9)}
 else if(e.type==='tail'){tell((e.spread?'TAIL ROTOR HIT':'TAIL ROTOR FAILURE')+'  ·  NO YAW CONTROL  ·  KEEP YOUR SPEED UP',9);betty('etail','Tail rotor. Tail rotor.');ding(1240);if(e.spread)atc.report('tail rotor is gone as well. I need a running landing.',{rate:1.1})}
 else if(e.type==='jam'){tell(e.all?'GEAR UNSAFE  ·  NOTHING CAME DOWN  ·  '+(tap?'CYCLE THE LEVER':'PRESS G TWICE TO RECYCLE'):'GEAR UNSAFE  ·  '+(e.leg===1?'LEFT':'RIGHT')+' MAIN IS STUCK UP',9);betty('egear','Gear unsafe.');ding(1240)}
 else if(e.type==='recycled'){atc.belly();atc.say(e.all?'Tower. No change, nothing is down. Plan a belly landing on RWY '+earth.ident+'. Slow and flat. Crash crew is ready for you.':'Tower. No change, your '+(e.leg===1?'left':'right')+' main is still up. Land on the '+(e.leg===1?'right':'left')+' side and hold that wing up as long as you can.');tell(e.all?'BELLY LANDING  ·  THE GEAR STAYS UP':'LAND ON TWO LEGS  ·  HOLD THE '+(e.leg===1?'LEFT':'RIGHT')+' WING UP',8)}
 else if(e.type==='shutdown'){tell(e.last?heli?'BOTH ENGINES SHUT DOWN  ·  AUTOROTATE':'ENGINE SHUT DOWN  ·  YOU ARE A GLIDER NOW':(e.twin?side(e.engine)+' ':'')+'ENGINE SHUT DOWN  ·  FIRE BOTTLE FIRED',5);atc.report(e.last?heli?'both engines are shut down, autorotating.':'engine is shut down, gliding in.':'engine shut down, on one engine, returning.')}
 else if(e.type==='spread'){tell('THE FIRE HAS SPREAD  ·  '+side(e.engine)+' ENGINE BURNING',8);betty('efire2','Engine fire. Engine fire.')}
 else if(e.type==='wrong')tell('WRONG ENGINE  ·  THE '+side(e.engine)+' ONE IS BURNING',7)
 else if(e.type==='norelight')tell('NO RELIGHT  ·  THE ENGINE IS GONE',4)
 else if(e.type==='dry')atc.report(heli?'out of fuel, autorotating.':'out of fuel, gliding.',{rate:1.1})
 else if(e.type==='lost'){lose();atc.say(heli?'you are burning! Put it down! Put it down now!':'you are burning! Eject! Eject! Eject!',{panic:true,now:true,pitch:1.32,rate:1.3})}
 else if(e.type==='voice')comms.call(e.key,e.text,{gap:5,level:e.level,show:''})
 else if(e.type==='mayday'){earth?.crew(1);atc.mayday(e,{...where(pos),over:earth?pos.y-earth.base:agl})}
}
function struck(e){
 if(doomed||state!=='air')return
 hull-=e.dmg*(e.kind==='gun'?.5:.62)
 jolt=1;burst(170,45,3.6,.3);burst(2400,900,1.2,.08,'bandpass')
 const n=sim.eng.length
 if(hull<=0){
  lose();sentinel.event({type:'doom'});return
 }
 if(e.kind==='ir'||hull<58){
  const i=Math.random()*n|0,g=sim.eng[i]
  if(n>1){if(!sim.eng.some(x=>x.out)){g.out=true;g.fire=true;note=(i?'RIGHT':'LEFT')+' ENGINE FIRE  ·  FLY ON THE OTHER ONE';noteUntil=elapsed+7}}
  else if(hull<30&&!g.out){g.out=true;g.fire=true;note='ENGINE FAILURE';noteUntil=elapsed+7}
  else if(g.limit>.6){g.limit=.58;note='ENGINE DAMAGED  ·  THRUST LIMITED';noteUntil=elapsed+7}
 }
 if(hull<78&&!sim.leak){sim.leak=1.5+Math.random()*2.5;if(elapsed>noteUntil){note='FUEL LEAK';noteUntil=elapsed+5}}
 if(hull<42&&!hydr){hydr=true;if(elapsed>noteUntil){note='HYDRAULIC PRESSURE LOW  ·  CONTROLS HEAVY';noteUntil=elapsed+6}}
}
function tally(){
 const s=fight.stats,k=chosen.combat,acc=s.fired?Math.round(100*s.hits/s.fired):0,t=Math.round(s.time)
 const drone=!k.skill,rows=[[drone?'Drones down':'Bandits down',s.kills+' of '+k.count,0],['Opposition',['Practice drone','Rookie','Veteran','Ace'][k.skill],0],['Time',Math.floor(t/60)+':'+String(t%60).padStart(2,'0'),0],['Gun',s.fired?s.fired+' rounds  ·  '+acc+'% hits':'Not fired',s.fired&&acc<8?1:0],['Missiles',s.shots?s.shots+' fired':'None fired',0],['Missiles dodged',String(s.evaded),0],['Damage taken',hull>=100?'None':Math.round(100-hull)+'%',hull<50?2:hull<100?1:0]]
 if(k.setup===3)rows.splice(1,0,['The base',raid?'Hit':'Untouched',raid?2:0])
 if(drone)rows.push(['Next','Try a Rookie. It shoots back',0])
 return {title:(k.setup===3?'SCRAMBLE':'DOGFIGHT')+'  ·  '+spec.name.toUpperCase(),score:null,keep:true,grade:k.setup===3&&raid?'Too late for the base':drone?'Drone down':hull>=100?'Clean sweep':hull<40?'Won it the hard way':'Picture clean',rows}
}
function tested(e){
 const say=(t,x)=>comms.tx('FLIGHT TEST',t,'tower',x),r=chosen.rig||{},n=v=>String(Math.round(v))
 if(e.type==='brief')say('Vayu 1, Flight Test. Your card: take-off roll, best climb, a level speed run, a sustained turn, then slow flight. Book figures are on the card.'+(r.fbw?' Limiter is off. The airframe is still only rated for '+n(sim.spec.rated)+' g.':'')+' Bring it back in one piece.')
 else if(e.type==='roll'&&e.book)say('Vayu 1, airborne in '+n(e.run)+' metres. Book says '+n(e.book)+'.')
 else if(e.type==='cobra'){note='COBRA  ·  PEAK ALPHA '+n(e.peak*deg)+'°';noteUntil=elapsed+5;say('Flight Test saw '+n(e.peak*deg)+' degrees of alpha. Very nice.',{rate:1.05})}
 else if(e.type==='over')say('Vayu 1, that was '+e.g.toFixed(1)+' g on a '+n(e.limit)+' g airframe. Knock it off.',{rate:1.12,pitch:1.08})
 else if(e.type==='done')say('Vayu 1, card complete. Good numbers. Bring it home for the debrief.')
}
function tasked(e){
 if(e.type==='note'){note=e.text;noteUntil=elapsed+e.secs}
 else if(e.type==='fuel')sim.fuel=Math.min(capacity,sim.fuel+e.add)
 else if(e.type==='wreck'&&state==='air')wreck(e.why)
}
function clash(e){
 const th=fight.threats(missilesIn).find(t=>t.live)
 if(e.type==='dust'||e.type==='guest'||e.type==='pickle'){ops.event(e,{pos,vel:sim.vel,up});if(e.type==='pickle'){note='BOMB AWAY  ·  '+e.left+' LEFT';noteUntil=elapsed+2;burst(240,90,1.2,.25)}return}
 if(e.type==='hurt'){struck(e);ops.hurt(e.dmg*.5)}
 else if(e.type==='splash'){if(e.mine&&entry){journal.kills++;entry.k++;entry.r=entry.k+(entry.k>1?' kills':' kill');logKeep()}const what=chosen.combat&&!chosen.combat.skill?'DRONE':'BANDIT';note=e.mine?'SPLASH  ·  '+what+' DOWN':what+' DOWN';noteUntil=elapsed+4;if(e.mine)ding(880)}
 else if(e.type==='clean'){report=tally();reportAt=elapsed}
 else if(e.type==='collide'){if(state==='air')wreck('Mid-air collision')}
 else if(e.type==='fox'&&!e.locked){note='NO LOCK  ·  MISSILE IS UNGUIDED';noteUntil=elapsed+3}
 else if(e.type==='empty'){note=e.what==='GUN'?'GUN EMPTY':e.what==='BOMB'?'NO BOMBS LEFT':'NO MISSILES LEFT';noteUntil=elapsed+2.5}
 else if(e.type==='launch')beepAt=0
 else if(e.type==='strike'&&earth){
  raid=true;note='THE BASE IS UNDER ATTACK';noteUntil=elapsed+6
  for(let i=0;i<5;i++)setTimeout(()=>{if(!earth||state==='home')return;const t=(Math.random()-.5)*earth.length*.8,s=(Math.random()-.5)*260+140,x=earth.x+Math.sin(earth.angle)*t+Math.cos(earth.angle)*s,z=earth.z-Math.cos(earth.angle)*t+Math.sin(earth.angle)*s,p=new V(x,height(x,z)+1,z);war.blast(p,new V(),3.2,true);farBoom(p.distanceTo(pos),2.2)},i*420+Math.random()*200)
 }
 sentinel.event(e,{threat:th})
}
function battle(dt,live){
 if(!fight.active)return
 const ev=fight.step(dt)
 for(const e of ev)if(live||e.type!=='hurt')clash(e)
 ev.length=0
}
function warView(dt){
 fight.frame(dt,renderer.domElement.width,renderer.domElement.height,renderer.getPixelRatio(),renderer.domElement.height/Math.tan(cam.fov*pi/360),night?.3:day?1:.8)
}
function wreck(reason,water){
 if(entry&&state==='air'){journal.lost++;entry.r=reason;logKeep()}
 state='crash';input.stop();wreckAt=pos.clone();crashTime=0;fight.lose();fight.quiet();boat.down(reason==='Ramp strike'?'ramp':'crash',{pos})
 boom.fireball(pos,mode?forward.clone().multiplyScalar(speed):sim.vel,water,Math.max(0,height(pos.x,pos.z)),{dim:night?.28:day?1:.8,ground:height})
 jet.visible=false;shadow.visible=false;trails.forEach(o=>o.visible=false)
 burst(1100,60,4.5,3.4)
 coach.innerHTML='<b>'+reason+'</b> &nbsp; '+Math.round(speed*3.6)+' km/h'+(coarse?'':'  ·  R  fly again  ·  M  map  ·  Esc  menu')
 cam.clearViewOffset();$('#flight').classList.add('down');$('#flight').classList.remove('done')
 if(earth&&!water)earth.crew(2,pos.x,pos.z)
 atc.crashed(earth?{water,dist:Math.hypot(pos.x-earth.x,pos.z-earth.z),bearing:(Math.atan2(pos.x-earth.x,-(pos.z-earth.z))*deg+360)%360}:{water})
 $('#flight').classList.remove('pit')
}
const orbit=new V()
function crashView(dt){
 crashTime+=dt
 battle(dt,false)
 ops.idle(dt,{pos});ops.frame(dt);if(skyway.live){skyway.update(dt,{pos},true);skyway.drain()}
 boom.update(dt);fireworks.update(dt,renderer.domElement.height,pos,forward,right,up,0)
 if(crashTime<dt*1.5)orbit.copy(cam.position).sub(wreckAt)
 const a=Math.atan2(orbit.x,orbit.z)+crashTime*.07,d=Math.min(230,Math.max(95,Math.hypot(orbit.x,orbit.z))+crashTime*9)
 const goal=new V(wreckAt.x+Math.sin(a)*d,wreckAt.y+24+Math.min(34,crashTime*2.4),wreckAt.z+Math.cos(a)*d)
 goal.y=Math.max(goal.y,Math.max(0,height(goal.x,goal.z))+6)
 cam.position.lerp(goal,1-Math.exp(-dt*1.6))
 cam.fov=damp(cam.fov,58,2,dt);cam.updateProjectionMatrix()
 cam.up.set(0,1,0);cam.lookAt(wreckAt.x,wreckAt.y+8+Math.min(30,crashTime*2.2),wreckAt.z)
 warView(dt)
 if(audio)updateAudio({power:0,speed:0,view:0,weight:spec.mass/25400,burn:0,brake:0,grounded:false,gearDown:false,t:elapsed,load:1})
 if(rotorAudio)rotorAudio({on:false})
 ctx.clearRect(0,0,w,h)
 if(crashTime<.5){ctx.fillStyle='rgba(255,236,200,'+(.75*(1-crashTime*2))+')';ctx.fillRect(0,0,w,h)}
 talking=comms.tick(dt);paint.talk(talking,w)
 if(crashTime>2.4)$('#after').hidden=false
}
function tips(){
 const tap=deck.shown&&deck.touch
 if(doomed)return 'AIRCRAFT LOST'
 if(!grounded&&(sim.cue==='pull'||sim.cue==='flare'))return direct?(sim.cue==='pull'?'RAISE THE LEVER NOW':'FLARE  ·  PULL BACK'):'FLARE  ·  THE COMPUTER HAS IT  ·  KEEP IT STRAIGHT'
 if(sim.cue==='glide')return (direct?'ENGINES OUT  ·  LEVER DOWN  ·  HOLD '+(aviation?'65 KT':'120 KM/H'):'ENGINES OUT  ·  AUTOROTATING  ·  STEER FOR FLAT GROUND')+(fuel>0&&agl>150&&!crisis.live?(tap?'  ·  ENG SWITCHES TO RELIGHT':coarse?'  ·  ••• START TO RELIGHT':'  ·  I TO RELIGHT'):'')
 if(crisis.live&&!crisis.over){
  if(grounded&&speed>3)return (touchdown&&elapsed<noteUntil?touchdown+'  ·  ':'')+(tap?'Hold BRAKE':coarse?'Tap BRK to stop':'Hold B to brake')
  if(grounded)return ''
  if(note&&elapsed<noteUntil)return note
  const h=crisis.hint({tap,thumb:coarse&&!tap,grounded,agl,gear:true,fuel,doomed,speed,engOn,run:Math.hypot(sim.vel.x,sim.vel.z),keep:aviation?'45 KT':'80 KM/H'})
  if(h)return h
 }
 if(grounded&&speed>3&&!online)return (touchdown&&elapsed<noteUntil?touchdown+'  ·  ':'')+(tap?'Hold BRAKE':coarse?'Tap BRK to stop':'Hold B to brake')
 if(!online)return fuel<=0?'FUEL EXHAUSTED':tap?'Engines off  ·  Flick the ENG switches up':coarse?'Engines off  ·  Tap •••, then START':'Engines off  ·  I to start'
 if(sim.eng.every(e=>e.out))return grounded&&speed>3?(tap?'Hold BRAKE':coarse?'Tap BRK to stop':'Hold B to brake'):''
 if(sim.rpm<.6)return 'Engines starting  ·  '+Math.round(sim.rpm*100)+'%'
 if(grounded&&sim.nr<.97)return 'Rotor spinning up  ·  '+Math.round(sim.nr*100)+'%'
 if(grounded&&parking)return tap?'Parking brake set  ·  Flick PARK down to release':coarse?'Parking brake set  ·  Tap •••, then PARK BRK OFF':'Parking brake set  ·  P to release'
 if(note&&elapsed<noteUntil)return note
 if(grounded&&touchdown&&elapsed<noteUntil)return touchdown+(speed>6?(tap?'  ·  Hold BRAKE':coarse?'  ·  Tap BRK':'  ·  Hold B to brake'):'')
 if(sim.limited&&!grounded)return 'POWER LIMIT  ·  TORQUE '+Math.round(sim.torque*100)+'%'+(speed<20?'  ·  FLY FORWARD FOR LIFT':'')
 if(grounded)return report?'':tap?'Push the levers up past the middle to lift off':coarse?'Slide the lever up past the middle to lift off':direct?'Hold W to raise the lever and lift off':'Hold W to lift off  ·  Let go and it holds its height'
 if(airborne<34)return tap?'Stick forward to fly  ·  Rudder bar turns  ·  Let go and it hovers':coarse?'Stick forward to fly  ·  Let go below '+(aviation?'30 kt':'55 km/h')+' and it hovers':'Arrows fly  ·  Q / E turn  ·  Hold W / S to climb and descend  ·  Let go below '+(aviation?'30 kt':'55 km/h')+' and it hovers  ·  L auto hover'
 return ''
}
function advice(){
 if(heli&&!mode&&!(earth&&!earth.stats.depth)){coach.textContent=tips();return}
 let msg='',tip='',tap=deck.shown&&deck.touch
 const hint=!mode&&crisis.live?crisis.hint({tap,thumb:coarse&&!tap,grounded,agl,gear:gearDown,fuel,doomed,speed,engOn,glide:aviation?'245 kt':'450 km/h'}):''
 const afloatTip=boat.live?decktip(tap):null
 if(doomed)msg='AIRCRAFT LOST  ·  EJECT  ·  '+(tap?'pull the yellow handle twice':coarse?'tap EJECT twice':'Backspace twice')
 else if(afloatTip!==null)msg=afloatTip
 else if(crisis.live&&note&&elapsed<noteUntil)msg=note
 else if(hint)msg=hint
 else if((crisis.over||crisis.live||report&&report.done)&&grounded&&speed<22&&!(touchdown&&elapsed<noteUntil))msg=''
 else if(!online)msg=fuel<=0?'FUEL EXHAUSTED':tap?'Engines off  ·  Flick the ENG switches up':coarse?'Engine off  ·  Tap •••, then START':'Engine off  ·  I to start'
 else if(!mode&&sim.eng.every(e=>e.out))msg='ENGINE OUT  ·  GLIDE OR EJECT'
 else if(sim.rpm<.6)msg='Engine starting  ·  '+Math.round(sim.rpm*100)+'%'
 else if(grounded&&parking)msg=tap?'Parking brake set  ·  Flick PARK down to release':coarse?'Parking brake set  ·  Tap •••, then PARK BRK OFF':'Parking brake set  ·  P to release'
 else if(note&&elapsed<noteUntil)msg=note
 else if(grounded&&touchdown&&elapsed<noteUntil)msg=touchdown+(tap?'  ·  Hold BRAKE':coarse?'  ·  Tap BRK':'  ·  Hold B to brake')
 else if(taxi&&(tip=taxiTip(tap)))msg=tip
 else if(grounded&&report)msg=tap?'Throttles up to go again  ·  RESET to restart':coarse?'':'Space  go again  ·  R  restart  ·  M  map'
 else if(grounded&&speed<4)msg=(tap?'Push both throttles up into A/B  ·  Rudder bar steers':coarse?'Slide THR to the top, tap AB  ·  The stick steers':'Hold Space for full power  ·  Q / E steer')+'  ·  Rotate at '+(marks?Math.round(marks.vr*(aviation?1.94384:3.6))+(aviation?' kt':' km/h'):'VR')
 else if(grounded)msg=''
 else if(skyway.job)msg=[(coarse?'Fly level and steady':'Fly level and steady  ·  L levels the wings')+'  ·  The tanker comes to you','Hold it steady  ·  The basket is coming back onto your probe','Plugged in  ·  Hands off  ·  It lets go when you are full'][skyway.job.stage]||''
 else if(!mode&&earth&&!boat.live&&atc.vectors){
 const o=atc.vectors,d=((o.hdg-yaw*deg)%360+540)%360-180,up=o.alt===null?0:o.alt-pos.y,name=String(Math.round(o.hdg)%360||360).padStart(3,'0')
 msg=(Math.abs(d)<6?'HOLD HEADING '+name:(d>0?'TURN RIGHT TO ':'TURN LEFT TO ')+name)+(Math.abs(up)>80?'  ·  '+(up>0?'CLIMB TO ':'DESCEND TO ')+(aviation?Math.round(o.alt*3.28084/100)*100+' ft':Math.round(o.alt/50)*50+' m'):'')+(!heli&&ias*3.6>560&&o.leg!=='downwind'?'  ·  Slow down, under '+(aviation?'300 kt':'550 km/h'):'')
 }
 else if(earth&&earth.length&&!(fight.active&&fight.left)&&pos.y-earth.base<2600&&earth.along(pos.x,pos.z)<0&&earth.along(pos.x,pos.z)>-16000&&Math.abs(earth.across(pos.x,pos.z))<250-earth.along(pos.x,pos.z)*.5&&forward.x*Math.sin(earth.angle)-forward.z*Math.cos(earth.angle)>.3){
 let d=-earth.along(pos.x,pos.z),glide=pos.y-earth.base-(d+300)*.0524
 msg='RWY '+earth.ident+'  ·  '+(d>2000?(d/1000).toFixed(1)+' km':Math.round(d)+' m')+'  ·  '+(Math.abs(glide)<6?'ON PATH':Math.abs(Math.round(glide))+' m '+(glide>0?'HIGH':'LOW'))+'  ·  '+Math.abs(Math.round(earth.across(pos.x,pos.z)))+' m off centre'+(gearDown||d>7000?'':tap?'  ·  GEAR UP, pull the lever down':coarse?'  ·  GEAR UP, tap GEAR':'  ·  GEAR UP, press G')
 }else if(gearDown&&airborne>6&&(vs>2&&agl>60||ias>128))msg=tap?'Gear is down  ·  Push the GEAR lever up':coarse?'Gear is down  ·  Tap GEAR':'Gear is down  ·  G to retract'
 else if(fight.active&&!fight.free&&fight.left&&tutor&&!grounded&&(tip=fightTip(tap)))msg=tip
 else if(fight.active&&!fight.free&&elapsed<16)msg=tap?'FIRE and weapon on the left  ·  Stick on the right  ·  FLARE when a missile is called':coarse?'FIRE by your right thumb  ·  Tap the weapon name to switch':'Enter  fire  ·  Tab  gun or missile  ·  X  flares  ·  `  next bandit  ·  Y  master arm'
 else if(report&&report.keep===true&&!grounded)msg=coarse?'':'R  fly again  ·  Esc  menu  ·  or head home and land'
 else if(!mode&&earth&&!coarse&&airborne>1&&airborne<45&&!boost&&!landing&&!crisis.live&&!fight.left&&!(ops.live&&chosen.start==='far'))msg='Afterburner: hold Space, or tap W again at 100% to lock it on  ·  S cancels'
 else if(elapsed<18)msg=tap?'Stick on the right  ·  Throttles on the left  ·  Drag the sky to look around':coarse?'Left stick to steer  ·  Drag sky to look around':earth?'G gear  ·  F flaps  ·  B brake  ·  L level  ·  H hold altitude  ·  C camera  ·  M map':'Left drag to fly  ·  Right drag to look  ·  Wheel for throttle  ·  X flares'
 coach.textContent=msg
}

function station(){return tunes.station?tunes.label.replace(/\b([A-Z])([A-Z]+)/g,(m,a,b)=>a+b.toLowerCase()):'Off'}
function setSound(){
 $('#music span').textContent=station();$('#music').classList.toggle('mute',!tunes.station||!sound)
 $('#sound').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3Z"/><path d="'+(sound?'M16 8q4 4 0 8m3-11q6 7 0 14':'M17 9l5 6m0-6-5 6')+'"/></svg>'
 if(gain)gain.gain.setTargetAtTime(sound&&(state==='air'||state==='crash'||state==='eject')?.32:0,audio.currentTime,.09)
}
function engine(){
 if(!window.AudioContext)return
 if(audio){audio.resume();return}
 audio=new AudioContext();gain=audio.createGain();gain.gain.value=0
 {const shape=audio.createWaveShaper(),n=2049,curve=new Float32Array(n),lift=audio.createGain();bus=audio.createGain();bus.gain.value=1/2.4
  for(let i=0;i<n;i++){const x=(i/(n-1)*2-1)*2.4,a=Math.abs(x);curve[i]=Math.sign(x)*(a<.62?a:.62+.34*Math.tanh((a-.62)/.34))}
  shape.curve=curve;shape.oversample='2x';lift.gain.value=.9;bus.connect(shape).connect(lift).connect(audio.destination);gain.connect(bus);mixTap={bus,lift}}
 let buf=audio.createBuffer(2,audio.sampleRate*3,audio.sampleRate),data=buf.getChannelData(0),wide=buf.getChannelData(1)
 for(let i=0;i<data.length;i++){data[i]=Math.random()*2-1;wide[i]=.62*data[i]+.78*(Math.random()*2-1)}
 wind=audio.createBufferSource();wind.buffer=buf;wind.loop=true
 updateAudio=engineSound(audio,gain,wind);rotorAudio=rotorSound(audio,gain,wind);wind.start()
}
function ding(freq=670){
 if(!sound||!audio)return
 let o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.frequency.value=freq;g.gain.value=.06;g.gain.exponentialRampToValueAtTime(.001,t+.3);o.connect(g).connect(bus);o.start();o.stop(t+.3)
}
const sorties=[
 {key:'free',mode:0,name:'Free flight',brief:'Any runway on Earth. No tasking, no excuses.',opts:[['start','Start',['Runway','Final','Airborne','Hangar']]]},
 {key:'dogfight',mode:0,name:'Dogfight',brief:()=>choice.skill?'Gun and heat-seekers against bandits that shoot back.':'A practice drone that flies gentle turns and never shoots back. Learn to find it, lock it and fire.',opts:[['foes','Bandits',['One','Two','Three']],['skill','They fly like',['Drone','Rookie','Veteran','Ace']],['setup','Start',['Head-on','On their six','On your six']]]},
 {key:'scramble',mode:0,name:'Scramble',brief:'Raid inbound, forty kilometres out. You are still on the runway.',opts:[['foes','Bandits',['One','Two','Three']],['skill','They fly like',['Drone','Rookie','Veteran','Ace']],['jet','Your jet',['Engines running','Cold']]]},
 {key:'emergency',mode:0,name:'Emergency',brief:()=>planes[plane].heli?'Something breaks at the worst moment, and there is no ejection seat. Fly it all the way down.':'Something breaks at the worst moment. Bring it home.',opts:()=>[planes[plane].heli?['hfail','What breaks',ROTARY.map(f=>f.name)]:['fail','What breaks',FAILURES.map(f=>f.name)]]},
 {key:'carrier',mode:0,name:'Carrier',brief:()=>planes[plane].heli?'A flight deck doing twenty knots into the wind. Lift off, fly a circuit and put it back on the spot.':'A ski-jump, three wires and a runway that sails away from you. Launch, come back, catch a wire.',opts:[['cstart','Start',['On deck','On approach','Downwind']]]},
 {key:'missions',mode:0,name:'Missions',brief:()=>MISSIONS[choice.task||0].brief,opts:[['task','Tasking',MISSIONS.map(m=>m.name)]]},
 {key:'test',mode:0,name:'Test pilot',brief:'Bolt on thrust, clip the wing, pull the limiter. Then go and find out what you did.',opts:RIG.map(r=>[r[0],r[1],r[2]])},
 {key:'academy',mode:1,name:'Academy',brief:'Five manoeuvres, taught properly.',opts:[['lesson','Lesson',lessons]]},
 {key:'trial',mode:2,name:'Time trial',brief:'Fourteen gates against the clock.'}
]
const sheet={'LCH Prachand':['Twin-engine attack helicopter  ·  Tandem seat','Hovers where the jets fall out of the sky. Built for thin air.',0,0],'Su-30MKI':['Twin-engine air dominance  ·  Thrust vectoring','Big, loud, and bends the rules at low speed.',2.25,305],'Rafale':['Twin-engine omnirole  ·  Canard delta','Does everything. Knows it.',1.87,281],'Tejas Mk 1':['Single-engine light fighter  ·  Tailless delta','Small jet, sharp turn, short legs.',1.55,191],'Mirage 2000':['Single-engine interceptor  ·  Delta','Fast in a straight line. Lands fast too.',2.07,277],'MiG-29UPG':['Twin-engine air superiority  ·  Lifting body','Climbs like it is late for something.',2.3,340],'MiG-21 Bison':['Single-engine interceptor  ·  Tailed delta','Sixty years in service. Tiny wing, fast landing.',2.05,267],'Jaguar':['Twin-engine strike  ·  Shoulder wing','Happiest at treetop height. Wants a long runway.',1.57,165],'MiG-27':['Single-engine ground attack  ·  Swing wing','Bahadur. One big engine and a six-barrel gun.',1.79,187],'AMCA':['Twin-engine stealth  ·  Concept','Has not flown yet. These are brochure numbers.',2.16,357]}
let pick=0,choice={start:0,cstart:0,lesson:0,foes:0,skill:0,setup:0,jet:0,fail:0,hfail:0,task:0,eng:0,load:0,wing:0,tvc:0,fbw:0},before=null
const trial=()=>sortie().key==='test'?{eng:choice.eng||0,load:choice.load||0,wing:choice.wing||0,tvc:choice.tvc||0,fbw:choice.fbw||0}:null
const books={},rigs={}
const fitted=(i,t)=>{const k=i+JSON.stringify(t);return rigs[k]||(rigs[k]=rig(airframes[i],t))}
const booked=(i,t)=>{const k=i+(t?JSON.stringify(t):'');return books[k]||(books[k]=book(t?fitted(i,t):airframes[i]))}
const lab=bench()
const tasking=()=>sortie().key==='missions'?MISSIONS[choice.task||0]||MISSIONS[0]:null
const plight=()=>sortie().key==='emergency'?{kind:(planes[plane].heli?ROTARY[choice.hfail]||ROTARY[0]:FAILURES[choice.fail]||FAILURES[0]).key}:null
const duel=()=>sortie().key==='dogfight'?{count:(choice.foes||0)+1,skill:choice.skill||0,setup:choice.setup||0}:sortie().key==='scramble'?{count:(choice.foes||0)+1,skill:choice.skill||0,setup:3,cold:choice.jet===1}:null
const sortie=()=>sorties[pick]
function keep(){try{localStorage.vayuHome=JSON.stringify({v:2,pick,choice,plane,base})}catch{}}
const rotaryOnly=()=>{const j=tasking();return !!(j&&j.heli)}
const fits=i=>planes[i].heli?sortie().key==='free'||sortie().key==='emergency'||sortie().key==='carrier'||rotaryOnly():!rotaryOnly()
function suit(){if(!fits(plane))choosePlane(rotaryOnly()?planes.findIndex(p=>p.heli):lastJet)}
function strips(){
 const box=$('#strips'),at=box.scrollTop;box.textContent=''
 sorties.forEach((s,i)=>{
  const el=document.createElement('div'),head=document.createElement('button')
  el.className='strip'+(i===pick?' on':'')+(s.soon?' soon':'')
  head.innerHTML='<span>'+s.name+'</span>'+(s.soon?'<small>Being built</small>':'')
  head.onclick=()=>{pick=i;mode=s.mode;suit();strips();labels();keep();ding()}
  el.append(head)
  if(i===pick){
   const more=document.createElement('div');more.className='more';more.innerHTML='<p>'+(typeof s.brief==='function'?s.brief():s.brief)+'</p>'
   for(const [key,label,list] of (typeof s.opts==='function'?s.opts():s.opts)||[]){
    const row=document.createElement('div');row.className=s.key==='test'?'opt tight':'opt';row.innerHTML='<label>'+label+'</label><div></div>'
    list.forEach((name,j)=>{const b=document.createElement('button');b.textContent=name;if((choice[key]||0)===j)b.className='sel';b.onclick=()=>{choice[key]=j;suit();strips();labels();keep();ding(560)};row.lastChild.append(b)})
    more.append(row)
   }
   el.append(more)
  }
  box.append(el)
 })
 box.scrollTop=at;box.onscroll=()=>box.classList.toggle('cut',box.scrollHeight-box.clientHeight-box.scrollTop>6);box.onscroll()
 const on=box.querySelector('.on');if(on&&on.scrollIntoView)on.scrollIntoView({block:'nearest'})
}
function plate(){
 if(heli){
  const s=frames[plane],b=books.rotor||(books.rotor=rotorBook(s)),[role,quip]=sheet[s.name],top=Math.min(b.top,s.vmax)*3.6
  $('#plane').textContent=s.name;$('#plane').classList.toggle('long',s.name.length>10);$('#role').textContent=role;$('#quip').textContent=quip
  $('#stats').innerHTML=[['Top speed',Math.round(top)+' km/h',top/330],['Climb, sea level',Math.round(b.climb)+' m/s',b.climb/20],['Hover ceiling',Math.round(b.hover/50)*50+' m',b.hover/6500],['Power : weight',Math.round(s.power/s.refMass*1000)+' W/kg',s.power/s.refMass/.5],['Rotor',(s.rotor*2).toFixed(1)+' m  ·  4 blades',s.rotor/8]].map(r=>'<div><dt>'+r[0]+'</dt><dd>'+r[1]+'</dd><span style="--v:'+Math.min(1,r[2]).toFixed(3)+';--w:'+Math.min(1,r[2]).toFixed(3)+'"></span></div>').join('')
  $('#stats').classList.remove('lab');return
 }
 const t=trial(),stock=airframes[plane],s=t?fitted(plane,t):stock,[role,quip,mach,climb]=sheet[s.name],all=airframes,tw=x=>x.ab*1000/(x.refMass*9.80665),wl=x=>x.refMass/x.area,top=f=>Math.max(...all.map(f))
 $('#plane').textContent=s.name;$('#plane').classList.toggle('long',s.name.length>10);$('#role').textContent=t&&s.custom?tag(t):role;$('#quip').textContent=t?s.custom?'Nobody has flown this one. Bring it back.':'Factory fit. Fly it for a baseline, then start changing things.':quip
 const b1=t&&booked(plane,t),b0=t&&booked(plane,null),k=t?1.5:1,m=t?mach*b1.mach/b0.mach:mach,c=t?climb*b1.climb/b0.climb:climb
 const rows=[['Thrust : weight',tw(s).toFixed(2),tw(s)/top(tw),tw(stock)/top(tw)],['Top speed','Mach '+m.toFixed(2),m/2.25,mach/2.25],['Climb, sea level',Math.round(c)+' m/s',c/305,climb/305],['Roll rate',Math.round(s.rollMax*deg)+'°/s',s.rollMax/top(x=>x.rollMax),stock.rollMax/top(x=>x.rollMax)],t?['Sustained turn',b1.turn.toFixed(1)+'°/s',b1.turn/24,b0.turn/24]:['Wing loading',Math.round(wl(s))+' kg/m²',wl(s)/top(wl),1]]
 $('#stats').innerHTML=rows.map(r=>{const d=t?Math.round((r[2]/r[3]-1)*100):0;return '<div'+(d?' class="'+(d>0?'up':'dn')+'"':'')+'><dt>'+r[0]+(d?'<b>'+(d>0?'+':'−')+Math.abs(d)+'%</b>':'')+'</dt><dd>'+r[1]+'</dd><span style="--v:'+Math.min(1,r[2]/k).toFixed(3)+';--w:'+Math.min(1,r[3]/k).toFixed(3)+'"></span></div>'}).join('')
 $('#stats').classList.toggle('lab',!!t)
}
function roster(){
 const box=$('#hangar')
 if(box.children.length!==planes.length)box.replaceChildren(...planes.map((p,i)=>{const b=document.createElement('button');b.textContent=frames[i].name;b.onclick=()=>{if(i===plane)return;choosePlane(i);if(typeof sortie().opts==='function')strips();ding(560)};return b}))
 planes.forEach((p,i)=>{const b=box.children[i];b.disabled=!fits(i);b.classList.toggle('sel',i===plane);b.setAttribute('aria-pressed',i===plane)})
}
function labels(){
 plate();roster();$('#place').textContent=sortie().key==='carrier'?'Arabian Sea · off Goa':bases[base][1].replace(/\s+·\s+/,' · ');{const row=ports.find(p=>p[0]===bases[base][0]),kind=row?posting(row):'Base';$('#region i').textContent=sortie().key==='carrier'?'Aircraft carrier':kind==='Civil'?'Civil airport':kind}$('#time span').textContent=night?'Night':day?'Daylight':'Golden hour';$('#weather span').textContent=skies[weather][0]
 const s=sortie();$('#fly').classList.toggle('off',!!s.soon);$('#fly span').textContent=s.soon?'Not yet':'Fly'
 $('#region').hidden=!!s.mode;$('#region').disabled=s.key==='carrier'
 setSound()
}
try{const m=JSON.parse(localStorage.vayuHome||'{}');if(sorties[m.pick])pick=m.pick;Object.assign(choice,m.choice);if(!m.v&&m.choice&&m.choice.skill!=null)choice.skill=Math.min(3,m.choice.skill+1);if(bases[m.base]){base=m.base;zone=bases[base][2]}if(planes[m.plane]&&m.plane)choosePlane(m.plane)}catch{}
suit()
mode=sortie().mode;env.configure(zone,day)
$('#today').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})
strips();labels()
let left=null
function modal(title,copy,actions){
 const rows=actions.map(([name,act],i)=>{
  const b=document.createElement('button'),[key,...rest]=name.split(/\s+·\s+/)
  if(rest.length){b.className='pair';const k=document.createElement('span'),v=document.createElement('em');k.textContent=key;v.textContent=rest.join(' · ');b.append(k,v)}
  else{b.textContent=name;if(!i)b.className='main'}
  b.onclick=()=>{left={title,i,y:dialog.scrollTop};dialog.close();act()}
  return b
 })
 const again=left&&left.title===title?left:null;left=null
 dialog.className=rows.some(b=>b.className==='pair')?'sheet':'';dialog.innerHTML='<h2>'+title+'</h2>'+copy
 const focus=again&&rows[again.i]
 if(dialog.className&&rows[0].className==='main')rows.push(rows.shift())
 dialog.append(...rows)
 if(!dialog.open)dialog.showModal()
 if(focus)focus.focus({preventScroll:true})
 dialog.scrollTop=again?again.y:0
}
function about(){
 modal('VAYU','<p>A fighter flight simulator that runs in a browser tab. Nothing to install.</p><div class="cols"><p class="steps"><b>Real flight physics</b>Six degrees of freedom, worked out 240 times a second. Stalls, engine failures, hard landings and crashes all happen for real reasons.</p><p class="steps"><b>The real Earth at true scale</b>Satellite imagery and real ground heights everywhere you fly, with 3D buildings in the cities.</p><p class="steps"><b>6,400 airfields</b>Take off from any of them, navigate to another and let its tower talk you down.</p><p class="steps"><b>Ten aircraft</b>Nine jets and an attack helicopter, each with its own flight model and weapons.</p><p class="steps"><b>A busy sky</b>Tower and radar on the radio, airliners and fighters around you, and a tanker that plugs in and refuels you in the air.</p><p class="steps"><b>More than free flight</b>Dogfights, scrambles, emergencies, carrier landings, missions, a test pilot mode, an academy and a time trial.</p></div><p class="credit">Made by <a href="https://hridhaan.me" target="_blank" rel="noopener">Hridhaan Sahay</a>. Open source at <a href="https://github.com/hridhaan-s/vayu-flight" target="_blank" rel="noopener">github.com/hridhaan-s/vayu-flight</a> under the MIT licence.<br>Fan-made. Not affiliated with the Indian Air Force.</p>',[['Close',()=>{}]])
 dialog.classList.add('about')
}
function engage(back){
 const tap=coarse,fire=tap?'tap <i>FIRE</i>':'press <i>Enter</i>',swap=tap?'Tapping the weapon name':'<i>Tab</i>',flare=tap?'tap <i>FLARE</i>':'press <i>X</i>'
 modal('How to engage','<p class="steps"><b>1 · Find</b>The bandit wears an orange box. When it is off the screen an orange arrow points to it. Roll until the arrow points up, then pull back, and the box swings in front of you.</p><p class="steps"><b>2 · Missile</b>Works from about 5 km down to 400 m. Point your nose at the bandit. A growl means the missile can see it. When the growl turns into a steady tone and <i>SHOOT</i> flashes, '+fire+'. It locks best from behind, on the hot engines.</p><p class="steps"><b>3 · Gun</b>Works inside 800 m. '+swap+' switches between missile and gun. Put the dot of the gunsight on the bandit and '+(tap?'hold <i>FIRE</i>':'hold <i>Enter</i>')+' while <i>IN RANGE</i> shows.</p><p class="steps"><b>4 · Stay alive</b>When you hear <i>MISSILE</i>, '+flare+' for flares and turn hard. If a bandit sits behind you, roll on your side and pull.</p><p>The line at the bottom of the screen tells you the next move all the way through. First time? Choose <i>Drone</i> under They fly like. It flies gentle turns and never shoots back.</p>',[[back===launch?'Fly':'Back',back]])
}
function aboard(back){
 const tap=coarse,burn=tap?'Push the throttle all the way up into afterburner':'Hold <i>Space</i> for full afterburner',last=[[back===launch?'Fly':'Back',back]]
 if(planes[plane].heli){modal('Flying from the ship','<p class="steps"><b>1 · Lift</b>The ship is doing twenty knots into the wind. Raise the lever and lift off the circle. While you are close to the ship the hover hold follows the deck, so letting go keeps you over it.</p><p class="steps"><b>2 · Circuit</b>Fly away and come back from behind the ship. The orange diamond marks it. Once you leave its side the hover hold goes back to the sea, so keep flying.</p><p class="steps"><b>3 · Land</b>Come over the deck slowly, let go, and lower the lever a little at a time. Put the wheels on the circle. Stay clear of the island.</p>',last);return}
 modal('How to fly from the ship','<p class="steps"><b>1 · Launch</b>'+burn+'. The chocks hold you until the engines reach full power, then drop. Keep it straight. The ramp throws you into the air: hold the nose about ten degrees up and let the speed build. Leave the gear down for the circuit.</p><p class="steps"><b>2 · Come back</b>Level off at '+(aviation?'600 ft':'180 m')+' and turn left until you are flying back past the ship, with the ship on your left. Gear down, flaps full. When the ship is behind your left shoulder, turn left again with about 30° of bank, ease down to '+(aviation?'350 ft':'110 m')+' and roll out behind it.</p><p class="steps"><b>3 · Fly the ball</b>Close in, a lens appears on the HUD: an amber ball between two green bars. Ball above the bars, you are high: ease the power. Ball below, you are low: add power. A red ball is far too low. The amber tick under it shows where the centreline is: steer toward it. The deck is angled and the ship is moving, so keep correcting. Close in, the air behind the ship sinks: be ready with a little power.</p><p class="steps"><b>4 · Trap</b>Do not flare. Fly it onto the deck and go to full power the moment you touch. A wire stops you, then throttle to idle. Miss all three and it is a bolter: stay at full power, fly off the end and come around again.</p><p>The landing safety officer talks you down and grades the pass. Aim for the second wire. First time? Choose <i>On approach</i> under Start. <i>Downwind</i> starts you beside the ship, ready for the last turn.</p>',last)
}
function fightTip(tap){
 const thumb=coarse&&!tap,touch=tap||thumb,fire=touch?'TAP FIRE':'PRESS ENTER',swap=touch?'TAP THE WEAPON NAME':'TAB'
 if(fight.threats(missilesIn).some(t=>t.live&&t.range<6500))return 'MISSILE COMING AT YOU  ·  '+(touch?'TAP FLARE':'X FOR FLARES')+'  ·  TURN HARD'
 if(!fight.armed)return 'WEAPONS ARE SAFE  ·  '+(tap?'FLICK THE ARM SWITCH UP':thumb?'OPEN ••• AND TAP ARM':'Y TO ARM')
 const f=fight.focus();if(!f||fight.weapon==='BOMB')return ''
 const rel=f.body.pos.clone().sub(pos),d=Math.max(1,rel.length()),off=Math.acos(clamp(rel.dot(forward)/d,-1,1))*deg
 const far=v=>aviation?(v/1852).toFixed(1)+' NM':v<1000?Math.round(v/10)*10+' M':(v/1000).toFixed(1)+' KM'
 const who=f.level==='drone'?'DRONE':'BANDIT',where=off>125?'BEHIND YOU':rel.dot(right)>0?'ON YOUR RIGHT':'ON YOUR LEFT'
 if(f.level!=='drone'&&rel.dot(forward)<-.4*d&&d<2000&&-rel.dot(f.body.fwd)/d>.9)return 'BANDIT BEHIND YOU  ·  '+far(d)+'  ·  BREAK: ROLL ON YOUR SIDE AND PULL HARD'
 if(fight.weapon==='GUN'){
  if(fight.heaters>0&&d>1500)return 'TOO FAR FOR THE GUN  ·  '+swap+' FOR MISSILES'
  if(off>35)return who+' '+where+'  ·  '+far(d)+'  ·  ROLL UNTIL THE ORANGE ARROW POINTS UP, THEN PULL'
  if(d>850)return 'THE GUN REACHES 800 M  ·  '+who+' AT '+far(d)+'  ·  CLOSE IN'
  return 'PUT THE DOT ON THE '+who+'  ·  '+(touch?'HOLD FIRE':'HOLD ENTER')
 }
 const l=fight.lock
 if(l&&fight.tone===2){const ld=l.body.pos.distanceTo(pos),reach=fight.reach(l);return ld<=350?'TOO CLOSE FOR A MISSILE  ·  '+swap+' FOR THE GUN':ld>=reach?'LOCKED BUT TOO FAR  ·  CLOSE TO '+far(reach):'LOCKED  ·  SHOOT  ·  '+fire}
 if(l)return 'GOOD  ·  KEEP YOUR NOSE ON IT  ·  LOCKING'
 if(d<350)return 'TOO CLOSE FOR A MISSILE  ·  '+swap+' FOR THE GUN'
 if(off>fight.kit.ir.cone*deg*.85)return who+' '+where+'  ·  '+far(d)+'  ·  ROLL UNTIL THE ORANGE ARROW POINTS UP, THEN PULL'
 return d>4200?'TOO FAR TO LOCK  ·  '+who+' AT '+far(d)+'  ·  CLOSE IN':'NO LOCK YET  ·  GET BEHIND IT, THE MISSILE WANTS THE HOT ENGINES'
}
function controls(){
 modal('Flight controls','<p>Steer and climb <b>Left drag toward sky</b><br>Free look / Reset <b>Right drag / Z</b><br>Zoom <b>Shift + wheel</b><br>Set throttle <b>Lever / wheel / 0–9</b><br>Fire or drop / Next weapon <b>Enter / Tab</b><br>Master arm / Next target <b>Y / `</b><br>Flares <b>X</b><br>Eject <b>Backspace twice</b><br>Pitch up / down <b>↓ / ↑</b><br>Roll left / right <b>A / D or ← / →</b><br>Rudder <b>Q / E</b><br>Throttle <b>W / S</b><br>Afterburner <b>Hold Space, or W at 100%</b><br>Air brake <b>Hold B</b><br>Level flight <b>L</b><br>Camera <b>C</b><br>Engine start / stop <b>I</b><br>Parking brake (ground) <b>P</b><br>Gear / Cycle flaps <b>G / F</b><br>Wheel brake <b>B</b><br>Altitude hold <b>H</b><br>Map / Teleport <b>M</b><br>Overhead view <b>V</b><br>Time of day <b>T</b><br>Clouds <b>O</b><br>Radio channel <b>J</b><br>Call the tower <b>\\</b><br>Call the tanker <b>/</b><br>Music station / Next track <b>; / \'</b><br>HUD / Cockpit panel <b>U / N</b><br>Restart <b>R</b><br>Pause <b>Esc / P</b></p><p>Bank to turn. Pull back to tighten the turn. In the helicopter hold W / S to climb and descend (let go and it holds its height), the arrows fly it, Q / E turn it and L brings it to a hover. On touch, drag the left stick and hold +, − or AB for power.</p>',[['Back',()=>{if(state==='paused')pause()}],['Roll assist  ·  '+(assist?'On':'Off'),()=>{assist=!assist;controls()}]])
 dialog.className='keys'
 const list=dialog.querySelector('p');list.className='legend'
 list.innerHTML=list.innerHTML.split('<br>').map(r=>'<span>'+r.replace(/<b>(.*)<\/b>/,(m,t)=>'<b>'+(t==='/'?'<kbd>/</kbd>':t).replace(/(^|\s)(Backspace|Enter|Space|Shift|Tab|Esc|0–9|[A-Z]|[↑↓←→;'`\\])(?=\s|,|$)/g,'$1<kbd>$2</kbd>')+'</b>')+'</span>').join('')
}
$('#controls').onclick=controls
$('#about').onclick=$('main strong').onclick=about
$('#log').onclick=logbook
$('#sound').onclick=()=>{sound=!sound;labels();if(sound){engine();ding()}}
$('#music').onclick=()=>{tunes.set(tunes.station+1,1);if(!sound)sound=true;engine();save();labels()}
$('#region').onclick=()=>modal('Choose air base','<p>The sortie starts here. Use World map for any airport on Earth.</p>',bases.map((b,i)=>[b[1],()=>{base=i;zone=b[2];env.configure(zone,day,night);labels();keep()}]))
$('#time').onclick=cycle
const overcast=()=>{weather=(weather+1)%skies.length;earth?.weather(skies[weather][1]);labels();if(state==='air'){note=skies[weather][0];noteUntil=elapsed+3}}
$('#weather').onclick=overcast
$('#planner').onclick=$('#tele').onclick=trip
$('#gear').onclick=changeGear
const shift=d=>{let i=plane;do{i=(i+d+planes.length)%planes.length}while(!fits(i));choosePlane(i);if(typeof sortie().opts==='function')strips();ding(560)}
$('#prev').onclick=()=>shift(-1)
$('#next').onclick=()=>shift(1)
function launch(){
 const s=sortie()
 if(s.soon){ding(220);return}
 if(duel()&&!briefed){briefed=true;try{if(!localStorage.vayuEngage){localStorage.vayuEngage=1;engage(launch);return}}catch{}}
 if(s.key==='carrier'&&!shipBriefed){shipBriefed=true;try{if(!localStorage.vayuShip){localStorage.vayuShip=1;aboard(launch);return}}catch{}}
 mode=s.mode
 if(mode===0){
 const b=bases[base],row=ports.find(p=>p[0]===b[0]),combat=duel(),risk=plight(),far=risk&&crisis.plan(risk.kind,heli),job=tasking(),mods=trial()
 if(row){depart({lat:row[5],lon:row[6],name:b[1],call:b[1].split('·')[0].trim(),airport:row,start:job?job.start:combat?(combat.setup===3?'ground':'over'):risk?(far.ground?'ground':'far'):mods?'ground':['ground','final','over'][choice.start]||'ground',hangar:sortie().key==='free'&&choice.start===3,strip:0,end:choice.start===1&&!combat&&!risk&&!job&&!mods||risk&&!far.ground?1-b[3]:b[3],combat,crisis:risk?{...risk,plan:far}:null,mission:job?job.key:null,far:job?job.far:null,rig:mods});return}
 }
 if(mode===1)lesson=choice.lesson||0
 start()
}
$('#fly').onclick=launch
const thumbs=()=>coarse&&!deck.shown
const tray=$('#tray')
const quick=[['KeyF',()=>sim.spec.flapCl?['FLAPS UP','FLAPS ½','FLAPS FULL'][flaps]:null,1],['KeyH',()=>hold!==null?'HOLD OFF':'ALT HOLD'],['KeyL',()=>heli?'HOVER':'LEVEL'],['KeyI',()=>online?'ENGINE OFF':'START'],['Comma',()=>sim.spec.engines>1&&sim.eng.some(e=>e.fire&&!e.out)?engOn[0]?'L ENG OFF':'L ENG START':null],['Period',()=>sim.spec.engines>1&&sim.eng.some(e=>e.fire&&!e.out)?engOn[1]?'R ENG OFF':'R ENG START':null],['KeyP',()=>grounded?parking?'PARK BRK OFF':'PARK BRK':null],['KeyU',()=>'HUD',1],['KeyT',()=>'TIME',1],['KeyJ',()=>'RADIO',1],['Backspace',()=>heli?null:elapsed-ejectAt<3?'PULL AGAIN':'EJECT',1]]
function drawer(open){
 tray.hidden=!open;$('#more').classList.toggle('lit',open);tray.textContent=''
 if(!open)return
 for(const [code,name,stay] of quick){
  const t=name();if(!t)continue
  const b=document.createElement('button');b.textContent=t;if(code==='Backspace')b.className='out'
  b.onclick=e=>{e.stopPropagation();command(code,true);drawer(!!stay)}
  tray.append(b)
 }
}
$('#more').onclick=e=>{e.stopPropagation();if(state==='air')drawer(tray.hidden)}
const calls=$('#calls')
let dialAt=0,towerState=null
function requests(page){
 const list=[],f=atc.field
 if(mode||!earth||boat.live||!f||!towerState)return list
 if(page==='divert'){
  const long=r=>111320*Math.hypot(r[4]-r[1],(r[5]-r[2])*Math.cos(r[1]/deg))
  for(const a of airportsNear(geo.lat,geo.lon,460).filter(a=>a.row!==earth.port&&a.row[10].some(r=>r[7]!==1&&(heli||long(r)>1500))).slice(0,6)){
   earth.land.frame.local(a.row[5],a.row[6],mapPt)
   list.push([fieldName(a.row)+'  '+(a.row[1]||a.row[0])+'  ·  '+h3(bearTo(mapPt.x,mapPt.z))+'°  ·  '+Math.round(Math.hypot(mapPt.x-pos.x,mapPt.z-pos.z)/1000)+' km'+(a.row[9]?'  ·  air base':''),()=>setBound({lat:a.row[5],lon:a.row[6],airport:a.row})])
  }
  return list
 }
 const quiet=atc.phase==='emergency'||atc.phase==='lost'
 if(f.hasField&&!quiet){
  if(grounded)list.push(['Request take-off','depart'])
  else{
   list.push(atc.busy?['Cancel the approach','cancel']:[(heli?'Request landing':'Request landing  ·  vectors')+'  ·  '+f.name,'land'])
   list.push(['Request low pass','pass'])
  }
 }
 if(!quiet&&!grounded&&!ops.live&&!crisis.live){
  if(bound)list.push(['Steer for '+bound.name,()=>{const far=Math.hypot(bound.x-pos.x,bound.z-pos.z);atc.point({ask:'request steer for '+bound.name+'.',reply:'steer '+h3(bearTo(bound.x,bound.z))+' for '+bound.name+', '+Math.max(1,Math.round(far/1000))+' km.'})}],['Cancel navigation',()=>{bound=null;note='NAVIGATION OFF';noteUntil=elapsed+2}])
  list.push(['Go to another airfield…',()=>dial(true,'divert')])
  if(skyway.live){
   const s={pos,hdg:yaw}
   list.push(['Traffic information',()=>atc.point({ask:'request traffic information.',reply:skyway.info(s)})])
   if(skyway.tanker)list.push([skyway.job?'Send the tanker away':'Call the tanker  ·  it comes to you',gas])
  }
 }
 list.push(['Radio check','check'])
 return list
}
function dial(open,page){
 calls.hidden=!open;$('#radio').classList.toggle('lit',open);calls.textContent=''
 if(!open)return
 const list=requests(page)
 if(!list.length){calls.hidden=true;$('#radio').classList.remove('lit');return}
 dialAt=elapsed
 const head=document.createElement('p');head.textContent=page==='divert'?'Nearest airfields':atc.field.hasField?atc.field.name+' tower':'Control';calls.append(head)
 list.forEach(([name,kind],i)=>{
  const b=document.createElement('button'),k=document.createElement('kbd');k.textContent=i+1;b.append(k,name)
  b.onclick=e=>{
   e.stopPropagation();dial(false);if(comm===0||comm===3)tune(1,1)
   if(typeof kind==='function'){kind();ding(880);return}
   const sent=ok=>{if(ok)ding(880);else{note='NO ANSWER ON THAT ONE';noteUntil=elapsed+2}}
   if(kind==='land'&&!heli){const at=earth;relief().then(r=>{if(state==='air'&&earth===at&&towerState)sent(atc.ask(kind,{...towerState,relief:r}))})}
   else sent(atc.ask(kind,towerState))
  }
  calls.append(b)
 })
}
async function relief(){
 const e=earth,sn=Math.sin(e.angle),cs=Math.cos(e.angle),pts=[],at=(k,leg,al,ac)=>pts.push([k,leg,e.x+sn*al+cs*ac,e.z-cs*al+sn*ac])
 for(const k of [-1,1]){
  for(let al=2000;al>=-13500;al-=1500){at(k,'out',al,k*3500);at(k,'out',al,k*6000)}
  for(let ac=5500;ac>=500;ac-=1000)at(k,'cut',-12000+(5500-ac)*.7,k*ac)
  for(let al=-13000;al<=-5000;al+=1600)at(k,'cut',al,0)
 }
 await Promise.race([Promise.all(pts.map(p=>e.land.need(p[2],p[3]).catch(()=>{}))),new Promise(r=>setTimeout(r,2500))])
 const out={'-1':{out:0,cut:0},1:{out:0,cut:0}}
 if(earth!==e)return out
 for(const p of pts){const h=Math.max(0,e.land.raw(p[2],p[3]))-e.base;out[p[0]][p[1]]=Math.max(out[p[0]][p[1]],h)}
 return out
}
function shelf(){
 const r=$('#radio'),f=$('#fuel');if(r.hidden)return
 const row=[$('#tele'),$('#deck'),$('#more')].filter(b=>b.offsetParent)
 if(row.length)r.style.right=Math.round(innerWidth-Math.min(...row.map(b=>b.getBoundingClientRect().left))+8)+'px'
 if(!f.hidden)f.style.right=Math.round(innerWidth-r.getBoundingClientRect().left+8)+'px'
}
$('#fuel').onclick=e=>{e.stopPropagation();gas()}
$('#radio').onclick=e=>{e.stopPropagation();if(state==='air')dial(calls.hidden)}
function screen(s){
 fight.quiet()
 state=s;input.stop();pilot={x:0,y:0};keys={};sx=sy=padX=padY=padR=0;deck.drop();drawer(false);dial(false);$('#after').hidden=true;$('#stick div').style.transform='';$('main').hidden=s!=='home';$('#flight').hidden=s==='home'||s==='photo';$('#photo').hidden=s!=='photo';setSound()
}
const blank=()=>({v:1,secs:0,flights:0,landings:0,best:0,traps:0,trapBest:0,bolters:0,kills:0,ejects:0,lost:0,busts:0,types:{},rows:[]})
let journal=blank(),entry=null,entryKept=false,entryIn=0,noted=null
try{const m=JSON.parse(localStorage.vayuLog||'null');if(m&&m.v===1)journal={...journal,...m}}catch{}
function logSave(){try{localStorage.vayuLog=JSON.stringify(journal)}catch{}}
function logOpen(){
 entry=mode===0?{d:Date.now(),a:frames[plane].name,m:sortie().name,p:earth?earth.ship?'Arabian Sea':String(chosen&&chosen.name||'').split('·')[0].trim().slice(0,28):'Training range',s:0,r:'',k:0}:null
 entryKept=false;entryIn=0;noted=null
}
function logKeep(){
 if(!entry||!(entry.s>=20||entry.r))return
 if(!entryKept){entryKept=true;journal.flights++;journal.rows.unshift(entry);journal.rows.length=Math.min(journal.rows.length,40)}
 const more=entry.s-entryIn
 entryIn=entry.s;journal.secs+=more;journal.types[entry.a]=(journal.types[entry.a]||0)+more
 logSave()
}
function logReport(r){
 if(!entry||r.mid||!r.grade)return
 const t=r.title||''
 if(t.startsWith('ARRESTED')){journal.traps++;journal.trapBest=Math.max(journal.trapBest,r.score||0)}
 else if(t.startsWith('LANDING')){journal.landings++;journal.best=Math.max(journal.best,r.score||0)}
 entry.r=r.grade+(r.score!=null?'  ·  '+r.score:'')
 logKeep()
}
function logbook(){
 const hm=v=>{const m=Math.round(v/60);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')},ms=v=>Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0'),safe=t=>String(t).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))
 const tile=(name,value,extra)=>'<div><small>'+name+'</small><b>'+value+'</b>'+(extra?'<i>'+extra+'</i>':'')+'</div>'
 const day=d=>new Date(d).toLocaleDateString('en-GB',{day:'2-digit',month:'short'}).toUpperCase()
 const types=Object.entries(journal.types).sort((a,b)=>b[1]-a[1]).map(([n,v])=>safe(n)+'  '+hm(v)).join('  ·  ')
 const rows=journal.rows.slice(0,12).map(r=>'<li><b>'+day(r.d)+'  ·  '+safe(r.a)+'  ·  '+safe(r.m)+(r.p?'  ·  '+safe(r.p):'')+'</b><span>'+safe(r.r||'Flight')+'</span><em>'+ms(r.s)+'</em></li>').join('')
 const wipe=()=>modal('Clear the logbook?','<p>Every hour and entry kept on this device will be erased.</p>',[['Keep it',logbook],['Erase',()=>{journal=blank();if(entry){entry.s=0;entryIn=0;entryKept=false}logSave();logbook()}]])
 modal('Logbook',journal.flights?'<div class="tiles">'+tile('Hours',hm(journal.secs))+tile('Flights',journal.flights)+tile('Landings',journal.landings,journal.best?'best '+journal.best:'')+tile('Deck traps',journal.traps,journal.trapBest?'best '+journal.trapBest:journal.bolters?journal.bolters+(journal.bolters>1?' bolters':' bolter'):'')+tile('Kills',journal.kills)+tile('Losses',journal.lost,journal.ejects?journal.ejects+(journal.ejects>1?' ejections':' ejection'):'')+'</div><p class="types">'+types+(journal.tanks?'  ·  '+journal.tanks+(journal.tanks>1?' air refuellings':' air refuelling'):'')+(journal.spots?'  ·  '+journal.spots+' aircraft met up close':'')+(journal.busts?'  ·  '+journal.busts+(journal.busts>1?' airspace violations':' airspace violation'):'')+'</p><ol class="log">'+rows+'</ol>':'<p>Nothing logged yet. Every sortie in the real simulator is written up here: hours, landings, deck traps and kills. It is kept on this device only.</p>',[['Close',()=>{}],...(journal.flights?[['Clear logbook',wipe]]:[])])
}
addEventListener('pagehide',logKeep)
function home(){
 logKeep();entry=null;skyway.reset()
 for(const p of planes)if(p.sweep)p.sweep(.785)
 fight.reset();crisis.reset();ops.reset();lab.stop();$('#card').hidden=true;{const st=frames[plane];if(sim.spec!==st){sim.spec=st;sim.build()}}if(before){({day,night,weather}=before);before=null;lighting()}sentinel.stop();env.corridor(false);fireworks.reset();boom.reset();seat.reset();ghost=null;shadow.visible=false;earth?.dispose();earth=null;env.earth(null);gear.visible=false;$('#credits').textContent='';screen('home');jet.visible=true;gates.visible=false;cam.up.set(0,1,0);ctx.clearRect(0,0,w,h);trails.forEach(o=>o.visible=false);comms.reset()
}
function resume(){screen(seat.active?'eject':wreckAt?'crash':'air');try{speechSynthesis.resume()}catch{}}
function pause(){
 logKeep()
 screen('paused');try{speechSynthesis.pause()}catch{}
 modal('Flight paused','',[['Resume',resume],['Photo mode',photo],...(fight.active&&!fight.free&&!mode?[['How to engage',()=>engage(pause)]]:[]),...(boat.live&&!mode?[['How to fly from the ship',()=>aboard(pause)]]:[]),['Controls',controls],['World map / Teleport',trip],['Simulator setup',()=>setup(pause)],['Time of day',()=>{cycle();pause()}],['Sound, radio and music',()=>mixer(pause)],['Restart',start],['Main menu',home]])
}
$('#pause').onclick=pause
let shot=null
const subject=()=>wreckAt||(seat.active?seat.pos:pos)
function photo(){
 const f=subject(),o=cam.position.clone().sub(f),d=o.length()
 dialog.close();screen('photo');$('#center').hidden=true;ctx.clearRect(0,0,w,h)
 shot={yaw:Math.atan2(o.x,o.z),pitch:Math.asin(clamp(o.y/Math.max(d,.01),-1,1)),dist:clamp(d,spec.length*1.3,700),near:spec.length*.6}
 if(!wreckAt&&!seat.active)jet.visible=true
 $('#photo').classList.remove('quiet');clearTimeout(photo.fade);photo.fade=setTimeout(()=>$('#photo').classList.add('quiet'),4200)
}
function photoView(){
 const f=subject(),c=Math.cos(shot.pitch)
 cam.position.set(f.x+Math.sin(shot.yaw)*c*shot.dist,f.y+Math.sin(shot.pitch)*shot.dist,f.z+Math.cos(shot.yaw)*c*shot.dist)
 if(earth){const floor=height(cam.position.x,cam.position.z)+1.4;if(cam.position.y<floor)cam.position.y=floor}
 cam.up.set(0,1,0);cam.lookAt(f);cam.updateMatrixWorld()
}
{
 const box=$('#photo'),held=new Map();let spread=0
 box.onpointerdown=e=>{if(e.target.closest('button'))return;box.setPointerCapture(e.pointerId);held.set(e.pointerId,[e.clientX,e.clientY]);spread=0;box.classList.add('quiet')}
 box.onpointermove=e=>{
  const p=held.get(e.pointerId);if(!p||!shot)return
  if(held.size===1){shot.yaw-=(e.clientX-p[0])*.006;shot.pitch=clamp(shot.pitch+(e.clientY-p[1])*.005,-1.25,1.45)}
  p[0]=e.clientX;p[1]=e.clientY
  if(held.size===2){const [a,b]=[...held.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(spread&&d>1)shot.dist=clamp(shot.dist*spread/d,shot.near,900);spread=d}
 }
 box.onpointerup=box.onpointercancel=e=>{held.delete(e.pointerId);spread=0}
 box.addEventListener('wheel',e=>{e.preventDefault();if(shot)shot.dist=clamp(shot.dist*Math.exp(e.deltaY*.0012),shot.near,900)},{passive:false})
 $('#unphoto').onclick=()=>resume()
 $('#snap').onclick=()=>{
  if(!shot)return
  const keep=renderer.getPixelRatio();renderer.setPixelRatio(Math.min(3,Math.max(keep,Math.sqrt(7500000/(w*h)))));photoView();render()
  const src=renderer.domElement,c=document.createElement('canvas'),g=c.getContext('2d'),size=Math.max(13,Math.round(src.height*.017)),pad=Math.round(size*1.1)
  c.width=src.width;c.height=src.height;g.drawImage(src,0,0);renderer.setPixelRatio(keep)
  g.font=size+'px C';g.textAlign='right';g.textBaseline='bottom';g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=size*.4;g.fillStyle='rgba(255,255,255,.78)'
  g.fillText('VAYU  ·  '+(earth?'Imagery © Esri, Maxar, Earthstar Geographics':'vayu-flight.vercel.app'),c.width-pad,c.height-pad*.8)
  c.toBlob(b=>{
   if(!b)return
   const name='vayu-'+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'.jpg',file=new File([b],name,{type:'image/jpeg'})
   if(coarse&&navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({files:[file]}).catch(()=>{});return}
   const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  },'image/jpeg',.93)
  ding(880)
 }
}
document.querySelectorAll('#after button').forEach(b=>b.onclick=()=>({again:start,map:trip,menu:home})[b.dataset.act]())
dialog.oncancel=e=>{e.preventDefault();if(pending){dialog.querySelector('button').click();return}dialog.close();if(state==='paused')resume();else if(state==='end')home()}
function finish(title,msg){
 screen('end');ding(920);modal(title,'<p>'+msg+'</p>',[['Fly again',start],...(mode===1?[['Next lesson',()=>{lesson=choice.lesson=(lesson+1)%lessons.length;strips();keep();start()}]]:[]),['Main menu',home]])
}
const gates=new T.Group();scene.add(gates)
const ringGeo=new T.TorusGeometry(145,4,8,80)
for(let i=0;i<14;i++){
 let o=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xff8821,transparent:true}))
 let z=-(i+1)*1040,x=1350*Math.sin(z*.00061)+490*Math.sin(z*.0012)
 o.position.set(x,730+230*Math.cos(i*.84),z);gates.add(o)
}
const trails=[-1,1].map(s=>{
 let g=new T.BufferGeometry(),a=new Float32Array(54*3),c=[]
 for(let i=0;i<54;i++)c.push(1,1,1,1-i/54)
 g.setAttribute('position',new T.BufferAttribute(a,3));g.setAttribute('color',new T.Float32BufferAttribute(c,4))
 let o=new T.Line(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));o.frustumCulled=false;scene.add(o);return o})
function start(){
 logKeep();logOpen()
 bound=null;swapAt=-99;fieldAt=0
 if(earth){earth.home();zones=PLACES.filter(q=>q[4]).map(q=>{earth.land.frame.local(q[1],q[2],mapPt);return{name:q[0].replace(/ (atomic power station|space centre)$/,''),kind:q[3],x:mapPt.x,z:mapPt.z,r:q[4]*1000,state:0,at:0,far:1e9,to:0}})}else zones=[]
 earth?.crew(0)
 engine();wreckAt=null;seat.reset();ghost=null;screen('air');view=0;input.reset();deck.reset();$('#flight').classList.remove('down','done')
 env.corridor(!mode&&!earth&&zone===0)
 airborne=0;landing=null;report=null;washAt=0;strain=redout=vapour=0;machWas=9;marks=null;surge=0;casWas=0;cardAt=-1;$('#card').hidden=true
 lockedBurn=airbrake=false;flares=12;lastBurst=-10;followerBank=0;fireworks.reset();boom.reset();jet.visible=true
 cam.clearViewOffset();cam.up.set(0,1,0);cam.far=earth&&!mode?900000:42000;cam.near=earth&&!mode?.6:.45
 gates.visible=mode===2;passed=0
 pos.set(0,mode===2?960:mode===1?3800:zone?900:1650,0)
 startY=pos.y;rot.identity();if(mode===2)jet.lookAt(pos.clone().multiplyScalar(2).sub(gates.children[0].position))
 follow.copy(rot);speed=232;throttle=.68;bank=pitch=yaw=rollRate=pitchRate=elapsed=step=progress=originHeading=0;level=false
 trails.forEach(o=>o.geometry.attributes.position.array.fill(0))
 coach.textContent=''
 gForce=1;gear.visible=false;gearDown=false;grounded=false
 $('#more').hidden=mode!==0;$('#radio').hidden=mode!==0||!earth||!!earth.ship;$('#fuel').hidden=true;$('#fuel').classList.remove('lit');gasOn=false;shelf();$('#gear').hidden=mode!==0||heli;$('#flight').classList.toggle('heli',heli&&!mode);$('#plabel').textContent=heli&&!mode?'COL':'THR'
 if(mode===0)freeStart();else{fight.reset();crisis.reset();online=true;gearFraction=aoa=sideslip=0;stall=false;vs=0}
 if(planes[plane].swing)planes[plane].swing(mode?.6:sim.mach,99,!mode&&sim.gearPos>.5)
 if(mode===0&&earth&&!earth.ship&&!chosen.combat&&!chosen.crisis&&!chosen.mission&&!chosen.rig)skyway.begin({field:{x:earth.x,z:earth.z,angle:earth.angle,length:earth.length,base:earth.base},pos,hdg:yaw,jets:!heli,types:airframes.length});else skyway.reset()
 $('#fuel').hidden=!skyway.tanker||$('#radio').hidden;shelf()
 if(mode===0&&earth&&!earth.ship){const row=chosen.airport;atc.begin({name:chosen.call||(row?(row[3]||row[2]).split(/[,(\/]/)[0].trim():'Area'),runway:earth.ident,wind:{dir:270,kt:windSpeed*1.944},start:chosen.start,taxi:taxi?()=>!!(taxi===null||taxi.near):null,hasField:!!row,glide:sim.spec.glide,heli,quiet:!!chosen.combat&&chosen.start!=='ground'||chosen.start==='far'})}else comms.reset()
 if(mode===0&&earth&&earth.ship){atc.quit(chosen.start);boat.begin({ship:earth.ship,sim,spec:sim.spec,heli,start:chosen.start,circuit,wind:windSpeed})}
 if(mode===0&&earth&&chosen.combat&&fight.bandits.length){const b=fight.bandits[0].sim.pos;sentinel.begin({count:chosen.combat.count,setup:chosen.combat.setup,drone:!chosen.combat.skill,range:b.distanceTo(pos),bearing:Math.atan2(b.x-pos.x,-(b.z-pos.z))*deg})}else sentinel.stop()
 forward.set(0,0,-1).applyQuaternion(rot);up.set(0,1,0).applyQuaternion(rot);right.set(1,0,0).applyQuaternion(rot)
}
function camera(){input.reset();view=(view+1)%3}
function eject(){
 if(seat.active||state!=='air')return
 if(elapsed-ejectAt>=3){ejectAt=elapsed;note='EJECT ARMED  ·  PULL AGAIN TO GO';noteUntil=elapsed+3;ding(880);return}
 const glass=[];jet.traverse(o=>{if(o.isMesh&&o.material.isMeshPhysicalMaterial)glass.push(o)})
 punchOut={kmh:ias*3.6,agl,sink:-vs,bank:Math.abs(bank)*deg,flat:up.y,ground:grounded}
 if(entry){journal.ejects++;journal.lost++;entry.r='Ejected';logKeep()}
 jet.visible=true
 seat.fire({pos,quat:rot,vel:sim.vel,forward,offset:new V(0,spec.length*.086-.72,-spec.length*.222+.12),glass})
 ghost={down:false,roll:(Math.random()<.5?-1:1)*(.1+Math.random()*.16),az:yaw-1.15,spin:0,far:0,d:Math.min(19,cam.position.distanceTo(pos))}
 trails.forEach(o=>o.visible=false);planes.find(p=>p.jet===jet).cone.visible=false
 state='eject';input.stop();input.reset();keys={};sx=sy=padX=padY=padR=0;deck.drop();view=0;fight.lose();fight.quiet();doomAt=0;doomed=false
 hold=null;level=false;hdgHold=false;report=null;landing=null
 cam.clearViewOffset();$('#flight').classList.add('down');$('#flight').classList.remove('done');$('#flight').classList.remove('pit');coach.textContent=''
 burst(3600,400,2.2,.14,'highpass');burst(1100,90,3.6,.9)
 boat.down('eject',{pos});atc.ejected('out',where(pos))
}
function verdict(){
 const o=punchOut,r=seat.result,rows=[],fast=o.kmh>1100,m=aviation?3.28084:1,u=aviation?' ft':' m'
 rows.push(['Speed at ejection',aviation?Math.round(o.kmh/1.852)+' kt':Math.round(o.kmh)+' km/h',fast?2:o.kmh>850?1:0])
 rows.push(['Height above ground',o.ground?'On the ground':Math.round(o.agl*m)+u,o.agl<60&&!o.ground?1:0])
 rows.push(['Attitude',o.flat<-.2?'Inverted':o.bank>60?Math.round(o.bank)+'° bank':'Upright',o.flat<-.2?2:o.bank>60?1:0])
 rows.push(['Sink rate',Math.max(0,o.sink).toFixed(1)+' m/s',o.sink>30?2:o.sink>12?1:0])
 rows.push(['Main chute',r.opened?'Open at '+Math.round(r.opened.agl*m)+u:'Never opened',r.opened&&r.alive?0:2])
 rows.push(['Landing',r.alive?r.sink.toFixed(1)+' m/s  ·  '+(r.water?'in the water':'on land'):'Not survivable',r.alive?(r.water?1:0):2])
 rows.push(['Aircraft',ghost.down?'Destroyed':grounded?'Parked where you left it':'Still flying',ghost.down?2:1])
 if(crisis.live)rows.unshift(['Emergency',crisis.title[0]+crisis.title.slice(1).toLowerCase(),0])
 return {title:'EJECTION  ·  '+spec.name.toUpperCase(),score:null,bad:!r.alive,grade:!r.alive?'Outside the seat envelope':fast?'Alive, but hurting':r.water?'Wet, but alive':'Good chute',rows}
}
const seatWind=new V()
function ejectView(dt){
 elapsed+=dt
 ops.idle(dt,{pos});ops.frame(dt);if(skyway.live){skyway.update(dt,{pos},true);skyway.drain()}
 const g=ghost
 if(!g.down){
  ctl.pitch=damp(ctl.pitch,.05,.8,dt);ctl.roll=damp(ctl.roll,g.roll,.8,dt);ctl.yaw=0;ctl.hold=null;ctl.level=false;ctl.turn=null;ctl.assist=ctl.autoLevel=false;ctl.brake=ctl.airbrake=0
  const n=Math.ceil(dt*90)
  for(let i=0;i<n&&!g.down;i++){
   sim.update(dt/n,ctl);battle(dt/n,false)
   for(const e of sim.events){if(e.type==='crash'){g.down=true;g.water=e.kind==='water'}else if(e.type==='sparks')boom.sparks(e.x,e.y,e.z)}
   sim.events.length=0
  }
  sync()
  if(!g.down&&(env.hit(pos)||earth&&!grounded&&agl<450&&earth.hit(pos.x,pos.y,pos.z)))g.down=true
  g.far=pos.distanceTo(seat.pos)
  if(g.down){
   boom.fireball(pos,sim.vel,g.water,Math.max(0,height(pos.x,pos.z)),{dim:night?.28:day?1:.8,ground:height})
   jet.visible=false;trails.forEach(o=>o.visible=false);plumes(0,0,elapsed)
   burst(700,50,4.2*clamp(1.6-g.far/2500,.15,1),3)
   atc.ejected('jet',where(pos))
   if(report){report=verdict();reportAt=elapsed-9}
  }else{
   gear.visible=gearFraction>.01
   plumes(sim.eng.map(e=>Math.min(1,clamp((e.rpm-.62)/.38,0,1)+e.ab*.45)),sim.eng.map(e=>e.rpm>.98?e.ab:0),elapsed)
  }
 }
 air.wind(seatWind,seat.pos,elapsed)
 for(const e of seat.update(dt,{ground:air.ground,water:(x,z)=>air.surface(x,z)===2,wind:seatWind,rho:y=>{atmosphere(y,air0);return air0.rho},dust:(x,y,z)=>boom.puff(x,y,z,true)})){
  if(e==='drogue')burst(1800,500,.7,.25,'bandpass')
  if(e==='chute'){burst(260,70,2.4,.7);atc.ejected('chute')}
  if(e==='land'){burst(160,50,1.6,.3);atc.ejected('land',where(seat.pos))}
  if(e==='splash'){burst(900,200,1.8,.8);boom.puff(seat.pos.x,seat.pos.y,seat.pos.z,false);atc.ejected('water',where(seat.pos))}
  if(e==='impact'){burst(140,40,2.6,.5);for(let i=0;i<4;i++)boom.puff(seat.pos.x,seat.pos.y,seat.pos.z,true);atc.ejected('lost',where(seat.pos))}
 }
 if(seat.result&&!report){report=verdict();reportAt=elapsed}
 const f=seat.focus,phase=seat.phase
 if(phase==='down'){const turn=seat.side-g.az-g.spin;g.spin+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*1.4))}
 else if(phase==='chute')g.spin+=dt*.05
 const az=g.az+g.spin+input.yaw,el=clamp((phase==='down'?.16:.22)+input.tilt,-1.25,1.35)
 g.d=damp(g.d,seat.span*input.distance,phase==='chute'?1.3:2.6,dt)
 cam.position.set(f.x-Math.sin(az)*Math.cos(el)*g.d,f.y+Math.sin(el)*g.d,f.z+Math.cos(az)*Math.cos(el)*g.d)
 cam.position.y=Math.max(cam.position.y,Math.max(0,height(cam.position.x,cam.position.z))+1.6)
 cam.up.set(0,1,0);cam.fov=damp(cam.fov,58,2,dt);cam.updateProjectionMatrix();g.lift=damp(g.lift||0,phase==='down'?2.7:0,1.5,dt);cam.lookAt(f.x,f.y+g.lift,f.z)
 if(g.down)battle(dt,false)
 boom.update(dt);fireworks.update(dt,renderer.domElement.height,pos,forward,right,up,0);warView(dt)
 if(audio)updateAudio({power:g.down?0:spool*clamp(1-g.far/1800,0,1),speed:phase==='down'?0:phase==='chute'?46:seat.vel.length(),view:0,weight:spec.mass/25400,burn:0,brake:0,grounded:false,gearDown:false,t:elapsed,load:1})
 ctx.clearRect(0,0,w,h)
 talking=comms.tick(dt);paint.talk(talking,w)
 if(report){paint.card(report,elapsed-reportAt,w,h);if(elapsed-reportAt>1.6)$('#after').hidden=false}
 const m=aviation?3.28084:1,u=aviation?' ft':' m',high=Math.round(seat.agl*m)+u+' above ground'
 coach.textContent=phase==='seat'?'EJECTING':phase==='drogue'?'DROGUE OUT  ·  '+high:phase==='chute'?(seat.open<1?'CHUTE OPENING':'GOOD CHUTE')+'  ·  '+high+'  ·  '+Math.max(0,-seat.vel.y).toFixed(1)+' m/s down'+(seat.rate>1.5?'  ·  time ×'+Math.round(seat.rate):''):(seat.result.alive?seat.result.water?'IN THE WATER  ·  DINGHY OUT':'DOWN SAFE':'NO CHUTE')+(coarse?'':'  ·  R  fly again  ·  M  map  ·  Esc  menu')
}
$('#cam').onclick=camera
{const f=$('#fire'),off=()=>{f.classList.remove('on');fight.trigger(false)}
 f.onpointerdown=e=>{e.preventDefault();try{f.setPointerCapture(e.pointerId)}catch{}f.classList.add('on');if(state==='air')fight.trigger(true)}
 f.onpointerup=f.onpointercancel=f.onlostpointercapture=off;f.oncontextmenu=e=>e.preventDefault()
 $('#wpn').onclick=()=>command('Tab');$('#tgt').onclick=()=>{fight.next();ding(560)}}
function command(code,soft){
 if(!calls.hidden){
  if(/^Digit[1-9]$/.test(code)){const b=calls.querySelectorAll('button')[+code.slice(-1)-1];if(b)b.click();return}
  if(code==='Escape'||code==='Backslash'){dial(false);return}
 }
 if(code==='Backslash'&&!mode&&!$('#radio').hidden){dial(true);return}
 if(code==='Slash'&&!mode){gas();return}
 if(code==='Escape'||code==='KeyP'&&!grounded&&!soft)pause()
 if(code==='KeyP'&&grounded)parking=!parking
 else if(code==='KeyP'&&soft){note='PARKING BRAKE  ·  ON THE GROUND ONLY';noteUntil=elapsed+2.5}
 if(code==='KeyI')power(-1)
 if(code==='Comma')power(0)
 if(code==='Period')power(1)
 if(code==='KeyC')camera()
 if(code==='Enter')fight.trigger(true)
 if(code==='Tab'&&!mode&&fight.active){const k=fight.cycle();if(!fight.armed)fight.arm(true);note=k==='GUN'?fight.kit.gun.name+'  ·  '+(endless?'∞':fight.rounds)+' ROUNDS':k==='BOMB'?'250 KG BOMBS  ·  '+fight.bombs+' LEFT':fight.kit.ir.name+'  ·  '+fight.heaters+' LEFT';noteUntil=elapsed+2.5}
 if(code==='KeyY'&&!mode&&fight.active){note=fight.arm()?'MASTER ARM ON':'MASTER ARM SAFE';noteUntil=elapsed+2}
 if(code==='Backquote')fight.next()
 if(code==='KeyX')changeControl('flare')
 if(code==='KeyZ')input.reset()
 if(/^Digit[0-9]$/.test(code)){changeControl('throttle',Number(code.slice(-1))/9);split=[0,0]}
 if(code==='KeyS'){lockedBurn=airbrake=false;leverBurn=[false,false]}
 if(code==='KeyW'){airbrake=false;if(throttle>.995&&(mode||online)&&!(heli&&!mode)){lockedBurn=!lockedBurn;leverBurn=[false,false];note=lockedBurn?'AFTERBURNER LOCKED':'AFTERBURNER OFF';noteUntil=elapsed+2.5}}
 if(code==='KeyR')start()
 if(code==='KeyL'){level=true;hold=null;hdgHold=false;if(heli&&!mode){note='AUTO HOVER';noteUntil=elapsed+2}}
 if(code==='SpeedBrake'){airbrake=!airbrake;if(airbrake){lockedBurn=false;leverBurn=[false,false]}}
 if(code==='Units'){aviation=!aviation;note=aviation?'UNITS  ·  KNOTS / FEET':'UNITS  ·  KM/H / METRES';noteUntil=elapsed+2}
 if(code==='Minus')knob('hdg',-5)
 if(code==='Equal')knob('hdg',5)
 if(code==='BracketLeft')knob('alt',-2)
 if(code==='BracketRight')knob('alt',2)
 if(code==='KeyM')trip()
 if(code==='KeyT')cycle()
 if(code==='KeyO')overcast()
 if(code==='KeyV'){input.reset();view=view===3?0:3}
 if(code==='KeyU'){hudMode=(hudMode+1)%3;note=['HUD  ·  FULL','HUD  ·  DECLUTTER','HUD  ·  OFF'][hudMode];noteUntil=elapsed+2;trim()}
 if(code==='KeyJ')tune(comm+1)
 if(code==='Semicolon'){tunes.next();save()}
 if(code==='Quote')tunes.skip()
 if(code==='KeyN'){deck.show(!deck.shown);trim()}
 if(!mode){
 if(code==='KeyG')changeGear()
 if(code==='KeyF'){if(sim.spec.flapCl)flaps=(flaps+1)%3;else{note=heli?'NO FLAPS ON A HELICOPTER':'NO FLAP LEVER  ·  SLATS ARE AUTOMATIC';noteUntil=elapsed+2.5}}
 if(code==='KeyH'){hold=hold===null?(elapsed-altPinAt<20?apAlt:pos.y):null;if(hold!==null){apAlt=hold;level=false}else altPinAt=-99}
 if(code==='KeyK'&&!heli){hdgHold=!hdgHold;if(hdgHold)level=false;else hdgPinAt=-99;note=hdgHold?'HEADING HOLD  ·  '+String(Math.round(apHdg)%360).padStart(3,'0'):'HEADING HOLD OFF';noteUntil=elapsed+2}
 if(code==='Backspace'){if(heli){note='NO EJECTION SEAT  ·  FLY IT DOWN';noteUntil=elapsed+3;ding(220)}else eject()}
 }
}
onkeydown=e=>{
 if(dialog.open)return
 if(state==='home'){if(e.code==='Enter'&&document.activeElement.tagName!=='BUTTON')launch();if(e.key==='?')controls();if(e.code==='ArrowDown'||e.code==='ArrowUp'){pick=(pick+(e.code==='ArrowDown'?1:sorties.length-1))%sorties.length;mode=sortie().mode;suit();strips();labels();keep();ding()}if(e.code==='ArrowLeft')$('#prev').click();if(e.code==='ArrowRight')$('#next').click();return}
 if(state==='photo'){if(e.code==='Escape')resume();if(e.code==='Enter'||e.code==='Space')$('#snap').click();return}
 if(state==='crash'||state==='eject'){if(e.code==='KeyR')start();if(e.code==='KeyM')trip();if(e.code==='Escape')pause();return}
 if(state!=='air')return
 e.preventDefault();keys[e.code]=1;if(e.repeat&&!/^(Minus|Equal|Bracket)/.test(e.code))return
 command(e.code)
 if(e.key==='?'){pause();controls()}
}
onkeyup=e=>{keys[e.code]=0;if(e.code==='Enter')fight.trigger(false)}
onblur=()=>{if(state==='air'||state==='crash'||state==='eject')pause()}
let stick=$('#stick')
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
stick.onpointermove=e=>{
 if(!stick.hasPointerCapture(e.pointerId))return
 let r=stick.getBoundingClientRect();sx=clamp((e.clientX-r.left-62)/44,-1,1);sy=clamp((e.clientY-r.top-62)/44,-1,1)
 stick.firstChild.style.transform='translate('+sx*40+'px,'+sy*40+'px)'
}
stick.onlostpointercapture=()=>{sx=sy=0;stick.firstChild.style.transform=''}
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.key]=1};b.onlostpointercapture=()=>keys[b.dataset.key]=0})
const key=k=>keys[k]||0
function physics(dt){
 elapsed+=dt
 let a=sx+padX+pilot.x+(key('KeyD')||key('ArrowRight'))-(key('KeyA')||key('ArrowLeft')),p=sy+padY+pilot.y+key('ArrowDown')-key('ArrowUp'),r=clamp(key('KeyE')-key('KeyQ')+padR,-1,1)
 if(window.vayu.fly){const c=window.vayu.fly(dt);if(c){if(c.roll!=null)a=c.roll;if(c.pitch!=null)p=c.pitch;if(c.yaw!=null)r=c.yaw;if(c.throttle!=null){throttle=c.throttle;split=[0,0]}if(c.brake!=null)keys.KeyB=c.brake?1:0}}
 a=clamp(a,-1,1);p=clamp(p,-1,1);if(thumbs()&&!mode&&(grounded||heli&&speed<14)){r=clamp(r+a,-1,1);if(heli&&!grounded)a=0}handX=a;handY=p;handR=r
 if(mode===1&&lesson<2){
 if((step===0||step===3)&&Math.abs(pitch)>.39&&pitch*p>0)p=0
 if(step===1&&a>0&&bank<-.69)a=.18
 if(step===1&&bank<-.76&&a>0)a=.001
 }
 if(a||p||r)level=false
 {const push=key('KeyW')-key('KeyS')
 if(heli&&!mode&&!direct){
  if(push){throttle=clamp(throttle+dt*push*.9,0,1);hold=null;sprung=true}
  else if(sprung&&(!grounded||throttle>.5)){throttle+=clamp(.5-throttle,-dt*1.7,dt*1.7);if(Math.abs(throttle-.5)<1e-4){throttle=.5;sprung=false}}
  else sprung=false
 }else throttle=clamp(throttle+dt*push*.41,0,1)
 if(push>0&&throttle>=1||push<0&&throttle<=0||key('Space')){split[0]=damp(split[0],0,5,dt);split[1]=damp(split[1],0,5,dt)}}
 boost=(lockedBurn||!!key('Space')||leverBurn[0]&&leverBurn[1])&&(mode||online)&&!(heli&&!mode)
 if(boost&&!mode)throttle=Math.min(1,throttle+dt*1.8)
 if(mode===0){dynamics(dt,a,p,r);return}
 let authority=clamp(speed/160,.33,1)
 rollRate=damp(rollRate,a? -a*2.17:(assist&&!(mode===1&&lesson>=3)&&!(p&&Math.abs(bank)>2.6))||level?clamp(-bank*2.4,-1.85,1.85):0,7,dt)
 pitchRate=damp(pitchRate,level?clamp(-pitch*2,-.68,.68):p*.79*authority,6,dt)
 jet.rotateZ(rollRate*dt);jet.rotateX(pitchRate*dt);jet.rotateY(-r*.36*dt)
 jet.rotateOnWorldAxis(new V(0,1,0),dt*(Math.sin(bank)*.43*authority))
 forward.set(0,0,-1).applyQuaternion(rot);up.set(0,1,0).applyQuaternion(rot);right.set(1,0,0).applyQuaternion(rot)
 bank=Math.atan2(right.y,up.y);pitch=Math.asin(clamp(forward.y,-1,1));yaw=Math.atan2(forward.x,-forward.z)
 speed=clamp(speed+dt*((boost?468:65+throttle*278)-speed)*.22-dt*(forward.y*34+Math.abs(pitchRate)*17+((key('KeyB')||airbrake)?89:0)),52,490)
 pos.addScaledVector(forward,speed*dt);vs=forward.y*speed-Math.max(0,97-speed)*1.35;pos.y-=Math.max(0,97-speed)*1.35*dt
 gForce=1+Math.abs(pitchRate)*speed*.044+Math.abs(Math.sin(bank))*1.8
 agl=pos.y-Math.max(0,height(pos.x,pos.z))
 if(agl<4){wreck(height(pos.x,pos.z)<0?'Hit the water':'Hit the ground',height(pos.x,pos.z)<0);return}
 if(mode===1)academy(dt)
 else if(mode===2)race()
 else coach.textContent=elapsed<7?(coarse?'Drag to steer  ·  Pull down to climb':'↓ Climb    ·    ↑ Dive    ·    A / D Roll    ·    Space Boost    ·    C Camera'):''
}
function academy(dt){
 let tip='',done=false
 const pull=coarse?'Pull stick down':'Hold ↓',push=coarse?'Push stick up':'Hold ↑',roll=coarse?'Stick right':'Hold D'
 if(lesson<2){
 let sign=lesson===0?1:-1,delta=sign*(pos.y-startY)
 if(step===0){tip=(pitch*sign>.37?'Release pitch and hold course':sign>0?pull+' to climb and trade speed for height':push+' to dive and build speed')+'  ·  '+Math.max(0,Math.round(delta))+' / 230 m'
 if(delta>230){step++;level=true;originHeading=yaw;ding()}}
 else if(step===1){
 let angle=Math.atan2(Math.sin(yaw-originHeading),Math.cos(yaw-originHeading))*deg
 tip=roll+' to bank and turn right'
 tip+='  ·  '+Math.round(angle)+'° / 40°'
 if(angle>=40){level=true;step++;ding()}}
 else if(step===2){tip='Release roll to level the wings';if(Math.abs(bank)<.15)step++}
 else {tip=(delta>0?(sign>0?push:pull):(sign>0?pull:push))+' to return to '+startY+' m  ·  '+Math.round(pos.y)+' m'
 if(Math.abs(delta)<85){done=true}}
 }else if(lesson===2||step===1){
 progress-=rollRate*dt
 let target=lesson===2?360:180
 tip=roll+' to roll right  ·  '+Math.max(0,Math.round(progress*deg))+'° / '+target+'°'
 if(progress*deg>=target-12&&Math.abs(bank)<.4)done=true
 }else{
 progress+=pitchRate*dt
 let target=lesson===3?360:180
 tip=pull+' through the '+(lesson===3?'loop':'half loop')+'  ·  '+Math.max(0,Math.round(progress*deg))+'° / '+target+'°'
 if(progress*deg>=target-6){if(lesson===3)done=true;else{step=1;progress=0;ding()}}
 }
 coach.innerHTML='<b>'+lessons[lesson]+'</b> &nbsp; '+tip
 if(done)finish('Lesson complete',lessons[lesson]+' completed in '+elapsed.toFixed(1)+' s.')
}
function race(){
 let gate=gates.children[passed]
 if(pos.distanceTo(gate.position)<146&&Math.abs(pos.z-gate.position.z)<40){gate.visible=false;passed++;ding()
 if(passed===14){
 let best=elapsed
 try{let k='vayu'+zone;best=Math.min(elapsed,Number(localStorage[k])||Infinity);localStorage[k]=best}catch{}
 finish('Course complete','14 gates  ·  '+elapsed.toFixed(2)+' s<br>Personal best  ·  '+best.toFixed(2)+' s');return}
 gate=gates.children[passed]}
 gates.children.forEach((o,i)=>{o.visible=i>=passed&&i<passed+5;o.material.opacity=i===passed?1:.48;o.material.color.set(i===passed?0xff8218:0xffffff)})
 coach.innerHTML='<b>GATE '+(passed+1)+' / 14</b> &nbsp; '+Math.round(pos.distanceTo(gate.position))+' m &nbsp; • &nbsp; '+elapsed.toFixed(2)+' s'
}
const shadow=new T.Mesh(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({color:0x070f1a,transparent:true,depthWrite:false,opacity:.44}))
shadow.visible=false;shadow.rotation.order='YXZ';shadow.rotation.x=-pi/2;scene.add(shadow)
function flight(dt){
 if(planes[plane].swing)planes[plane].swing(mode?speed/340:sim.mach,dt,!mode&&gearFraction>.5)
 if(!mode){
 advice()
 gear.visible=gearFraction>.01
 {const g=1-gearFraction*gearFraction*(3-2*gearFraction),stuck=crisis.leg<0?-1:crisis.leg===1?0:2;gear.children.forEach((leg,i)=>{const k=i===stuck?1:g;leg.rotation.x=k*1.5;leg.position.y=-.4+k*.3})}
  $('#gear').textContent=gearDown?'GEAR ↓':'GEAR ↑'
 if(earth&&!earth.stats.depth)coach.textContent='Streaming terrain…'
 }
 shadow.visible=false
 if(shadow.visible){
 shadow.scale.set(spec.span*.46,spec.length*.46,1);shadow.position.set(pos.x+.4,height(pos.x,pos.z)+.12,pos.z+.55);shadow.rotation.y=-yaw
 shadow.material.opacity=.54*Math.exp(-agl/16)
 }
 const freeLook=Math.abs(input.yaw)+Math.abs(input.tilt)>.002
 const cockpit=view===1&&!freeLook
 $('#flight').classList.toggle('pit',cockpit)
 input.show({power:throttle,burn:boost,brake:!!(airbrake||key('KeyB')),flares})
 follow.slerp(rot,1-Math.exp(-dt*(mode?7.4:5.6)));jet.visible=view!==1||freeLook
 followerBank=damp(followerBank,Math.sin(bank)*.67,5,dt)
 const timeSinceBurst=elapsed-lastBurst
 const pullBack=view===0?Math.min(1,timeSinceBurst*6)*Math.max(0,1-(timeSinceBurst-1.4)*1.25):0
 let dist=(view===2?57:28.7)*spec.length/21.94*(spec.chase||1)*input.distance+Math.min(1,pullBack)*19
 const burning=mode?+boost:clamp((spool-1)/.45,0,1)
 cam.fov=damp(cam.fov,(view===1?79:65)+burning*5+Math.max(0,speed-215)*.026,3.3,dt)
 const lift=deck.shown?Math.round(deck.height*.42):0
 if(lift){const v=cam.view;if(!v||!v.enabled||v.offsetY!==lift||v.fullWidth!==w||v.fullHeight!==h)cam.setViewOffset(w,h,0,lift,w,h)}else if(cam.view&&cam.view.enabled)cam.clearViewOffset()
 cam.updateProjectionMatrix()
 if(view===3){cam.position.copy(pos).add(new V(0,45*input.distance,0));cam.rotation.set(-pi/2,0,0)}
 else if(view===1){
   if(spec.eye)cam.position.set(spec.eye[0],spec.eye[1],spec.eye[2]);else cam.position.set(0,spec.length*.086,-spec.length*.222)
   cam.position.applyQuaternion(rot).add(pos)
   cam.quaternion.copy(rot);cam.rotateX(-.053);cam.rotateY(input.yaw);cam.rotateX(-input.tilt)
 }else{
   cam.quaternion.copy(follow);cam.rotateZ(-followerBank)
   cam.rotateY(input.yaw);cam.rotateX(-input.tilt)
   perch+=((boat.live&&boat.lens&&!grounded?.14:0)-perch)*.035
   let elevation=(grounded?.14:.265)+perch
   cam.position.set(0,dist*elevation,dist).multiplyScalar(Math.max(1,.91*h/w)).applyQuaternion(cam.quaternion).add(pos)
   cam.position.y=Math.max(cam.position.y,Math.max(0,height(cam.position.x,cam.position.z))+1.7)
   cam.rotateX(-Math.atan(elevation)+.136)
 }
 if(view!==3){
   let buffet=grounded?speed*.00085:stall?.055:Math.max(0,gForce-3)*.008
   if(heli&&!mode)buffet+=.005*sim.nr+(sim.shake||0)*.06
   jolt*=Math.exp(-dt*4.5)
   const shake=buffet+burning*.027+jolt*.6+(fight.firing?.05:0)
   cam.position.addScaledVector(up,shake*(Math.sin(elapsed*86)+Math.sin(elapsed*55))*.55)
   cam.position.addScaledVector(right,shake*Math.sin(elapsed*69)*.49)
   if(cockpit)cam.rotateZ(.003*shake*Math.sin(elapsed*23))
 }
fireworks.update(dt,renderer.domElement.height,pos,forward,right,up,speed);boom.update(dt)
 if(fight.active&&!mode){
  const hot=sim.eng.some(e=>e.fire),th=fight.threats(missilesIn).find(t=>t.live)
  tense=th||fight.bandits.some(b=>b.state==='alive'&&b.body.pos.distanceTo(pos)<6000)?1:0
  if((hot||hull<60||sim.leak)&&elapsed>smokeAt){
   smokeAt=elapsed+.04
   const back=heli?1.9:spec.length*.4,lift=heli?1.5:0,x=pos.x-forward.x*back+up.x*lift,y=pos.y-forward.y*back+up.y*lift,z=pos.z-forward.z*back+up.z*lift,v=sim.vel
   if(hot){const k=heli?.42:1;war.fire(x,y,z,v.x*.8,v.y*.8,v.z*.8,{r:1.8*k,grow:3*k,life:.35+Math.random()*.3,drag:2.5});war.smoke(x,y,z,v.x*.25,v.y*.25,v.z*.25,{r:2.2*(heli?.6:1),grow:5*(heli?.7:1),life:4+Math.random()*3,a:.6,shade:.1+Math.random()*.08,drag:1.4,rise:.9})}
   else if(hull<60)war.smoke(x,y,z,v.x*.2,v.y*.2,v.z*.2,{r:1.5,grow:3.4,life:3.2,a:hull<30?.55:.32,shade:hull<30?.2:.55,drag:1.6})
   else war.smoke(x,y,z,v.x*.15,v.y*.15,v.z*.15,{r:.9,grow:2.4,life:2.2,a:.3,shade:.95,drag:1.8,rise:0})
  }
  for(const e of sim.eng)if(e.fire&&e.out&&!doomed){e.burnt=(e.burnt||0)+dt;if(e.burnt>16){e.fire=false;e.burnt=0;note='FIRE OUT';noteUntil=elapsed+4}}
  if(th&&elapsed>beepAt){beepAt=elapsed+clamp(th.tgo*.11,.11,.55);if(sound&&audio){const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type='square';o.frequency.value=1560;g.gain.value=.035;g.gain.setTargetAtTime(0,t+.05,.012);o.connect(g).connect(bus);o.start();o.stop(t+.12)}}
  if(!fight.free&&earth){
   const f=fight.focus()
   let seenFoe=null
   if(f){
    const rel=f.body.pos.clone().sub(pos),d=rel.length(),fx=Math.sin(yaw),fz=-Math.cos(yaw),ahead=rel.x*fx+rel.z*fz,side=rel.x*-fz+rel.z*fx
    seenFoe={bearing:(Math.atan2(rel.x,-rel.z)*deg+360)%360,grounded,range:d,clock:((Math.round(Math.atan2(side,ahead)/(pi/6))+11)%12)+1,high:rel.y>d*.26?1:rel.y<-d*.26?-1:0,off:Math.acos(clamp(rel.dot(forward)/Math.max(1,d),-1,1)),nose:Math.acos(clamp(-rel.dot(f.body.fwd)/Math.max(1,d),-1,1))}
   }
   sentinel.update({focus:seenFoe,threat:th,grounded},dt)
  }
 }
 ops.frame(dt)
 warView(dt)
 {const on=fight.active&&fight.armed&&!mode&&coarse,a=$('#arms');if(a.hidden===on)a.hidden=!on;if(on){const t=fight.weapon==='GUN'?'GUN '+(endless?'∞':fight.rounds):fight.weapon==='BOMB'?'BOMB ×'+fight.bombs:fight.kit.ir.name+' ×'+fight.heaters,b=$('#wpn'),g=$('#tgt'),many=fight.left<2;if(b.textContent!==t)b.textContent=t;if(g.hidden!==many)g.hidden=many}}
 if(!grounded)airborne+=dt
 if(entry&&!grounded&&state==='air')entry.s+=dt
 if(report&&report!==noted){noted=report;logReport(report)}
 if(landing&&!grounded&&airborne>3){landing=null;report=null}
 if(landing&&!report&&grounded&&speed<1.5){landing.roll=Math.hypot(pos.x-landing.x,pos.z-landing.z);if(crisis.live&&!crisis.over){report=rescue();crisis.finish();ding(880);earth?.crew(2,pos.x,pos.z)}else{report=debrief();if(ops.live)report=ops.report(report);else if(lab.live)report=lab.report({...report,hull});if(report.belly)earth?.crew(2,pos.x,pos.z)}reportAt=elapsed;if(!report.mid)atc.landed(report);if(boat.live)boat.landed(report.score)}
 if(report&&report.done&&elapsed-reportAt>3&&$('#after').hidden){$('#after').hidden=false;$('#flight').classList.add('done')}
 if(speed>22&&$('#flight').classList.contains('done')){$('#after').hidden=true;$('#flight').classList.remove('done');report=null;landing=null}
 if(!mode&&earth){
  const dx=pos.x-earth.x,dz=pos.z-earth.z,al=earth.along(pos.x,pos.z)
  if(!marks||elapsed-marksAt>.7){marks=heli?null:vmarks();marksAt=elapsed}
  surge=damp(surge,(ias-casWas)/Math.max(dt,.001),6,dt);casWas=ias
  if(elapsed-fieldAt>1){fieldAt=elapsed;fieldWatch();zoneWatch()}
  atc.update(towerState={hdg:(yaw*deg+360)%360,course:(earth.angle*deg+360)%360,afloat:boat.live,cas:ias,vs,alt:pos.y,throttle:boost?1:throttle,flaps,bank,aoa:heli?0:aoa,fixed:heli,hold:hold!==null,feet:aviation,v:marks||{v1:1e9,vr:1e9,v2:1e9,ref:0},along:al,across:earth.across(pos.x,pos.z),over:pos.y-earth.base,accel:surge,gearPos:gearFraction,grounded,agl,kmh:speed*3.6,gear:gearDown,dist:Math.hypot(dx,dz),bearing:(Math.atan2(dx,-dz)*deg+360)%360,cone:al<0&&al>-16000&&Math.abs(earth.across(pos.x,pos.z))<250-al*.5&&forward.x*Math.sin(earth.angle)-forward.z*Math.cos(earth.angle)>.3,mach:machNow,warn:alarm,g:gForce,fuel:capacity?fuel/capacity:null,tense:fight.active&&fight.left>0,dead:!grounded&&sim.eng.every(e=>e.out||!e.run),lost:doomed},dt)
  if(grounded&&speed>30)atc.rolling()
 }
 talking=comms.tick(dt)
 if(report&&(report.keep?elapsed-reportAt>(report.keep===true?16:report.keep):elapsed-reportAt>24||speed>22)){report=null;landing=null}
 strain=clamp(strain+(gForce>7?(gForce-7)*.13:gForce<5.5?-.55:-.1)*dt,0,1)
 if(lab.live&&!doomed&&!grounded&&gForce>sim.spec.rated+1.2){hull-=(gForce-sim.spec.rated-1.2)*11*dt;if(hull<=0)lose();else{if(!/OVERSTRESS/.test(note)||elapsed>noteUntil-1){note='AIRFRAME OVERSTRESS  ·  EASE OFF';noteUntil=elapsed+3}if(hull<70&&!sim.leak)sim.leak=2;if(hull<40)hydr=true}}
 if(lab.live&&elapsed-cardAt>.3){cardAt=elapsed;const el=$('#card');el.hidden=!!report;if(!report)el.innerHTML='<h4>Test card<i>Book</i></h4>'+lab.lines().map(l=>'<p'+(l[4]===true?' class="ok"':l[4]===false?' class="no"':'')+'><span data-s="'+l[1]+'">'+l[0]+'</span><b>'+(l[2]||'—')+'</b><i>'+l[3]+'</i></p>').join('')}
 redout=clamp(redout+(gForce<-1.6?(-1.6-gForce)*.35:-.8)*dt,0,1)
 {
  const mach=machNow=speed/Math.sqrt(401.87*Math.max(216.65,288.15-.0065*pos.y)),cone=planes.find(p=>p.jet===jet).cone
  vapour=damp(vapour,grounded?0:clamp(1-Math.abs(mach-1)/.05,0,1)*clamp((7500-pos.y)/3000,0,1),5,dt)
  cone.visible=vapour>.01;mist.uniforms.amount.value=vapour*.85
  if(machWas<1&&mach>=1&&!grounded)burst(420,38,2.2,.7)
  machWas=mach
 }
 if(mode)plumes(boost?1:throttle,burning,elapsed)
 else plumes(sim.eng.map(e=>Math.min(1,clamp((e.rpm-.62)/.38,0,1)+e.ab*.45)),sim.eng.map(e=>e.rpm>.98?e.ab:0),elapsed)
 if(!mode){
 if(hold===null&&elapsed-altPinAt>20)apAlt=pos.y
 if(!hdgHold&&elapsed-hdgPinAt>20)apHdg=(yaw*deg+360)%360
 }
 if(heli)planes[plane].spin(mode?1:sim.nr,mode?elapsed*32.9:sim.spin,dt,gForce)
 if(heli&&!mode&&agl<16&&sim.nr>.6&&elapsed>washAt){
  const k=clamp(1-agl/16,0,1)*clamp(sim.thrust/(sim.mass*9.81),.15,1.3)*sim.nr
  washAt=elapsed+.035/Math.max(.2,k)
  boom.wash(pos.x,pos.y-agl-2,pos.z,7,earth?earth.kind(pos.x,pos.z):air.surface(pos.x,pos.z),clamp(k*1.2,.25,1))
 }
 trails.forEach((o,i)=>{
 if(heli&&!mode){o.visible=false;return}
 let a=o.geometry.attributes.position,v=new V((i?1:-1)*spec.span*.49,.2,spec.length*.22).applyQuaternion(rot).add(pos)
 if(!o.visible)for(let j=0;j<a.count;j++)a.setXYZ(j,v.x,v.y,v.z)
 a.array.copyWithin(3,0,-3);a.setXYZ(0,v.x,v.y,v.z);a.needsUpdate=true;o.visible=true;o.material.opacity=grounded?0:Math.min(.77,.045+Math.max(0,gForce-1)*.1)
 })
 if(rotorAudio)rotorAudio({on:heli&&!mode,nr:sim.nr||0,load:sim.torque||0,rpm:sim.rpm,view,shake:sim.shake||0,t:elapsed})
 if(audio)updateAudio({power:mode?(boost?1.45:throttle):heli?spool*.2:spool,speed,view,weight:spec.mass/25400,burn:burning,
  brake:airbrake||key('KeyB'),grounded,gearDown,t:elapsed,load:gForce})
 cam.updateMatrixWorld();draw()
}
const paint=createHud(ctx),chart=minimap(),geo={lat:0,lon:0}
let chatter=true,alarm=null,machNow=0,talking=[],marksAt=-9,marks=null,casWas=0,surge=0,cardAt=-1
function vmarks(){
 const p=sim.spec,q=2*sim.mass*9.80665/(1.225*p.area),r5=v=>Math.round(v*3.6/5)*5/3.6
 const lof=Math.sqrt(q/sim.lift(p.alphaRot,.2,flaps/2,1.06)),vr=r5(lof*.9)
 atmosphere(pos.y,air0)
 const push=p.ab*1000*Math.pow(air0.rho/1.225,.8)/sim.mass,room=earth&&earth.length?earth.length-150:2400
 const stop=Math.sqrt(Math.max(100,8.4*room/(1+4.2/Math.max(2,push))))
 return {v1:r5(Math.min(vr-20/3.6,stop)),vr,v2:r5(lof*1.08),ref:r5(Math.sqrt(q/sim.lift(.175,.2,flaps/2,1))*1.04)}
}
const COMMS=['OFF','ALL','TWR','GCI']
let comm=1
const voices=voicePack(location.protocol==='file:'?'':'voice.pack'),comms=radio({pack:voices,audio:()=>audio,enabled:()=>sound,channel:()=>COMMS[comm],active:()=>chatter&&!mode&&!!earth&&(state==='air'||state==='crash'||state==='eject')}),atc=controller(comms.on('TWR')),sentinel=gci(comms.on('GCI'))
const ops=missions({scene,fight,fx:war,kind:(x,z)=>earth?earth.kind(x,z):1,hit:(x,y,z)=>!!(earth&&earth.hit(x,y,z)),ground:(x,z)=>height(x,z),say:(who,text,kind,extra)=>comms.tx(who,text,kind,extra),boom:farBoom,gunfire:farGun,puff:(x,y,z)=>boom.puff(x,y,z,false),yard:()=>earth?.yard,unlimited:()=>endless})
function save(){try{localStorage.vayuAudio=JSON.stringify({comm,v:2,music:tunes.station===OWN?1:tunes.station,vol:tunes.volume})}catch{}}
function tune(i,quiet){comm=(i%4+4)%4;chatter=comm>0;if(!chatter)comms.reset();if(!quiet){note=['RADIO OFF','COMM  ·  ALL CHANNELS','COMM  ·  TOWER ONLY','COMM  ·  FIGHTER CONTROLLER ONLY'][comm];noteUntil=elapsed+2.5}save()}
try{const m=JSON.parse(localStorage.vayuAudio||'{}');if(m.comm>=0&&m.comm<4)tune(m.comm,1);if(m.vol>=0)tunes.volume=m.vol;if(m.music>=0&&m.music<OWN)tunes.set(m.v===2?m.music:Math.min(1,m.music),1)}catch{}
$('#music span').textContent=station()
function ownMusic(back){const f=document.createElement('input');f.type='file';f.accept='audio/*';f.multiple=true;f.hidden=true;document.body.append(f);f.onchange=()=>{const n=tunes.load(f.files);f.remove();if(n&&sound)engine();labels();back(n)};f.click()}
function draw(){
 const pit=$('#flight').classList.contains('pit'),X=w/2,Y=h/2
 if(!calls.hidden&&elapsed-dialAt>14)dial(false)
 const vecs=!mode&&state==='air'&&earth&&!boat.live?atc.vectors:null
 const zone=!mode&&state==='air'&&earth?zones.find(z=>z.state===2)||zones.find(z=>z.state===1&&z.far<z.r+9000):null
 const route=!mode&&state==='air'&&earth&&bound?{far:Math.hypot(bound.x-pos.x,bound.z-pos.z),brg:bearTo(bound.x,bound.z)}:null
 const banner=zone?{text:'PROHIBITED AREA  ·  '+zone.name.toUpperCase(),sub:zone.state===2?'LEAVE NOW  ·  STEER '+h3((zone.to+180)%360):'AHEAD  ·  '+Math.max(0,(zone.far-zone.r)/1000).toFixed(1)+' KM  ·  STAY OUT BELOW '+(aviation?'10000 FT':'3000 M')}
  :vecs?{text:'RADAR  ·  HDG '+h3(vecs.hdg)+(vecs.alt===null?'':'  ·  '+(aviation?Math.round(vecs.alt*3.28084/100)*100+' FT':Math.round(vecs.alt/50)*50+' M')),sub:({downwind:'DOWNWIND',base:'BASE LEG',inbound:'INBOUND',final:'FINAL',direct:'DIRECT'}[vecs.leg]||'VECTORS')+'  ·  RWY '+earth.ident+'  ·  '+Math.round(vecs.km)+' KM'}
  :route?{text:'NAV  ·  '+bound.tag+'  ·  '+Math.round(route.far/1000)+' KM',sub:'STEER '+h3(route.brg)+'  ·  '+Math.max(1,Math.round(route.far/Math.max(60,speed)/60))+' MIN'}:null
 const sight=new V(0,0,-1).applyQuaternion(cam.quaternion),ct=new V(1,0,0).applyQuaternion(cam.quaternion),cu=new V(0,1,0).applyQuaternion(cam.quaternion)
 const free=Math.abs(input.yaw)+Math.abs(input.tilt)>.01,wide=w>=960&&h>=520&&!coarse
 const seen=p=>{if(p.clone().sub(cam.position).dot(sight)<=0)return null;p.project(cam);return{x:X*(1+p.x),y:Y*(1-p.y)}}
 let path=null,nose=null,target=null,gate=null,warn=null
 if(view!==3&&!free){
 path=seen(pos.clone().addScaledVector(mode?forward:velDir,1400))
 nose=view===1?null:seen(pos.clone().addScaledVector(forward,1400))
 }
 const spots=[]
 let fuelMark=null
 if(!mode&&skyway.live&&view!==3&&state==='air')for(const c of skyway.list){
  if(!c.mark)continue
  const tag=c.label+'  '+(c.range<1000?Math.round(c.range/10)*10+' M':(c.range/1000).toFixed(1)+' KM'),q=seen(c.pos.clone())
  if(q&&q.x>40&&q.x<w-40&&q.y>24&&q.y<h-deck.height-40){if(c.range>160)spots.push({x:q.x,y:q.y,label:tag})}
  else if(c.role==='tanker'&&skyway.job){const side=c.pos.clone().sub(cam.position),rx=q?q.x-X:side.dot(ct),ry=side.dot(cu);fuelMark={x:rx>0?w-78:78,y:q?clamp(q.y,96,h-150):clamp(Y-ry/(Math.abs(side.dot(ct))+1)*X,96,h-150),label:rx>0?tag+'  ›':'‹  '+tag}}
 }
 const wp=!mode&&ops.live&&view!==3?ops.mark:null
 if(wp){const spot=seen(new V(wp.x,wp.y,wp.z));if(spot)target={x:clamp(spot.x,30,w-30),y:clamp(spot.y,96,h-150),label:wp.label}}
 else if(fuelMark)target=fuelMark
 else if(!mode&&earth&&earth.ship&&view!==3&&!grounded){
 const b=earth.ship,far=Math.hypot(b.x-pos.x,b.z-pos.z),at=new V(b.x,b.height+14,b.z),side=at.clone().sub(cam.position),spot=seen(at),tag='MOTHER  '+(far/1000).toFixed(1)+' KM'
 if(far>1200&&!boat.lens){
  if(spot&&spot.x>40&&spot.x<w-40)target={x:clamp(spot.x,70,w-70),y:clamp(spot.y,96,h-150),label:tag}
  else{const rx=spot?spot.x-X:side.dot(new V().setFromMatrixColumn(cam.matrixWorld,0)),ry=side.dot(new V().setFromMatrixColumn(cam.matrixWorld,1));target={x:rx>0?w-78:78,y:spot?clamp(spot.y,96,h-150):clamp(Y-ry/(Math.abs(side.dot(new V().setFromMatrixColumn(cam.matrixWorld,0)))+1)*X,96,h-150),label:rx>0?tag+'  ›':'‹  '+tag}}
 }
 }
 else if(!mode&&earth&&bound&&view!==3&&!(fight.active&&fight.left)){
 const far=Math.hypot(bound.x-pos.x,bound.z-pos.z),at=new V(bound.x,bound.y+40,bound.z),side=at.clone().sub(cam.position),spot=seen(at),tag=bound.tag+'  '+(far>20000?Math.round(far/1000):(far/1000).toFixed(1))+' KM'
 if(spot&&spot.x>40&&spot.x<w-40)target={x:clamp(spot.x,70,w-70),y:clamp(spot.y,96,h-150),label:tag}
 else{const rx=spot?spot.x-X:side.dot(ct),ry=side.dot(cu);target={x:rx>0?w-78:78,y:spot?clamp(spot.y,96,h-150):clamp(Y-ry/(Math.abs(side.dot(ct))+1)*X,96,h-150),label:rx>0?tag+'  ›':'‹  '+tag}}
 }
 else if(!mode&&earth&&earth.length&&view!==3&&!grounded&&!(fight.active&&fight.left)){
 const far=Math.hypot(earth.x-pos.x,earth.z-pos.z),spot=seen(new V(earth.x,earth.base+3,earth.z))
 if(spot&&far>600)target={x:clamp(spot.x,30,w-30),y:clamp(spot.y,96,h-150),label:'RWY '+earth.ident+'  '+(far/1000).toFixed(1)+' KM'}
 }
 if(mode===2){
 const v=gates.children[passed].position.clone(),behind=v.clone().sub(pos).dot(forward)<0
 v.project(cam);gate={behind,x:clamp((1+v.x)*X,34,w-34),y:clamp((1-v.y)*Y,85,h-86)}
 }
 if(mode){if(agl<120||speed<97)warn=agl<120?'PULL UP':'LOW SPEED'}
 else if(!grounded&&heli)warn=stall?'LOW ROTOR RPM':sim.vrs>.45?'VORTEX RING':vs<-5&&agl<-vs*3.5&&sim.law!=='auto'?'SINK RATE':sim.fail.tail&&Math.abs(sim.omega.y)>.7?'NO TAIL ROTOR':fuel<=0?'FUEL OUT':null
 else if(!grounded){
 const sink=vs<-6&&agl<-vs*6&&!(gearDown&&vs>-14)
 if(sink||stall)warn=sink?'PULL UP':'STALL'
 else if(fuel<=0)warn='FUEL OUT'
 }
 let duelData=null
 if(fight.active&&!mode&&view!==3){
  const where=p=>{const rel=p.clone().sub(cam.position),z=rel.dot(sight),x=rel.dot(ct),y=rel.dot(cu),s=z>1?seen(p.clone()):null;return{x:s?s.x:0,y:s?s.y:0,on:!!s&&s.x>12&&s.x<w-12&&s.y>12&&s.y<h-deck.height-12,ang:Math.atan2(-y,x),off:Math.atan2(Math.hypot(x,y),z)*deg}}
  const far=d=>aviation?(d/1852).toFixed(1)+' NM':d<1000?Math.round(d/10)*10+' M':(d/1000).toFixed(1)+' KM',k=aviation?1.94384:3.6
  const contacts=fight.contacts(blips).map(c=>({...where(c.pos),focus:c.focus,dead:c.dead,name:c.name,label:far(c.range),rate:(c.vc>=0?'+':'−')+Math.abs(Math.round(c.vc*k))}))
  if(ops.live)for(const tr of ops.tracks){const d=tr.f.pos.distanceTo(pos);contacts.push({...where(tr.f.pos),focus:true,dead:false,label:tr.label+'  '+far(d),rate:Math.round(tr.f.speed*k)+(aviation?' KT':' KM/H')})}
  const f=fight.focus(),armed=fight.armed,gun=fight.weapon==='GUN',bomb=fight.weapon==='BOMB'
  let pip=null,ring=null,ccip=null
  if(armed&&bomb&&path){const hit=ops.ccip,q=hit&&seen(new V(hit.x,hit.y,hit.z)),low=h-deck.height-70;ccip=q&&q.y<low&&q.x>20&&q.x<w-20?{x:q.x,y:q.y,on:true,px:path.x,py:path.y}:{x:path.x,y:Math.min(low,path.y+150),on:false,px:path.x,py:path.y}}
  if(armed&&gun){
   const near=f&&f.body.pos.distanceTo(pos)<2400?f:null,s=fight.sight(near,aimPoint),q=seen(aimPoint.clone())
   if(q)pip={x:q.x,y:q.y,frac:near?s.range/1600:null,hot:!!near&&s.range<850}
  }else if(armed&&!bomb&&fight.heaters>0){
   const l=fight.lock,q=seen(l?l.body.pos.clone():pos.clone().addScaledVector(forward,1400))
   if(q){const d=l?l.body.pos.distanceTo(pos):0;ring={x:q.x,y:q.y,state:l?fight.tone===2?2:1:0,shoot:!!l&&fight.tone===2&&d>350&&d<fight.reach(l),why:!l?'':fight.tone!==2?'LOCKING':d<=350?'TOO CLOSE':d>=fight.reach(l)?'TOO FAR':''}}
  }
  duelData={contacts,pip,ring,ccip,armed,touch:coarse&&armed,text:gun?'GUN '+(endless?'∞':fight.rounds):bomb?'BOMB ×'+fight.bombs:fight.kit.ir.name+' ×'+fight.heaters,empty:gun?!endless&&fight.rounds<1:bomb?fight.bombs<1:fight.heaters<1,
   threats:fight.threats(missilesIn).filter(t=>t.live).map(t=>({clock:t.clock,high:t.high,ang:where(t.pos).ang}))}
 }
 const wantVs=heli&&!mode?(aviation?Math.round(Math.abs(sim.want)*196.85/50)*50+' FPM':Math.abs(sim.want).toFixed(1)+' M/S'):''
 paint({w,h,t:elapsed,pit,top:view===3,heli:heli&&!mode?{tq:sim.torque,nr:sim.nr,row:sim.limited?['POWER LIMIT',2]:sim.law==='hold'?['HEIGHT HOLD',1]:sim.law==='climb'?['CLIMB  +'+wantVs,1]:sim.law==='sink'?['DESCEND  −'+wantVs,1]:sim.law==='auto'?['AUTOROTATION',2]:sim.law==='direct'?['DIRECT',0]:['',0]}:null,free,small:w<750||h<480,thumbs:thumbs()&&w>h&&h<520,pad:thumbs(),mode,earth:!!earth,grounded,mapRight:wide?188:0,fight:duelData,task:!mode&&state==='air'?ops.live?ops.hud:boat.live?boat.hud:skyway.hud||banner:null,spots,steer:vecs?[vecs.hdg,'ATC']:route?[route.brg,'NAV']:null,lens:!mode&&boat.live&&state==='air'&&view!==3?boat.lens:null,
 hdg:(yaw*deg+360)%360,speed:(mode?speed:ias)*(aviation?1.94384:3.6),speedUnit:aviation?'KT':'KM/H',
 alt:pos.y*(aviation?3.28084:1),altUnit:aviation?'FT':'M',agl:agl*(aviation?3.28084:1),showAgl:!grounded&&agl<1500,
 vs:aviation?vs*196.85:vs,vsUnit:aviation?'FPM':'M/S',mach:speed/Math.sqrt(401.87*Math.max(216.65,288.15-.0065*pos.y)),g:gForce,aoa:aoa*deg,
 thr:throttle,ab:!!boost,rpm:mode?throttle:sim.rpm,engine:mode?true:online,fuel:mode?null:fuel,fuelFrac:mode?1:fuel/Math.max(1,capacity),
 gear:gearFraction,gearDown,flaps,brake:!!(airbrake||key('KeyB')),parking,hold,level:!!level,
 camPitch:Math.asin(clamp(sight.y,-1,1)),roll:Math.atan2(ct.y,cu.y),focal:h/(2*Math.tan(cam.fov/deg*.5)),path,nose,target,gate,warn,tunnel:strain,red:Math.max(redout,jolt*.55),report,reportAge:elapsed-reportAt,comms:talking,cue:comms.cue,lift:deck.shown?Math.round(deck.height*.42):0,deck:deck.height,hud:hudMode,dim,
 hdgBug:!mode&&(hdgHold||elapsed-hdgPinAt<20)?[apHdg,hdgHold]:null,altBug:!mode&&(hold!==null||elapsed-altPinAt<20)?[[apAlt*(aviation?3.28084:1),'SEL']]:null,
 bugs:!mode&&earth&&marks?(grounded||airborne<25&&gearDown?[[marks.v1,'1'],[marks.vr,'R'],[marks.v2,'2']]:gearDown?[[marks.ref,'REF']]:null)?.map(b=>[b[0]*(aviation?1.94384:3.6),b[1]]):null})
 alarm=warn
 if(earth)earth.land.frame.geo(pos.x,pos.z,geo)
 const foes=fight.active&&!mode?fight.contacts(blips).filter(c=>!c.dead).map(c=>({x:c.pos.x-pos.x,z:c.pos.z-pos.z,hdg:Math.atan2(c.b.body.fwd.x,-c.b.body.fwd.z),focus:c.focus})).concat(fight.threats(missilesIn).map(t=>({x:t.pos.x-pos.x,z:t.pos.z-pos.z,shot:true}))).concat(ops.live?ops.tracks.map(tr=>({x:tr.f.pos.x-pos.x,z:tr.f.pos.z-pos.z,hdg:tr.f.hdg,friend:true})):[]).concat(ops.live&&ops.mark?[{x:ops.mark.x-pos.x,z:ops.mark.z-pos.z,mark:true}]:[]):null
 const blips2=(foes||[]).concat(bound&&!mode?[{x:bound.x-pos.x,z:bound.z-pos.z,mark:true}]:[]).concat(skyway.live&&!mode?skyway.list.map(c=>({x:c.pos.x-pos.x,z:c.pos.z-pos.z,hdg:c.hdg,friend:true})):[])
 const plot=(c,x,y,r,range)=>earth?chart(c,{x,y,r,lat:geo.lat,lon:geo.lon,yaw,range,foes:blips2,zones:mode?null:zones.filter(z=>z.far<range*2.5).map(z=>({x:z.x-pos.x,z:z.z-pos.z,r:z.r})),fields:earth.land.pads.filter(p=>p.ready&&Math.hypot(p.x-pos.x,p.z-pos.z)<range*1.8).map(p=>({code:p.row[1]||p.row[0],home:p===earth.land.home,x:p.x-pos.x,z:p.z-pos.z,strips:p.strips.map(s=>[s.ax-pos.x,s.az-pos.z,s.bx-pos.x,s.bz-pos.z])})).concat(earth.ship?[afloatMark()]:[])}):radar(c,x,y,r/72)
 if(deck.shown){
 let nav=null
 if(!mode&&earth&&bound){
 const far=Math.hypot(bound.x-pos.x,bound.z-pos.z),brg=bearTo(bound.x,bound.z)
 nav={course:brg,bearing:brg,on:false,dev:0,glide:0,label:bound.tag.slice(0,12),range:aviation?(far/1852).toFixed(far>185200?0:1)+' NM':(far/1000).toFixed(far>100000?0:1)+' KM'}
 }else if(!mode&&earth&&earth.length){
 const al=earth.along(pos.x,pos.z),ac=earth.across(pos.x,pos.z),dx=earth.x-pos.x,dz=earth.z-pos.z,far=Math.hypot(dx,dz)
 nav={course:(earth.angle*deg+360)%360,bearing:(Math.atan2(dx,-dz)*deg+360)%360,on:!grounded&&al<0&&al>-30000&&Math.abs(ac)<200-al*.35,dev:Math.atan2(ac,Math.max(200,earth.length-al))*deg,glide:Math.atan2(pos.y-earth.base,300-al)*deg-3,label:'RWY '+earth.ident,range:aviation?(far/1852).toFixed(1)+' NM':(far/1000).toFixed(1)+' KM'}
 }
 const twin=!mode&&sim.spec.engines===2,fake={rpm:.62+throttle*.38,on:true,burn:!!boost}
 deck.update({t:elapsed,dt:frameTime,feet:aviation,cas:mode?speed:ias,mach:machNow,alt:pos.y,vs:mode?forward.y*speed:vs,pitch,bank,hdg:(yaw*deg+360)%360,slip:mode?0:sideslip,
 eng:mode?[fake,fake]:sim.eng.map((e,i)=>({rpm:e.rpm,on:engOn[i]&&!e.out,burn:e.ab>.05})),thr:[boost?1:lever(0),boost?1:lever(1)],burn:[boost||leverBurn[0],boost||leverBurn[1]],twin,
 fuel:mode?sim.spec.fuelStart:fuel,fuelMax:mode?sim.spec.fuelMax:capacity||sim.spec.fuelMax,g:gForce,aoa:mode?0:aoa*deg,
 stick:mode?{x:handX,y:handY}:{x:ctl.roll,y:ctl.pitch},rudder:mode?handR:ctl.yaw,keys,gear:mode?0:gearFraction,gearDown:!mode&&gearDown,jam:mode?-1:crisis.leg,flaps:mode?0:flaps,hasFlaps:!mode&&!!sim.spec.flapCl,
 brake:!!(airbrake||key('KeyB')),airbrake,spd:!!(airbrake||key('KeyB'))&&!grounded,grounded,parking,hold:hold!==null,level:!!level,hdgHold,apAlt,apHdg,altPin:elapsed-altPinAt<20,hdgPin:elapsed-hdgPinAt<20,
 gearWarn:!mode&&(!gearDown&&!grounded&&agl<150&&ias<110&&vs<0||gearDown&&crisis.live&&crisis.kind==='gear'),fire:!mode&&sim.eng.some(e=>e.fire),hyd:!mode&&hydr,tail:!mode&&!!sim.fail.tail,armed:!mode&&fight.active&&fight.armed,weapon:fight.weapon,firing:fight.firing,eject:elapsed-ejectAt<3?1:0,
 heli:heli&&!mode?{nr:sim.nr,tq:sim.torque,gs:Math.hypot(sim.vel.x,sim.vel.z),limited:sim.limited}:null,warn,online,flares,hud:hudMode,dim,radio:chatter,comm:COMMS[comm],commAt:comm,tune:tunes.dial,tuneAt:tunes.station,view,nav,map:plot})
 return
 }
 if(!wide)return
 plot(ctx,100,h-104,78,9000)
}
let slowFrames=0
let last=performance.now()
let warp=1
function frame(now){
 let dt=clamp((now-last)/1000,.0001,.28);last=now;frameTime=dt
 if(state==='home'||state==='air'){
 slowFrames=clamp(slowFrames+(dt>.037?1:-1),0,25)
 if(slowFrames===25&&renderer.getPixelRatio()>.63){
 renderer.setPixelRatio(Math.max(.62,renderer.getPixelRatio()*.81));slowFrames=0
 }}
 if(state==='home'){hangar(now/1000);render()}
 else if(state==='crash'){crashView(dt);render()}
 else if(state==='eject'){ejectView(dt);render()}
 else if(state==='photo'){photoView();render()}
 else if(state==='air'){
 pilot=input.sample(dt)
 for(let k=0;k<warp&&state==='air';k++){
 let n=Math.ceil(dt*90)
 for(let i=0;i<n&&state==='air';i++)physics(dt/n)
 if(state==='air')flight(dt)}
 if(state==='air')render()}
 tunes.sync(true,comms.busy,state==='air'?tense:0,state==='paused'||state==='photo',(state==='air'||state==='paused'||state==='photo')&&!mode&&fight.active&&fight.left>0,dt)
 requestAnimationFrame(frame)
}
for(const kind of ['pointerdown','pointerup','keydown'])addEventListener(kind,()=>{if(tunes.station&&sound)engine()})
addEventListener('dragover',e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault()})
addEventListener('drop',e=>{const f=e.dataTransfer&&e.dataTransfer.files;if(!f||!f.length)return;e.preventDefault();const n=tunes.load(f);if(n){if(sound)engine();labels();note='MY MUSIC  ·  '+n+' TRACK'+(n>1?'S':'')+' LOADED';noteUntil=elapsed+3}})
requestAnimationFrame(frame)
const map=document.createElement('canvas'),mc=map.getContext('2d')
map.width=map.height=132
let mapX=Infinity,mapZ=Infinity,mapZone=-1
function radar(c=ctx,cx=100,cy=h-104,s=1){
 if(zone!==mapZone||Math.hypot(mapX-pos.x,mapZ-pos.z)>(earth?1500:670)){
 mapZone=zone;mapX=pos.x;mapZ=pos.z
 let img=mc.createImageData(132,132),step=earth?3:1,n=132/step,grid=new Float32Array(n*n),low=Infinity,high=-Infinity
 for(let i=0;i<n*n;i++){
 let e=height(mapX+((i%n)*step-66)*90,mapZ+(Math.floor(i/n)*step-66)*90)
 grid[i]=e;if(e<low)low=e;if(e>high)high=e}
 for(let i=0;i<132*132;i++){
 let e=grid[Math.floor(i/132/step)*n+Math.floor(i%132/step)]
 let l=earth?150*(e-low)/Math.max(400,high-low):Math.sqrt(Math.max(0,e))*(zone?5:2.5)
 img.data.set(e<0||earth&&e<=0?[11,61,87,255]:[25+l,61+l,61+l*.85,255],4*i)}
 mc.putImageData(img,0,0)}
 c.save();c.translate(cx,cy);c.scale(s,s)
 c.beginPath();c.arc(0,0,72,0,pi*2);c.clip();c.globalAlpha=.87;c.rotate(-yaw);c.scale(1.3,1.3)
 c.drawImage(map,-66+(mapX-pos.x)/90,-66+(mapZ-pos.z)/90)
 if(earth){c.fillStyle='#ff9834';c.beginPath();c.arc(-pos.x/90,-pos.z/90,4,0,7);c.fill()}
 if(mode===2)gates.children.slice(passed).forEach((o,i)=>{c.fillStyle=i?'white':'#ff8b24';c.beginPath();c.arc((o.position.x-pos.x)/90,(o.position.z-pos.z)/90,i?1.8:3.5,0,7);c.fill()})
 c.restore();c.save();c.translate(cx,cy);c.scale(s,s);c.strokeStyle='#8dffb8aa'
 for(let r of [36,72]){c.beginPath();c.arc(0,0,r,0,7);c.stroke()}
 c.fillStyle='white';c.beginPath();c.moveTo(0,-10);c.lineTo(-7,7);c.lineTo(0,4);c.lineTo(7,7);c.fill()
 c.font='14px C';c.fillText('N',-62*Math.sin(yaw),4-62*Math.cos(yaw));c.restore()
}
