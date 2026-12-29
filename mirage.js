import * as T from 'three'

// Metres, nose toward -Z. Stations are [z, width radius, lower edge, upper edge].
export function mirage(){
 const jet=new T.Group(),slate=0x596f83,blue=0x8fabc0,grey=0xaebac2,ink=0x233547,edge=0x40566a
 function mesh(geo,c,x=0,y=0,z=0){
   const o=new T.Mesh(geo,c.isMaterial?c:new T.MeshStandardMaterial({color:c,metalness:.57,roughness:.34,side:T.DoubleSide}))
   o.position.set(x,y,z);jet.add(o);return o
 }
 function tube(rows,color,x=0){
   let vertices=[],faces=[],n=36
   for(let [z,w,low,high] of rows)for(let i=0;i<n;i++){
     const a=2*i*Math.PI/n,k=vertices.length/3,l=k+(i+1===n?1-n:1)
     vertices.push(x+w*Math.cos(a),(low+high+(high-low)*Math.sin(a))/2,z)
     if(k>=n)faces.push(k-n,l-n,k,l-n,l,k)
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(faces);g.computeVertexNormals()
   return mesh(g,color)
 }
 function slab(points,y,thickness,c,vertical=false){
   let g=new T.ExtrudeGeometry(new T.Shape(points.map(v=>new T.Vector2(...v))),{depth:thickness,bevelEnabled:false})
   if(vertical){g.rotateY(-Math.PI/2);g.translate(y,0,0)}
   else {g.rotateX(Math.PI/2);g.translate(0,y,0)}
   return mesh(g,c)
 }
 function rod(a,b,r,c){
   let from=new T.Vector3(...a),to=new T.Vector3(...b),mid=from.clone().lerp(to,.5)
   let o=mesh(new T.CylinderGeometry(r,r,from.distanceTo(to),10),c,...mid)
   o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.sub(from).normalize())
 }
 function seam(path,c=ink){
   const g=new T.BufferGeometry().setFromPoints(path.map(p=>new T.Vector3(...p)))
   jet.add(new T.Line(g,new T.LineBasicMaterial({color:c,transparent:true,opacity:.74})))
 }
 tube([[-7.15,.006,-.145,-.135],[-6.61,.026,-.155,-.10],[-6.55,.076,-.20,-.04],[-5.58,.33,-.42,.27],[-4.72,.48,-.51,.52]],edge)
 tube([[-4.72,.484,-.515,.52],[-4.15,.525,-.57,.625],[-3.12,.56,-.62,.68],[-1.56,.65,-.67,.76],[-.2,.76,-.73,.81],[1.6,.8,-.715,.76],[3.2,.735,-.676,.71],[5.5,.67,-.634,.654],[6.29,.6,-.6,.6]],blue)
 tube([[-2.21,.36,.56,.89],[-1.3,.39,.53,.91],[2,.29,.57,.795],[4.8,.19,.53,.68]],slate)
 const canopy=new T.MeshPhysicalMaterial({color:0x18334c,roughness:.12,metalness:.65,clearcoat:1,envMapIntensity:1.8})
 let bubble=[[-4.5,.11,.45,.6],[-3.72,.386,.5,1.063],[-3.36,.423,.52,1.138],[-2.93,.42,.54,1.14],[-2.44,.37,.57,1.024],[-1.93,.29,.65,.86]]
 tube(bubble,canopy)
 for(let [z,w,b,t] of [bubble[1],bubble[4]])tube([[z-.025,w+.018,b,t+.014],[z+.025,w+.018,b,t+.014]],ink)
 rod([.37,.37,-4.37],[.56,.98,-4.92],.045,slate);rod([.56,.98,-4.92],[.56,1.039,-5.38],.048,ink)
 for(let s of [-1,1]){
   let half=p=>p.map(([x,z])=>[s*x,z])
   tube([[-1.984,.345,-.505,.454],[-1.81,.395,-.527,.49],[-.59,.415,-.53,.52],[1.25,.34,-.44,.42],[3.28,.16,-.24,.27],[4,.03,-.14,.14]],slate,s*.696)
   tube([[-1.993,0,-.03,-.03],[-1.986,.349,-.504,.45]],0x0a1721,s*.696)
   tube([[-2.49,.005,-.032,-.022],[-1.999,.229,-.344,.28]],edge,s*.58)
   // The small intake strakes are fixed. No canards or separate horizontal tail.
   slab(half([[.68,-1.27],[1.48,-.58],[1.54,-.29],[.7,-.52]]),.32,.052,blue)
   slab(half([[.42,-1.884],[4.55,4.249],[4.55,4.68],[1.46,5.24],[.45,5.37]]),-.02,.127,grey)
   slab(half([[.48,-1.67],[4.5,4.27],[3.95,4.18],[2.46,3.05],[1.47,3.48],[.57,2.68]]),-.011,.018,blue)
   slab(half([[.59,-1.55],[1.97,.87],[1.67,1.36],[2.9,2.72],[2.1,3.01],[1.18,2.04],[.59,2.06]]),-.005,.014,slate)
   slab(half([[.87,4.33],[4.54,4.12],[4.54,4.68],[.87,5.33]]),-.012,.15,slate)
   for(let x of [1.5,2.6,3.68]){
     seam([[s*x,0,4.35-x*.045],[s*x,0,5.5-x*.18]])
     tube([[3.98,.032,-.19,-.06],[4.7,.064,-.28,-.05],[5.47-x*.17,.022,-.188,-.10]],edge,s*x)
   }
   seam([[.95*s,.005,4.3],[4.52*s,.005,4.1]])
   seam([[1.2*s,.005,-.35],[3.97*s,.005,3.94]])
   seam(bubble.map(([z,w,b,t])=>[s*w,(t+b)/2,z]))
   rod([4.51*s,-.03,3.96],[4.51*s,-.03,4.95],.04,ink)
   mesh(new T.SphereGeometry(.048,12,6),new T.MeshBasicMaterial({color:s>0?0x45ff91:0xff3333}),4.51*s,.007,4.28)
   ;[0xff7616,0xffffff,0x118b42].forEach((c,j)=>{
     const paint=new T.MeshBasicMaterial({color:c,side:T.DoubleSide})
     mesh(new T.CircleGeometry([.459,.306,.156][j],40),paint,s*3.05,.009+j*.004,3.36).rotation.x=-Math.PI/2
     mesh(new T.CircleGeometry([.195,.13,.065][j],32),paint,s*(.555+j*.004),.04,-3.21).rotation.y=s*Math.PI/2
     const y=2.66-j*.119
     slab([[5.18,y],[5.87,y],[5.87,y-.119],[5.18,y-.119]],s*.089,.009,paint,true)
   })
   slab(half([[.42,4.15],[1.05,5.55],[.69,5.91],[.48,5.8]]),-.32,.07,slate).rotation.z=-s*.42
 }
 slab([[1.35,.6],[3.55,1.088],[5.31,3.27],[6.15,3.27],[6.23,.62]],.073,.146,blue,true)
 slab([[5.04,2.94],[5.31,3.29],[6.17,3.29],[6.19,2.94]],.078,.156,edge,true)
 slab([[5.96,2.92],[6.16,2.92],[6.24,.66],[5.27,.68]],.079,.158,slate,true)
 rod([0,3.215,5.12],[0,3.215,6.44],.076,ink)
 for(let i=0;i<6;i++){
   let z=6.28+i*.143,r=.614-i*.018
   tube([[z,r,-r,r],[z+.143,r-.02,.02-r,r-.02]],i%2?edge:ink)
 }
 for(let i=0;i<20;i++){
   let a=i*Math.PI/10
   rod([.59*Math.cos(a),.59*Math.sin(a),6.53],[.515*Math.cos(a),.515*Math.sin(a),7.14],.017,slate)
 }
 tube([[7.135,.514,-.514,.514],[7.14,.444,-.444,.444],[6.98,0,0,0]],0x0e1620)
 const f=mesh(new T.ConeGeometry(.425,3.8,32),new T.MeshBasicMaterial({color:0xff8631,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,0,7.15)
 f.geometry.translate(0,1.9,0);f.rotation.x=Math.PI/2
 return {jet,flames:[f]}
}
