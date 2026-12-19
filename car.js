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
