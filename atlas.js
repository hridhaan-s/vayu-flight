import L from 'leaflet'
import ports from './src/world/airports.json'
import {refine} from './src/world/aero.js'
const imagery='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const NAVAL=new Set(['VOGO','VOPB','VOVZ','VOBX','VOAR','VOCC'])
export const station=p=>!p[9]?'Civil':NAVAL.has(p[0])||/\bINS\b|Naval|Navy/i.test(p[2])?'Naval air station':p[4]==='IN'?'Air Force Station':'Air base'
const credit='Powered by Esri · Imagery © Esri, Maxar, Earthstar Geographics & contributors'
export function picker(dialog,previous,go,cancel){
 dialog.className='planner'
 dialog.innerHTML=`<div class="row"><h2>Flight planner</h2><button id="close">×</button></div>
 <form class="row"><input placeholder="City, airport code or latitude, longitude" aria-label="Search location"><button>Search</button></form>
 <div id="choices"></div><div id="chart"></div>
 <div id="readout"></div><div class="row"><button id="rwy" hidden></button><button id="over">Fly over</button><button id="final">Final approach</button><button id="ground">Runway start</button></div>
 <small>Tap the map to drop a pin. Search uses Open-Meteo / GeoNames. Tiles use Esri and Mapzen. Map data © OpenStreetMap via OpenFreeMap. Airport data by OurAirports. Selected locations stay out of your saved game.</small>`
 dialog.showModal()
 const q=s=>dialog.querySelector(s),map=L.map(q('#chart'),{zoomControl:true,attributionControl:true}).setView([22,79],4)
 L.tileLayer(imagery,{maxZoom:19,maxNativeZoom:18,attribution:credit}).addTo(map)
 map.attributionControl.setPrefix('Leaflet')
 let pin=null,spot=null,strips=[],request,pick=0
 const exact=new Map()
 const ends=a=>a[10].flatMap((r,i)=>[[i,0,r[0]],[i,1,r[3]]])
 function mark(){
 strips.forEach(o=>o.remove());strips=[]
 const a=spot.airport
 if(!a){q('#rwy').hidden=true;return}
 const [index,end,name]=ends(a)[pick],list=exact.get(a)||a[10]
 if(!exact.has(a))refine(a).then(v=>{exact.set(a,v);if(spot&&spot.airport===a&&dialog.open)mark()})
 list.forEach((r,i)=>strips.push(L.polyline([[r[1],r[2]],[r[4],r[5]]],{color:i===index?'#ffa438':'#ffffff',weight:i===index?5:3,opacity:i===index?1:.7}).addTo(map)))
 const r=list[index]
 strips.push(L.circleMarker(end?[r[4],r[5]]:[r[1],r[2]],{color:'#fff',fillColor:'#ffa438',fillOpacity:1,radius:6,weight:2}).addTo(map))
 spot.strip=index;spot.end=end
 const len=Math.round(111320*Math.hypot(r[4]-r[1],(r[5]-r[2])*Math.cos(r[1]*Math.PI/180)))
 q('#rwy').hidden=false;q('#rwy').textContent='Runway '+name+'  ·  '+len+' m'+(ends(a).length>2?'  ⟳':'  ⇄')
 q('#readout').textContent=a[2]+'   ·   '+a[0]+(a[1]?' / '+a[1]:'')+'   ·   '+a[7]+' m elevation   ·   '+station(a)
 }
 function set(lat,lon,name,airport,zoom){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>78||Math.abs(lon)>180){q('#readout').textContent='Choose a latitude between −78° and 78° and longitude between −180° and 180°.';return}
 if(pin)pin.remove();pin=null
 spot={lat,lon,name,airport};pick=0
 if(zoom)map.setView([lat,lon],zoom,{animate:false})
 if(!airport){pin=L.circleMarker([lat,lon],{color:'white',fillColor:'#ff8217',fillOpacity:1,radius:8,weight:3}).addTo(map);q('#readout').textContent=name+'   ·   '+lat.toFixed(5)+', '+lon.toFixed(5)}
 mark()
 q('#ground').hidden=q('#final').hidden=!airport
 }
 function clean(){request?.abort();map.remove();dialog.className='';dialog.oncancel=old;dialog.close()}
 let old=dialog.oncancel
 dialog.oncancel=e=>{e.preventDefault();clean();cancel()}
 q('#close').onclick=()=>{clean();cancel()}
 for(let id of ['over','final','ground'])q('#'+id).onclick=()=>{clean();go({...spot,start:id})}
 q('#rwy').onclick=()=>{pick=(pick+1)%ends(spot.airport).length;mark()}
 map.on('click',e=>{let p=e.latlng.wrap();set(p.lat,p.lng,'Map pin')})
 const box=q('#choices'),input=q('input')
 function add(name,fn,tag){let b=document.createElement('button');b.type='button';b.textContent=name;if(tag){let s=document.createElement('small');s.textContent=tag;if(tag==='Civil')s.className='civil';b.append(s)}b.onclick=fn;box.append(b)}
 function airports(word){
 box.replaceChildren()
 const w=word.toLowerCase(),up=word.toUpperCase()
 let list=ports.filter(p=>p[0].toLowerCase().includes(w)||p[1].toLowerCase().includes(w)||p[2].toLowerCase().includes(w)||p[3].toLowerCase().includes(w))
 const rank=p=>(p[1]===up||p[0]===up?p[4]==='IN'?20:11:0)+(w&&p[3].toLowerCase()===w?16:w&&p[3].toLowerCase().startsWith(w)?8:0)+(w&&p[2].toLowerCase().startsWith(w)?7:0)+(p[4]==='IN'?word?6:4:0)+(p[9]&&p[4]==='IN'&&!word?3:0)+p[8]
 list.sort((a,b)=>rank(b)-rank(a))
 for(let p of list.slice(0,18))add((p[1]||p[0])+' · '+(p[3]||p[2])+(p[4]==='IN'?'':', '+p[4]),()=>set(p[5],p[6],(p[1]||p[0])+' · '+(p[3]||p[2]),p,13),station(p))
 }
 input.oninput=()=>{request?.abort();airports(input.value.trim())}
 q('form').onsubmit=async e=>{
 e.preventDefault();let word=input.value.trim();if(!word)return
 let arr=word.split(',').map(Number)
 if(arr.length===2&&arr.every(Number.isFinite)){set(arr[0],arr[1],'Map pin',null,15);return}
 airports(word);request?.abort();request=new AbortController()
 let status=document.createElement('span');status.textContent='Searching…';box.prepend(status)
 try{
 let res=await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&name='+encodeURIComponent(word),{signal:request.signal}),json=await res.json()
 if(!json.results){status.textContent='No city found. Try a nearby town or coordinates.';return}
 status.remove()
 for(let p of json.results.slice().reverse()){add([p.name,p.admin1,p.country].filter(Boolean).join(', '),()=>set(p.latitude,p.longitude,p.name,null,13));box.prepend(box.lastChild)}
 let p=json.results[0];set(p.latitude,p.longitude,p.name,null,13);box.scrollLeft=0
 }catch(e){status.textContent='Search unavailable. Select an airport or map pin.'}}
 airports('')
 if(previous){set(previous.lat,previous.lon,previous.name,previous.airport,14);if(previous.airport){pick=(previous.strip||0)*2+(previous.end||0);mark()}}
 else set(28.6129,77.2295,'New Delhi',null,5)
}
