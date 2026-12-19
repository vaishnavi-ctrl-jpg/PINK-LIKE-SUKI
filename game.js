'use strict';
const T=THREE,$=s=>document.getElementById(s), PI=Math.PI,TAU=PI*2,{sin,cos,abs,max,min,hypot,atan2,sqrt,pow,floor,round}=Math
const clamp=(x,a,b)=>min(b,max(a,x)),mix=(a,b,k)=>a+(b-a)*k,mod=(x,n)=>(x%n+n)%n,angle=a=>mod(a+PI,TAU)-PI, V=(x,y,z)=>new T.Vector3(x,y,z)
let seed=197;function rand(){seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
function pick(list){return list[floor(rand()*list.length)]}
const stage=$('world'),scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.12,480),mirror=camera.clone()
let renderer,rt,ground,sky,glare,player,opponents=[],ready=false,phase='home',quality=1,ratio=1,portrait=false
const prefs={paint:0,wing:true,decal:true,glow:true,rim:false,sound:true,assist:true,auto:false,quality:1,best:0,points:0}
try{Object.assign(prefs,JSON.parse(localStorage.getItem('pink-shift-v1')||'{}'))}catch{}
function save(){try{localStorage.setItem('pink-shift-v1',JSON.stringify(prefs))}catch{}}
function texture(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function group(parent,x=0,y=0,z=0){
 const g=new T.Group();if(parent)parent.add(g);g.position.set(x,y,z);return g
}
function mesh(p,g,m,x=0,y=0,z=0){let o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o}
const unitBox=new T.BoxGeometry(1,1,1),unitPlane=new T.PlaneGeometry(1,1)
function box(p,m,x,y,z,w,h,d){let obj=mesh(p,unitBox,m,x,y,z);obj.scale.set(w,h,d);return obj}
function panel(p,m,x,y,z,w,h,yaw=0){let o=mesh(p,unitPlane,m,x,y,z);o.scale.set(w,h,1);o.rotation.y=yaw;return o}
function flat(p,m,x,y,z,w,h){let o=panel(p,m,x,y,z,w,h);o.rotation.x=-PI/2;return o}
function line(p,m,a,b,d,n=8){let A=V(...a),B=V(...b),o=mesh(p,new T.CylinderGeometry(d,d,A.distanceTo(B),n),m);o.position.lerpVectors(A,B,.5);o.quaternion.setFromUnitVectors(V(0,1,0),B.sub(A).normalize());return o}
function pipe(p,m,a,d,n=12){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(a.map(v=>V(...v))),n,d,6),m)}
function oval(p,m,x,y,z,w,h,d){let o=mesh(p,new T.SphereGeometry(1,24,14),m,x,y,z);o.scale.set(w,h,d);return o}
const materials=new Map()
function basic(color){if(!materials.has(color))materials.set(color,new T.MeshBasicMaterial({color,side:T.DoubleSide}));return materials.get(color)}
function mapped(map,opts={}){return new T.MeshBasicMaterial({map,side:T.DoubleSide,...opts})}
function geo(pts,uv,idx){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
// Weld static draw calls per material, keeping wheels and lights independently addressable.
function batch(p){
 const sets=new Map()
 for(let o of p.children.slice()){
  if(!o.isMesh||Array.isArray(o.material))continue
  let m=o.material;if(!sets.has(m))sets.set(m,{pos:[],norm:[],uv:[],idx:[]})
  const a=sets.get(m),base=a.pos.length/3,g=o.geometry
  o.updateMatrix();let mat=new T.Matrix3().getNormalMatrix(o.matrix),v=V()
  for(let i=0;i<g.attributes.position.count;i++){
   v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(o.matrix);a.pos.push(v.x,v.y,v.z)
   v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(mat).normalize();a.norm.push(v.x,v.y,v.z)
   a.uv.push(g.attributes.uv.getX(i),g.attributes.uv.getY(i))
  }
  if(g.index)for(const i of g.index.array)a.idx.push(base+i)
  else for(let i=0;i<g.attributes.position.count;i++)a.idx.push(base+i)
  p.remove(o)
 }
 for(let [m,a] of sets){let g=new T.BufferGeometry();g.setIndex(a.idx);for(let [name,data,size] of [['position',a.pos,3],['normal',a.norm,3],['uv',a.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,size));mesh(p,g,m)}
}
const haze=texture(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);for(let [s,v] of [[0,1],[.19,.61],[.48,.2],[1,0]])g.addColorStop(s,'rgba(255,255,255,'+v+')');c.fillStyle=g;c.fillRect(0,0,128,128)})
const add={blending:T.AdditiveBlending,depthWrite:false,transparent:true}
function light(p,x,y,z,w,h,color,opacity=1){
 let o=new T.Sprite(new T.SpriteMaterial({map:haze,color,opacity,...add}));o.position.set(x,y,z);o.scale.set(w,h,1);p.add(o);return o
}
const white=basic(0xfffbff),pink=basic(0xff459c),blue=basic(0x59eaff),midnight=basic(0x100d1b),violet=basic(0xb997ff)
const track=new T.CatmullRomCurve3([
[0,0],[0,-92],[7,-122],[37,-145],[123,-145],[154,-164],[159,-215],[139,-245],[61,-255],[19,-287],[-16,-345],[-67,-366],[-144,-358],[-177,-322],[-178,-255],[-142,-220],[-100,-188],[-106,-151],[-143,-130],[-222,-132],[-262,-100],[-267,-38],[-235,2],[-143,13],[-94,59],[-37,71],[-3,50]
].map(([x,z])=>V(x,0,z)),true,'centripetal')
track.arcLengthDivisions=3200
const len=track.getLength(),samples=round(len*2),path=[]
for(let i=0;i<samples;i++){
 let p=track.getPointAt(i/samples),d=track.getTangentAt(i/samples)
 path.push({x:p.x,z:p.z,yaw:atan2(d.x,-d.z)})
}
function at(s,k=0){
 let f=mod(s/len,1)*samples,i=floor(f),a=path[i],b=path[(i+1)%samples],t=f-i,yaw=a.yaw+angle(b.yaw-a.yaw)*t
 return {x:mix(a.x,b.x,t)+cos(yaw)*k,z:mix(a.z,b.z,t)+sin(yaw)*k,yaw}
}
function turn(s,span=15){return angle(at(s+span).yaw-at(s-span).yaw)/(2*span)}
function place(o,s,k=0,h=0){let a=at(s,k);o.position.set(a.x,h,a.z);o.rotation.y=-a.yaw;return o}
function resize(){
 portrait=innerWidth/innerHeight<=1.2
 if(!renderer)return
 ratio=quality*min(devicePixelRatio,1.7,sqrt((prefs.quality?2010000:780000)/(innerWidth*innerHeight)))
 renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 rt.setSize(round(stage.width*.46),round(stage.height*.46))
 if(ground)ground.material.uniforms.res.value.set(stage.width,stage.height)
}
addEventListener('resize',resize)

const paints=[0xff1383,0x00cfff,0xb058ff,0xff3c24,0xeaf5ff,0x211832]
let chrome,black,tire,env,driverPaint,rimMat,sticker
function initCar(){
 env=texture(1024,512,c=>{
  let g=c.createLinearGradient(0,0,0,512)
  ;['#150c27','#3e183b','#0e0620','#462253','#ff4daa','#110518','#493e7a','#fff3fe','#2d193c','#110518'].forEach((s,i)=>g.addColorStop(i/9,s))
  c.fillStyle=g;c.fillRect(0,0,1024,512)
  for(let i=0;i<115;i++){c.fillStyle=pick(['#fff','#ff83c1','#7eb8ff','#19071b','#260e2c']);c.fillRect(rand()*1024,185+rand()*95,rand()*15+2,22+rand()*57)}
  for(let y of [207,300,311,341]){c.fillStyle='#ffeafd';c.fillRect(0,y,1024,4)}
 })
 env.mapping=T.EquirectangularReflectionMapping
 chrome=finish(0xaaaaba,.91);black=finish(0x080714,.07);tire=new T.MeshPhongMaterial({color:0x0a0810,shininess:3,specular:0x13111e})
 rimMat=finish(0xf0f1ff,.75)
 sticker=mapped(texture(1024,400,c=>{
  c.fillStyle='#fff';c.strokeStyle='#ffedff';c.lineWidth=6
  for(let i=0;i<3;i++){c.beginPath();c.moveTo(10,350-i*45);c.bezierCurveTo(760,180,590,100+i*30,1024,25+i*26);c.quadraticCurveTo(690,70,430,305-i*50);c.fill()}
  c.save();c.translate(584,196);c.rotate(-.42)
  for(let i=0;i<2;i++){c.scale(-1,1);c.beginPath();c.moveTo(0,6);c.bezierCurveTo(85,-160,250,-165,162,-53);c.bezierCurveTo(98,30,206,100,94,115);c.quadraticCurveTo(37,116,0,6);c.stroke();c.beginPath();c.moveTo(12,3);c.quadraticCurveTo(180,-147,150,-83);c.lineTo(87,1);c.lineTo(135,71);c.quadraticCurveTo(117,156,12,3);c.fill()}
  c.restore()
  for(let [x,y,r] of [[250,155,31],[825,209,52],[931,160,23],[353,282,32],[269,310,13]]){c.beginPath();for(let k=0;k<8;k++){let d=k%2?r*.23:r;c.lineTo(x+cos(k*PI/4)*d,y+sin(k*PI/4)*d)}c.fill()}
 }),{transparent:true,opacity:.92,depthWrite:false})
}
function finish(color,reflectivity){return new T.MeshPhongMaterial({color,shininess:85,specular:0x423048,envMap:env,reflectivity,combine:T.MixOperation,side:T.DoubleSide})}
function carModel(color,hero=false){
 const obj=group(scene),body=group(obj),kit=group(body),wing=group(body),vinyl=group(body),paint=finish(color,.22),wheels=[],flares=[],jets=[]
 const lamp=basic(0xff546c).clone(),uphol=finish(color,.1)
 // A lofted shell with wheel cutouts, raised fenders and a recessed cockpit.
 let profile=[[-2.26,.72,.51],[-2.23,.86,.575],[-2.08,.953,.66],[-1.8,.985,.713],[-1.38,1.005,.743],[-.89,.947,.767],[-.57,.927,.795],[.18,.926,.76],[.82,.978,.792],[1.34,1.019,.827],[1.84,.984,.83],[2.11,.935,.787],[2.17,.805,.7]]
 const curve=new T.CatmullRomCurve3(profile.map(v=>V(...v))),rows=[]
 for(let i=0;i<=110;i++){
  let {x:z,y:w,z:h}=curve.getPoint(i/110)
  let a=abs(z)-1.38,fl= Math.exp(-a*a*6),bottom=abs(a)<.44?.32+sqrt(.44*.44-a*a):.12
  rows.push({z,w,h,fl,bottom})
 }
 for(let s of [-1,1]){
  let pts=[],uv=[],id=[]
  rows.forEach(({z,w,h,fl,bottom},i)=>{
   let edge=h+.108*fl,base=bottom
   let shape=[[0,h+.01],[.38,h],[.59,h-.016],[.73,edge-.02],[.86,edge],[.955,edge-.024],[.995,edge-.068],[1,max(edge-.13,base+.012)],[1.003,mix(edge-.12,base,.46)],[.99,base+.024],[.956,base],[.86,base-.01]]
   shape.forEach(([x,y],j)=>{
    let k=pts.length/3,n=shape.length;pts.push(s*x*w,y,z);uv.push(j/n,i/110)
    if(i&&j&&!(z>-.57&&z<1.07&&j<=3)){let a=[k-n-1,k-n,k,k-n-1,k,k-1];id.push(...(s>0?a:a.reverse()))}
   })
  })
  mesh(kit,geo(pts,uv,id),paint)
  let decal=[],du=[],di=[]
  rows.filter(a=>abs(a.z)<.95).forEach(({z,w},i)=>{
   decal.push(s*(w+.008),.26,z,s*(w+.01),.655,z)
   du.push((z+.95)/1.9,0,(z+.95)/1.9,1)
   let k=2*i;if(i)di.push(k-2,k-1,k,k,k-1,k+1)
  })
  mesh(vinyl,geo(decal,du,di),sticker)
  box(kit,paint,s*.937,.155,0,.125,.11,1.93)
  box(kit,black,s*.953,.097,0,.14,.036,2.02)
  line(kit,chrome,[s*.946,.665,.42],[s*.967,.68,.58],.016)
  pipe(kit,black,[[s*.74,.74,-.62],[s*.78,1.01,-.33],[s*.676,1.286,-.048]],.035)
  line(kit,paint,[s*.79,.794,-.55],[s*1.04,.9,-.48],.028)
  oval(kit,paint,s*1.045,.913,-.507,.14,.071,.087)
  oval(kit,chrome,s*1.045,.912,-.443,.108,.048,.026)
  // Seats, safety hoops and cabin trim.
  let x=.385*s
  oval(kit,black,x,.82,.64,.292,.365,.122).rotation.x=.14
  oval(kit,uphol,x,.89,.579,.253,.31,.103).rotation.x=.16
  box(kit,black,x,1.049,.491,.21,.058,.018)
  pipe(kit,chrome,[[x-.23,.78,.835],[x-.205,1.11,.81],[x,1.184,.81],[x+.205,1.11,.81],[x+.23,.78,.835]],.033,24)
  for(let z of [-1.38,1.38]){
   let w=group(obj,s*.914,.382,z);wheels.push(w)
   function disc(m,r,x,d){mesh(w,new T.CylinderGeometry(r,r,d,40),m,s*x,0,0).rotation.z=PI/2}
   disc(tire,.381,0,.227);disc(black,.408,-.1,.02);disc(chrome,.304,.115,.018);disc(black,.271,.125,.012);disc(chrome,.072,.15,.03)
   mesh(w,new T.TorusGeometry(.294,.015,7,40),chrome,s*.133,0,0).rotation.y=PI/2
   for(let i=0;i<10;i++){let a=i*PI/5;box(w,hero?rimMat:chrome,s*.145,.162*cos(a),.162*sin(a),.024,.25,.034).rotation.x=a+.19}
   batch(w)
  }
  // Bumper vents, lamps, diffuser, twin exhaust.
  oval(kit,black,s*.635,.535,-2.21,.234,.102,.105).rotation.y=-s*.24
  for(let dx of [-.075,.078]){
   oval(kit,white,s*(.622+dx),.54,-2.316+dx*.24,.072,.057,.03)
  }
  box(kit,midnight,s*.66,.276,-2.255,.249,.122,.035)
  oval(kit,black,s*.577,.575,2.131,.318,.136,.063)
  for(let dx of [-.116,.081]){
   let lx=s*(.604+dx)
   mesh(kit,new T.TorusGeometry(.071,.021,8,24),lamp,lx,.585,2.192)
   oval(kit,basic(0x8a0027),lx,.585,2.184,.053,.053,.009)
  }
  box(kit,lamp,s*.6,.44,2.175,.42,.021,.02)
  line(kit,chrome,[s*.706,.197,2.07],[s*.706,.197,2.245],.093,20)
  line(kit,midnight,[s*.706,.197,2.244],[s*.706,.197,2.25],.074,20)
  box(wing,black,s*.565,1.001,1.83,.058,.43,.089).rotation.x=.34
  box(wing,paint,s*1.015,1.214,1.897,.047,.15,.38).rotation.x=-.1
  if(hero){
   light(body,s*.615,.535,-2.37,1.32,.6,0xb8edff,.85)
   light(body,s*.615,.535,-2.37,2.35,.056,0xb8edff,.88)
   jets.push(light(obj,s*.71,.207,2.36,.65,.65,0x4eeaff,0))
  }
  flares.push(light(body,s*.599,.56,2.31,1.63,.76,0xff003a,.54))
 }
 box(kit,paint,0,.332,-2.18,1.718,.435,.159)
 box(kit,midnight,0,.298,-2.267,.862,.219,.022)
 for(let y of [.22,.256,.292,.328,.364])box(kit,basic(0x463044),0,y,-2.282,.781,.009,.015)
 box(kit,black,0,.116,-2.149,1.838,.058,.31)
 box(kit,paint,0,.429,2.051,1.755,.59,.238)
 box(kit,midnight,0,.211,2.168,1.247,.171,.059)
 for(let i=-2;i<=2;i++)box(kit,black,i*.19,.158,2.131,.024,.153,.23)
 box(kit,black,0,.317,0,1.617,.421,4.14)
 box(kit,black,0,.628,.255,1.415,.199,1.617)
 box(kit,paint,0,.706,1.429,1.61,.19,.783)
 box(kit,black,0,.743,-.511,1.48,.147,.281)
 const glass=finish(0x231c42,.25);glass.transparent=true;glass.opacity=.58;glass.depthWrite=false
 mesh(kit,geo([-.765,.79,-.62,.765,.79,-.62,.676,1.285,-.048,-.676,1.285,-.048],[0,0,1,0,1,1,0,1],[0,1,2,0,2,3]),glass)
 line(kit,black,[-.702,1.284,-.05],[.702,1.284,-.05],.037)
 oval(kit,black,.385,.98,.281,.206,.256,.185)
 oval(kit,paint,.385,1.122,.293,.174,.19,.189)
 oval(kit,black,.385,1.139,.231,.181,.087,.158)
 box(wing,paint,0,1.215,1.88,2.03,.057,.278).rotation.x=-.096
 box(wing,black,0,1.238,2.011,2.03,.029,.039)
 const plate=mapped(texture(256,96,c=>{c.fillStyle='#fff1fb';c.fillRect(0,0,256,96);c.fillStyle='#201027';c.font='bold 65px monospace';c.textAlign='center';c.fillText(hero?'P-01':'RUSH',128,71)}))
 panel(kit,plate,0,.48,2.177,.495,.186)
 batch(kit);batch(wing)
 let shadow=flat(obj,mapped(haze,{transparent:true,color:0x000000,depthWrite:false,opacity:.97}),0,.021,0,4.8,7)
 let glow=flat(obj,mapped(haze,{color,...add,opacity:1.45}),0,.029,0,5.1,7.6)
 shadow.renderOrder=1;glow.renderOrder=2
 if(hero){
  driverPaint=paint
  let beam=mapped(haze,{...add,color:0xc5cfff,opacity:.26})
  for(let s of [-1,1])flat(obj,beam,s*.92,.02,-4.75,3.56,8.5)
 }
 return {obj,body,wing,vinyl,paint,glow,wheels,flares,jets,lamp,uphol}
}
function styleCar(){
 if(!player)return
 let p=player,c=paints[prefs.paint]
 p.paint.color.setHex(c);p.uphol.color.setHex(c);p.glow.material.color.setHex(prefs.paint===5?0xc448ff:c)
 p.wing.visible=prefs.wing;p.vinyl.visible=prefs.decal;p.glow.visible=prefs.glow
 rimMat.color.setHex(prefs.rim?0x100618:0xf0f1ff);rimMat.reflectivity=prefs.rim?.14:.75
}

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
 const adv=sign('PINK SHIFT    ///    FINISH','#ff1d7d'),rave=sign('✦  RAVE TUNNEL  ✦','#7d33ff')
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
