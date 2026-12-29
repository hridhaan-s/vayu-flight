import * as T from 'three'

// Loose clusters trail the jet, slowing in the air while their smoke disperses.
export function displayFlares(scene){
 const bursts=[],scheduled=[],V=T.Vector3,group=new T.Group()
 scene.add(group)
 function texture(smoke){
   let c=document.createElement('canvas');c.width=c.height=64
   const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
   const stops=smoke?[[0,'#dedbd9a8'],[.45,'#c1bab395'],[1,'#bdbaba00']]:
    [[0,'#ffffffff'],[.065,'#ffffeaff'],[.18,'#ffcc6bff'],[.4,'#ff6416a1'],[1,'#ff300000']]
   for(const [k,v] of stops)g.addColorStop(k,v)
   ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c)
 }
 const hot=texture(false),soft=texture(true)
 const count=3500,geo=new T.BufferGeometry()
 const xyz=new T.BufferAttribute(new Float32Array(count*3),3),sizes=new T.BufferAttribute(new Float32Array(count),1),op=new T.BufferAttribute(new Float32Array(count),1)
 geo.setAttribute('position',xyz);geo.setAttribute('radius',sizes);geo.setAttribute('alpha',op)
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tex:{value:soft},pixels:{value:1}},
 vertexShader:`attribute float radius;attribute float alpha;uniform float pixels;varying float a;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(pixels*radius/max(1.,-p.z),1.,120.);a=alpha;}`,
 fragmentShader:`varying float a;uniform sampler2D tex;void main(){vec4 c=texture2D(tex,gl_PointCoord);gl_FragColor=vec4(c.rgb,a*c.a);}`})
 const smoke=new T.Points(geo,mat);smoke.frustumCulled=false;group.add(smoke)
 function launch(from){
   for(let i=0;i<6;i++)scheduled.push({wait:i*.172,k:i%3,from})
 }
 function pair(position,forward,right,up,speed,k){
   for(let s of [-1,1]){
     let o=new T.Sprite(new T.SpriteMaterial({map:hot,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
     group.add(o);o.position.copy(position).addScaledVector(right,s*1.35).addScaledVector(forward,-6)
     let v=new V().copy(forward).multiplyScalar(speed-5).addScaledVector(right,s*(23+5*k)).addScaledVector(up,11*k-6)
     bursts.push({o,v,age:0,puffs:[],next:0})
   }
 }
 function remove(i){
   const b=bursts[i];group.remove(b.o);b.o.material.dispose();bursts.splice(i,1)
 }
 function update(dt,pixels,position,forward,right,up,speed){
   for(let i=scheduled.length-1;i>=0;i--){
     let job=scheduled[i];job.wait-=dt
     if(job.wait<=0){const s=job.from;if(s)pair(s.pos,s.fwd,s.right,s.up,s.speed,job.k);else pair(position,forward,right,up,speed,job.k);scheduled.splice(i,1)}
   }
   let k=0
   for(let i=bursts.length-1;i>=0;i--){
     const b=bursts[i]
     b.age+=dt
     if(b.age>4.6){remove(i);continue}
     let drag=Math.exp(-dt*.38)
     b.o.position.addScaledVector(b.v,(1-drag)/.38)
     b.v.multiplyScalar(drag);b.v.y-=9.81*dt
     b.o.material.opacity=Math.min(1,Math.max(0,3.15-b.age))
     b.o.scale.setScalar(3+Math.sin(b.age*48+i)*.35+Math.min(b.age*6,10))
     if(b.age<3&&b.age>=b.next){b.puffs.push([b.age,b.o.position.clone()]);b.next+=.018}
     for(let [t,p] of b.puffs){
       let age=b.age-t
       if(age>1.6||k>=count)continue
       xyz.setXYZ(k,p.x+age*1.3,p.y+age,p.z);sizes.setX(k,1.65+age*6.8);op.setX(k,.45*(1-age/1.6));k++
     }
   }
   mat.uniforms.pixels.value=pixels
   geo.setDrawRange(0,k);if(k)xyz.needsUpdate=sizes.needsUpdate=op.needsUpdate=true
 }
 return {launch,update,bursts,reset(){scheduled.length=0;while(bursts.length)remove(0);geo.setDrawRange(0,0)}}
}
