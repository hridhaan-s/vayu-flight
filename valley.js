import * as T from 'three'

// Small bends in the river give a long, clear line of sight from the start.
const {sin,cos,abs}=Math
export function channel(z){return 94*sin(z*.00093)+36*sin(z*.0023)}
export function valleyHeight(x,z,base){
 const d=abs(x-channel(z)),edge=T.MathUtils.smoothstep
 const blend=(1-edge(d,410,2200))*(1-edge(-z,10900,14500))*(1-edge(z,1800,4600))
 if(!blend)return base
 const shore=106+18*sin(z*.005)+9*sin(z*.0085)
 let y= Math.min(8,.32*(d-shore))+Math.max(0,d-258)*.19
 y+=edge(d,264,540)*(23*sin(x*.019+z*.006)+19*cos(z*.012)+78)
 return T.MathUtils.lerp(base,y,blend)
}

export function valley(scene){
 let seed=92131
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const root=new T.Group(),temp=new T.Object3D(),material=new T.MeshLambertMaterial({flatShading:true})
 const lampMat=new T.MeshBasicMaterial({color:0xffb55d}),lampGeo=new T.BoxGeometry()
 const box=new T.BoxGeometry(),pine=new T.ConeGeometry(.5,1,5),roof=new T.CylinderGeometry(0,.72,1,4,1),batches=new Map()
 const obstacles=[]
 function add(g,color,x,y,z,w,h,l,rx=0,ry=0,rz=0){
   const k=Math.floor(z/1500)
   if(!batches.has(k))batches.set(k,new Map())
   const cells=batches.get(k)
   if(!cells.has(g))cells.set(g,[])
   temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz);temp.scale.set(w,h,l);temp.updateMatrix()
   cells.get(g).push([temp.matrix.clone(),color])
 }
 function beam(x,y,x2,y2,z,w,t,color){
   add(box,color,(x+x2)/2,(y+y2)/2,z,Math.hypot(x2-x,y2-y),w,t,0,0,Math.atan2(y2-y,x2-x))
 }
 for(let z0 of [-1120,-4710,-9400]){
   let c=channel(z0),tall=z0!==-4710,top=tall?86:54
   const span=495
   obstacles.push({z:z0,c,top})
   add(box,0x505155,c,25,z0,span*2,5,17)
   for(let x=-350;x<=350;x+=50)add(box,0xf5d7b1,c+x,27.6,z0,27,.1,.42)
   for(let s of [-1,1]){
     for(let z of [z0-8,z0+8]){
       add(box,0xc1c7bc,c,28,z,span*2,1,1)
       let x=c+s*145
       add(box,0xb14323,x,top*.5,z,6,top,5)
       add(box,0xe6d0aa,x,top-6,z,6.1,4,5.1)
       add(lampGeo,0xff4200,x,top+1,z,1.7,2,1.7)
       for(let i=0;i<10;i++){
         const d=14+i*12
         for(let wing of [-1,1])beam(x,top-2-i*1.2,x+s*d*wing,27,z,.55,.55,0xe4cab2)
       }
     }
     for(let dx of [145,245,332,400,460])add(box,0x7f7e77,c+s*dx,5,z0,9,39,20)
     for(let y of [39,top-5])add(box,0xb14323,c+s*145,y,z0,5,4,18)
   }
 }
 for(let s of [-1,1]){
   // A winding road and intermittent groups of buildings along the banks.
   function road(z){return channel(z)+s*202}
   for(let z=-11700;z<1400;z+=40){
     const x=road(z),next=road(z+40),dir=Math.atan2(next-x,40)
     add(box,0x5a5c59,(x+next)/2,8.23,z+20,12,.46,Math.hypot(next-x,40)+1.8,0,dir)
     add(box,0xeee5c8,(x+next)/2,8.49,z+20,.42,.08,15,0,dir)
     add(box,0xc5c5bf,x-s*5.6,9,z,.5,2,.5)
     if(random()<.23){
       add(box,random()<.5?0xf6e4cf:0xa53016,x-s*3,10,z,2.8,3,7.5,0,dir)
       add(box,0x333b42,x-s*3,11,z-2,2.85,1,2,0,dir)
     }
   }
   for(let j=0;j<96;j++){
     let z=-12000+random()*13200,side=random()<.5?-1:1
     if(j%4===0){
       for(let n=0;n<10;n++){
         const zz=z+n*23,dx=222+random()*16,x=channel(zz)+s*dx,h=5+random()*10
         if(obstacles.some(o=>abs(o.z-zz)<20))continue
         add(box,random()<.5?0xcbb499:0xe8decb,x,8+h*.5,zz,15,h,14)
         add(roof,random()<.65?0x893e2c:0x536981,x,9.5+h,zz,17,3,16,0,Math.PI/4)
         for(let n=-1;n<=1;n++){
           add(random()<.25?lampGeo:box,0x354354,x-s*7.54,5+h,zz+n*4,.25,1.8,2)
           add(box,0x37404a,x+n*4,5+h,zz+7,.25+1.6,1.8,.2)
         }
       }
     }else{
       for(let n=0;n<34;n++){
         const zz=z+random()*220,d=side<0?153+random()*39:222+random()*40,x=channel(zz)+s*d,h=6+random()*17
         if(obstacles.some(o=>abs(o.z-zz)<16))continue
         add(pine,random()<.5?0x264b3e:0x455838,x,h*.5+6,zz,h*.45,h+3,h*.45,0,random()*Math.PI)
         add(box,0x393a26,x-h*.27,8.055,zz,h*.69,.08,h*.23)
       }
     }
   }
 }
 for(let cells of batches.values())for(let [geo,items] of cells){
   const o=new T.InstancedMesh(geo,geo===lampGeo?lampMat:material,items.length)
   for(let i=0;i<items.length;i++){
     const [matrix,color]=items[i];o.setMatrixAt(i,matrix);o.setColorAt(i,new T.Color(color))
   }
   o.computeBoundingSphere();root.add(o)
 }
 root.visible=false;scene.add(root)
 return {root,hit(pos){
   for(let ob of obstacles){
     let d=abs(pos.x-ob.c)
     if(abs(pos.z-ob.z)>16||d>496)continue
     if(pos.y>22&&pos.y<31)return true
     if(abs(d-145)<11&&pos.y<ob.top+2)return true
     if(pos.y<25&&[245,332,400,460].some(x=>abs(d-x)<10))return true
   }
   return false
 }}
}
