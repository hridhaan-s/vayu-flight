// All sources are synthesised locally. Low bypass rumble, turbine harmonics and slipstream
// have separate envelopes so the sound responds independently to airspeed and thrust.
export function engineSound(ac,out,noise){
 const mix=ac.createDynamicsCompressor()
 mix.threshold.value=-15;mix.ratio.value=4;mix.connect(out)
 function band(hz,q,kind='bandpass'){
   const filter=ac.createBiquadFilter(),gain=ac.createGain()
   filter.type=kind;filter.frequency.value=hz;filter.Q.value=q
   gain.gain.value=0;noise.connect(filter).connect(gain).connect(mix)
   return {filter,gain:gain.gain}
 }
 const deep=band(90,.85,'lowpass'),air=band(1450,.54),rush=band(430,.88),rumble=band(79,1.4),airframe=band(195,.95)
 const harmonics=[1,1.014,2.01,4.05,7.97].map((ratio,i)=>{
   const src=ac.createOscillator(),gain=ac.createGain()
   src.type=i<2?'triangle':'sine';gain.gain.value=0;src.connect(gain).connect(mix);src.start()
   return {freq:src.frequency,gain:gain.gain,ratio}
 })
 let ground=false,gear=false,last=0
 function thud(hz,bass){
   let b=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime
   b.buffer=noise.buffer;f.frequency.value=hz;f.Q.value=3
   g.gain.setValueAtTime(bass,t);g.gain.exponentialRampToValueAtTime(.001,t+.4)
   b.connect(f).connect(g).connect(mix);b.start();b.stop(t+.42)
 }
 return function({power,speed,view,weight,burn,brake,grounded,gearDown,t,load}){
   const now=ac.currentTime
   const target=(p,v,lag=.11)=>p.setTargetAtTime(v,now,lag)
   let cockpit=view===1,airflow=Math.min(speed/320,1.38),n=Math.min(1,power),bass=cockpit?.61:1
   if(t>last&&last>0){
     if(!ground&&grounded)thud(128,3.1)
     if(gear!==gearDown)thud(225,1.4)
   }
   last=t;ground=grounded;gear=gearDown
   target(deep.filter.frequency,65+power*132);target(deep.gain,(1.6*n+burn*1.55)*bass)
   target(air.filter.frequency,610+airflow*1860);target(air.gain,Math.pow(airflow,1.7)*(cockpit?.19:.38))
   target(rush.filter.frequency,120+power*425);target(rush.gain,(.46*n+.71*burn)*bass)
   target(rumble.filter.frequency,53+power*19);target(rumble.gain,grounded?airflow*3.1:.065*Math.max(0,load-2))
   target(airframe.gain,(brake?.82:gearDown?.44:.045)*airflow)
   const base=44+(1-weight)*21+power*49
   harmonics.forEach(({freq,gain,ratio},i)=>{
     target(freq,base*ratio,.16)
     target(gain,(i<2?.091:i===2?.054:.021)*(1+.04*Math.sin(11*t))*Math.sqrt(n)*bass)
   })
 }
}
