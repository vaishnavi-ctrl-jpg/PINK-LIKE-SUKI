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
