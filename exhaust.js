import * as T from 'three'

// A translucent plume with a bright inner core and an intermittent series of compression bands.
export function nozzles(jet,flames){
 const power={value:0},burn={value:0},time={value:0}
 let glow=document.createElement('canvas');glow.width=glow.height=96
 let c=glow.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48)
 for(let [p,k] of [[0,'#fffffb'],[.16,'#ffe2afee'],[.3,'#ff923c82'],[.56,'#ef613928'],[1,'#fe631700']])g.addColorStop(p,k)
 c.fillStyle=g;c.fillRect(0,0,96,96)
 const glowMat=new T.SpriteMaterial({map:new T.CanvasTexture(glow),transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 const plumeMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{power,burn,time},
 vertexShader:`varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 t;uniform float power,burn,time;
 void main(){
 float z=t.y;
 float streak=.9+.10*sin(t.x*125.66+z*16.+time*21.);
 float pulse=pow(.5+.5*cos(z*32.-time*1.4),5.);
 float fade=(1.-smoothstep(.06,1.,z))*(1.-.25*z)*streak;
 vec3 col=mix(vec3(1.,.31,.05),vec3(.28,.51,1.),smoothstep(.06,.68,z));
 col+=vec3(.85,.58,.22)*pulse*burn;
 gl_FragColor=vec4(col,fade*(.39*power+.51*burn));}`})
 const coreMat=new T.MeshBasicMaterial({color:0xff9540,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const nodes=[]
 for(let v of jet.children)if(v.isSprite)v.visible=false
 for(let f of flames){
   f.visible=false
   const radius=f.geometry.parameters.radius
   const port=new T.Group()
   port.position.copy(f.position)
   jet.add(port)
   const core=coreMat.clone(),haze=glowMat.clone(),jetMat=plumeMat.clone()
   jetMat.uniforms={power:{value:0},burn:{value:0},time}
   const ring=new T.Mesh(new T.CircleGeometry(radius,32),core)
   const mist=new T.Sprite(haze);mist.position.z=.16;mist.scale.setScalar(radius*6.6)
   const column=new T.CylinderGeometry(.12*radius,.96*radius,1,24,1,true)
   column.translate(0,.5,0);column.rotateX(Math.PI/2)
   const plume=new T.Mesh(column,jetMat)
   port.add(plume,ring,mist);nodes.push({port,plume,radius,core,haze,jetMat})
 }
 return function(exhaust,after,t){
   time.value=t
   nodes.forEach((n,i)=>{
     const e=Array.isArray(exhaust)?exhaust[Math.min(i,exhaust.length-1)]:exhaust,a=Array.isArray(after)?after[Math.min(i,after.length-1)]:after
     n.jetMat.uniforms.power.value=e;n.jetMat.uniforms.burn.value=a
     n.port.visible=e>.001
     n.plume.scale.z=n.radius*(.16+e*.63+a*10)*(.96+.04*Math.sin(t*65))
     n.haze.opacity=(.08+e*.24+a*.6)*(.94+.06*Math.sin(t*43))
     n.core.opacity=e*.69+a*.3
   })
 }
}
