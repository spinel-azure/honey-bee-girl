import {compileCourse, legacyCourse} from './sky-dash-course.mjs';
const embedded = typeof localData === 'undefined' ? null : localData;
const asset=name=>embedded?.images[name] ?? new URL('../assets/bonus/sky-dash/'+name,import.meta.url).href;
export const courses=[
 {title:'FLOWER EXPRESS',async load(){if(embedded)return compileCourse(embedded.project);const res=await fetch(asset('flower-express.json'));if(!res.ok)throw Error('Course unavailable');return compileCourse(await res.json());}},
 {title:'PROTOTYPE 026',async load(){return legacyCourse();}},
];
export function skyDashScore(gems, maxChain) {
 const gemScore = gems * 500, chainBonus = maxChain * 5000;
 return {gems, maxChain, gemScore, chainBonus, score: gemScore + chainBonus};
}
// Pickup windows can overlap. Resolve the chain in course order so a late
// miss cannot retroactively extend the preceding run by an early pickup.
export function createChainCounter(items) {
 const gems = items.filter(item => !item.bee);
 let next = 0, current = 0, longest = 0;
 return {
  get current() { return current; },
  get longest() { return longest; },
  settle(final = false) {
   while (next < gems.length && (gems[next].done || final)) {
    current = gems[next++].collected ? current + 1 : 0;
    longest = Math.max(longest, current);
   }
  },
 };
}
export function drawSkySupply(g, atlas, o, t, reducedMotion) {
  const frame = reducedMotion.matches ? 0 : Math.floor((t % 2.4) * 30);
  const size = 80 * o.r;
  g.save();
  g.imageSmoothingEnabled = false;
  g.drawImage(atlas, frame % 12 * 64, Math.floor(frame / 12) * 64, 64, 64,
   Math.round(o.a - size / 2), Math.round(o.b - size / 2), size, size);
  g.restore();
}
export async function createSkyDash({canvas,course,characterId,audio,drawHoneyGem,onComplete}) {
 const total=course.items.filter(item=>!item.bee).length;
const g=canvas.getContext('2d'),pi=Math.PI,S=Math.sin,C=Math.cos,R=Math.random,D=Math.hypot,ink='#29143f',gold='#ffdc44',white='#fff',pink='#ff3877'
function load(src,key){return new Promise((ok,reject)=>{let i=new Image;i.onload=()=>{if(!key)return ok(i)
let a=document.createElement('canvas'),w=a.width=i.width,h=a.height=i.height,b=a.getContext('2d');b.drawImage(i,0,0)
let im=b.getImageData(0,0,w,h),d=im.data,q=[0]
while(q.length){
 const j=q.pop();
 if(!d[j+3]||Math.min(d[j],d[j+1],d[j+2])<=215)continue;
 d[j+3]=0;
 const x=j/4%w;
 if(x+1<w)q.push(j+4);
 if(x>0)q.push(j-4);
 if(j+w*4<d.length)q.push(j+w*4);
 if(j>=w*4)q.push(j-w*4);
}
b.putImageData(im,0,0);ok(a)};i.onerror=reject;i.src=asset(src)})}
let beeImage,stock,ridge,banks,flowers,back,runner
function box(x,y,w,h,k){g.fillStyle=k;g.fillRect(x,y,w,h)}
function dot(x,y,r,k,h=r){g.fillStyle=k;g.beginPath();g.ellipse(x,y,r,h,0,0,7);g.fill()}

function local(x,y,z,a,fn){g.save();g.translate(x,y);g.rotate(a);g.scale(z,z);fn();g.restore()}
const floorY=812, footY=888
let grounded=false,stride=0,dust=[]
function groundStep(dt){
 const land=y>=floorY
 if(land&&!grounded)stride=0
 const oldStep=Math.floor(stride/pi)
 if(land&&grounded)stride+=dt*pi/(3*.08)
 if(land&&(!grounded||oldStep!==Math.floor(stride/pi))){
  const side=Math.floor(stride/pi)%2?1:-1
  for(let j=0;j<6;j++)dust.push({x:x+side*7,y:footY-1,v:(j-2.5)*34,w:32+16*(j%3),age:0})
 }
 grounded=land
 for(const d of dust){d.age+=dt;d.x+=dt*d.v;d.y+=dt*(290*d.age-d.w)}
 dust=dust.filter(d=>d.age<.28)
}
let sets,player=1
function choose(id){if(!sets)return;player=id;[back,runner]=sets[id];silhouettes=buildMasks()}
let silhouettes
const soles=[497,501,497,499,501,497]
function poseIndex(){return grounded?Math.floor(stride*3/pi)%6:6+Math.floor(clock*25)%8}
function stamp(ctx,i){
 if(i>=6){let f=i-6;ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(back,f%4*112,(f>>2)*112,112,112,-256,-247,512,512);ctx.restore()}
 else {ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(runner,i%3*112,Math.floor(i/3)*112,112,112,-256,256-503,512,512);ctx.restore()}
}
function buildMasks(){
 return Array.from({length:14},(_,i)=>{
  const a=document.createElement('canvas');a.width=a.height=192
  const b=a.getContext('2d');b.save();b.scale(.375,.375);b.translate(256,256);stamp(b,i);b.restore()
  b.globalCompositeOperation='source-in';b.fillStyle='#123345';b.fillRect(0,0,192,192)
  return a
 })
}
let cam=course.camera,liftCam=0
function follow(dt){
 let target=clamp((floorY-y)/(floorY-194),0,1)
 liftCam+= (target-liftCam)*(dt&&cam.lag?1-Math.exp(-dt/cam.lag):1)
}
function horizon(){
 return cam.on&&['play','pause'].includes(mode)?Math.round(cam.ground+(cam.sky-cam.ground)*liftCam):340
}
function scaleBee(){return cam.on?1-(1-cam.zoom/100)*clamp((floorY-y)/618,0,1):1}
function dropIcon(o){
 const atlas = supplyArt[o.item];
 if (atlas) {
  drawSkySupply(g, atlas, o, t, reducedMotion);
  return;
 }
 const r=o.r,hp=o.item==='HP'
 local(o.a,o.b,r,0,()=>{
 dot(0,0,40,ink);dot(0,0,35,hp?'#ee3971':'#6052cc');dot(0,0,29,ink)
 if(hp){box(-6,-20,12,40,'#79ffd4');box(-20,-6,40,12,'#79ffd4')}
 else txt('B',0,12,27,gold)
 })
}
function delivery(){
 for(let o of items)if(o.bee){
 const d=(t-o.at+.95)*o.speed/.92
 if(Math.abs(d)>1)continue
 const p=1/(1+.76*2.9),u=270+(o.u-270)*p,v=horizon()+(o.v-horizon())*p
 const edge=o.dir*(d<0?-1:1)>0?605:-65
 const bx=u+(edge-u)*Math.abs(d),by=v-55+10*S(d*9)-100*clamp(1-Math.abs(v-55-o.v)/165,0,1)
 g.save();g.translate(bx,by);g.rotate(.10*o.dir*C(d*8));g.scale(-o.dir,1);g.drawImage(beeImage,-54,-54,108,108);g.restore()
 if(d<0)txt(o.item,bx,by-56,19,gold)
 }
}

function projectGems(){
 const list=items.filter(o=>!o.done&&o.at-t<(o.bee?.95:2.55))
 for(const o of list){
  const p=Math.min(1,t/.45)/(1+Math.max(0,o.at-t-early)*(o.bee?2.9:1.42))
  o.a=270+(o.u-270)*p;o.b=horizon()+(o.v-horizon())*p;o.r=p
 }
 return list
}
function groundShadows(list){
 g.save()
 for(const o of list){
  const altitude=clamp((floorY-o.v)/618,0,1)
  const depth=horizon()+(footY-horizon())*o.r
  g.globalAlpha=(.43-.16*altitude)*Math.min(1,o.r*2.6)
  local(o.a,depth,34*o.r,0,()=>{
    g.scale(.69+.31*Math.abs(C(t*5+o.id)),.36)
    hex(0,0,1.08,'#193747')
  })
 }
 const h=clamp((floorY-y)/618,0,1),size=1-.17*h
 const lean=tilt*(.17+.83*Math.min(1,(floorY-y)/32))
 g.globalAlpha=.48-.19*h
 g.translate(x,footY)
 g.transform(size,0,.32*(1-h*.76),.43*size,0,0)
 g.translate(0,-76);g.rotate(lean)
 g.drawImage(silhouettes[poseIndex()],-76,-76,152,152)
 g.restore()
}
function honey(){
 for(let d of dust){g.globalAlpha=1-d.age/.28;dot(d.x,d.y,1.6+14*d.age,'#fff5bb');g.globalAlpha=1}
 const altitude=Math.min(1,(floorY-y)/32)
 local(x,y+3*S(clock*8)*altitude,152/512*scaleBee()*approachScale,tilt*(.17+.83*altitude),()=>{
  g.globalAlpha=inv>0&&Math.floor(clock*14)%2?.34:1
  stamp(g,poseIndex())
 })
}
let tilt=0,old=480
let mode='play',x=270,y=812,t=0,clock=0,items=[],inv=0,got=0,chain,stars=[]
const clamp=(a,l,h)=>Math.min(h,Math.max(l,a)),pad=n=>String(n).padStart(5,'0')
const pickupRadius=105,early=.19,late=.26
let trail=[]
function crosses(o,dt){
 const lo=Math.max(0,(o.at-early-(t-dt))/dt), hi=Math.min(1,(o.at+late-(t-dt))/dt)
 if(lo>hi)return false
 const n=trail.length-1
 for(let i=0;i<n;i++){
  const a=Math.max(0,lo*n-i),b=Math.min(1,hi*n-i)
  if(a>b)continue
  let [u,v]=trail[i],dx=trail[i+1][0]-u,dy=trail[i+1][1]-v
  let k=clamp(((o.u-u)*dx+(o.v-v)*dy)/(dx*dx+dy*dy||1),a,b)
  if(D(u+dx*k-o.u,v+dy*k-o.v)<=pickupRadius)return true
 }
 return false
}
const landingAt=2.15, titleSeconds=2.8, countdownSeconds=4
let intro=titleSeconds+countdownSeconds,phase=-1,axisX=0,axisY=0,approachScale=1
const words=['READY?','3','2','1']
function approach(dt){
 const age=titleSeconds+countdownSeconds-intro
 const progress=clamp((age-.45)/(landingAt-.45),0,1)
 const ease=progress*progress*(3-2*progress)
 const flight=reducedMotion.matches?0:1-ease
 approachScale=1+1.28*flight
 y=floorY-185*flight
 liftCam=flight
 groundStep(dt)
}
function advance(dt){
 if(intro>0){
 let spent=Math.min(dt,intro);intro=Math.max(0,intro-spent);dt-=spent
 if(intro<1e-7)intro=0
 approach(spent)
 const i=Math.floor(countdownSeconds-intro+1e-7)
 if(i>=0&&i!==phase){phase=i;if(i>=1&&i<=3)beep(920,.095,.075,'square');if(i===4)beep(1670,.22,.08)}
 }
 if(!intro&&dt>1e-8)update(dt)
}
function countdown(){
 if(!intro&&t>=.65)return
 const i=Math.floor(countdownSeconds-intro+1e-7),w=words[i]||'GO!',time=intro?countdownSeconds-intro-i:t
 g.save();g.globalAlpha=intro?1:clamp((.65-time)*5,0,1)
 const size=[53,88,88,88,78][i]
 txt(w,270,315+size*.36,size*(1+.09*Math.exp(-time*14)),i===0?white:gold)
 g.restore()
}

function bonusTitle(){
 const age=titleSeconds+countdownSeconds-intro
 const exit=clamp((intro-countdownSeconds)/.48,0,1)
 g.save()
 g.globalAlpha=exit
 if(!reducedMotion.matches)g.translate(0,-45*(1-exit)**2)
 txt('HONEY ★ BEE ★ GIRL',270,68,24,white)
 txt('BONUS STAGE',270,121,33,gold)
 for(const [word,base,size,color] of [['HONEY',208,72,gold],['SKY DASH!',282,64,white]]){
  txt(word,270,base+6,size,'#803b62')
  txt(word,270,base,size,color)
 }
 if(!reducedMotion.matches){
  for(const [u,v,offset] of [[62,154,0],[470,207,2],[97,285,4],[429,111,1]]){
   const r=3+8*(.5+.5*S(age*6+offset))
   g.fillStyle='#fffbd0';g.beginPath()
   for(let j=0;j<8;j++){
    const d=j%2?r*.24:r
    g.lineTo(u+d*C(j*pi/4),v+1.45*d*S(j*pi/4))
   }
   g.fill()
  }
 }
 box(0,908,540,52,'#211539ed')
 txt(course.duration+' SEC / '+total+' GEMS / 500 PTS',270,943,22,white)
 g.restore()
}

function start(){
 stock={HP:0,BOMB:0};trail=[[270,floorY]];old=x;approach(0);
 items=course.items.map(o=>({...o}));
 chain=createChainCounter(items);
}
function end(){
 mode='end';
 if(got===total&&total>0)clip('cheer',.82);
 chain.settle(true);
 onComplete({...skyDashScore(got,chain.longest),total,supplies:{...stock}});
}
function update(dt){if(dt<=0)return;
 t+=dt
 for(const o of items)if(o.bee&&!o.thrown&&t>=o.at-.95){o.thrown=true;clip("throw",.68)}
 x=clamp(x+dt*535*axisX,53,487)
 y=clamp(y+dt*575*axisY,194,floorY)
 tilt+=(clamp((x-old)*.035,-.34,.34)-tilt)*(1-Math.exp(-14*dt));old=x;groundStep(dt);follow(dt);trail.push([x,y])
 for(let o of items){
 if(o.done)continue
 let d=o.at-t
 if(d>early)continue
 if(crosses(o,dt)){
 o.done=true;
 if(o.bee){
  stock[o.item]++;
  beep(720+Math.min(chain.current,12)*65,.105,.065);
 } else {
  got++;
  o.collected=true;
  audio.play(['gem-pickup']);
 }
 for(let i=0;i<12;i++)stars.push({u:o.u,v:o.v,a:i*pi/6,b:95+R()*140,life:.41})
 }else if(d< -late){o.done=true}}
 chain.settle();
 trail=[[x,y]]
 stars=stars.filter(f=>(f.life-=dt)>0)
 if(t>=course.duration-1e-7){t=course.duration;end()}
}
function prepareFlowers(sheet){
 return [[20,0,600,619,296,603],[640,0,600,619,925,603],[20,624,600,629,295,1233],[640,624,600,629,925,1233]].map(([sx,sy,w,h,cx,cy])=>{
 const levels=[]
 for(let size=256;size>=16;size/=2){
 let tile=document.createElement('canvas');tile.width=tile.height=size
 let b=tile.getContext('2d');b.imageSmoothingQuality='high'
 if(levels.length)b.drawImage(levels[levels.length-1],0,0,size,size)
 else b.drawImage(sheet,sx,sy,w,h,0,0,size,size)
 levels.push(tile)
 }
 return {levels,x:(cx-sx)/w,y:(cy-sy)/h,ratio:w/h}
 })
}
function makeSky(sheet){
 const rects=[[30,136,685,270],[786,207,732,184],[30,558,712,330],[790,658,727,220]]
 function bank(speed,opacity,layout){
  const strip=document.createElement('canvas');strip.width=1200;strip.height=245
  const h=strip.getContext('2d');h.imageSmoothingQuality='high'
  for(const [i,x,base,w] of layout){
   const [sx,sy,sw,sh]=rects[i],height=Math.round(w*sh/sw)
   for(const u of [x,x-1200])if(u+w>0)h.drawImage(sheet,sx,sy,sw,sh,u,base-height-80,w,height)
  }
  return {strip,speed,opacity}
 }
 return [bank(6,.72,[[1,6,238,150],[2,152,270,123],[3,276,247,157],[0,425,282,155],[1,564,256,187],[2,748,287,135],[3,899,238,160],[0,1070,280,141]]),
 bank(24,.97,[[2,12,204,191],[1,272,201,235],[0,578,226,206],[3,836,168,194],[0,1061,224,163]])]
}
function scrollSky(){
 g.save()
 for(const {strip,speed,opacity} of banks){
  const dx=Math.floor(clock*speed)%strip.width
  g.globalAlpha=opacity
  const base=80+Math.round((horizon()-340)*(speed===6?.34:.53));g.drawImage(strip,dx,base);g.drawImage(strip,dx-strip.width,base)
 }
 g.restore()
}
function makeRidge(sheet){
 const plane=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
 const a=plane(1024,341),b=a.getContext('2d')
 b.drawImage(sheet,0,0,1024,341)
 const near=b.getImageData(0,0,1024,341),far=b.getImageData(0,0,1024,341)
 const d=near.data,f=far.data
 for(let i=0;i<1024;i++){
  let cut=339
  for(let j=243;j<340;j++){
   let p=4*(j*1024+i)
   if(d[p+3]>200&&(d[p+1]>d[p+2]+4||d[p+1]<114&&d[p]<55&&d[p+2]<128)){cut=j;break}
  }
  for(let j=0;j<341;j++){
   let p=(j*1024+i)*4
   if(j<cut)d[p+3]=0
   else{
    const mix=Math.min(1,(j-cut+2)/14),q=((cut-3)*1024+i)*4
    for(let k=0;k<3;k++)f[p+k]=f[q+k]*(1-mix)+[44,153,168][k]*mix
    f[p+3]=255
   }
  }
 }
 function bake(im,w){
  b.putImageData(im,0,0)
  let dst=plane(w,127),h=dst.getContext('2d');h.imageSmoothingQuality='high'
  h.drawImage(a,0,114,1024,227,0,0,w,127);return dst
 }
 return {far:bake(far,540),near:bake(near,620)}
}
function txt(s,x,y,n,k=white,align='center'){
 g.save()
 let limit=512
 if(y===54&&x===111)limit=103
 else if(y<=60)limit=x>470?50:x<150?126:x>=350?125:143
 else if(y===929)limit=490
 else if(y>930)limit=x<100||x>440?92:308
 else if(y===858)limit=375
 else if(y===201)limit=380
 else if(n<=21)limit=167
 if(s==='✦'){g.fillStyle=k;g.fillRect(x-2,y-14,4,16);g.fillRect(x-8,y-8,16,4);g.restore();return}
 const logo=String(s).includes('★');if(logo)s=s.replaceAll('★',' ')
 g.font=n+'px "THS VRAM", sans-serif'
 let size=Math.min(n,Math.floor(n*limit/Math.max(1,g.measureText(s).width)))
 g.font=size+'px "THS VRAM", sans-serif';g.textAlign=align;g.lineJoin='round'
 g.lineWidth=Math.max(2,size*.12);g.strokeStyle=ink;g.fillStyle=k
 let baseline=y-(n-size)*.4
 g.strokeText(s,x,baseline);g.fillText(s,x,baseline);if(logo){let unit=g.measureText(s).width;for(let i of [6,12]){g.beginPath();for(let j=0;j<10;j++){let r=size*(j%2?.25:.52);g.lineTo(x-unit/2+g.measureText(s.slice(0,i)).width+g.measureText(' ').width/2+r*S(j*pi/5),baseline-size*.43-r*C(j*pi/5))}g.closePath();g.fillStyle=gold;g.fill()}}g.restore()
}

const haze=g.createLinearGradient(0,340,0,680)
for(const [d,k] of [[0,'#cffbdded'],[.09,'#c5f6cfbb'],[.28,'#bef4b977'],[.58,'#d2f8a82e'],[1,'#e5ff9600']])haze.addColorStop(d,k)
function shadowSheet(seed){
 const a=document.createElement('canvas');a.width=384;a.height=160
 const b=a.getContext('2d')
 for(let i=0;i<12;i++){
  let u=55+i*24.5,v=80+13*S(i*1.8+seed),r=38+23*S(i*pi/11)**2+7*C(i*3+seed)
  const shade=b.createRadialGradient(u,v,r*.22,u,v,r)
  shade.addColorStop(0,'rgba(14,69,86,.90)');shade.addColorStop(.68,'rgba(14,69,86,.65)');shade.addColorStop(1,'rgba(14,69,86,0)')
  b.fillStyle=shade;b.fillRect(u-r,v-r,2*r,2*r)
 }
 return a
}
const shadeMasks=[shadowSheet(1),shadowSheet(4)]
function castShadows(){
 g.save()
 g.beginPath();g.rect(0,340,540,620);g.clip()
 for(const [layer,depth,offset,width,strength] of [[0,428,-85,188,.12],[0,464,190,238,.12],[1,560,6,330,.165],[1,724,385,469,.185],[1,868,-484,570,.18]]){
  const bank=banks[layer],scale=width/(layer?213:145),period=bank.strip.width*scale/(layer?2:3)
  let left=((offset+bank.speed*clock*scale+width)%period)-width
  for(;left<540;left+=period){
   let y0=depth+S(clock*.48+depth)*width*.026
   g.globalAlpha=strength
   g.drawImage(shadeMasks[layer],left,y0-width*.15,width,width*.3)
  }
 }
 g.globalAlpha=1;box(0,340,540,340,haze);g.restore()
}

let grove
function prepareTrees(atlas){
 return [[0,0,590,680,289,658],[600,0,522,680,835,660],[90,683,368,719,271,1369],[487,690,635,712,778,1364]].map(([sx,sy,w,h,cx,cy])=>{
 const pic=document.createElement('canvas'),shade=document.createElement('canvas')
 pic.height=shade.height=320;pic.width=shade.width=Math.round(320*w/h)
 const b=pic.getContext('2d');b.imageSmoothingQuality='high'
 b.drawImage(atlas,sx,sy,w,h,0,0,pic.width,320)
 const a=shade.getContext('2d');a.drawImage(pic,0,0);a.globalCompositeOperation='source-in';a.fillStyle='#163948';a.fillRect(0,0,pic.width,320)
 return {pic,shade,rx:(cx-sx)/w,ry:(cy-sy)/h,ratio:w/h}
 })
}
function trees(flow){
 const row=[],distance=flow*2
 for(let j=Math.floor(distance/6)-1;j<distance/6+8;j++){
  const side=(j&1)?1:-1
  for(let dir of [side,-side]){
   const z=6*j-distance+(dir===side?0:2.75)+.48*S(j*3.8+dir)
   if(z<1.5||z>44)continue
   const r=3/z,idx=[0,2,3,1,2,0,1,3][(j+(dir===side?0:3))&7],tree=grove[idx]
   const u=270+dir*(601+60*S(1.8*j+dir))*r,v=horizon()+426*r*(footY-horizon())/(footY-340)
   const h=([490,565,520,435][idx]+29*C(j*11))*r,w=h*tree.ratio
   row.push({u,v,h,w,tree,opacity:clamp((44-z)/16,0,1)})
  }
 }
 row.sort((a,b)=>a.v-b.v)
 g.save()
 for(const {u,v,h,w,tree,opacity} of row){
  g.save();g.translate(u,v);g.transform(1,0,.44,.28,0,0);g.globalAlpha=.29*opacity
  g.drawImage(tree.shade,-w*tree.rx,-h*tree.ry,w,h);g.restore()
  g.globalAlpha=opacity;dot(u,v,w*.19,'#183c3a66',h*.027)
 }
 for(const {u,v,h,w,tree,opacity} of row){
  g.globalAlpha=opacity;g.drawImage(tree.pic,u-w*tree.rx,v-h*tree.ry,w,h)
 }
 g.restore()
}

function garden(list){
 const H=horizon(),k=(footY-H)/(footY-340),sunY=188+(H-340)*.19
 let grad=g.createLinearGradient(0,0,0,H+10);grad.addColorStop(0,'#2953bf');grad.addColorStop(.7,'#40cefa');grad.addColorStop(1,'#c6fff5');box(0,0,540,H+5,grad)
 dot(390,sunY,69,'#ffffff40');dot(390,sunY,48,'#fff4ba')
 scrollSky()
 const shift=mode==='play'||mode==='pause'?Math.round((270-x)*.16):0
 g.drawImage(ridge.far,0,H-126)
 g.drawImage(ridge.near,-40+shift,H-126)
 box(0,H,540,960-H,'#94df79');g.save();g.translate(0,H);g.scale(1,k);g.translate(0,-340)
 let flow=clock*7
 for(let i=0;i<26;i++){
 let z=26-i-flow%1,p=639/z,q=639/Math.max(.25,z-1)
 for(let j=-9;j<9;j++){
 if((j+1)*Math.min(p,q)*1.24 < -270 || j*Math.min(p,q)*1.24 > 270)continue;
 g.beginPath();g.moveTo(270+j*p*1.24,340+p);g.lineTo(270+(j+1)*p*1.24,340+p);g.lineTo(270+(j+1)*q*1.24,340+q);g.lineTo(270+j*q*1.24,340+q)
 g.fillStyle=(i+j+Math.floor(flow))%2?'#8bd958':'#a5e965';g.fill()
 }}
 castShadows();g.restore()
 trees(flow)
 if(list)groundShadows(list)
 for(let i=0;i<46;i++){
 let n=i-Math.floor(flow*2),z=46-i-(flow*2)%1,r=3/z,u=270+(n%2?1:-1)*(274+150*S(n*7)**2)*r,v=horizon()+426*r*(footY-horizon())/(footY-340)
 const kind=[0,1,2,3,1,2,3,0][n&7],plant=flowers[kind]
 const h=(168+32*S(n*3))*r,w=h*plant.ratio,left=u-w*plant.x
 if(left>540||left+w<0)continue
 dot(u,v,40*r,'#25613966',8*r)
 const sprite=plant.levels[h>128?0:h>64?1:h>32?2:h>16?3:4]
 g.drawImage(sprite,left,v-h*plant.y,w,h)
 }
}
function hex(u,v,r,k){g.beginPath();for(let j=0;j<6;j++)g.lineTo(u+r*C(j*pi/3),v+r*S(j*pi/3));g.closePath();g.fillStyle=k;g.fill()}
function gem(x,y,radius,phase=0){
 g.save();
 g.imageSmoothingEnabled=false;
 drawHoneyGem(g,x,y,radius*2,t,phase);
 g.restore();
}
function race(list){
 if(intro>countdownSeconds){honey();bonusTitle();return}
 let first=list[0]
 if(first){
 g.save();g.strokeStyle='#fffce8ab';g.lineWidth=4;g.setLineDash([5,9]);g.beginPath()
 for(let o of list)g.lineTo(o.a,o.b);g.stroke();g.restore()
 for(let o of list.reverse())o.bee?dropIcon(o):gem(o.a,o.b,34*o.r,(o.id*.173)%1)
 }
 delivery();honey()
 if(first){
 let {u,v}=first
 g.lineWidth=4;g.strokeStyle='#502557';g.beginPath();g.arc(u,v,44,0,2*pi);g.stroke()
 g.strokeStyle='#fffbe0';g.beginPath();g.arc(u,v,41,-pi/2,pi*2*clamp(1-(first.at-t-early)/.9,0,1)-pi/2);g.stroke()
 if(!first.bee && first.at-t<=early)gem(u,v,24,(first.id*.173)%1)
 }
 for(let f of stars){let r=(.41-f.life)*f.b;dot(f.u+r*C(f.a),f.v+r*S(f.a),f.life*14,gold)}
 if(chain.current>0)txt(chain.current+' CHAIN',270,147,24,gold)
 countdown()
 box(0,0,540,94,'#211539ed');gem(37,44,23);txt(got+'/'+total,111,54,27)
 txt(pad(got*500),267,57,37,gold);txt(Math.max(0,course.duration-t).toFixed(1),402,55,31,t>course.duration-5?pink:white)
 box(493,30,6,22,white);box(505,30,6,22,white);box(0,87,540*(1-t/course.duration),7,gold)
 box(0,908,540,52,'#211539ed');txt(grounded?'DASH':'FLY',58,942,21,gold);txt('HP '+stock.HP+'   BOMB '+stock.BOMB,267,941,16);txt('SE',494,942,19)
}

 const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
 const loadSupply = name => load(name).then(image =>
  image.naturalWidth === 768 && image.naturalHeight === 384 ? image : null, () => null);
 const [hFly,hRun,flowerArt,cloudArt,ridgeArt,treeArt,sFly,sRun,bumbleArt,bombHoney,hpHoney]=await Promise.all([
 load("honey-flight.png"),
 load("honey-run.png"),
 load("flowers.png"),
 load("clouds.png"),
 load("ridge.webp"),
 load("trees.png"),
 load("sister-flight.png"),
 load("sister-run.png"),
 load("bumble.webp",true),
 loadSupply("bomb_honey_rotation_64.png"),
 loadSupply("hp_honey_rotation_64.png"),
 ]);
 const supplyArt = { BOMB: bombHoney, HP: hpHoney };
 beeImage=bumbleArt;grove=prepareTrees(treeArt);ridge=makeRidge(ridgeArt);
 banks=makeSky(cloudArt);flowers=prepareFlowers(flowerArt);
 sets=[[hFly,hRun],[sFly,sRun]];choose(characterId);start();
 const clips={cheer:new Audio(asset('cheer.wav')),throw:new Audio(asset('throw.wav'))};
 function volume(){return audio.settings.se.enabled?audio.settings.se.level/10:0;}
 let context;
 function beep(frequency,duration=.09,level=.04,type='triangle'){
   if(!volume()||!context||context.state!=='running')return;
   const oscillator=context.createOscillator(),gain=context.createGain(),now=context.currentTime;
   oscillator.type=type;oscillator.frequency.value=frequency;oscillator.connect(gain);gain.connect(context.destination);
   gain.gain.setValueAtTime(Math.max(.0001,volume()*level),now);
   gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
   oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
   oscillator.start();oscillator.stop(now+duration);
 }
 function clip(name,level){
   if(!volume())return;
   const sound=clips[name];sound.volume=volume()*level;sound.currentTime=0;sound.play().catch(()=>{});
 }
 function silence(){for(const sound of Object.values(clips))sound.pause();}
 function unlock(){
   if(!volume())return;
   try {context??=new AudioContext();context.resume().catch(()=>{});}catch{}
 }
 let lag=0;
 return {
   unlock,
   step(delta,dx,dy){
     if(mode!=='play')return;
     axisX=dx;axisY=dy;lag+=Math.min(.1,Math.max(0,delta));
     while(lag+1e-9>=1/60&&mode==='play'){clock+=1/60;advance(1/60);lag-=1/60;}
   },
   draw(){const visible=intro>0?[]:projectGems();garden(visible);race(visible);},
   drag(dx,dy){if(intro||mode!=='play')return;x=clamp(x+dx,53,487);y=clamp(y+dy,194,floorY);trail.push([x,y]);},
   pause(){if(mode==='play'){mode='pause';lag=0;silence();trail=[[x,y]];context?.suspend().catch(()=>{});}},
   resume(){if(mode==='pause'){mode='play';unlock();}},
   dispose(){silence();for(const sound of Object.values(clips)){sound.removeAttribute('src');sound.load();}context?.close().catch(()=>{});},
 };
}
