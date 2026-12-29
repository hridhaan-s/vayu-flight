import * as T from 'three'
import {valley,valleyHeight} from './valley'
let lowPass=false
let seed=97934
const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
let data=Float32Array.from({length:65536},rand),mix=(a,b,t)=>a+(b-a)*t
function noise(x,y){
 let i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b)
 let k=i+j*256
 return mix(mix(data[k&65535],data[k+1&65535],a),mix(data[k+256&65535],data[k+257&65535],a),b)}
let zone=0,real=null
export function height(x,z){
 if(real)return real.height(x,z)
 let a=x*.00034+17,b=z*.00034+21,r=0,w=1
 for(let i=0;i<7;i++){r+=w*(1-Math.abs(noise(a,b)*2-1));a=a*2.12+5;b=b*2.12;w*=.49}
 let d=Math.abs(x-1350*Math.sin(z*.00061)-490*Math.sin(z*.0012))
 let v=Math.min(1,d/4700)
 const base=zone===0?(r*.77+noise(x/4900,z/4700)*.65-.48)*2550*v-135:zone===1?(r*540-380)*v+noise(z/3000,x/3700)*600-435:r*230+noise(x/4100,z/4100)*320-285
 return lowPass&&zone===0?valleyHeight(x,z,base):base
}
export function scenery(scene){
 let course=null,night=false
 const hemi=new T.HemisphereLight(0xe0edff,0x928481,1.69),sun=new T.DirectionalLight(0xffe2bb,2.35)
 scene.add(sun,hemi,sun.target)
 let tex=new T.DataTexture(Uint8Array.from(data,n=>255*n),256,256,T.RedFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
 const U={moon:{value:0},tex:{value:tex},day:{value:0},dir:{value:new T.Vector3(.45,.22,.87).normalize()}}
 let glsl=`uniform float moon;uniform sampler2D tex; uniform float day; uniform vec3 dir;
 float n(vec2 p){return texture2D(tex,p/256.).r;}
 float fb(vec2 p){return n(p)*.49+n(p*2.13)*.26+n(p*4.51)*.14+n(p*9.4)*.07+n(p*19.)*.04;}\n`
 let sky=new T.Mesh(new T.SphereGeometry(34000,40,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:U,
 vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:glsl+`varying vec3 v;void main(){
 vec3 d=normalize(v);float y=max(d.y,0.),s=length(d-dir);
 vec3 base=mix(vec3(1.,.76,.59),vec3(.81,.91,1.),day);
 vec3 col=mix(base,vec3(.105,.345,.60),1.-exp(-y*4.8));
 vec2 p=d.xz/(y+.045)*vec2(1.7,4.);
 float cloud=smoothstep(.48,.76,fb(p))*smoothstep(.01,.2,y);
 col=mix(col,mix(vec3(1.,.87,.77),vec3(1.),day),cloud*.84);
 col+=mix(vec3(1.,.58,.25),vec3(.65),day)*(.42*exp(-4.*s)+.63*exp(-16.*s))+1.-smoothstep(.025,.028,s);
 if(moon>.5){float star=step(.993,n(floor(d.xz/(d.y+.08)*490.)+.5));col=mix(vec3(.053,.124,.221),vec3(.003,.009,.045),smoothstep(0.,.57,y))+cloud*.046+star*smoothstep(.04,.23,y)*.76+vec3(.69,.85,1.)*(.19*exp(-7.*s)+1.-smoothstep(.021,.023,s));} gl_FragColor=vec4(col,1.);}`}))
 sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky)
 const water=new T.Mesh(new T.PlaneGeometry(55000,55000),new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,
 vertexShader:`varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
 fragmentShader:glsl+`varying vec3 v;void main(){vec3 d=normalize(v-cameraPosition);
 float f=fb(v.xz*vec2(.065,.18));
 vec3 col=mix(vec3(.012,.22,.26),vec3(.65,.82,.9),pow(1.-abs(d.y),4.))+f*.18+vec3(.65,.8,.92)*smoothstep(.72,.86,f);
 col+=vec3(1.,.73,.5)*pow(max(0.,dot(reflect(d,vec3(0,1,0)),dir)),55.)*(.2+smoothstep(.46,.65,f)*.8);
 gl_FragColor=vec4(mix(col,vec3(.85,.84,.82),smoothstep(2000.,16000.,distance(v,cameraPosition)))*mix(vec3(1.),vec3(.06,.12,.22),moon),1.);}`}))
 water.rotation.x=-Math.PI/2;scene.add(water)
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{s.uniforms.tex=U.tex;s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp=position;');s.fragmentShader='varying vec3 wp;\n'+glsl+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=.58+.79*fb(wp.xz*.023+wp.y*.013)+.17*n(wp.xz*.4);')}
 let chunks=new Map(),L=4500,N=72
 function tile(i,j){
 let seg=lowPass&&zone===0&&!i&&j<=1&&j>=-3?144:N;let g=new T.PlaneGeometry(L,L,seg,seg);g.rotateX(-Math.PI/2);g.translate(i*L,0,j*L)
 let p=g.attributes.position,c=new T.Color(),colors=[]
 for(let k=0;k<p.count;k++)p.setY(k,height(p.getX(k),p.getZ(k)))
 g.computeVertexNormals()
 for(let k=0;k<p.count;k++){
 let h=p.getY(k),s=g.attributes.normal.getY(k),x=p.getX(k),z=p.getZ(k),t=noise(x/430,z/430)
 c.set(zone===2?0xd59b5f:zone===1?0x366044:0x434c55)
 if(zone===0)c.lerp(new T.Color(0x847467),t*.75).lerp(new T.Color(0xe8f3ff),T.MathUtils.smoothstep(h+880*s+390*t,1910,2250))
 if(zone===0&&lowPass&&h<330)c.lerp(new T.Color(0x505d32).lerp(new T.Color(0x9c8651),t),1-T.MathUtils.smoothstep(h,55,330))
 if(zone===0&&lowPass&&Math.abs(h)<6)c.lerp(new T.Color(0xac9778),.8)
 if(zone===1&&h<35)c.set(0xe4ce96)
 c.multiplyScalar(.58+s*.32+t*.22+noise(x,z)*.16);colors.push(c.r,c.g,c.b)}
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));let o=new T.Mesh(g,mat);scene.add(o);return o}
 function configure(region,day,dark=false){
 night=dark;U.moon.value=+night
 if(zone!==region){for(let o of chunks.values()){scene.remove(o);o.geometry.dispose()}chunks.clear();zone=region}
 U.day.value=+day;U.dir.value.set(.96,day?.81:.135,.29).normalize()
 scene.fog=new T.FogExp2(day?0xc6dffa:0xe7cabb,.000104)
 sun.color.set(day?0xfff9ef:0xffd3a2);hemi.intensity=day?2:1.87;sun.intensity=2.6;if(night){scene.fog.color.set(0x112039);sun.color.set(0x83baff);sun.intensity=.52;hemi.intensity=.26}}
 function update(cam){
 sky.position.copy(cam);water.position.set(cam.x,0,cam.z);sun.target.position.copy(cam);sun.position.copy(cam).addScaledVector(U.dir.value,8000)
 if(real)return; let a=Math.round(cam.x/L),b=Math.round(cam.z/L)
 for(let [key,o] of chunks){let [i,j]=key.split(',');if(Math.abs(i-a)>3||Math.abs(j-b)>3){scene.remove(o);o.geometry.dispose();chunks.delete(key)}}
 for(let i=a-3;i<=a+3;i++)for(let j=b-3;j<=b+3;j++){let key=i+','+j;if(!chunks.has(key))chunks.set(key,tile(i,j))}
 }
 return {update,configure,get sun(){return U.dir.value},
 corridor(enable){
   if(enable===lowPass)return
   lowPass=enable
   if(enable&&!course)course=valley(scene)
   course.root.visible=enable
   for(let [k,obj] of chunks){let [i,j]=k.split(',').map(Number);if(i===0&&j>=-3&&j<=1){scene.remove(obj);obj.geometry.dispose();chunks.delete(k)}}
 },
 hit(pos){return lowPass&&course.hit(pos)},
 earth(value){real=value;water.visible=!real;for(let o of chunks.values())o.visible=!real}}
}
