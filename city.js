let districts=[],gates=[],lasers=[],towers,boostPads=[],clock=0
function facade(t){
 return mapped(texture(512,1024,c=>{
  const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  fill(['#160f22','#0c1124','#21122c','#13102a'][t],0,0,512,1024)
  for(let i=0;i<14;i++){
   let y=i*64
   fill('#0005',0,y+54,512,10);fill('#fcb3ff20',0,y+56,512,2)
   let on=rand()>.58
   for(let j=0;j<10;j++){
    let x=j*50+8
    let color=rand()<(on?.7:.16)?pick([['#ff84bd','#c299d2','#765b8d'],['#ade4ff','#a2a3ff','#347fc9'],['#ffdabb','#c3988c','#ad7094'],['#fb6a8e','#bc4f8a','#562754']][t]):'#0b0817'
    fill(color,x,y+11,43,38);fill('#18102799',x,y+12,42,rand()*32)
    fill('#130921bb',x+19,y+10,2,40);fill('#09051370',x,y+37,41,12)
    if(t===2)fill('#372038',x-5,y+44,50,9)
   }
   if(t===1||t===3)fill(t===1?'#6aafff':'#f05da6',6,y+62,133,2)
  }
  fill('#110917',0,896,512,128)
  for(let j=0;j<8;j++){
   fill(t%2?'#7351ac':'#bb546f',7+j*64,925,56,89)
   fill('#14112677',7+j*64,958,56,49)
   for(let k=0;k<13;k++)fill('#0a071985',8+j*64+rand()*50,973+rand()*30,8,24)
  }
  fill(t%2?'#9de8ff':'#ff81b9',0,923,512,5)
  for(let n=0;n<9000;n++)fill('#08061922',rand()*512,rand()*1024,2,5)
 }))
}
function sign(text,color,vertical=false){
 return mapped(texture(vertical?160:768,vertical?768:160,(c,w,h)=>{
  c.fillStyle='#120a1d';c.fillRect(0,0,w,h)
  c.strokeStyle=c.shadowColor=color;c.shadowBlur=19;c.lineWidth=6
  c.strokeRect(6,6,w-12,h-12);c.lineWidth=2;c.strokeRect(17,17,w-34,h-34)
  c.textAlign='center';c.textBaseline='middle';c.font='900 '+(vertical?91:79)+'px Arial, sans-serif'
  c.fillStyle='#fff5ff'
  for(let j=0;j<3;j++){
   if(vertical)Array.from(text).forEach((a,i)=>c.fillText(a,w/2,48+(h-96)*(i+.5)/text.length,w-38))
   else c.fillText(text,w/2,h*.54,w-55)
  }
 }))
}
function skyline(){
 const skyTex=texture(2048,1024,c=>{
  let g=c.createLinearGradient(0,0,0,530)
  for(let [y,col] of [[0,'#05051b'],[.61,'#0f0626'],[.79,'#300c39'],[.94,'#9f2368'],[1,'#d44d8b']])g.addColorStop(y,col)
  c.fillStyle=g;c.fillRect(0,0,2048,1024)
  for(let i=0;i<2700;i++){c.fillStyle='rgba(255,236,255,'+rand()+')';c.fillRect(rand()*2048,rand()*512,rand()*2,1.25)}
  c.fillStyle='#ffd4ed';c.shadowColor='#ff6194';c.shadowBlur=45;c.beginPath();c.ellipse(1484,392,34,32,0,0,TAU);c.fill()
 })
 sky=mesh(scene,new T.SphereGeometry(358,48,32),mapped(skyTex,{side:T.BackSide,fog:false,depthWrite:false}));sky.renderOrder=-5
}
function makeRoad(){
 let noise=texture(512,512,c=>{
  let data=c.createImageData(512,512)
  for(let i=0;i<data.data.length;i+=4){data.data[i]=rand()*255;data.data[i+1]=rand()*255;data.data[i+2]=rand()*255;data.data[i+3]=255}
  c.putImageData(data,0,0)
 })
 noise.colorSpace=T.NoColorSpace;noise.wrapS=noise.wrapT=T.RepeatWrapping
 let roadMat=new T.ShaderMaterial({
 uniforms:{reflection:{value:rt.texture},grain:{value:noise},res:{value:new T.Vector2()},useMirror:{value:1}},
 vertexShader:`varying vec3 wp;void main(){vec4 pos=modelMatrix*vec4(position,1.);wp=pos.xyz;gl_Position=projectionMatrix*viewMatrix*pos;}`,
 fragmentShader:`varying vec3 wp;
 uniform sampler2D reflection,grain;uniform vec2 res;uniform float useMirror;
 void main(){
 vec2 uv=gl_FragCoord.xy/res;uv.y=1.-uv.y;
 vec2 p=wp.xz;float d=distance(wp,cameraPosition);
 vec3 n=texture2D(grain,p*.17).rgb-.5;
 vec3 m=texture2D(grain,p*.009).rgb-.5;
 vec3 k=texture2D(grain,p*.0009).rgb-.5;
 float wet=clamp(.52+m.r*.55+k.g*1.25,.11,1.);
 vec2 off=(n.rg*.024+m.gb*.025+k.rg*.012)*vec2(.52,1.5)*(1.24-wet);
 vec3 col=vec3(.009,.006,.018)*(1.15+n.b*.63+m.b*.62);
 vec3 reflected=texture2D(reflection,uv+off).rgb;
 col+=reflected*(.22+wet*.63)*useMirror;
 col+=vec3(.026,.002,.018)*wet;
 col=mix(col,vec3(.092,.008,.058),smoothstep(45.,152.,d));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`
 })
 ground=mesh(scene,new T.PlaneGeometry(1100,1100),roadMat);ground.rotation.x=-PI/2
}
function gather(g){
 g.updateMatrixWorld(true);let all=[]
 g.traverse(o=>{if(o.isMesh)all.push(o)})
 for(let o of all)if(o.parent!==g)g.attach(o)
 for(let o of g.children.slice())if(o.isGroup)g.remove(o)
 batch(g)
}
function city(){
 skyline();makeRoad()
 const signs=['深夜営業','東京電脳','ゲーム','夜桜通り','音楽館','ラーメン','ドリフト','星の街'].map((s,i)=>sign(s,['#ff006a','#2eaaff','#ff1ea9','#c23dff'][i%4],true))
 const stores=['NEON ♥ CLUB','TOKYO  東京','HYPER MART','桜  MOTORS','BASS  148','GAME CENTER','ナイト  /  24H','SOUND WAVE'].map((s,i)=>sign(s,i%2?'#ff2391':'#3256ff'))
 const surfaces=[0,1,2,3].map(facade),edge=basic(0x372439),rail=basic(0x201629),stripe=basic(0xe6bfd7),yellow=basic(0xffc548),street=basic(0x150f21)
 const wash=[0xff117d,0x543aff,0xff3162,0x983eff].map(color=>mapped(haze,{color,opacity:.69,...add}))
 const adv=sign('PINK DRIFT    ///    FINISH','#ff1d7d'),rave=sign('✦  RAVE TUNNEL  ✦','#7d33ff')
 const arrows=[-1,1].map(s=>mapped(texture(256,128,c=>{
  c.fillStyle='#1f0c21';c.fillRect(0,0,256,128);c.fillStyle='#ffe273'
  if(s<0){c.translate(256,0);c.scale(-1,1)}
  for(let i=0;i<3;i++){let x=8+i*83;c.beginPath();c.moveTo(x,8);c.lineTo(x+37,8);c.lineTo(x+79,64);c.lineTo(x+37,120);c.lineTo(x,120);c.lineTo(x+42,64);c.fill()}
 })))
 const cross=[54,212,417,636,894,1049,1199,1312,1437]
 const N=24,size=len/N
 function ribbon(g,m,s,e,x,w,y){
  let pts=[],id=[],uv=[],n=Math.ceil((e-s)/1.5)
  for(let j=0;j<=n;j++){
   for(let side of [-1,1]){let a=at(mix(s,e,j/n),x+side*w*.5);pts.push(a.x,y,a.z);uv.push((side+1)*.5,j/n)}
   let i=j*2;if(j)id.push(i-2,i-1,i,i-1,i,i+1)
  }
  mesh(g,geo(pts,uv,id),m)
 }
 const occupied=[]
 for(let j=0;j<N;j++){
  let start=size*j,end=start+size,mid=start+size/2
  const g=group(scene);districts.push({g,mid})
  for(let side of [-1,1]){
   ribbon(g,rail,start,end,side*9.74,3.48,.086)
   ribbon(g,stripe,start,end,side*7.58,.135,.016)
   ribbon(g,side>0?pink:blue,start,end,side*8.1,.105,.102)
   for(let i=0;i<11;i++){
    let s=start+i*size/11,q=at(s,side*8.33),a=at(s+size/11,side*8.33)
    let gap=cross.some(v=>abs(v-s-3)<6)
    if(!gap){
     let w=hypot(q.x-a.x,q.z-a.z)
     box(g,edge,(q.x+a.x)/2,.38,(q.z+a.z)/2,.34,.6,w+.07).rotation.y=-atan2(a.x-q.x,q.z-a.z)
     box(g,i%3===0?pink:stripe,(q.x+a.x)/2,.69,(q.z+a.z)/2,.35,.048,w+.06).rotation.y=-atan2(a.x-q.x,q.z-a.z)
    }
    if(i%2===0)ribbon(g,stripe,s,s+3.65,side*2.65,.126,.02)
   }
   for(let i=0;i<3;i++){
    let s=start+(i+.28)*size/3,loc=place(group(g),s,side*8.79)
    box(loc,rail,0,3.75,0,.142,7.5,.142);box(loc,edge,-side*.96,7.5,0,2.09,.132,.15)
    box(loc,white,-side*1.77,7.4,0,1.47,.12,.31)
    if(i!==1){
     let prev=at(s+size/3,side*8.79),px=loc.position.x,pz=loc.position.z
     for(let a of [6.9,7.21])pipe(g,midnight,[[px,a,pz],[(px+prev.x)*.5,a-.76,(pz+prev.z)*.5],[prev.x,a,prev.z]],.024,6)
    }
    panel(loc,wash[(i+j)%4],-side*1.77,7.33,0,6,4)
    if(abs(turn(s,9))>.013&&turn(s,9)*side<0){
     panel(loc,arrows[side===-1?1:0],-side*.55,1.54,0,3.16,1.5,side*.51)
    }
   }
   for(let i=0;i<5;i++){
    let s=start+(i+.5)*size/5
    if(cross.some(b=>abs(b-s)<10)||(s>319&&s<542)||(s>1204&&s<1409))continue
    let q=at(s,side*18.6)
    if(occupied.some(c=>(c.x-q.x)**2+(c.z-q.z)**2<10**2))continue
    occupied.push(q)
    let home=place(group(g),s,side*18.6),w=11.4+rand()*1.9,h=12+rand()*31
    home.rotation.y+=side===1?-PI/2:PI/2
    let color=floor(rand()*4)
    box(home,surfaces[color],0,h/2,0,w,h,13.5)
    box(home,rail,0,h+.1,0,w+.35,.45,13.85)
    box(home,street,0,h+1.38,0,w*.55,2.55,7.6)
    box(home,color%2?pink:blue,0,h-.18,0,w+.15,.14,13.75)
    box(home,midnight,0,3.99,7,w,.32,1.3)
    for(let a of [-1,1])box(home,rail,a*(w/2-.1),h*.5,6.71,.38,h,.43)
    panel(home,pick(stores),0,4.6,7.45,w*.91,1.94)
    if(i%2===0||rand()>.5){
     let sy=7+rand()*4
     box(home,rail,-w*.41,sy,7.98,.47,8.9,2.01)
     panel(home,pick(signs),-w*.41+.27,sy,8.04,1.86,8.82,PI/2)
     panel(home,pick(signs),-w*.41+.27,sy,8.04,1.86,8.82,-PI/2).position.x-=.54
     box(home,color%2?blue:pink,-w*.41,sy,9,.46,8.87,.087)
     panel(home,wash[color],-w*.41,sy,9.35,9,15,side*1.3)
    }else{
     let y=9.5;box(home,midnight,0,y,7.15,w*.9,6,.48)
     panel(home,pick(stores),0,y,7.4,w*.84,3.92)
     box(home,pink,0,y-2.8,7.5,w*.89,.16,.22)
    }
   }
  }
  for(let s of cross)if(s>=start&&s<end){
   let x=place(group(g),s)
   for(let k=-7;k<=7;k++)flat(x,stripe,k,.023,0,.5,3.66)
   for(let a of [-1,1]){
    box(x,rail,8.8*a,3.18,0,.2,6.3,.21);box(x,rail,6.5*a,6.4,0,5,.18,.19)
    box(x,midnight,4.9*a,6.1,0,2.24,.84,.38)
    for(let b of [-1,0,1])box(x,b===-1?basic(0x39ffc9):edge,4.9*a+b*.66,6.15,.23,.44,.42,.12)
   }
  }
  for(let s of [0,308,625,872,1151,1400])if(s>=start&&s<end){
   let x=place(group(g),s)
   box(x,midnight,0,7.96,0,22,3.5,4)
   box(x,s===625?blue:pink,0,6.22,0,22,.14,4.1)
   for(let a of [-1,1])box(x,rail,a*9.38,3,0,1,6.44,3.8)
   panel(x,s===0?adv:s===625?rave:pick(stores),0,8,2.05,15,2.89)
   if(s===0)for(let k=-15;k<=15;k++)for(let l=0;l<2;l++)flat(x,(k+l)%2?white:midnight,k*.5,.024,l*.5,.5,.5)
  }
  gather(g)
 }
 for(let s=630;s<777;s+=7){
  let o=place(group(scene),s)
  let m=basic(0xff1188).clone()
  for(let side of [-1,1]){
   box(o,m,side*8.01,4,0,.12,8,.12)
   box(o,m,side*3.88,8.5,0,8.42,.125,.15).rotation.z=-side*.149
   panel(o,wash[side===1?0:1],side*7.92,4,.1,4,12)
  }
  batch(o);lasers.push({o,m,s})
 }
 for(let s of [64,205,397,556,675,811,897,1038,1196,1323,1441]){
  const x=pick([-4,0,4]),o=place(group(scene),s,x,.043)
  for(let i=0;i<4;i++)for(let a of [-1,1]){
   let bar=flat(o,blue,.715*a,0,2-i*1.35,1.66,.34);bar.rotation.order='YXZ';bar.rotation.y=-a*.46
  }
  flat(o,wash[1],0,-.01,0,5.4,7.25)
  batch(o);boostPads.push({o,s,x})
 }
 // A waterfront viaduct opens up the skyline after the first switchback.
 const bridges=group(scene)
 const cable=basic(0xbc86f9),truss=basic(0x342542)
 for(let s=330;s<=530;s+=5){
  let t=(s-330)%100
  for(let side of [-1,1]){
   let x=9.93*side,a=at(s,x),b=at(s+5,x),h=4+18*((t-50)/50)**2,h2=4+18*((t+5-50)/50)**2
   line(bridges,truss,[a.x,.1,a.z],[a.x,h,a.z],.072,5)
   if(s<530)line(bridges,cable,[a.x,h,a.z],[b.x,h2,b.z],.086,5)
   if(t===0){
    let g=place(group(bridges),s,x)
    box(g,rail,0,11,0,1.31,22,1.53)
    box(g,blue,-side*.68,11,0,.095,22,.22)
    box(g,white,0,22.02,0,1.41,.18,1.59)
    if(side===1){
     box(g,truss,-x,16,0,19,1.36,1.5)
     box(g,cable,-x,15.26,0,19,.13,1.55)
    }
   }
  }
 }
 gather(bridges)
 districts.push({g:bridges,mid:430})
 // Blossom branches and lanterns at the park.
 const petals=mapped(texture(512,384,c=>{
  c.lineWidth=9;c.strokeStyle='#442238'
  for(let i=0;i<65;i++){
   let x=256+Math.cos(i*9)*rand()*215,y=166+Math.sin(i*9)*rand()*113
   c.beginPath();c.moveTo(256,354);c.quadraticCurveTo(258,307,x,y);c.stroke()
  }
  for(let i=0;i<270;i++){
   let angle=i*1.44,d=sqrt(rand()),x=256+cos(angle)*192*d,y=167+sin(angle)*95*d
   let color=y>183?pick(['#a12769','#761d4c','#5c2045','#bb3273']):pick(['#ffd3e7','#e9549a','#fc93c6','#ff6aa8'])
   c.fillStyle=color
   for(let j=0;j<59;j++){
    c.beginPath();c.arc(x+(rand()-.5)*75,y+(rand()-.5)*62,rand()*11+2,0,TAU);c.fill()
   }
  }
 }),{alphaTest:.44})
 let garden=group(scene)
 for(let s=1210;s<1395;s+=8){
  for(let side of [-1,1]){
   let t=place(group(garden),s+rand()*2,side*(10.28+rand()*.84))
   let y=4.36+rand()*1.22
   box(t,rail,0,1.71,0,.41,3.4,.41)
   panel(t,petals,0,y,0,10,7.9)
   panel(t,petals,0,y,0,10,7.9,PI/2)
   panel(t,petals,0,y,0,10,7.9,PI/4)
   line(t,rail,[-side*1.56,y,0],[-side*1.56,2.96,0],.027)
   oval(t,pink,-side*1.56,2.96,0,.255,.36,.255)
   panel(t,wash[0],-side*1.56,2.96,.3,2.5,2.5)
  }
 }
 gather(garden);districts.push({g:garden,mid:1300})

 towers=group(scene)
 for(let i=0;i<440;i++){
  let x=rand()*700-400,z=rand()*680-480
  if(path.some((p,k)=>k%24===0&&hypot(x-p.x,z-p.z)<36))continue
  let h=15+rand()**2*97,w=13+rand()*19
  box(towers,pick(surfaces),x,h/2,z,w,h,18)
  if(i%3===0){box(towers,pink,x,h,z,w+.09,.52,18.2);box(towers,white,x,h+3,z,.24,6,.26)}
 }
 // Illuminated observation towers.
 for(let [x,z] of [[-49,-156],[93,-319],[-220,-213],[-195,60]]){
  let g=group(towers,x,0,z)
  for(let s of [-1,1])for(let t of [-1,1]){
   line(g,pink,[s*12,0,t*12],[s*3,51,t*3],.66)
   line(g,pink,[s*3,51,t*3],[0,83,0],.47)
   for(let i=0;i<9;i++){
    let w=11-i*.92
    line(g,pink,[w*s,5+i*5,w*t],[-(w-.92)*s,10+i*5,(w-.92)*t],.22)
   }
  }
  for(let y of [48,52,69])box(g,white,0,y,0,y===69?6:13,1.6,y===69?6:13)
  line(g,white,[0,80,0],[0,94,0],.27)
 }
 gather(towers)
}
function renderWorld(s){
 sky.position.copy(camera.position)
 for(let {g,mid} of districts)g.visible=abs(mod(mid-s+len/2,len)-len/2)<(prefs.quality?187:126)
 for(let {o,m,s:d} of lasers){
  o.visible=abs(s-d)<164
  if(o.visible)m.color.setHSL(.83+.148*sin(d*.045-clock*TAU*148/60),1,.62)
 }
 for(let p of boostPads)p.o.visible=abs(p.s-s)<165||p.s-s+len<165
 if(prefs.quality){
  mirror.copy(camera);mirror.position.y=-camera.position.y
  mirror.quaternion.x*=-1;mirror.quaternion.z*=-1
  ground.visible=false
  renderer.setRenderTarget(rt);renderer.render(scene,mirror)
  renderer.setRenderTarget(null);ground.visible=true
 }
 ground.material.uniforms.useMirror.value=prefs.quality
 renderer.render(scene,camera)
}
function init(){
 if(ready)return
 renderer=new T.WebGLRenderer({canvas:stage,antialias:true,powerPreference:'high-performance'})
 rt=new T.WebGLRenderTarget(512,512)
 scene.background=new T.Color(0x340a31);scene.fog=new T.FogExp2(0x59133e,.0098)
 scene.add(new T.HemisphereLight(0xffe8ff,0x9e5282,1.68))
 let sun=new T.DirectionalLight(0xffeee9,2.15);sun.position.set(-4,9,3);scene.add(sun)
 let cool=new T.DirectionalLight(0x928aff,1.06);cool.position.set(5,2,-2);scene.add(cool)
 initCar();player=carModel(paints[prefs.paint],true);styleCar()
 for(let c of [0x34ceff,0xff9827,0x9f48ff])opponents.push(carModel(c))
 city();resize();ready=true
}
