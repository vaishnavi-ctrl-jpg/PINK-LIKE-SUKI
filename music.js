// Sound is synthesized locally. All music voices share an audio-clock sequencer.
let ac,master,bus,noiseBuffer,engine,motor,filter,skid,whine,nextBeat,beat=0,trackID=0
function startAudio(){
 if(!prefs.sound)return
 if(ac){ac.resume();return}
 try{
 ac=new AudioContext()
 const limit=ac.createDynamicsCompressor();limit.threshold.value=-14;limit.ratio.value=7;limit.connect(ac.destination)
 master=ac.createGain();master.gain.value=.52;master.connect(limit)
 bus=ac.createGain();bus.gain.value=.66;bus.connect(master)
 noiseBuffer=ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
 let a=noiseBuffer.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
 motor=ac.createGain();motor.gain.value=0;motor.connect(master)
 filter=ac.createBiquadFilter();filter.frequency.value=410;filter.connect(motor)
 engine=[1,1.007,.5].map(r=>{let o=ac.createOscillator();o.type='sawtooth';o.frequency.value=54*r;o.connect(filter);o.start();return o})
 let n=ac.createBufferSource();n.buffer=noiseBuffer;n.loop=true
 let f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=2650;f.Q.value=.78
 skid=ac.createGain();skid.gain.value=0;n.connect(f);f.connect(skid);skid.connect(master);n.start()
 whine=ac.createOscillator();whine.type='triangle';whine.frequency.value=1030;whine.connect(skid);whine.start()
 nextBeat=ac.currentTime+.06;ac.resume();setInterval(sequence,45)
 }catch(e){prefs.sound=false;ac=null}
}
function voice(type,hz,vol,duration,t,finalHz,output=bus,attack=.005){
 if(!ac||!prefs.sound)return
 t=t??ac.currentTime
 let osc
 if(type==='noise'){osc=ac.createBufferSource();osc.buffer=noiseBuffer}
 else{osc=ac.createOscillator();osc.type=type;osc.frequency.setValueAtTime(hz,t);if(finalHz)osc.frequency.exponentialRampToValueAtTime(finalHz,t+duration*.64)}
 let env=ac.createGain();env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(vol,t+attack);env.gain.exponentialRampToValueAtTime(.0001,t+duration)
 osc.connect(env);env.connect(output);osc.start(t);osc.stop(t+duration+.02)
}
function sequence(){
 if(!ac||!prefs.sound)return
 const dur=60/148/4
 if(nextBeat<ac.currentTime)nextBeat=ac.currentTime+.02
 while(nextBeat<ac.currentTime+.18){
  const i=beat%16,j=floor(beat/16)%8,t=nextBeat,root=[0,-4,-2,-5,0,-4,-2,3][j],freq=s=>55*2**((s+root)/12)
  if(i%4===0){voice('sine',155,.99,.27,t,38);voice('noise',0,.19,.027,t)}
  if(i%4===2||j>=6)voice('noise',0,i%4===2?.12:.036,i%4===2?.135:.061,t)
  if(i%8===4){voice('noise',0,.24,.17,t);voice('noise',0,.13,.123,t+.022);voice('triangle',185,.19,.091,t,135)}
  if(i%4!==0){voice('sawtooth',freq(i%4===2?0:12),.163,.15,t);voice('sine',freq(0),.51,.151,t)}
  const arp=[[12,19,24,27,24,19,15,22],[12,19,22,31,27,24,19,24]][j%2]
  if(i%2===0){let hz=freq(arp[i/2]+(j>=4?12:0));voice('triangle',hz,.245,.24,t);voice('square',hz*2.002,.043,.18,t);voice('triangle',hz,.067,.22,t+dur*3)}
  if((j>=2||phase==='run')&&[0,6,10].includes(i))for(let k of [12,15,19])voice('sawtooth',freq(k),.056,.48,t,null,bus,.068)
  beat++;nextBeat+=dur
 }
}
function fx(kind){
 if(!ac||!prefs.sound)return
 let t=ac.currentTime
 if(kind==='bump'){voice('noise',0,.49,.24,t,null,master);voice('sine',96,.56,.19,t,37,master)}
 else if(kind==='go'||kind==='pad'||kind==='finish'){
  ;(kind==='finish'?[440,554,660,880,1108,1320]:[523,784,1047]).forEach((f,i)=>voice('triangle',f,.41,.32,t+i*.079,null,master))
 }else voice('sine',kind==='count'?660:1046,.28,.154,t,kind==='count'?660:738,master)
}
function mixAudio(speed=0,slip=0,nitro=false){
 if(!ac)return
 let t=ac.currentTime,active=phase==='run'&&!$('modal').open
 let rev=43+min(5,floor(speed/8))*6+(speed%8)*8
 engine.forEach((o,i)=>o.frequency.setTargetAtTime(rev*[1,1.011,.5][i],t,.048))
 filter.frequency.setTargetAtTime(210+speed*9,t,.08)
 motor.gain.setTargetAtTime(active?.046+speed*.0012:0,t,.06)
 skid.gain.setTargetAtTime(active?min(.14,abs(slip)*.26)+(nitro?.041:0):0,t,.04)
 whine.frequency.setTargetAtTime(681+speed*11,t,.07)
 bus.gain.setTargetAtTime(active?.76:.39,t,.15)
 master.gain.setTargetAtTime(prefs.sound?.53:0,t,.034)
}
