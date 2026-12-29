const pi=Math.PI,deg=180/pi,green='#b1ffce',paper='#ebf1ef',amber='#ffb759',blue='#77d7ff'
const cache=new Map()
function text(c,label,x,y,size,color=paper){
 c.fillStyle=color;c.textAlign='center';c.font=size+'px C, sans-serif';c.fillText(label,x,y)
}
function line(c,x,y,x2,y2,col,width=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=col;c.lineWidth=width;c.stroke()
}
function ring(c,r,col,width=1,start=0,end=2*pi){
 c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=col;c.lineWidth=width;c.stroke()
}
function grad(c,y,y2,colors){
 let g=c.createLinearGradient(0,y,0,y2)
 colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
 return g
}
function block(c,x,y,w,h,color,r=3){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
}
function face(label,unit,step,count){
 const key=label+unit+step+count
 if(cache.has(key))return cache.get(key)
 let cv=document.createElement('canvas');cv.width=cv.height=400
 let c=cv.getContext('2d');c.scale(2,2);c.translate(100,100)
 c.fillStyle=grad(c,-100,100,['#5f6a76','#141d26','#050708','#56606b'])
 c.beginPath();c.arc(0,0,99,0,2*pi);c.fill()
 ring(c,95,'#080c11',4)
 c.fillStyle=grad(c,-100,100,['#293947','#08131e','#111b23']);c.beginPath();c.arc(0,0,90,0,2*pi);c.fill()
 ring(c,89,'#637887',1)
 c.save();c.rotate(-.78*pi)
 for(let i=0;i<=count*5;i++){
   const major=i%5===0,col=i>count*4.4?amber:paper
   line(c,0,-85,0,major?-71:-79,col,major?2.6:1.2)
   if(major){
     c.save();c.translate(0,-60);c.rotate(.78*pi-i/(count*5)*1.56*pi)
     text(c,i/5*step,0,5,13,col);c.restore()
   }
   c.rotate(1.56*pi/(count*5))
 }
 c.restore()
 text(c,label,0,-28,15);text(c,unit,0,69,15,blue)
 cache.set(key,cv);return cv
}
function dial(c,x,y,size,label,unit,n,step,count){
 c.save();c.translate(x,y);c.scale(size/200,size/200)
 c.drawImage(face(label,unit,step,count),-100,-100,200,200)
 let angle=(Math.min(1,Math.max(0,n/(step*count)))-.5)*pi*1.56
 c.save();c.rotate(angle)
 c.fillStyle='#ff803f';c.beginPath();c.moveTo(-4,12);c.lineTo(-1,-81);c.lineTo(2,-81);c.lineTo(4,12);c.fill();c.restore()
 ring(c,6,'#94a8b6',4)
 block(c,-42,12,84,40,'#697a83');block(c,-41,13,82,38,'#010a10')
 text(c,Math.round(n),0,44,34,green);c.restore()
}
function horizon(c,x,y,s,data){
 c.save();c.translate(x,y);c.scale(s/200,s/200)
 c.fillStyle='#0c151c';c.beginPath();c.arc(0,0,99,0,pi*2);c.fill()
 ring(c,96,'#485561',4)
 c.save();c.beginPath();c.arc(0,0,82,0,pi*2);c.clip()
 c.rotate(data.bank)
 c.translate(0,(data.pitch+data.aoa)*118)
 c.fillStyle='#4a8ab3';c.fillRect(-110,-400,220,400)
 c.fillStyle='#795141';c.fillRect(-110,0,220,400)
 for(let i=-80;i<85;i+=5){
   let y=i*2.06,len=i===0?92:i%10?14:28
   line(c,-len,y,len,y,paper,i?1.6:3)
   if(i&&!(i%10))text(c,Math.abs(i),-42,y+5,13)
 }
 c.restore()
 for(let s of [-1,1]){
   line(c,7*s,4,23*s,-4,amber,5);line(c,23*s,-4,57*s,-4,amber,5)
 }
 for(let i=-6;i<=6;i++){
   c.save();c.rotate(i*pi/12);line(c,0,-83,0,i%2?-88:-92,paper,2);c.restore()
 }
 block(c,-25,54,50,22,'#07141c')
 text(c,String(data.hdg).padStart(3,'0'),0,72,21);c.restore()
}
// The fixed frame and moving instruments share a head position, independent of the horizon.
function panel(c,w,h,size,d){
 let X=w/2,Y=h-size*1.23
 c.save()
 let grad1=grad(c,0,h,['#34404b','#101921','#1c242b','#030609'])
 for(let side of [-1,1]){
   c.save();c.translate(X,0);c.scale(side,1)
   for(let [offset,width,col] of [[0,36,'#070c10'],[-3,21,grad1],[-15,3,'#68747d'],[12,2,'#80929f']]){
     c.beginPath();c.moveTo(w*.44+offset,h);c.bezierCurveTo(w*.515+offset,h*.43,w*.41+offset,0,w*.255+offset,-26)
     c.lineWidth=width;c.strokeStyle=col;c.stroke()
   }
   for(let k=1;k<12;k++){
     const t=k/12,m=1-t,x=(.44*m**3+3*.515*m*m*t+3*.41*m*t*t+.255*t**3)*w-2,y=h*(m**3+3*.43*m*m*t)-26*t**3
     c.beginPath();c.arc(x,y,3.3,0,2*pi);c.fillStyle='#72818c';c.fill();line(c,x-2,y+1,x+2,y-1,'#070809',1.7)
   }
   c.restore()
 }
 c.translate(X,Y)
 let sw=Math.min(w*.19,h*.34),top=-h*.515
 c.beginPath();c.moveTo(-sw*.78,5);c.lineTo(-sw,top+42);c.lineTo(-sw*.76,top);c.lineTo(sw*.76,top);c.lineTo(sw,top+42);c.lineTo(sw*.78,5);c.closePath()
 c.fillStyle=grad(c,top,0,['#79ecc217','#366a7811','#0b49365c']);c.fill();c.lineWidth=2.5;c.strokeStyle='#b2fbd558';c.stroke()
 for(let s of [-1,1]){
   line(c,s*sw*.755,6,s*sw*.86,-h*.16,'#0c1419',14)
   line(c,s*sw*.755,6,s*sw*.86,-h*.16,'#434e53',6)
 }
 c.beginPath();c.moveTo(-X,0)
 for(let [x,y] of [[-.39,.25],[-.31,-.027],[-.163,-.15],[-.105,-.24],[.105,-.24],[.163,-.15],[.31,-.027],[.39,.25],[.5,0],[.6,3],[-.6,3]])c.lineTo(w*x,size*y)
 c.closePath();c.fillStyle=grad(c,-size*.24,size*.9,['#52606a','#111a22','#080d12','#202a30']);c.fill()
 c.strokeStyle='#0a1117';c.lineWidth=8;c.stroke()
 block(c,-size*1.68,.015*size,3.36*size,1.3*size,'#495763',10)
 block(c,-size*1.68+2,.015*size+2,3.36*size-4,1.3*size,'#10171d',10)
 for(let x of [-1.59,-.545,.545,1.59])for(let y of [.11,1.04]){
   block(c,size*x-4,y*size-4,8,8,'#505b68',4);line(c,size*x-2,y*size-2,size*x+2,y*size+2,'#000',2)
 }
 if(w>720)for(let s of [-1,1]){
   c.save();c.translate(s*size*2.17,size*.665)
   const bw=size*.87
   block(c,-bw*.55,-bw*.53,bw*1.1,bw*1.05,'#37434b',6)
   block(c,-bw*.5,-bw*.48,bw,bw*.95,'#040e12')
   const values=s<0?[['FUEL',d.fuel==null?'—':Math.ceil(d.fuel)+' KG'],['RPM',Math.round(d.rpm*100)+'%'],['THR',Math.round(d.throttle*100)+'%']]:[['V/S',d.vs],['AGL',d.agl],['G',d.g.toFixed(1)]]
   for(let j=0;j<values.length;j++){
     text(c,values[j][0],-bw*.29,bw*(j*.27-.24),size*.09,blue)
     text(c,values[j][1],bw*.15,bw*(j*.27-.24),size*.114,green)
     line(c,-bw*.44,bw*(j*.27-.17),bw*.44,bw*(j*.27-.17),'#34565b')
   }
   c.restore()
 }
 c.restore()
}
export function instruments(c,w,h,d){
 const pit=d.pit,size=pit?Math.min(h*.197,w*.174):Math.min(158,h*.211,w*.16)
 const y=pit?h-size*.655:h-size*.58-10
 const n=Math.round(d.speed*(d.aviation?1.94384:3.6)),alt=Math.round(d.alt*(d.aviation?3.28084:1))
 if(pit)panel(c,w,h,size,d)
 if(!pit&&w<720)return
 let x=pit?w/2-size*1.08:size*.65
 if(d.touch&&!pit)return
 dial(c,x,y,size,'AIRSPEED',d.aviation?'KT TAS':'KM/H',n,d.aviation?100:200,10)
 dial(c,w-x,y,size,'ALTITUDE',d.aviation?'FT':'METRES',alt,(d.aviation?alt>5000?5000:500:alt>2000?2000:200),10)
 if(pit)horizon(c,w/2,y,size,d)
}
