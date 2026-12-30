import {nozzles} from './exhaust'
import {mirage} from './mirage'
import {mig29,mig21,jaguar,mig27,amca} from './src/models/squadron.js'
import * as T from 'three'
export function aircraft(){
 const jet=new T.Group(),steel=0x8292a5,light=0xb5c1c9,dark=0x384759,black=0x111929
 function mesh(g,c,x=0,y=0,z=0){
 let o=new T.Mesh(g,c.isMaterial?c:new T.MeshStandardMaterial({color:c,metalness:.26,roughness:.47,side:T.DoubleSide}))
 o.position.set(x,y,z);jet.add(o);return o}
 function loft(rows,c,x=0,flat=false){
 let pos=[],ids=[],n=32
 rows.forEach(([z,y,w,h],j)=>{for(let i=0;i<n;i++){
 let t=i*Math.PI*2/n,k=j*n+i,l=j*n+(i+1)%n
 pos.push(x+w*Math.cos(t),y+h*Math.sin(t),z)
 if(j)ids.push(k-n,l-n,k,k,l-n,l)
 }})
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ids);g.computeVertexNormals();return mesh(g,c)}
 function plate(p,c,thick=.08,axis=1){
 let m=p.map(a=>a.map((v,i)=>i==axis?v-thick:v)),v=[],tri=(a,b,d)=>v.push(...a,...b,...d)
 for(let i=2;i<p.length;i++){tri(p[0],p[i-1],p[i]);tri(m[0],m[i],m[i-1])}
 p.forEach((a,i)=>{let j=(i+1)%p.length;tri(a,m[i],p[j]);tri(p[j],m[i],m[j])})
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();mesh(g,c)}
 function line(p,c=dark){jet.add(new T.Line(new T.BufferGeometry().setFromPoints(p.map(a=>new T.Vector3(...a))),new T.LineBasicMaterial({color:c,transparent:true,opacity:.65})))}
 loft([[-11.8,0,.01,.01],[-10.6,0,.055,.055],[-10.5,0,.17,.15],[-9.2,.07,.52,.48],[-8,.1,.73,.7]],0x506070)
 loft([[-8,.1,.735,.705],[-6,.16,.86,.8],[-4,.15,1,.88],[-2,.1,1.58,.87],[1,0,2.1,.7],[5,0,1.6,.49],[7,0,.66,.4],[10,0,.3,.26],[10.4,0,0,0]],steel)
 let glass=new T.MeshPhysicalMaterial({color:0x092338,metalness:.47,roughness:.17,clearcoat:1})
 glass.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace("#include <opaque_fragment>","vec3 r=reflect(-normalize(vViewPosition),normal);outgoingLight+=vec3(.085,.19,.29)*smoothstep(-.25,.5,r.y)+vec3(.84,.64,.44)*exp(-20.*abs(r.y-.16));\n#include <opaque_fragment>")}
 let dome=[[-7.65,.68,.16,.02],[-6.74,.8,.49,.52],[-6,.87,.59,.67],[-5,.9,.62,.68],[-3.85,.91,.55,.47],[-2.65,.93,.18,.04]]
 loft(dome,glass)
 for(let [z,y,w,h] of dome.slice(1,5).filter((_,i)=>i!=1))loft([[z-.045,y,w+.015,h+.015],[z+.045,y,w+.015,h+.015]],dark)
 const flames=[]
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160
 let pen=canvas.getContext('2d');pen.font='bold 106px sans-serif';pen.fillStyle='#172534';pen.textAlign='center';pen.fillText('KF 021',256,115)
 const decal=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false})
 const glow=document.createElement('canvas');glow.width=glow.height=128
 let gc=glow.getContext('2d'),grad=gc.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'#ffffef');grad.addColorStop(.22,'#ffad52df');grad.addColorStop(.53,'#ff541146');grad.addColorStop(1,'#ff340000');gc.fillStyle=grad;gc.fillRect(0,0,128,128)
 const exhaust=new T.SpriteMaterial({map:new T.CanvasTexture(glow),blending:T.AdditiveBlending,depthWrite:false})
 for(let s of [-1,1]){
 const pts=a=>a.map(([x,y,z])=>[x*s,y,z]),wing=(a,c,t)=>plate(pts(a),c,t),fin=(a,c,t=.025)=>plate(pts(a),c,t*s,0)
 const x=1.38*s
 mesh(new T.PlaneGeometry(1.16,.37),decal,s*1.592,2.27,5.62).rotation.y=s*Math.PI/2
 let glowSprite=new T.Sprite(exhaust);glowSprite.position.set(x,-.08,8.7);glowSprite.scale.set(3.5,3.5,1);jet.add(glowSprite)
 for(let z of [-7.85,-7.66,-5.7,-4.7]){
 let width=z<-7?.75:z<-5?.88:.96
 line(pts([[width,.18,z],[width*.95,.43,z],[width*.83,.59,z]]))}
 for(let j=0;j<9;j++)line(pts([[1.02,.47,-3.36+j*.095],[1.06,.22,-3.3+j*.095]]))
 
 loft([[-2.6,-.46,.76,.58],[-1,-.38,.86,.79],[2,-.12,.87,.9],[5.9,-.08,.79,.8],[7.15,-.08,.73,.72]],steel,x)
 loft([[-2.61,-.46,0,0],[-2.6,-.46,.755,.58]],black,x)
 for(let j=0;j<5;j++){let z=6.3+j*.43,r=.79-j*.035;loft([[z,-.08,r,r],[z+.42,-.08,r-.03,r-.03]],j%2?dark:0x526170,x)}
 loft([[8.42,-.08,.635,.635],[8.37,-.08,.52,.52],[8.34,-.08,.01,.01]],black,x)
 const f=mesh(new T.ConeGeometry(.53,4,24),new T.MeshBasicMaterial({color:0xff8833,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}),x,-.08,8.45)
 f.geometry.translate(0,2,0);f.rotation.x=Math.PI/2;flames.push(f)
 wing([[.8,.24,-3.7],[2.16,.24,-2.55],[7.46,.24,3.43],[7.46,.24,4.76],[1.1,.24,4.52]],0x96a8bb,.24)
 wing([[1,.28,-4.65],[3.7,.28,-1.53],[3.55,.28,-.9],[1,.28,-1.69]],light,.11)
 wing([[1.65,.16,4.65],[4.92,.16,7.65],[4.7,.16,8.72],[1.45,.16,8.1]],steel,.14)
 wing([[1.94,.25,-2.76],[7.45,.25,3.42],[7.44,.25,3.69],[2,.25,-2.26]],light)
 wing([[2.3,.252,3.84],[7.38,.252,4.03],[7.38,.252,4.74],[2.3,.252,4.51]],steel)
 for(let a of [[[2.16,.27,3.78],[7.43,.27,3.99]],[[4,.27,.18],[4,.27,4.6]],[[5,.27,3.9],[5,.27,4.6]],[[2,.18,7.46],[4.8,.18,7.97]],[[2.23,.27,-1.8],[6.8,.27,3.67]]])line(pts(a))
 loft([[2.6,.24,0,0],[3.2,.24,.12,.12],[5.32,.24,.12,.12],[5.43,.24,0,0]],dark,7.44*s)
 mesh(new T.SphereGeometry(.092),new T.MeshBasicMaterial({color:s<0?0xff2211:0x22ff88}),7.45*s,.32,3.32)
 fin([[1.56,.36,2.1],[1.56,3.83,5.56],[1.56,3.83,6.82],[1.56,.28,7.24]],steel,.16)
 fin([[1.58,3.52,5.26],[1.58,3.86,5.56],[1.58,3.86,6.85],[1.58,3.52,6.88]],dark,.2)
 line(pts([[1.59,.6,6.17],[1.59,3.52,6.18]]))
 ;[0xff7818,0xffffff,0x158346].forEach((c,j)=>{
 let y=3.26-j*.21;fin([[1.6,y,5.28],[1.6,y,6.45],[1.6,y-.21,6.45],[1.6,y-.21,5.28]],c,.23)
 let o=mesh(new T.CircleGeometry([.78,.54,.3][j],48),new T.MeshBasicMaterial({color:c}),s*5.14,.27+j*.005,2.61);o.rotation.x=-Math.PI/2
 o=mesh(new T.CircleGeometry([.34,.235,.13][j],32),new T.MeshBasicMaterial({color:c}),s*(.96+j*.006),.12,-4.72);o.rotation.y=s*Math.PI/2
 })
 for(let j=0;j<8;j++)line(pts([[1.13,.714,2+j*.18],[1.69,.714,2+j*.18]]))
 line(pts(dome.map(([z,y,w])=>[w,y,z])),black)
 }
 return {jet,flames}
}
export const types=[
 {name:'Su-30MKI',length:21.94,span:14.7,mass:25400,area:62,dry:151,ab:245,roll:2.5,maxG:9},
 {name:'Rafale',length:15.3,span:10.9,mass:14900,area:45.7,dry:99,ab:147,roll:3.6,maxG:9},
 {name:'Tejas Mk 1',length:13.2,span:8.2,mass:9600,area:38.4,dry:54,ab:85,roll:3.1,maxG:8},
 {name:'Mirage 2000',length:14.3,span:9.1,mass:10300,area:41,dry:64,ab:98,roll:3.35,maxG:9,probe:[.56,1.06,-5.42]},
 {name:'MiG-29UPG',length:17.32,span:11.36,mass:14900,area:38.06,dry:100,ab:163,roll:3.3,maxG:9,make:mig29,legs:[.92,.62,-.2,0],eye:[0,.98,-4.55]},
 {name:'MiG-21 Bison',length:14.7,span:7.15,mass:7550,area:23,dry:40,ab:70,roll:3,maxG:8,make:mig21,noProbe:true,legs:[.83,.56,0,.35],eye:[0,.95,-4]},
 {name:'Jaguar',length:16.83,span:8.69,mass:10000,area:24.18,dry:49,ab:75,roll:2.4,maxG:8.6,make:jaguar,legs:[.72,.7,-.2,.3],eye:[0,.98,-4.35]},
 {name:'MiG-27',length:17.08,span:11.55,mass:15300,area:36,dry:78,ab:113,roll:2.7,maxG:7,make:mig27,legs:[.79,.64,0,.4],eye:[0,.98,-4.65]},
 {name:'AMCA',length:17.6,span:11.13,mass:17200,area:55,dry:116,ab:196,roll:3.5,maxG:9,make:amca,legs:[.89,.66,-.14,.3],eye:[0,1.02,-5.45]}
]
export function build(index){
 const spec=types[index]
 {
 const raw=spec.make?spec.make():index===3?mirage():aircraft()
 let {jet,flames}=raw
 if(index===1||index===2){
 const twin=index===1
 // Rebuild the aft body and delta planform around the common nose and canopy.
 for(let o of [...jet.children]){
 let g=o.geometry
 if(!g){jet.remove(o);continue}
 g.computeBoundingBox()
 let b=g.boundingBox
 if(flames.includes(o)||o.isSprite||o.position.z>0||b.max.z>0&&b.min.z>-6||b.min.z>-3||o.position.z===-4.72&&Math.abs(o.position.x)<.5)jet.remove(o)
 }
 flames=[]
 function add(g,c,x,y,z){let m=new T.Mesh(g,c.isMaterial?c:new T.MeshStandardMaterial({color:c,metalness:.5,roughness:.29,side:T.DoubleSide}));m.position.set(x,y,z);jet.add(m);return m}
 function panel(points,color,axis='y',depth=.14){
 const sh=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
 let g=new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false})
 if(axis==='y'){g.rotateX(Math.PI/2);g.translate(0,.23,0)}
 else {g.rotateY(-Math.PI/2);g.translate(depth/2,0,0)}
 add(g,color,0,0,0)}
 for(let s of [-1,1]){
 panel([[s,-4.1],[s*7.4,4.35],[s*7.4,5.6],[s,6.4]],twin?0x9aa9b8:0x8399a4)
 panel([[s*2,5.1],[s*7.35,4.72],[s*7.35,5.61],[s*2,6.22]],0x687b90,'y',.19)
 if(twin)panel([[s*.95,-5],[s*3.76,-2.7],[s*3.55,-1.96],[s,-2.62]],0xc5cad1)
 add(new T.BoxGeometry(.17,.18,2.42),0x445468,s*7.4,.25,4.94)
 add(new T.SphereGeometry(.1),new T.MeshBasicMaterial({color:s>0?0x24ff63:0xff2412}),s*7.4,.36,3.86)
 ;[0xff7818,0xffffff,0x158346].forEach((c,j)=>{add(new T.CircleGeometry([.86,.57,.29][j],40),new T.MeshBasicMaterial({color:c}),s*4.82,.27+j*.008,3.17).rotation.x=-Math.PI/2})
 let inlet=add(new T.CylinderGeometry(.56,.78,5,32),0x76869a,s*1.17,-.26,-.3);inlet.rotation.x=-Math.PI/2
 add(new T.CircleGeometry(.51,32),0x0e1d2b,s*1.17,-.26,-2.82).rotation.y=Math.PI
 }
 panel([[.4,.36],[5.2,4.55],[6.66,4.55],[7.91,.3]],0x8e9dae,'x',.2)
 ;[0xff7818,0xffffff,0x158346].forEach((c,j)=>{let y=4.16-j*.27;panel([[5,y],[6.5,y],[6.5,y-.27],[5,y-.27]],c,'x',.24)})
 for(let s of twin?[-1,1]:[0]){
 let x=s*.91,r=twin?.83:1.04
 add(new T.CylinderGeometry(r,1.14,6,36),0x8994a7,x,-.08,4.38).rotation.x=Math.PI/2
 add(new T.CylinderGeometry(r*.87,r,1.4,36),0x344050,x,-.08,7.98).rotation.x=Math.PI/2
 add(new T.CircleGeometry(.82*r,40),0x111720,x,-.08,8.7)
 let f=add(new T.ConeGeometry(.71*r,5,24),new T.MeshBasicMaterial({color:0xff9b40,transparent:true,blending:T.AdditiveBlending}),x,-.08,8.76)
 f.geometry.translate(0,2.5,0);f.rotation.x=Math.PI/2;flames.push(f)}
 }
 const gear=new T.Group()
 for(let s of [-1,0,1]){
 let leg=new T.Group();leg.position.set(s*1.68,-.4,s?1.26:-5.7)
 let strut=new T.Mesh(new T.CylinderGeometry(.09,.11,1.62,12),new T.MeshStandardMaterial({color:0xbbc5c9,metalness:.8}))
 strut.position.y=-.8;leg.add(strut)
 let wheel=new T.Mesh(new T.CylinderGeometry(.44,.44,.32,24),new T.MeshStandardMaterial({color:0x101216}));wheel.rotation.z=Math.PI/2;wheel.position.y=-1.65;leg.add(wheel)
 let hub=new T.Mesh(new T.CylinderGeometry(.23,.23,.34,24),strut.material);hub.rotation.z=Math.PI/2;hub.position.y=-1.65;leg.add(hub);gear.add(leg)}
 if(spec.legs){gear.scale.set(spec.legs[0],spec.legs[1],spec.legs[1]);gear.position.set(0,spec.legs[2],spec.legs[3])}
 else if(index===3)gear.scale.setScalar(14.3/22.2)
 gear.visible=false;jet.add(gear)
 if(index<3)jet.scale.set(spec.span/(index?15:15.12),spec.length/22.2,spec.length/22.2)
 jet.traverse(o=>{if(o.material?.isMeshStandardMaterial){o.material.metalness=.68;o.material.roughness=.26;o.material.envMapIntensity=1.14}})
 return {jet,flames,spec,gear,plumes:nozzles(jet,flames),swing:raw.swing,sweep:raw.sweep}
 }
}
export const fleet=()=>types.map((spec,index)=>build(index))
const MARKS=[0xff7818,0xff7616,0xffffff,0x158346,0x118b42]
export function hostile(index,tone=0){
 const made=build(index),coats=[[0x2b2f33,0x4d4a3f,0x7c7460,0x9a8f76],[0x24282d,0x3c4a44,0x5d6f63,0x8a9486],[0x26262a,0x4a4744,0x77736d,0xa09a90]][tone%3],paint=new Map()
 for(const o of [...made.jet.children]){
 const m=o.material
 if(!m||made.flames.includes(o))continue
 if(o.isLine){m.color.set(0x15171a);continue}
 if(o.isMesh&&(m.map&&m.isMeshBasicMaterial||m.color&&MARKS.includes(m.color.getHex())&&!m.isMeshPhysicalMaterial)){made.jet.remove(o);continue}
 if(m.isMeshStandardMaterial&&!m.isMeshPhysicalMaterial){
 const hex=m.color.getHex()
 if(!paint.has(hex)){const c=m.color,l=.3*c.r+.59*c.g+.11*c.b,k=m.clone();k.color.set(coats[l<.05?0:l<.16?1:l<.3?2:3]);k.metalness=.42;k.roughness=.5;paint.set(hex,k)}
 o.material=paint.get(hex)
 }
 }
 return made
}
export function friendly(index){
 const made=build(index)
 for(const f of made.flames)f.visible=false
 return made
}
export function reflections(scene,night){
 let c=document.createElement('canvas');c.width=1024;c.height=512
 let p=c.getContext('2d'),g=p.createLinearGradient(0,0,0,512)
 let colors=night?['#020619','#183872','#5587aa','#152545','#060915']:['#4270a3','#acd5ff','#ffffff','#606d81','#252b38']
 ;[0,.35,.49,.53,1].forEach((a,i)=>g.addColorStop(a,colors[i]));p.fillStyle=g;p.fillRect(0,0,1024,512)
 for(let i=0;i<58;i++){p.fillStyle=night?'#addcff18':'#ffffff71';p.fillRect(Math.random()*1024,Math.random()*197+45,Math.random()*128,Math.random()*14)}
 p.fillStyle='white';p.fillRect(220,72,50,118);p.fillRect(680,151,190,12)
 scene.environment?.dispose();let t=new T.CanvasTexture(c);t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace;scene.environment=t
}
