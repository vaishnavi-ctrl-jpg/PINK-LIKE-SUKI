const modes=[['Midnight GP','2 laps  ·  3 rivals','Start race'],['Drift attack','90 sec  ·  Score chase','Start drift'],['Free drive','Cruise  ·  No limit','Drive']]
let mode=0,sim=null,keys={},drag=null,orbit=-2.29,pitch=.239,zoom=1,view=0,lastFrame=0,frozen=false,acc=0,cachedCount=0
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
document.body.classList.toggle('touch',touch)
const fmt=t=>floor(t/60)+':'+String(floor(t%60)).padStart(2,'0')+'.'+String(floor(t*100)%100).padStart(2,'0')
function raceState(){
 return {s:0,x:mode===0?2.3:0,v:0,vel:0,slip:0,steer:0,boost:68,held:false,age:0,delay:mode===2?0:3.0,points:0,chain:0,grace:0,best:0,kick:0,bump:0,reward:0,pad:-1,shove:0,passed:0,lap:0,lapTimes:[],lapStart:0,scoreText:'',message:'',note:0,camYaw:0,
 bots:mode===0?[{s:19,x:-2.4,v:0},{s:12,x:2.6,v:0},{s:6,x:-2.4,v:0}]:[]}
}
function notice(message,d=.85){sim.message=message;sim.note=d}
function pos(){return 1+sim.bots.filter(b=>b.time||b.s>sim.s).length}
function placeName(){return ['','1ST','2ND','3RD','4TH'][pos()]}
function bump(){
 let a=sim
 if(a.bump<=0&&a.v>4){fx('bump');a.bump=.57;a.chain=0;a.grace=0;a.v*=.53;notice('CONTACT',.5)}
}
function commit(){
 let a=sim
 if(a.chain>5){a.points+=round(a.chain);a.best=max(a.best,round(a.chain));notice('+'+round(a.chain)+' DRIFT')}
 a.chain=0
}
function step(dt){
 const a=sim
 if(a.delay>0){
  a.delay-=dt
  if(Math.ceil(a.delay)!==cachedCount){cachedCount=Math.ceil(a.delay);fx(cachedCount>0?'count':'go')}
  if(a.delay<=0)notice('GO!',.69)
  return
 }
 a.age+=dt;a.bump-=dt;a.note-=dt;a.reward-=dt
 const brake=keys.ArrowDown||keys.KeyS, gas=!brake&&(keys.ArrowUp||keys.KeyW||prefs.auto||touch)
 const steer=Number(!!(keys.ArrowRight||keys.KeyD))-Number(!!(keys.ArrowLeft||keys.KeyA))
 const drift=keys.Space&&!brake&&a.v>7.2
 a.steer=mix(a.steer,steer,1-Math.exp(-dt*(drift?8:12)))
 let boost=!!((keys.ShiftLeft||keys.ShiftRight)&&a.boost>(a.held?0:4)&&!brake)
 if(boost&&!a.held)fx('pad')
 a.held=boost
 a.boost=clamp(a.boost+dt*(boost?-29:(drift?0:.75)),0,100)
 let accel=brake?-22:boost?18:gas?11.8:-2.2
 a.v=clamp(a.v+dt*(accel-a.v*.097-a.v*a.v*.0054-(drift?3.1:0)),0,boost?48:a.v>39?max(39,a.v-9*dt):39)
 const road=at(a.s),bend=turn(a.s,5),yawRate=bend*a.v/max(.7,1-bend*a.x),ahead=turn(a.s+6,8)
 const grip=clamp((drift?38:29)/max(6,a.v),.68,1.58)
 // Road-relative velocity heading and tire slip are integrated independently.
 const helper=prefs.assist?yawRate*.33-angle(a.vel-road.yaw)*2.35-a.x*.042:0
 const desired=clamp(a.steer*(drift?1.49:1.22)+helper,-grip,grip)
 a.vel+=desired*dt*min(1,a.v/5)
 let rel=clamp(angle(a.vel-road.yaw),-.98,.98)
 let sideways=a.v*sin(rel)+a.shove
 a.shove*=Math.exp(-dt*6)
 a.x+=sideways*dt
 a.s+=a.v*cos(rel)*dt/clamp(1-bend*a.x,.63,1.35)
 a.vel=road.yaw+rel
 const slide=drift?clamp((a.steer*.62+ahead*a.v*.135)*min(1,a.v/13),-.71,.71):a.steer*.048
 a.slip=mix(a.slip,slide,1-Math.exp(-dt*(drift?5.3:7.8)))
 if(abs(a.x)>6.82){
  let sign=Math.sign(a.x);a.x=sign*6.8
  if(sideways*sign>1.8)bump()
  a.vel=at(a.s).yaw-sign*.11;a.shove=-sign*1.2;a.slip*=.68;a.v*=Math.exp(-dt*1.25)
 }
 if(abs(a.slip)>.21&&a.v>8&&a.bump<=0&&drift){
  a.chain+=abs(a.slip)*a.v*dt*12*(1+min(3,a.chain/530));a.grace=1.24
  if(!boost)a.boost=min(100,a.boost+dt*18)
 }else if((a.grace-=dt)<0&&a.chain>0)commit()
 for(let p of boostPads){
  let delta=mod(a.s,len)-p.s,id=floor(a.s/len)*2000+p.s
  if(abs(delta)<2.45&&abs(a.x-p.x)<2&&a.pad!==id){
   a.pad=id;a.boost=min(100,a.boost+27);a.v=min(a.v+4.5,42);a.reward=.52;notice('NITRO +27');fx('pad')
  }
 }
 a.bots.forEach((b,i)=>{
  if(b.time)return
  let turnAhead=max(abs(turn(b.s+14,11)),abs(turn(b.s+32,12)))
  let target=clamp(40.8-i*1.45-turnAhead*332+clamp((a.s-b.s)*.016,-1.1,2.3),18,40)
  b.v=clamp(target,b.v-14*dt,b.v+(10.1-i*.38)*dt)
  b.s+=dt*b.v
  let x=(i===1?3.1:-2.6)+sin(b.s*.023+i*3)*1.85
  for(let other of a.bots)if(other!==b&&other.s>b.s&&other.s<b.s+9&&abs(other.x-b.x)<2.6)x=other.x>0?-3.2:3.2
  b.x+=clamp(x-b.x,-4,4)*dt
  if(b.s>=2*len){b.time=a.age;b.s=2*len;return}
  if(abs(b.s-a.s)<4.18&&abs(a.x-b.x)<1.96){
   let sign=Math.sign(a.x-b.x)||1
   if(a.bump<0){a.v*=.85;a.bump=.37;fx('bump');a.chain=0}
   a.x=clamp(b.x+sign*2.03,-6.78,6.78);a.shove=sign*3.6;b.x-=sign*.14
  }
 })
 if(a.s>=(a.lap+1)*len){
  a.lap++;a.lapTimes.push(a.age-a.lapStart);a.lapStart=a.age
  if(mode===0&&a.lap===2){complete();return}
  notice(mode===0?'FINAL LAP':'LAP '+(a.lap+1),1.34);fx('go')
 }
 if(mode===1&&a.age>=90){complete();return}
 a.camYaw+=angle(at(a.s+3).yaw+a.slip*.14+rel*.43-a.camYaw)*(1-Math.exp(-dt*6.2))
}
// effects
const particles=[],tracks=[]
let partIndex=0,trailIndex=0,prevTrail=null
function makeParticles(){
 for(let i=0;i<55;i++){
  let o=light(scene,0,0,0,1,1,0xffddee,0);o.visible=false
  particles.push({o,life:0})
 }
 let m=basic(0x0c0610)
 for(let i=0;i<116;i++){let o=flat(scene,m,0,.036,0,.158,.24);o.rotation.order='YXZ';o.visible=false;tracks.push(o)}
}
function emit(dt,skidding){
 let a=sim,car=player.obj,yaw=-car.rotation.y
 if(skidding||a.bump>.29||a.held){
  let trail=[]
  for(let side of [-1,1]){
   let x=car.position.x+cos(yaw)*side*.9-sin(yaw)*1.37,z=car.position.z+sin(yaw)*side*.9+cos(yaw)*1.37
   trail.push([x,z])
   if(prevTrail&&skidding){
    let [px,pz]=prevTrail[side===-1?0:1],o=tracks[trailIndex++%tracks.length]
    o.position.set((x+px)/2,.037,(z+pz)/2);o.scale.y=hypot(x-px,z-pz)+.04;o.rotation.y=atan2(x-px,z-pz);o.visible=true
   }
   let p=particles[partIndex++%particles.length],spark=a.bump>.29,boost=a.held&&!skidding
   p.o.position.set(x,.23,z);p.o.visible=true;p.spark=spark||boost;p.life=p.total=spark?.31:boost?.23:.73
   p.v=V((rand()-.5)*(spark?16:3),rand()*(spark?6:2),rand()-.5)
   p.o.material.color.setHex(spark?0xffa23f:boost?0x00dcff:0xfbbde2)
  }
  prevTrail=skidding?trail:null
 }else prevTrail=null
 for(let p of particles)if(p.life>0){
  p.life-=dt
  if(p.life<=0){p.o.visible=false;continue}
  let k=p.life/p.total,size=p.spark?.32:1.1+2.8*(1-k)
  p.o.position.addScaledVector(p.v,dt);p.o.material.opacity=k*(p.spark?1.33:.44)
  p.o.scale.set(size,size*(p.spark?.73:.8),1)
 }
}
function mapPoint(a){return [244+a.x*.72,287+a.z*.72]}
const map=$('map').getContext('2d'),mapBase=document.createElement('canvas')
mapBase.width=448;mapBase.height=360
function makeMap(){
 let m=mapBase.getContext('2d');m.beginPath()
 for(let i=0;i<path.length;i+=9)m.lineTo(...mapPoint(path[i]))
 m.closePath();m.strokeStyle='#10091ade';m.lineWidth=22;m.stroke();m.strokeStyle='#ffafd7';m.lineWidth=7;m.stroke()
 m.fillStyle='#fff';m.fillRect(226,283,36,6)
}
function drawMap(){
 map.clearRect(0,0,448,360);map.drawImage(mapBase,0,0)
 function dot(p,col,r){
  let [x,y]=mapPoint(p);map.beginPath();map.arc(x,y,r,0,TAU)
  map.fillStyle=col;map.fill();map.lineWidth=4;map.strokeStyle='#180623';map.stroke()
 }
 sim.bots.forEach((b,i)=>{if(!b.time)dot(at(b.s,b.x),['#43f4ff','#ffbf4d','#ab7bff'][i],10)})
 let p=at(sim.s,sim.x),[x,y]=mapPoint(p)
 map.save();map.translate(x,y);map.rotate(p.yaw);map.beginPath()
 map.moveTo(0,-23);map.lineTo(15,15);map.lineTo(0,9);map.lineTo(-15,15);map.closePath()
 map.fillStyle='#ff2387';map.fill();map.lineWidth=4;map.strokeStyle='white';map.stroke();map.restore()
}
const localities=[[0,'01  /  NEON MILE'],[318,'02  /  BAY BRIDGE'],[615,'03  /  RAVE TUNNEL'],[858,'04  /  SWITCHBACK'],[1205,'05  /  SAKURA PARK']]
function hud(){
 const a=sim
 const distance=mod(a.s,len),zone=localities.filter(d=>distance>=d[0]).pop()
 $('district').textContent=zone[1];$('district').style.opacity=distance-zone[0]<83&&a.delay<=0?1:0
 $('event').textContent=mode===0?'LAP 0'+min(2,a.lap+1)+' / 02':modes[mode][0]
 $('status').textContent=mode===0?placeName()+' / 4':a.points.toLocaleString()+' PT'
 $('timer').textContent=fmt(mode===1?max(0,90-a.age):a.age)
 $('kmh').textContent=String(round(a.v*3.6)).padStart(3,'0')
 $('energy').style.width=a.boost+'%';$('pct').textContent=round(a.boost)+'%'
 $('cue').textContent=a.delay>0?min(3,Math.ceil(a.delay)):a.note>0&&['GO!','FINAL LAP'].includes(a.message)?a.message:''
 $('combo').textContent=a.chain>1?'DRIFT  '+round(a.chain)+'  ×'+(1+min(3,a.chain/530)).toFixed(1):a.note>0&&!$('cue').textContent?a.message:''
 $('hint').textContent=a.delay>0||a.age<6||a.v<1?(prefs.auto?'AUTO GAS':'W / ↑  GAS')+'    ·    A D  STEER    ·    SPACE  DRIFT    ·    SHIFT  NITRO':''
 $('hint').style.display=$('hint').textContent&&!touch&&innerWidth>770?'':'none'
 $('flash').style.opacity=max(0,a.bump*.99,a.reward*.76,a.held?.37:0)
 $('flash').style.boxShadow='inset 0 0 88px '+(a.bump>0?'#ff1247':'#1cfaff')
 let d=0,k=0
 for(;d<=105;d+=5){k=turn(a.s+d,12);if(abs(k)>.013)break}
 $('arrow').textContent=d>105?'↑':k<0?'‹ LEFT':'RIGHT ›'
 $('distance').textContent=d>105?'STRAIGHT':d<=10?'NOW':d+' M'
 drawMap()
}
function pose(dt){
 const a=sim,p=player,where=at(a.s,a.x),drifting=abs(a.slip)>.21&&a.v>7
 p.obj.position.set(where.x,0,where.z);p.obj.rotation.y=-a.vel-a.slip
 p.body.rotation.z=mix(p.body.rotation.z,a.steer*min(1,a.v/17)*.034,.14)
 p.body.rotation.x=(keys.KeyS||keys.ArrowDown)?-.02:a.held?.016:0
 p.wheels.forEach((o,i)=>{o.rotation.order='YXZ';o.rotation.x-=dt*a.v/.382;o.rotation.y=i%2===0?-a.steer*.22+a.slip*.85:0})
 let brake=keys.KeyS||keys.ArrowDown||keys.Space
 p.flares.forEach(o=>o.material.opacity=brake?1.8:1.04)
 p.lamp.color.setHex(brake?0xff9b95:0xff5166)
 p.jets.forEach(o=>{o.material.opacity=a.held?1.6:0;o.scale.x=.8+rand()*.5})
 opponents.forEach((o,i)=>{
  let b=a.bots[i]
  o.obj.visible=!!b&&!b.time&&abs(mod(b.s-a.s+len/2,len)-len/2)<140
  if(o.obj.visible){place(o.obj,b.s,b.x);o.obj.rotation.y-=turn(b.s)*b.v*.23;o.wheels.forEach(w=>w.rotation.x-=dt*b.v/.38)}
 })
 emit(dt,drifting)
 const back=view===0?7.68:view===1?9.05:2.09,high=view===0?3.14:view===1?5.15:1.74
 let dist=back*(portrait?1.21:1),yaw=a.camYaw,focus=at(a.s+min(14,7+a.v*.23),a.x*.82),bump=max(0,a.bump)
 camera.clearViewOffset()
 camera.position.set(where.x-sin(yaw)*dist+(rand()-.5)*bump*.29,high+(portrait?.55:0)+(rand()-.5)*bump*.21,where.z+cos(yaw)*dist)
 camera.lookAt(focus.x,view===2?1.1:-.44,focus.z)
 camera.rotateZ(-a.steer*.014)
 camera.fov=mix(camera.fov,(view===2?64:55)+min(9,a.v*.2)+(a.held?8:0)+(portrait?9:0),.16)
 camera.updateProjectionMatrix()
 renderWorld(mod(a.s,len));hud();mixAudio(a.v,a.slip,a.held)
}
function garageFrame(){
 let p=player
 place(p.obj,23);p.body.rotation.set(0,0,0)
 p.flares.forEach(o=>o.material.opacity=.61);p.jets.forEach(o=>o.material.opacity=0)
 p.wheels.forEach((o,i)=>o.rotation.set(0,i%2?0:.18,0))
 let a=orbit+sin(clock*.36)*.07,d=(portrait?max(5.8,6.8/camera.aspect):max(5.5,11.6/camera.aspect))*zoom
 let target=p.obj.position
 camera.position.set(target.x+sin(a)*d*cos(pitch),.62+sin(pitch)*d,target.z+cos(a)*d*cos(pitch))
 camera.lookAt(target.x,.62,target.z);camera.fov=41;camera.updateProjectionMatrix()
 camera.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*.17,portrait?innerHeight*.106:0,innerWidth,innerHeight)
 renderWorld(23)
}
let frames=0,spent=0
function frame(ms){
 requestAnimationFrame(frame)
 let dt=min(.13,max(0,(ms-lastFrame)/1000));lastFrame=ms
 if(!$('modal').open&&ready&&!frozen){
  clock+=dt
  if(phase==='run'||phase==='garage'){
   spent+=dt
   if(++frames>=48){
    if(spent>2.18&&quality>.54){quality*=.78;resize()}
    else if(spent<.88&&quality<.99){quality=min(1,quality*1.06);resize()}
    frames=0;spent=0
   }
  }
  if(phase==='run'){
   acc+=dt
   while(acc>=1/120&&!frozen){step(1/120);acc-=1/120}
   if(!frozen)pose(dt)
  }else if(phase==='garage')garageFrame()
 }
}
function setPhase(s){
 phase=s;document.body.dataset.screen=s;keys={};drag=null;frozen=false;acc=0
 for(let e of document.querySelectorAll('.pressed'))e.classList.remove('pressed')
 $('flash').style.opacity=0
 if(ready){
  opponents.forEach(o=>o.obj.visible=false)
  for(let p of particles){p.o.visible=false;p.life=0}
  for(let o of tracks)o.visible=false
  prevTrail=null
 }
 mixAudio()
}
function launch(s='run'){
 $('modal').close();startAudio()
 try{if(!ready){init();makeParticles()}}catch(err){console.error(err);dialog('Graphics','WebGL required','Open this HTML file in a browser with WebGL and hardware acceleration enabled.',[['Back',home]]);return}
 setPhase(s)
 if(s==='run'){
  sim=raceState();cachedCount=4;camera.fov=55;view=0
 }else{orbit=-2.29;pitch=.205;zoom=1;buttons()}
 lastFrame=performance.now()
}
function home(){
 $('modal').close();setPhase('home');modeUI()
}
function dialog(label,title,body,choices){
 keys={};let dlg=$('modal')
 $('head').textContent=title;$('eyebrow').textContent=label;$('info').innerHTML=body;$('options').replaceChildren()
 choices.forEach(([text,fn],i)=>{let el=document.createElement('button');el.textContent=text;el.onclick=fn;if(!i)el.className='primary';$('options').append(el)})
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0;mixAudio()
}
function complete(){
 commit();frozen=true;fx('finish')
 let a=sim,best=false
 if(mode===0&&(!prefs.best||a.age<prefs.best)){prefs.best=a.age;best=true}
 if(mode===1&&a.points>prefs.points){prefs.points=a.points;best=true}
 save();hud()
 let title=mode===0?placeName()+' PLACE':a.points.toLocaleString()+' PTS'
 dialog(best?'★ PERSONAL BEST':modes[mode][0],title,
 (mode===0?'<div>Race time <b>'+fmt(a.age)+'</b></div><div>Fastest lap <b>'+fmt(min(...a.lapTimes))+'</b></div>':'<div>Best score <b>'+prefs.points+'</b></div>')+
 '<div>Drift points <b>'+a.points+'</b></div><div>Best chain <b>'+a.best+'</b></div>',[['Play again',()=>launch()],['Main menu',home]])
}
function resume(){$('modal').close();lastFrame=performance.now();keys={};mixAudio()}
function pause(){
 if(phase!=='run'||frozen||$('modal').open)return
 dialog('SAKURA LOOP','Paused','<div>'+modes[mode][0]+'<b>'+fmt(sim.age)+'</b></div><div>Drift score <b>'+sim.points+'</b></div>',
 [['Resume',resume],['Controls & settings',help],['Change camera · C',()=>{view=(view+1)%3;resume()}],['Restart',()=>launch()],['Main menu',home]])
}
function help(){
 let opts=[['Back',()=>{resume();if(phase==='run')pause()}]]
 for(let [k,label] of [['assist','Steering assist'],['auto','Auto gas'],['quality','Wet reflections']]){
  if(k==='auto'&&touch)continue
  opts.push([label+'  /  '+(prefs[k]?'On':'Off'),()=>{prefs[k]=Number(!prefs[k]);resize();save();help()}])
 }
 dialog('DRIVER MANUAL','Controls',touch?
 '<p>Auto gas is on. Hold ◀ or ▶ to steer. Hold Drift during turns and release to regain grip. NOS uses your boost. Change the camera from Pause.</p>'+tips:
 '<div>Gas / brake<b>W S &nbsp; or &nbsp; ↑ ↓</b></div><div>Steer<b>A D &nbsp; or &nbsp; ← →</b></div><div>Drift + steer<b>Space</b></div><div>Nitro<b>Shift</b></div><div>Camera / pause<b>C &nbsp; / &nbsp; P</b></div><div>Sound / full screen<b>M &nbsp; / &nbsp; F</b></div>'+tips,opts)
}
const tips='<p>Steer into a bend and hold drift. Release to bank the chain, or link turns within 1.2 seconds. Hits break your chain. Drifts and cyan arrows refill nitro.</p>'
function modeUI(d=0){
 mode=mod(mode+d,3)
 $('modeName').textContent=modes[mode][0];$('modeInfo').textContent=modes[mode][1]
 $('start').innerHTML=modes[mode][2]+' <i>»</i>'
 $('record').textContent=mode===1?'BEST DRIFT  /  '+prefs.points+' PT':mode===0?'BEST TIME  /  '+(prefs.best?fmt(prefs.best):'—:——.——'):'FREE DRIVE  /  1.57 KM'
}
function buttons(){
 for(let [id,k,label] of [['decal','decal','Decal'],['spoiler','wing','Wing'],['glow','glow','Neon'],['rims','rim','Rims']]){
  $(id).textContent=label+' · '+(id==='rims'?(prefs.rim?'Dark':'Silver'):prefs[k]?'On':'Off')
  $(id).onclick=()=>{prefs[k]=!prefs[k];buttons();styleCar();save()}
 }
 Array.from($('paints').children).forEach((e,i)=>e.classList.toggle('picked',prefs.paint===i))
}
paints.forEach((v,i)=>{
 let e=document.createElement('button');e.style.setProperty('--paint','#'+v.toString(16).padStart(6,'0'))
 e.title=['Candy pink','Aqua','Lilac','Vermilion','Pearl','Midnight'][i];e.setAttribute('aria-label',e.title)
 e.onclick=()=>{prefs.paint=i;styleCar();buttons();save()};$('paints').append(e)
})
function soundUI(){
 $('audioTitle').textContent=prefs.sound?'SOUND ON':'MUTED'
 $('audio').classList.toggle('muted',!prefs.sound)
}
$('audio').onclick=()=>{prefs.sound=!prefs.sound;startAudio();mixAudio();soundUI();save()}
$('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{})}
if(!document.fullscreenEnabled)$('full').style.display='none'
$('start').onclick=()=>launch();$('prev').onclick=()=>modeUI(-1);$('next').onclick=()=>modeUI(1)
$('custom').onclick=()=>launch('garage');$('help').onclick=help;$('done').onclick=$('brand').onclick=home
$('pause').onclick=pause
$('modal').oncancel=e=>{e.preventDefault();if(frozen)home();else resume()}
for(let i=0;i<25;i++){
 let petal=document.createElement('i');petal.style.cssText='left:'+rand()*105+'%;opacity:'+(rand()*.48+.2)+';animation-delay:-'+rand()*17+'s;animation-duration:'+(7+rand()*9)+'s';$('petals').append(petal)
}
document.addEventListener('click',e=>{if(e.target.closest('button')){startAudio();fx('click')}})
stage.onpointerdown=e=>{if(phase==='garage'){drag=e;stage.setPointerCapture(e.pointerId)}}
stage.onpointermove=e=>{if(drag){orbit-=(e.clientX-drag.clientX)*.009;pitch=clamp(pitch+(e.clientY-drag.clientY)*.006,.065,1.25);drag=e}}
stage.onlostpointercapture=()=>drag=null
stage.onwheel=e=>zoom=clamp(zoom+e.deltaY*.0006,.8,1.5)
for(let b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.key]=1;b.classList.add('pressed');e.preventDefault()}
 b.onlostpointercapture=b.onpointercancel=()=>{keys[b.dataset.key]=0;b.classList.remove('pressed')}
 b.oncontextmenu=e=>e.preventDefault()
}
addEventListener('keydown',e=>{
 let k=e.code
 if($('modal').open){if(k==='KeyP'&&!frozen&&phase==='run')resume();return}
 if(k==='KeyM'&&!e.repeat)$('audio').click()
 if(k==='KeyF'&&!e.repeat)$('full').click()
 if(phase==='home'){
  if(k==='ArrowRight'||k==='ArrowLeft'){modeUI(k==='ArrowRight'?1:-1);e.preventDefault()}
  if(k==='Enter'&&document.activeElement.tagName!=='BUTTON'){launch();e.preventDefault()}
 }else if(phase==='garage'){if(k==='Escape')home()}
 else{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(k))e.preventDefault()
  if(k==='KeyC'&&!e.repeat)view=(view+1)%3
  if(!e.repeat&&(k==='KeyP'||k==='Escape'))pause()
  keys[k]=true
 }
})
addEventListener('keyup',e=>keys[e.code]=false)
addEventListener('blur',()=>{keys={};pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();ac?.suspend()}else if(prefs.sound)ac?.resume()})
soundUI();modeUI();makeMap();requestAnimationFrame(frame)
