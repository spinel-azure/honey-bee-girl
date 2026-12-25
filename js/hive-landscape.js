// Canvas projection from the supplied QUEEN'S HIVE 0.4, driven by the live encounter.
function createHiveLandscape(g, images, throneV3=null, royalHall=null, reducedMotion, imperialShaft=null) {
const [art,room,seat,body,wings,...frames]=images
const PI=Math.PI,s=Math.sin,c=Math.cos
let phase,age,up,travel,offset,duration,T,speed,engaged,transition
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x)),mix=(x,y,k)=>x+(y-x)*k
function path(a){g.beginPath();for(let [x,y] of a)g.lineTo(x,y);g.closePath()}
function poly(a,col){path(a);g.fillStyle=col;g.fill()}
function rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
function line(a,b,col,w){g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineWidth=w;g.strokeStyle=col;g.stroke()}
function glow(x,y,r,col){if(r<1)return;let f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,col);f.addColorStop(1,col.slice(0,7)+'00');rect(x-r,y-r,2*r,2*r,f)}
function pt(i,r){return [s(i*PI/3)*r,-c(i*PI/3)*r*1.2]}
function hex(r){return [0,1,2,3,4,5].map(i=>pt(i,r))}
function edge(i,r,f){let a=pt(i,r),b=pt(i+1,r);return [mix(a[0],b[0],f),mix(a[1],b[1],f)]}
function band(i,r,R,l,h,col){poly([edge(i,r,l),edge(i,r,h),edge(i,R,h),edge(i,R,l)],col)}
function jewel(x,y,r,k){let a=[x,y-r*1.35],b=[x+r,y],d=[x,y+r*1.35],e=[x-r,y];poly([a,b,d,e],'#ffbd53');poly([[x,y-r],[x+.7*r,y],[x,y+r],[x-.7*r,y]],k);line([x-.5*r,y],[x,y-r*.7],'#fff6ed',r*.13)}
// Match the floor visible below the shaft to the first frame of the corridor.
function hallRun({seconds}){return seconds-Math.min(seconds*.5,1.4)}
function hall(y,deep,t){
 if(royalHall){
  // Pass the unwrapped distance so the wall and foreground stay continuous.
  const route=deep?HIVE_ROUTE.underground:HIVE_ROUTE.opening
  royalHall.draw(g,deep,y,t,-110-hallRun(route)*route.scroll)
  return
 }
 let p=Math.round((y%960+960)%960)
 g.drawImage(art,-270,p-1440);g.drawImage(art,-270,p-480)
 if(deep)rect(-270,-480,540,960,'#051b54a1')
 for(let j=-1;j<=1;j++)for(let d of [-1,1]){
 let h=p-480+j*480
 glow(d*212,h+62,52,deep?'#29dfff88':'#ec71ff88')
 for(let x of [171,252])glow(d*x,h+280,31+6*s(14*t+j),deep?'#4ccaff99':'#ffbe3799')
 }
}
function cap(y){
 rect(-270,y-970,540,960,'#180d29')
 for(let i=-6;i<=6;i++){g.save();g.translate(i*46,y-58);poly(hex(26),'#95542c');poly(hex(23),'#341835');poly(hex(16),'#110820');g.restore()}
 for(let [a,k] of [[0,'#120a19'],[7,'#aa6127'],[11,'#ffda71'],[15,'#542233']])rect(-270,y-a,540,6,k)
}
function halo(x,y,r,col){
let h=g.createRadialGradient(x,y,0,x,y,r);h.addColorStop(0,col);h.addColorStop(1,'#ffad5100');g.fillStyle=h;g.fillRect(x-r,y-r,r*2,r*2)}
// Ease out of the vertical stop, then meet the original scroll at 2 seconds.
function panTime(t){return t>=2?t:t*t*(1-t/4)}
// Follow the live fight only. Keep the last angle behind the awakening wipe.
let view=throneV3, cameraTime=0, yaw=0, near=0, trackedBoss=null
function updateView(game,preview){
 if(phase==='awakening' && age<2.6)return
 if(preview||phase!=='fight'||game.slot!==3||!game.boss||!throneV3?.follow||reducedMotion?.matches){
  view=throneV3;trackedBoss=null
  return
 }
 if(trackedBoss!==game.boss){
  trackedBoss=game.boss;cameraTime=0;yaw=near=0
 }
 const dt=Math.max(0,age-cameraTime)
 cameraTime=age
 const blend=1-Math.pow(1-.115,60*dt)
 const targetYaw=.115*Math.max(-1,Math.min(1,(game.player.x-270)/193))
 yaw=mix(yaw,targetYaw,blend)
 near=mix(near,clamp((787-game.player.y)/467),blend)
 // Quantize below one screen pixel so a resting camera reuses the last render.
 view=throneV3.follow(Math.round(yaw*4000)/4000,Math.round(near*1000)/1000)
}
function lamp(x,y,depth,r,color){
 const [lx,ly]=view.light?view.light(x,y,depth):[x,y]
 halo(lx,ly,r,color)
}
function throne(age,ambient=age){g.save();g.translate(-270,-480);let i=age*60,bg=royalHall?.landing||art;
let t=i/60-4.5,q=t-1.94,l=ease(q/.66),hover=ease((q-.26)/.6),x=270+hover*9*Math.sin(q*2.6),y=430-113*l-9*Math.exp(-(((q-.63)/.24)**2))+hover*5*Math.sin(5*q)
// The old feet anchor was 430. Blend out the seat offset during takeoff.
if(throneV3)y+=114*(1-l)
g.save();let d=4.5-panTime(age);g.translate(0,-Math.round(d<=0?0:d<1.5?100*d*d:300*(d-.75)));const plate=view?.image||room;g.drawImage(plate,0,0);g.drawImage(plate,0,820,540,140,0,960,540,140);g.drawImage(bg,0,1100);g.drawImage(bg,0,2060);for(let sign of [-1,1]){g.save();if(sign===1){g.translate(540,0);g.scale(-1,1)}for(let j=0;j<5;j++){let w=32+j*22;g.drawImage(bg,0,148,119,26,0,970+j*26,w,26);g.fillStyle="#fec654";g.fillRect(0,970+j*26,w,2);g.fillRect(w-2,970+j*26,2,26)}g.restore()}
if(throneV3){
 // Static flames and chair are already in the plate. Animate only the halos.
 for(const X of [35,505])lamp(X,559,-3.2,48+4*Math.sin(ambient*13+X),'#ffae3755')
 for(const X of [58,122,418,482])lamp(X,253,.5,31+3*Math.sin(ambient*11+X),'#ffab4038')
 if(!engaged)halo(270,235,40,'rgba(210,94,255,'+(.09+.53*Math.exp(-(((q+.27)/.25)**2)))+')')
}else{
for(let a of [61,123,417,479])for(let b of [202])halo(a,b,40+6*Math.sin(18*t+a+b),'#ffad5080')
for(let a of [36,504])halo(a,430,71+9*Math.sin(17*t+a),"#ffae378a");g.drawImage(seat,213,268,114,171)
halo(270,289,22,'rgba(240,102,255,'+(.23+.45*Math.exp(-(((q+.27)/.25)**2)))+')')
}
for(let n=1;n<=65;n++){
 let j=(1+(ambient-4.5)*.13+n*.618)%1,X=270+190*Math.sin(n*344+2*j),Y=920-920*j
 g.fillStyle='rgba(255,218,108,'+(.6*Math.sin(j*Math.PI)**2)+')';g.fillRect(X,Y,2,3)
}
if(!engaged){let k=[1.18,1.42,1.56,1.69,1.83,1.94].filter(z=>t>=z).length
if(k===6)k+=Math.floor(q*38)%6
let sc=k<6?.305:.25,foot=k<6?626:k===8?611:625
let cx=[168,168,170,171,170,174,170,170,170,171,171,169][k]
if(q>0){
 for(let n=1;n<48;n++){
 let ang=n*2.4,b=(q*1.4+n*.618)%1
 g.fillStyle='rgba(255,216,122,'+(.85*(1-b)*ease(q*4))+')'
 g.fillRect(x+Math.sin(ang)*(11+43*b),y-80+110*b,1.5,2+b*2)
 }
}
g.save();g.shadowColor='#13031baa';g.shadowBlur=4;g.shadowOffsetY=3
g.drawImage(frames[k],x-cx*sc,y-foot*sc,341*sc,682*sc);g.restore()}
g.restore();g.restore()}
// The tiled floor spans x=120..419. Leave 10 px beside the 438 px framed shaft.
const rimScale=140/(202+17)
function mine(t,a,up){
 // Track the same opening across the last ascent and the throne-room pan.
 const landing=up&&phase==='throne'
 const exiting=landing||phase==='exit'
 const drift=landing?Math.round(300*panTime(age)):0
 const F=400, L=up?6900:6900+offset
 const move=landing?1:exiting?.78+.22*clamp(age/duration):0
 const cameraZ=up?6710-travel+offset:-400+travel
 // Pull back only above the lip. Preserve wall proportions and in-shaft speed.
 const depth=cameraZ-F*(1/rimScale-1)*ease(-cameraZ/F)
 const approach=a<4?(a-4)*220-110:-110*(1-clamp(a-4))**2
 const lean=ease((a-3.75)/1.9)*(1-ease((move-.78)/.22))
 const sway=lean*(15+24*s(travel/820)),dy=lean*94-approach/(up?1:rimScale)-drift
 const vx=-sway*.75,vy=-lean*144+drift
 const light=up?'#ffcb58':'#64eeff',trim=up?'#b86935':'#775191',wall=up?'#54303c':'#38264f'
 // Keep the rim on the scrolling floor. Tilt the sightline down the shaft
 // with depth, stopping short of the near wall so it never turns inside out.
 const lookDown=landing?150*Math.tanh(drift/320):0
 function project(x,y,z){
  const distance=Math.max(34,z-depth),f=F/distance
  return [vx+(x-sway-vx)*f,vy+(y-dy-vy)*f+lookDown*z/distance]
 }
 function opening(z,w=202,h=307){return [[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y])=>project(x,y,z))}
 rect(-270,-480,540,960,'#09051a')
 // Floor at bottom of shaft
 let gap=L-depth
 if(gap<4600&&(up?!exiting:exiting)){
 g.save();path(opening(L));g.clip()
 let p=F/gap
 g.translate(...project(0,0,L));let scale=Math.min(p,1+lean*.6)
 g.scale(scale,scale)
 let shift=up?0:-110-hallRun(HIVE_ROUTE.underground)*HIVE_ROUTE.underground.scroll-190*clamp((gap-190)/460)
 hall(shift,true,t);if(up)cap(-319)
 const darkness=up?.96*ease((gap-320)/1930):ease((gap-320)/4200)
 rect(-330,-520,660,1040,'rgba(6,4,21,'+darkness+')')
 if(!up){
  g.globalAlpha*=(1-darkness)*ease((gap-190)/700)
  glow(0,0,460,'#438dc1')
 }
 g.restore()
 }
 // Keep the existing floor, pollen, aperture, cap and throne camera.
 const shaftDrawn=imperialShaft?.draw(g,{depth,F,sway,dy,vx,vy,lookDown,L,up,exiting,t})
 if(!shaftDrawn)for(let face=0;face<4;face++){
 let side=face%2,sign=face<2?-1:1,W=side?307:202,D=side?202:307
 function P(x,z,b=0){return side?project(sign*(D-b),x,z):project(x,sign*(D-b),z)}
 function panel(x,X,z,Z,b,col){
 poly([P(x,z,b),P(X,z,b),P(X,Z,b),P(x,Z,b)],col)
 }
 function shelf(x,X,z,b,col){poly([P(x,z),P(X,z),P(X,z,b),P(x,z,b)],col)}
 function column(x,w,z,Z,b){
 let E=x<0?x+w:x
 poly([P(E,z),P(E,Z),P(E,Z,b),P(E,z,b)],'#140d22')
 panel(x,x+w,z,Z,b,'#110c20')
 panel(x+2,x+w-2,z,Z,b,trim)
 panel(x+5,x+w-4,z,Z,b+1,'#372039')
 panel(x+7,x+w-8,z,Z,b+1,'#1c142b')
 panel(x+3,x+4,z,Z,b+1,'#ffc974')
 }
 let near=Math.max(depth+32,up&&!exiting?-Infinity:0),far=Math.min((up?!exiting:exiting)?L:Infinity,depth+3200)
 if(near>=far)continue
 g.save();path([P(-W,near),P(W,near),P(W,far),P(-W,far)]);g.clip()
 panel(-W,W,near,far,0,'#130d24')
 for(let j=Math.ceil(far/300)-1;j>=Math.floor(near/300);j--){
 let z=Math.max(near,300*j),Z=Math.min(far,300*j+300),base=j*300,r=F/(Z-depth)
 if(Z<=z)continue
 panel(-W,W,z,Z,0,wall)
 if(r>.19){
 for(let k=0;k<6;k++){
 let h=base+50*k
 if(h<z||h>Z)continue
 line(P(-W,h),P(W,h),'#180f29',3*r)
 for(let m=-W+(k%2)*55;m<W;m+=110)line(P(m,h),P(m,Math.min(h+50,Z)),'#1c1128',2*r)
 }}
 // Recessed lancets, glass divided by mullions
 for(let x of side?[-184,0,184]:[-89,89]){
 let h=base+46
 if(h>z&&h+177<Z){
 let arch=(b,co)=>poly([P(x-b,h+171),P(x-b,h+42),P(x,h+42-b),P(x+b,h+42),P(x+b,h+171)],co)
 arch(42,'#100c1e');arch(36,trim);arch(31,'#180e2a')
 if((j+face+(x>0?1:0))%4!==0){
 arch(26,up?'#d76723':'#6532a4')
 panel(x-21,x+21,h+50,h+164,0,up?'#ffa93e':'#9d63ec')
 panel(x-13,x+13,h+55,h+158,0,light)
 for(let f of [74,119,157])panel(x-29,x+29,h+f,h+f+5,0,'#482339')
 panel(x-2,x+2,h+16,h+170,0,'#452241')
 }
 }}
 for(let x of side?[-279,-92,92,279]:[-177,0,177]){
 column(x-12,24,z,Z,17)
 if(base+238>z&&base+266<Z){
 panel(x-17,x+17,base+238,base+266,22,'#130e23')
 panel(x-13,x+13,base+240,base+245,23,'#e79846')
 panel(x-6,x+6,base+247,base+261,24,light)
 }}
 if(base+31>z&&base+31<Z){
 let h=base+31,balcony=((j+face)%3+3)%3===1
 panel(-W,W,h-12,h,12,'#160f26')
 panel(-W,W,h-10,h-7,12,trim)
 if(balcony&&r>.16){
 let w=W*.72
 shelf(-w,w,h,52,'#a76041');panel(-w,w,h-10,h,52,'#29122a')
 for(let x=-w;x<w;x+=30)line(P(x,h,49),P(x,h-39,49),'#edac58',3*r)
 line(P(-w,h-39,49),P(w,h-39,49),'#ffbc58',4*r)
 }
 }
 let fog=1*ease((Z-depth-200)/2500)
 panel(-W,W,z,Z,0,'rgba(8,5,22,'+fog+')')
 }
 g.restore()
 }
 // Loose illuminated pollen passes at varying distances.
 for(let n=Math.floor((depth-(up?offset:0))/69);n*69<depth-(up?offset:0)+1600;n++){
 let z=n*69+28+(up?offset:0);if(z>L&&(up||exiting)||z<0&&(!up||exiting))continue
 if(z-depth<85||z-depth>1550)continue
 let x=168*s(n*43),y=269*c(n*31)
 let f=F/(z-depth)
 g.globalAlpha=.6*clamp(f)
 line(project(x,y,z),project(x,y,z+2+28*lean*speed),n%2?light:'#ffe099',Math.min(3,1.5*f))
 }
 g.globalAlpha=1
 if(depth< -32&&(!up||exiting)){
 g.save();path(opening(0));g.rect(-2000,-3000,4000,6000);g.clip('evenodd')
 const p=F/-depth, floorZoom=p/rimScale
 g.save()
 if(up){
  g.scale(floorZoom,floorZoom)
  throne(landing?age:0)
 }else{
  const [x,y]=project(0,0,0)
  g.translate(x,0);g.scale(floorZoom,floorZoom)
  hall(y/floorZoom,false,t);cap(y/floorZoom-344)
 }
 g.restore()
 g.translate(...project(0,0,0));g.scale(p,p)
 for(let [k,col] of [[17,'#180c21'],[13,'#dd8c31'],[10,'#351632'],[3,'#ffe083']]){
 rect(-202-k,-307-k,404+k*2,614+k*2,col)
 }
 g.restore()
 }
 if(up&&exiting&&depth < -300){
  const strength=ease((-depth-300)/100)*(1-ease(drift/420))
  g.save()
  g.globalAlpha=strength
  for(const x of [-212,212])glow(x*F/-depth,drift-317*F/-depth,42,'#ffcc68ac')
  g.restore()
 }
}
const ring=(radius,yScale=1)=>{
 g.beginPath()
 for(let i=0;i<6;i++)g.lineTo(s(i*PI/3)*radius,-c(i*PI/3)*radius*yScale)
 g.closePath()
}
// The tunnel and its exit share one vanishing point. Settle the camera
// as the opening grows so the throne room fills the viewport upright.
function tunnelPose(t,u=0){
 const sway=1-ease((u-.32)/.32)
 return {x:270+20*s(t*.58)*sway,y:335+24*c(t*.48)*sway,angle:.065*s(t*.65)*sway}
}
function corridor(t,{x,y,angle}=tunnelPose(t)){
 g.save();g.translate(x,y)
 const haze=g.createRadialGradient(0,0,20,0,0,710)
 haze.addColorStop(0,'#11081f');haze.addColorStop(.42,'#381550');haze.addColorStop(1,'#100623')
 g.fillStyle=haze;g.fillRect(-350,-450,700,1200)
 g.rotate(angle)
 for(let k=0;k<6;k++){
  g.rotate(PI/3)
  line([0,-28],[0,-950],'#ed98ff48',2)
  line([12,-27],[350,-850],'#d571df27',1)
 }
 for(let i=0;i<12;i++){
  const v=(i+(t*.95)%1)/12,r=32*25**v
  g.globalAlpha=Math.min(1,v*5,(1-v)*7)
  ring(r);g.strokeStyle='#6c328d';g.lineWidth=r*.055;g.stroke()
  g.strokeStyle='#d48cff';g.lineWidth=Math.max(.7,r*.004);g.stroke()
  ring(r*1.052);g.strokeStyle='#bc742e';g.stroke()
  for(let j=0;j<6;j++){
   g.rotate(PI/3);g.save();g.translate(0,-r);ring(.037*r,1.65)
   g.fillStyle='#ffc859';g.fill();g.restore()
   if(r>92)for(const side of [-1,1]){
    g.save();g.translate(side*.23*r,-.866*r*1.14);ring(.047*r,1.55)
    g.fillStyle='#8a469b';g.fill();g.strokeStyle='#da99fb';g.stroke();g.restore()
   }
  }
 }
 for(let i=0;i<60;i++){
  const a=i*2.4,f=(i*.618+t*.35)%1,r=48+650*f*f
  g.globalAlpha=.65*s(f*PI);line([r*c(a),r*s(a)],[(r+f*12)*c(a),(r+f*12)*s(a)],i%3?'#e6a2ff':'#ffd66b',1.6)
 }
 g.restore()
}
// Composite at source resolution so the moving strips share pixel edges.
let poseCanvas
function royalPose(t){
 if(reducedMotion?.matches)return body
 if(!poseCanvas){
  poseCanvas=document.createElement('canvas')
  poseCanvas.width=poseCanvas.height=1254
 }
 const p=poseCanvas.getContext('2d')
 p.clearRect(0,0,1254,1254)
 p.drawImage(body,0,0)
 const phase=2*PI*t*1.42
 const lift=10*s(phase-.8)+3*s(2*phase-1.6)
 for(let x=546;x<754;x+=4){
  const split=409+Math.round(lift*ease(Math.min(x-546,750-x)/40))
  p.drawImage(body,x,330,4,79,x,330,4,split-330)
  p.drawImage(body,x,409,4,53,x,split,4,462-split)
 }
 // The purple wings end at row 833. Keep the legs and the cape roots fixed.
 for(const side of [-1,1]){
  const root=side<0?537:717
  const x=side<0?137:root
  p.clearRect(x,840,400,376)
  for(let y=840;y<1216;y+=4){
   const u=(y-840)/376
   const wave=phase-4.6*u+side*.58
   const width=400+Math.round(ease(u*1.5)*(33*s(wave)+9*s(2*wave+.6)))
   p.drawImage(body,x,y,400,4,side<0?root-width:root,y,width,4)
  }
 }
 return poseCanvas
}
function majesty(x,y,size,t,opacity=1){
 g.save();g.translate(x,y);g.scale(size/1254,size/1254);g.globalAlpha=opacity
 const beat=s(2*PI*t*1.42)
 g.translate(0,-180)
 for(const side of [-1,1]){
  g.save();g.rotate(side*.106*beat);g.scale(.94+.06*c(2*PI*t*1.42),1+.075*beat)
  g.drawImage(wings,side===1?627:0,0,627,1254,side===1?0:-627,-447,627,1254)
  g.restore()
 }
 g.drawImage(royalPose(t),-627,-447)
 g.restore()
}
function shock(pos,u){
 g.save();g.translate(pos.x,pos.y);g.globalAlpha=1-clamp(u)
 glow(0,0,340*(1-u),'#fff3bc')
 for(let i=0;i<42;i++){const a=i*2.4,r=u*(330+130*s(i*7)**2)
 line([r*c(a),r*s(a)],[(r+26)*c(a),(r+26)*s(a)],i%2?'#ffce50':'#fff',3)}
 ring(u*500);g.strokeStyle='#ffd45a';g.lineWidth=5;g.stroke();g.restore()
}
// Cache the complete plaque so each fragment carries its part of the lettering.
let plaque
function makePlaque(){
 const canvas=document.createElement('canvas')
 canvas.width=540;canvas.height=120
 const p=canvas.getContext('2d'),supply=HIVE_ROUTE.awakening
 p.fillStyle='#120923dc';p.fillRect(0,0,540,120)
 p.textAlign='center'
 const shift=supply.enabled?0:16
 const label='THE AWAKENING',y=25+shift
 p.font='18px "THS VRAM", monospace'
 // Threshold just the shadow, before laying it over the translucent panel.
 const shadow=document.createElement('canvas')
 shadow.width=540;shadow.height=32
 const ink=shadow.getContext('2d')
 ink.textAlign='center';ink.font=p.font;ink.fillStyle='#a12a95'
 ink.fillText(label,270,24)
 const mask=ink.getImageData(0,0,540,32)
 for(let i=3;i<mask.data.length;i+=4)mask.data[i]=mask.data[i]>=128?255:0
 ink.putImageData(mask,0,0)
 p.drawImage(shadow,3,y-21)
 p.fillStyle='#ffc8fa';p.fillText(label,270,y)
 p.font='40px "THS VRAM", monospace'
 p.lineWidth=5;p.strokeStyle='#a54324'
 p.strokeText('TRUE QUEEN',270,76+shift)
 p.fillStyle='#ffe099';p.fillText('TRUE QUEEN',270,76+shift)
 if(supply.enabled){
  p.fillStyle='#fff5dc';p.font='16px "THS VRAM", monospace'
  p.fillText(`HP +${supply.hp} / BOMB +${supply.bombs} / POWER MAX`,270,104)
 }
 return canvas
}
// Cut the rectangle along perpendicular bisectors between fixed impact seeds.
// The same boundaries form the cracks and the edges of the flying pieces.
function fracturePanel(){
 const {hits}=HIVE_ROUTE.panel
 const seeds=[]
 for(const [,x,y] of hits){
  for(let i=0;i<18;i++){
   const angle=i*2.4+x,r=i<6?8+4*s(i):i<12?36+12*c(i):80+18*s(i)
   seeds.push([x+r*c(angle),clamp((y+r*s(angle))/120)*118+1])
  }
 }
 return seeds.map(([x,y],i)=>{
  let points=[[0,0],[540,0],[540,120],[0,120]]
  for(const [a,b] of seeds){
   const distance=([u,v])=>(u-(x+a)/2)*(a-x)+(v-(y+b)/2)*(b-y)
   const clipped=[]
   points.forEach((start,j)=>{
    const end=points[(j+1)%points.length],d=distance(start),e=distance(end)
    if(d<=0)clipped.push(start)
    if((d<=0)!==(e<=0))clipped.push([mix(start[0],end[0],d/(d-e)),mix(start[1],end[1],d/(d-e))])
   })
   points=clipped
  }
  const at=Math.min(...hits.map(([t,h,k])=>t+Math.hypot(x-h,y-k)/720))
  return {x,y,points,at,vx:(x-270)*1.4+130*s(i*7),vy:(y-60)*4-165+170*c(i*3),spin:9*s(i*11)}
 })
}
let fragments
function drawPanel(u){
 if(u<=2.72||u>=5.32)return
 if(!plaque)plaque=makePlaque()
 const t=u-HIVE_ROUTE.panel.shatter
 g.save();g.translate(0,518)
 g.globalAlpha=ease((u-2.72)/.5)
 if(reducedMotion?.matches){
  g.globalAlpha*=1-ease((u-4.54)/.7)
  g.drawImage(plaque,0,0);g.restore();return
 }
 if(!fragments)fragments=fracturePanel()
 if(t<0)g.drawImage(plaque,0,0)
 for(const {x,y,points,at,vx,vy,spin} of fragments){
  if(u<at&&t<0)continue
  g.save()
  if(t>=0){
   g.globalAlpha=1-ease((t-.16)/.55)
   g.translate(x+vx*t,y+vy*t+680*t*t)
   g.rotate(spin*t);g.scale(c(spin*t*.72),1);g.translate(-x,-y)
   path(points);g.clip();g.drawImage(plaque,0,0)
  }else{
   g.globalAlpha=.48+.52*(1-ease((u-at)/.11))
  }
  path(points);g.strokeStyle='#fff1ba';g.lineWidth=t>=0?2:1.15;g.stroke()
  g.restore()
 }
 if(t>=0&&t<.14)rect(0,0,540,120,'rgba(255,241,199,'+(.85*(1-t/.14))+')')
 g.restore()
}
function awakening(){
 const u=T-transition.t
 if(u<2.6){g.save();g.translate(270,480);throne(10.6+age);g.restore()}
 const f=ease((u-.4)/1.85)
 const x=mix(transition.x,270,f),y=mix(transition.y,335,f)
 if(u>.35){
  const r=14+105*ease((u-.35)/.52)+820*ease((u-1.18)/1.45)
  g.save();g.translate(x,y);ring(r);g.strokeStyle='#ffc358';g.lineWidth=12;g.stroke()
  g.strokeStyle='#fff6d7';g.lineWidth=4;g.stroke()
  g.clip();g.translate(-x,-y);corridor(u);g.restore()
 }
 if(u<1)shock(transition,u)
 if(u>2.12){
  const a=ease((u-2.12)/1.25),b=ease((u-4.1)/1.3)
  majesty(270,310-b*52, mix(62,420,a)-118*b,u,a)
  drawPanel(u)
 }
 rect(0,0,540,960,'rgba(255,231,161,'+.82*Math.exp(-(((u-2.25)/.22)**2))+')')
}

function homecoming(u,{x,y,angle}){
 const flight=ease((u-.36)/.64)
 const radius=145*ease(u/.32)+690*flight*flight
 const zoom=.56+.44*ease((u-.3)/.36)
 g.save()
 g.translate(x,y)
 if(u<1){
  g.rotate(angle)
  glow(0,0,radius+85,'#ffca6555')
  for(const [extra,color,width] of [[22,'#ffe39f',2],[5,'#ab5624',14],[3,'#ffc653',9],[0,'#fffbe1',3]]){
   ring(radius+extra);g.strokeStyle=color;g.lineWidth=width;g.stroke()
  }
  ring(radius);g.clip()
  g.rotate(-angle)
 }
 // Keep the empty seat at the center of the opening as the camera passes through.
 g.scale(zoom,zoom)
 g.translate(0,145-(throneV3?114*(1-ease(u/.32)):0))
 throne(10.6+age)
 g.restore()
}
return function draw(game,preview=false){
 ;({phase,age,up,travel,offset,duration,speed}=game)
 T=game.environmentTime
 transition=game.impact
 engaged=phase!=='throne'
 updateView(game,preview)
 g.save()
 if(phase==='awakening')awakening()
 else if(game.slot===4){
  const t=5.4+age+(phase==='won'?transition.t-game.realmStart:0)
  const u=phase==='won'?game.returnProgress:0
  const pose=tunnelPose(t,u)
  if(u<1){
   corridor(t,pose)
   rect(0,0,540,960,'#0802154a')
  }
  if(u>0)homecoming(u,pose)
  if(game.boss)majesty(game.boss.x,game.boss.y,302,t)
  else if(age<1)shock(transition,age)
 }else{
  g.translate(270,480)
  if(phase==='throne'||game.slot===3){
   if(!engaged&&age<2.75)mine(T,6,true)
   else if(engaged)throne(8.1+age)
   else throne(game.throneTime,age)
  }else if(phase==='hall'){
   const {seconds,scroll}=game.hall
   const lead=seconds-hallRun(game.hall)
   const left=seconds-age
   const a=left>lead?4-(left-lead)*scroll/220:4+1.4*(1-left/lead)
   // The ceiling is behind the camera on ascent. Keep the tiled floor
   // visible until the camera turns upward and the shaft covers the frame.
   if(up){
    if(a>4)mine(T,a,true)
    if(a<5.4){
     g.globalAlpha=1-ease((a-4)/1.4)
     hall(a<4?(a-4)*220-110:-110*(1-clamp(a-4))**2,true,T)
     cap(-319-110-Math.max(0,4-a)*220)
    }
   }else if(a<=0)hall((a-4)*220-110,false,T)
   else mine(T,a,false)
  }else mine(T,6,up)
  if(phase==='fight')rect(-270,-480,540,960,'rgba(5,3,24,'+(.3*ease(age/.55))+')')
  if(phase==='burst'&&age<1){
   g.translate(transition.x-270,transition.y-480)
   g.globalAlpha=1-age
   glow(0,0,300*(1-age),'#ffdf83')
   for(const r of [420,520]){
    g.beginPath();g.arc(0,0,r*age,0,2*PI);g.strokeStyle='#9aefff';g.lineWidth=5;g.stroke()
   }
  }
 }
 g.restore()
}
}

// Draw the back of the domed cage, the captive, then the front ribs.
function drawHiveRescues(ctx, game, bumble) {
  const time = game.environmentTime;
  const tau = 2 * Math.PI;
  function oval(x,y,rx,ry,fill,stroke,width=1) {
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,tau);
    if (fill) { ctx.fillStyle=fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.stroke(); }
  }
  for (const cage of game.cages) {
    if (cage.y < -60 || cage.y > 1140) continue;
    ctx.save();
    ctx.translate(cage.anchor,cage.y-132*Math.cos(cage.angle));
    ctx.lineCap='round';
    const side=cage.anchor<270?-1:1;
    const wall=(side<0?0:540)-cage.anchor;
    ctx.beginPath();ctx.moveTo(wall,-7);ctx.lineTo(0,0);
    ctx.strokeStyle='#26182d';ctx.lineWidth=10;ctx.stroke();
    ctx.strokeStyle='#bf8657';ctx.lineWidth=5;ctx.stroke();
    oval(0,0,8,8,'#f9bc57','#200e22',3);
    oval(-1,-1,4,4,'#754294','#fff3ba');
    ctx.rotate(cage.angle);
    for(let j=0;j<9;j++){
      const y=8+j*8;
      oval(0,y,j%2?2:4,6,null,'#1b1028',4);
      oval(0,y,j%2?2:4,6,null,j%2?'#a78068':'#ffe0a1',2);
    }
    ctx.translate(0,132);
    const metal=ctx.createLinearGradient(-47,0,47,0);
    ['#503453','#ab7e58','#fff1b0','#c38a4c','#79506b','#ffce74','#4a2541']
      .forEach((color,i)=>metal.addColorStop(i/6,color));
    const edge=cage.hit>0?'#fff7cf':metal;
    function rib(x,depth,front){
      ctx.beginPath();
      ctx.moveTo(0,-46);
      ctx.bezierCurveTo(x*.56,-44+depth,x,-32+depth,x,-8+depth);
      ctx.lineTo(x,34+depth);
      ctx.lineWidth=front?5:3;ctx.strokeStyle='#281329';ctx.stroke();
      ctx.lineWidth=front?2.8:1.6;ctx.strokeStyle=front?edge:'#785165';ctx.stroke();
      if(front){
        ctx.strokeStyle='#fff3bd';ctx.lineWidth=.8;ctx.stroke();
      }
    }
    oval(11,57,46,11,'#12061970');
    ctx.beginPath();ctx.moveTo(-44,35);ctx.lineTo(-44,-6);
    ctx.bezierCurveTo(-44,-58,44,-58,44,-6);
    ctx.lineTo(44,35);ctx.fillStyle='#140d29ba';ctx.fill();
    for(const x of [-34,-14,14,34])rib(x,-10*Math.sqrt(1-(x/44)**2),false);
    oval(0,40,46,12,edge,'#281329',3);
    oval(0,34,46,12,'#68405a','#180d24',3);
    oval(0,34,43,10,'#45334c',edge,2);
    oval(1,34,26,6,'#1d102bc0');
    bumble.draw(ctx,{x:0,y:3+3*Math.sin(6*time+side),size:60,time,phase:side*.25,flipX:side<0});
    for(const x of [-44,-32,0,32,44])rib(x,10*Math.sqrt(1-(x/44)**2),true);
    oval(0,-46,10,5,edge,'#29122b',2);
    oval(0,-51,5,5,'#fff0ad','#79422e',2);
    ctx.beginPath();ctx.ellipse(0,35,45,11,0,0,Math.PI);
    ctx.strokeStyle=edge;ctx.lineWidth=4;ctx.stroke();
    oval(0,46,7,7,'#7a3885','#ffcf64',2);
    oval(-1,44,2,2,'white');
    ctx.restore();
  }
  for(const bee of game.freedBees){
    const {age,side}=bee;
    const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
    const aim=smooth(age/.62),orbit=Math.min(1,Math.max(0,(age-.62)/.96));
    const angle=orbit*tau,fly=smooth((age-1.58)/.67);
    const x=bee.x*(1-aim)+(game.player.x+side*78*Math.cos(angle))*aim;
    const y=bee.y*(1-aim)+(game.player.y-76*Math.sin(angle))*aim;
    bumble.draw(ctx,{x:x+(270+side*340-x)*fly,y:y-(y+85)*fly-65*Math.sin(aim*Math.PI),
      size:58-15*fly,time,flipX:age<.62?side<0:side*Math.sin(angle)>0,flapHz:10});
  }
}
