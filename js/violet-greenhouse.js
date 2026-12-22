// HBG_SkyDash_2nd_05: keep course, collisions, greenhouse and night rendering together.
// The host supplies time and input. No standalone RAF, storage, or DOM listeners.
async function createVioletGreenhouse(c, characterId, audio, fileImages, onResult, sky) {
  'use strict';
  const shared = './assets/bonus/sky-dash/';
  const violet = './assets/bonus/violet/';
  const pilot = ['honey','sister'][characterId];
  const g=c.getContext('2d'),pi=Math.PI,S=Math.sin,C=Math.cos,R=Math.random,D=Math.hypot,ink='#29143f',gold='#ffdc44',white='#fff',pink='#ff3877'

  async function load(src, keyWhite=false) {
    const image = new Image();
    await new Promise((resolve,reject) => {
      image.onload = resolve;
      image.onerror = () => reject(Error('Cannot load '+src.slice(0,90)));
      image.src = src;
    });
    await image.decode?.();
    if (!keyWhite) return image;

    // Preserve the 0.5 bumble sprite's connected white background removal.
    const layer = document.createElement('canvas');
    const w = layer.width = image.width, h = layer.height = image.height;
    const brush = layer.getContext('2d');
    brush.drawImage(image,0,0);
    const pixels = brush.getImageData(0,0,w,h), d = pixels.data, stack = [0];
    while (stack.length) {
      const j = stack.pop();
      if (!d[j+3] || Math.min(d[j],d[j+1],d[j+2])<=215) continue;
      d[j+3]=0;
      stack.push(j+4,j-4,j+w*4,j-w*4);
    }
    brush.putImageData(pixels,0,0);
    return layer;
  }

  const [back,runner,beeImage,mountain,fortress,foliage,hpHoney,bombHoney] = await Promise.all([
    load(shared+pilot+'-flight.png'),load(shared+pilot+'-run.png'),
    load(fileImages?.['bumble.webp'] ?? shared+'bumble.webp',true),
    load(fileImages?.['ridge.webp'] ?? shared+'ridge.webp'),
    load(violet+'fortress.png'),
    Promise.all(Array.from({length:8},(_,i)=>load(violet+'plant-'+i+'.avif'))),
    load(shared+'hp_honey_rotation_64.png'),
    load(shared+'bomb_honey_rotation_64.png'),
    document.fonts?.load('24px "THS VRAM"')
  ]);
  const supplyArt = {HP:hpHoney, BOMB:bombHoney};
  const ridge=makeRidge(mountain);
  let luna;
  prepareNight();
  const silhouettes=buildMasks();
  let stock, mute=false, approachScale=1;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const clips={cheer:new Audio(shared+'cheer.wav'),throw:new Audio(shared+'throw.wav')};

  function volume(){return !mute && audio.settings.se.enabled ? audio.settings.se.level/10 : 0}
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
  const defaultCam={on:true,ground:615,sky:345,lag:.24,zoom:92}
  let cam={...defaultCam},liftCam=0

  function follow(dt){
    let target=clamp((floorY-y)/(floorY-194),0,1)
    liftCam+= (target-liftCam)*(dt&&cam.lag?1-Math.exp(-dt/cam.lag):1)
  }

  function swell(p){
    if(mode!=='play'&&mode!=='pause')return 0
    const q=clamp(p,0,1),u=(t-13.95-.52*q)/4
    if(u<=0||u>=1)return 0
    const edge=clamp(Math.min(u,1-u)*4,0,1)
    return -169*S(2*pi*u)*edge*edge*(3-2*edge)*(1-q)*(1-.3*q)
  }

  function horizon(){if(mode==='end')return exitH;
    return cam.on&&['play','pause'].includes(mode)?Math.round(cam.ground+(cam.sky-cam.ground)*liftCam):480
  }

  function scaleBee(){return cam.on?1-(1-cam.zoom/100)*clamp((floorY-y)/618,0,1):1}

  function dropIcon(o){
    sky.drawSkySupply(g,supplyArt[o.item],o,t,reducedMotion);
  }

  function delivery(){
    for(let o of items)if(o.bee){
      const d=(t-o.at+.95)*o.speed/.92
      if(Math.abs(d)>1)continue
      const p=1/(1+.76*2.9),u=center(p)+(o.u-270)*p,v=horizon()+(o.v-horizon())*p+swell(p)
      const edge=o.dir*(d<0?-1:1)>0?605:-65
      const bx=u+(edge-u)*Math.abs(d),by=v-55+10*S(d*9)-100*clamp(1-Math.abs(v-55-o.v)/165,0,1)
      g.save();g.translate(bx,by);g.rotate(.10*o.dir*C(d*8));g.scale(-o.dir,1);g.drawImage(beeImage,-54,-54,108,108);g.restore()
      if(d<0)txt(o.item,bx,by-56,19,gold)
    }
  }


  function projectGems(){
    const list=items.filter(o=>!o.done&&o.at-t<(o.bee?.95:2.55))
    for(const o of list){
      const p=1/(1+Math.max(0,o.at-t-early)*(o.bee?2.9:1.42))
      o.a=center(p)+(o.u-270)*p;o.b=horizon()+(o.v-horizon())*p+swell(p);o.r=p
    }
    return list
  }

  function groundShadows(list){
    g.save()
    for(const o of list){
      const altitude=clamp((floorY-o.v)/618,0,1)
      const depth=horizon()+(footY-horizon())*o.r+swell(o.r)
      g.globalAlpha=(.43-.16*altitude)*Math.min(1,o.r*2.6)
      local(o.a,depth,34*o.r,0,()=>{
        g.scale(.69+.31*Math.abs(C(t*5+o.id)),.36)
        hex(0,0,1.08,'#1d0a39')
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
      g.globalAlpha=1
      stamp(g,poseIndex())
    })
  }
  let tilt=0,old=480
  let mode='play',x=270,y=812,t=0,clock=0,items=[],got=0,chain,tally,stars=[];
  const titleSeconds=2.8, countdownSeconds=4, introDuration=titleSeconds+countdownSeconds;
  let intro=introDuration,phase=-1,axisX=0,axisY=0,ended=-1,exitH=480,reported=false;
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
  const words=['READY?','3','2','1']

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


  function start(){silence();intro=introDuration;phase=-1;liftCam=0;stock={HP:0,BOMB:0};trail=[[270,floorY]];
    mode='play';t=got=tilt=stride=0;grounded=false;dust=[];stars=[];x=old=270;y=floorY;approach(0)
    items=Array.from({length:60},(_,i)=>{
      let a=(i%10)/9,k=i/10|0
      let [u,v]=[
      [270+155*S(pi*a),floorY],
      [270+150*S(2*pi*a),floorY-396*S(pi*a/2)],
      [270-170*S(2*pi*a),416-174*S(pi*a)],
      [270+156*S(pi*a),416+396*a],
      [270-168*S(2*pi*a),floorY-172*S(pi*a)],
      [270-160*S(2*pi*a),floorY-525*S(pi*a)]
      ][k]
      return {u,v,at:[1,6.2,10.3,16.2,20.3,26][k]+a*3.45,id:i}
    })
    ;[5.3,15.3,25.3].forEach((at,i)=>items.push({at,id:60+i,u:270,v:i===1?416:812,dir:i===1?-1:1,item:i===1?'BOMB':'HP',speed:1,bee:true}))
    items.sort((a,b)=>a.at-b.at)
    chain=sky.createChainCounter(items);
  }

  function end(){
    chain.settle(true);
    tally={...sky.skyDashScore(got,chain.longest),supplies:{...stock}};
    mode='end';ended=clock;exitH=cam.ground+(cam.sky-cam.ground)*liftCam;
  }

  function report(){
    reported=true;
    if(got===60)clip('cheer',.82);
    tally.supplyBonus=onResult(tally) ?? 0;
  }

  function update(dt){if(dt<=0)return;
    t+=dt
    for(const o of items)if(o.bee&&!o.thrown&&t>=o.at-.95){o.thrown=true;clip("throw",.68)}

    x=clamp(x+dt*535*clamp(axisX,-1,1),53,487)
    y=clamp(y+dt*575*clamp(axisY,-1,1),194,floorY)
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
          if(!mute) audio.play(['gem-pickup']);
        }
        for(let i=0;i<12;i++)stars.push({u:o.u,v:o.v,a:i*pi/6,b:95+R()*140,life:.41})
      }else if(d< -late) o.done=true;
    }
    chain.settle();
    trail=[[x,y]]
    stars=stars.filter(f=>(f.life-=dt)>0)
    if(t>=30-1e-7){t=30;end()}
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

  const speedFactor=1.6
  // One right-left chicane. Keep the two turns linked with a short diagonal.

  function crank(time){
    const ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v)}
    return ease((time-10.6)/.68)-2*ease((time-11.74)/.88)+ease((time-13.08)/.72)
  }

  function bend(){

    if(mode==='end')return 0
    let k=0
    for(let [a,b,d] of [[3,8,1],[15,19,1],[19,22.5,-.86],[22.5,26,.86]])if(t>a&&t<b)k=d*S(pi*(t-a)/(b-a))**2
    return k+crank(t)*1.68
  }

  function center(p){
    const far=Math.max(0,1-p)
    const sharp=mode==='play'||mode==='pause'?crank(t):0
    const knee=clamp((far-.09)/.79,0,1)
    return 270+153*(bend()-sharp*1.68)*far*far+194*sharp*knee*knee*(3-2*knee)
  }

  function poly(color,...v){
    g.fillStyle=color;g.beginPath();g.moveTo(v[0],v[1])
    for(let i=2;i<v.length;i+=2)g.lineTo(v[i],v[i+1])
    g.closePath();g.fill()
  }

  function wire(color,width,...v){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(v[0],v[1])
    for(let i=2;i<v.length;i+=2)g.lineTo(v[i],v[i+1])
    g.stroke()
  }
  const bells=[[[35,74],[63,49],[118,80],[141,43],[169,85]],[[50,53],[88,102],[121,70],[144,102],[49,116],[112,128],[133,48],[88,148]]]

  function greenery(id,x,y,size,j,d){
    g.save();g.translate(x,y);g.scale(size/192,size/192)
    g.drawImage(foliage[id],0,0,192,192)
    if(id===2||id===6){
      const pulse=.5+.5*S(clock*4.1+j*.42+d*.85+id)
      g.globalCompositeOperation='lighter'
      g.globalAlpha=.16+.73*pulse
      for(const [u,v] of bells[id===2?0:1]){
        let r=18+14*pulse,light=g.createRadialGradient(u,v,0,u,v,r)
        light.addColorStop(0,'#acffff');light.addColorStop(.34,'#18caffab');light.addColorStop(1,'#105aff00')
        box(u-r,v-r,2*r,2*r,light)
      }
    }
    g.restore()
  }

  function gate(o,j){
    const {p,x,y}=o
    if(p<.12||p>1.85)return
    g.save();g.translate(x,y);g.scale(p,p)
    g.lineJoin='bevel'
    for(let d of [-1,1]){
      g.save();g.scale(d,1)
      const frame=[345,815,345,137,250,36,150,6,0,6]
      wire('#120e29',34,...frame);wire('#5e405c',25,...frame);wire('#282046',14,...frame)
      wire('#c08282',3,330,815,330,143,242,48,146,20,0,20)
      wire('#151333',10,339,274,321,180,191,40,100,14)
      box(319,136,52,30,'#110e28');box(322,139,46,5,'#e2a36f')
      box(316,713,59,104,'#15122e');box(313,703,67,12,'#80516d')
      for(let h of [188,642]){box(322,h,38,59,'#15102c');box(327,h+5,28,49,'#336697');box(332,h+9,18,41,'#80ffe8')}
      if(p>.16){
        g.imageSmoothingEnabled=false
        const pot=(j+(d>0?2:0))&3
        greenery(4+((pot+1)&3),160,20,156,j,d)
        box(205,688,151,14,'#160e2d');box(205,688,151,4,'#d99082')
        greenery(pot,189,531,166,j,d)

      }
      g.restore()
    }
    box(-55,-4,110,25,'#2a163a');box(-46,5,92,8,'#f7af95')
    g.restore()
  }

  const roadPosition = () => clock * 6 * speedFactor;
  function garden(list){
    const H=horizon(),turn=bend(),road=roadPosition(),phase=road%1
    g.save();g.translate(270,H);g.rotate(-.045*turn);g.translate(-270,-H)
    box(-60,-60,660,1100,'#211336')
    const section=z=>{const p=3.6/z;return {p,x:center(p),y:H+(72-H)*p+swell(p),b:H+(888-H)*p+swell(p)}}
    const roof=['#8462bc','#56479f'],floor=['#7347ae','#492878']
    for(let i=29;i>=2;i--){
      const j=Math.floor(road)+i,A=section(i+1-phase),B=section(i-phase)
      const {x:X,y:Y,b:V,p:P}=A,{x:X2,y:Y2,b:V2,p:Q}=B
      for(let d of [-1,1]){
        let l=X+d*345*P,r=X2+d*345*Q
        poly(j%2?'#322452':'#29234a',l,Y,r,Y2,r,V2,l,V)
        for(let k=0;k<4;k++){
          let h=Y+k*204*P,h2=Y2+k*204*Q
          poly(k===3?'#18152d':(j+k)%2?'#484288':'#414578',l,h,r,h2,r,h2+204*Q,l,h+204*P)
          wire('#21172e',Math.max(1,Q*10),l,h,r,h2)
          if(P>.17&&k<3){
            const pt=(a,b)=>[l+(r-l)*a,h+(h2-h)*a+204*(P+(Q-P)*a)*b]
            if((j+2*k+d+10)%5===0){
              poly('#191638',...pt(.02,.03),...pt(.94,.03),...pt(.76,.48),...pt(.82,.74),...pt(.53,.62),...pt(.28,.96),...pt(.35,.48))
              wire('#a8cef7',1.4*Q,...pt(.94,.03),...pt(.76,.48),...pt(.82,.74),...pt(.53,.62),...pt(.28,.96))
              wire('#96a1de',Q,...pt(.53,.62),...pt(.62,.84),...pt(.54,1))
            }else if(k===1){
              poly('#a7cfff30',...pt(.1,0),...pt(.4,0),...pt(.94,1),...pt(.73,1))
            }
          }
          if(k===2||k===3)wire('#a86b81',Q*3,l,h+5*P,r,h2+5*Q)
        }
        if(j%3===1)wire('#19142e',Q*8,l,Y,r,V2)
        wire('#181431',Math.max(1,P*9),l,Y,l,V)
      }
      for(let k=-4;k<4;k++){
        let l=X+k*86.25*P,r=X2+k*86.25*Q,w=86.25*P,m=86.25*Q
        if(Math.max(l+w,r+m)<-40||Math.min(l,r)>580)continue
        let parity=(k+j)&1
        poly(floor[parity],l,V,r,V2,r+m,V2,l+w,V)
        poly(roof[parity],l,Y,r,Y2,r+m,Y2,l+w,Y)
        wire('#382963',Math.max(.7,3*P),l,Y,r,Y2)
        if((k*11+j*13)%17===1){
          poly('#201754',l,Y,l+w,Y,r+.8*m,Y2,r+.23*m,Y2,l+.37*w,Y+(Y2-Y)*.31)
          dot(l+.6*w,Y+(Y2-Y)*.16,2*P,'#e1faff')
        }else if(parity===0)poly('#c4bcff47',l+.1*w,Y,l+.31*w,Y,r+.72*m,Y2,r+.58*m,Y2)
      }
      wire('#251d4a',Math.max(1,4*P),X-345*P,Y,X+345*P,Y)
      if(j%3===0)gate(A,j)
    }
    let fog=g.createRadialGradient(center(0),H+swell(.12),20,center(0),H+swell(.12),246)
    fog.addColorStop(0,'#e7caff');fog.addColorStop(.24,'#b284efce');fog.addColorStop(.57,'#8858d04d');fog.addColorStop(1,'#6538a000')
    box(-60,-60,660,1100,fog)
    for(let i=0;i<44;i++){
      let p=1/(.7+((i*7.31-clock*.95*speedFactor)%7+7)%7)
      let a=center(p)+S(i*91)*340*p,b=H+swell(p)+(420*C(i*14)-50)*p
      dot(a,b,Math.max(.65,p*2.8),i%2?'#82fff7a8':'#ffc1f5ac')
    }
    g.restore()
    if(list)groundShadows(list)
  }

  function hex(u,v,r,k){g.beginPath();for(let j=0;j<6;j++)g.lineTo(u+r*C(j*pi/3),v+r*S(j*pi/3));g.closePath();g.fillStyle=k;g.fill()}

  function gem(u,v,r,phase=0){
    g.save();
    g.imageSmoothingEnabled=false;
    sky.drawHoneyGem(g,u,v,2*r,t,phase);
    g.restore();
  }

  function race(list){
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
    box(0,0,540,94,'#211539ed');gem(37,44,23);txt(got+'/60',111,54,27)
    txt(pad(got*500),267,57,37,gold);txt(Math.max(0,30-t).toFixed(1),402,55,31,t>25?pink:white)
    box(493,30,6,22,white);box(505,30,6,22,white);box(0,87,540*(1-t/30),7,gold)
    box(0,908,540,52,'#211539ed');txt(grounded?'DASH':'FLY',58,942,21,gold);txt('HP '+stock.HP+'   BOMB '+stock.BOMB,267,941,16);txt(!volume()?'OFF':'SE',494,942,19)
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

  function prepareNight(){
    for(let layer of [ridge.far,ridge.near]){
      let b=layer.getContext('2d');b.globalCompositeOperation='source-atop'
      b.fillStyle=layer===ridge.far?'#271757ab':'#0b153ed4';b.fillRect(0,0,620,127)
    }
    luna=document.createElement('canvas');luna.width=luna.height=130
    let b=luna.getContext('2d')
    for(let j=-65;j<65;j++)for(let i=-65;i<65;i++){
      let r=D(i,j);if(r>65)continue
      let m=S(i*.16+S(j*.26))+C(j*.21+i*.08)+S(i*.34+j*.19)*.43
      b.fillStyle=r>63?'#fffffa':m>1.3&&r<60?'#d9d3ee':r>56||m>.85?'#f4e6e1':'#fff8d4'
      b.fillRect(i+65,j+65,1,1)
    }
  }

  function easeOutSky(a){a=clamp(a,0,1);return a*a*(3-2*a)}

  function bloom(u,v,r,col){
    let f=g.createRadialGradient(u,v,0,u,v,r);f.addColorStop(0,col);f.addColorStop(1,'#ffefff00');box(u-r,v-r,2*r,2*r,f)
  }

  // Time is relative to the player's confirmation, not the end of the race.
  // The same path is sampled backwards for the trail, even at low frame rates.
  const sister = characterId===1;
  const turns = sister
    ? [[.5,0],[1.28,82],[2.43,-62],[3.29,33],[3.94,-12],[4.36,0]]
    : [[.5,0],[1.5,-108],[2.8,82],[3.85,-28],[4.36,0]];
  const trailColor = sister ? '#FF69B4' : '#FFD447';
  const highlight = sister ? '#FFD1EA' : '#FFF2A6';
  function castlePose(a, seconds) {
    const zoom = reducedMotion.matches ? 0 : easeOutSky((seconds-.5)/3.8);
    const width = (145+63*(1-Math.exp(-a*.55))) * (1+.18*zoom);
    const center = 313+5*S(a*1.8);
    return {width,center,gate: center+.045*width};
  }

  function flightPose(a, seconds) {
    let offset=0, bank=0;
    if (!reducedMotion.matches) {
      for (let i=1;i<turns.length;i++) {
        const [from,left]=turns[i-1], [to,right]=turns[i];
        if (seconds<from || seconds>to) continue;
        const p=(seconds-from)/(to-from);
        offset=left+(right-left)*easeOutSky(p);
        bank=(sister ? .00245 : .0019)*(right-left)*6*p*(1-p)/(to-from);
        break;
      }
    }
    const p=clamp((seconds-.5)/3.86,0,1);
    const progress=easeOutSky(sister ? p+.05*S(2*pi*p) : p);
    const hover=467+5*S(a*5);
    const gate=castlePose(a,seconds).gate;
    const scale=.15*(1-.61*progress)*(1-easeOutSky((seconds-4)/.43));
    return {u:270+offset,v:hover+(gate-hover)*progress,scale,bank};
  }

  function flyToGate(a, seconds, gate) {
    const glow=easeOutSky((seconds-3.35)/.87)*(1-easeOutSky((seconds-4.37)/.13));
    if (glow>0) {
      g.save();
      g.globalCompositeOperation='lighter';
      g.globalAlpha=glow*.84;
      bloom(270,gate,42,'#ffae22');
      bloom(270,gate,19,'#fff6b7');
      g.restore();
    }
    if (seconds>=4.5) return;
    // No particles are retained between frames or sessions.
    if (!reducedMotion.matches) {
      g.save();
      const last=Math.floor(seconds*32);
      for(let i=last;i>=last-20;i--) {
        const born=i/32, age=seconds-born;
        if (born<.51 || born>4.23 || age>.6) continue;
        const pose=flightPose(a-age,born);
        const size=pose.scale/.15;
        const u=pose.u+(6+age*16)*size*S(i*34.7);
        const v=pose.v+(18+age*23+5*C(i*14.8))*size;
        const spark=(1-age/.6)*(.58+.42*S(i*7+age*16));
        const r=1+2.2*size*spark;
        g.globalAlpha=(1-age/.6)*(1-easeOutSky((seconds-4.22)/.25));
        dot(u,v,r+1,sister?'#b92378aa':'#ed8128aa');
        dot(u,v,r,trailColor);
        if(i%4===0) {
          box(u-.7,v-r*2,1.4,r*4,highlight);
          box(u-r*1.6,v-.7,r*3.2,1.4,highlight);
        }
      }
      g.restore();
    }
    const {u,v,scale,bank}=flightPose(a,seconds);
    if (scale>0) local(u,v,scale,Math.abs(bank)<.025 ? 0 : bank,()=>{
      // Reuse the precomputed wing silhouette at the gate, avoiding a live blur.
      const frame=6+Math.floor(clock*25)%8;
      if (seconds>2) {
        g.save();
        g.imageSmoothingEnabled=false;
        g.globalAlpha=.7*easeOutSky((seconds-2)/.3);
        g.drawImage(silhouettes[frame],-272,-263,544,544);
        g.restore();
      }
      stamp(g,frame);
    });
  }

  function night(a, departure=0){
    g.save()
    let sky=g.createLinearGradient(0,0,0,625)
    ;['#080927','#211855','#543984','#da89ad'].forEach((c,i)=>sky.addColorStop(i/3,c))
    box(0,0,540,960,sky)
    for(let i=1;i<210;i++){
      let u=i*173%539,v=i*i*71%571
      g.globalAlpha=.52+.44*S(i*31+a*(1+i%4));box(u,v,2,2,white)
      if(i%11===0){box(u-3,v,8,2,white);box(u,v-3,2,8,white)}
    }
    g.globalAlpha=1
    bloom(270,270,260+9*S(a*2),'#ffebcdda')
    g.imageSmoothingEnabled=false;g.drawImage(luna,140,140,260,260)
    for(let i=0;i<6;i++){
      let u=(i*315+9*a)%920-180,v=228+i*51
      for(let j=0;j<8;j++)dot(u+j*21,v+5*S(j+i),66,'#beaaff19',4+7*(1+S(j*2+i)))
    }
    const {width:w,center:v,gate}=castlePose(a,departure)
    g.imageSmoothingEnabled=true;g.drawImage(fortress,270-w/2,v-w/2,w,w)
    let k=Math.exp(-((a-2.24)**2)*39),h=v-.43*w
    if(k>.01){bloom(270,h,61*k,'#fdcbff');dot(270,h,3*k,white,38*k);dot(270,h,28*k,white,3*k)}
    g.drawImage(ridge.far,0,495);g.drawImage(ridge.near,-40+28*S(.6*a),495)
    box(0,621,540,339,'#191537')
    for(let i=0;i<36;i++){
      let p=3/(i+2-(a*7)%1),q=3/(i+3-(a*7)%1)
      // The far edge is narrower, so it bounds all visible tiles in this row.
      const edge=Math.min(26,Math.ceil(271/(142*q)));
      for(let j=-edge;j<edge;j++)if((j+i+Math.floor(a*7))&1)poly('#322454',270+j*142*p,621+340*p,270+(j+1)*142*p,621+340*p,270+(j+1)*142*q,621+340*q,270+j*142*q,621+340*q)
    }
    let mist=g.createLinearGradient(0,621,0,793);mist.addColorStop(0,'#585285');mist.addColorStop(1,'#37255800');box(0,621,540,172,mist)
    if (departure>0) flyToGate(a,departure,gate);
    else {
      const f=easeOutSky((a-.3)/2.6);
      local(270,686-219*f+5*S(a*5),.31-.16*f,0,()=>stamp(g,6+Math.floor(clock*25)%8));
    }
    g.restore()
    box(0,0,540,960,'rgba(255,255,255,'+(1-easeOutSky(a-.3))+')')
  }

  // Match Sky Dash 1st: the scenery moves during the approach, the course timer waits for GO.

  function approach(dt){
    const age=introDuration-intro, p=clamp((age-.45)/1.7,0,1);
    const flight=reducedMotion.matches?0:1-p*p*(3-2*p);
    approachScale=1+1.28*flight;
    y=floorY-185*flight;
    liftCam=flight;
    groundStep(dt);
  }

  function titleCard(){
    const age=introDuration-intro;
    g.save();
    g.globalAlpha=clamp((titleSeconds-age)/.48,0,1);
    if(!reducedMotion.matches)g.translate(0,-45*(1-g.globalAlpha)**2);
    txt('HONEY ★ BEE ★ GIRL',270,69,24);
    txt('BONUS STAGE  2ND',270,121,28,gold);
    for(const [word,base,size,color] of [['HONEY',208,72,gold],['SKY DASH!',282,64,white]]){
      txt(word,270,base+6,size,'#803b62');txt(word,270,base,size,color);
    }
    txt('VIOLET GREENHOUSE',270,340,24,'#89fff1');
    box(0,908,540,52,'#211539ed');txt('30 SEC / 60 GEMS / 500 PTS',270,943,22);
    g.restore();
  }

  function draw(departure=0, demoFinal=false, departureEnd=5.5){
    if(mode==='play'){
      const visible=intro>0?[]:projectGems();
      garden(visible);
      if(t>27){let r=easeOutSky((t-27)/3);bloom(270,horizon(),315*r+1,white);dot(270,horizon(),72*r,white)}
      if(intro>countdownSeconds){honey();titleCard()}else race(visible);
      return;
    }
    const a=clock-ended;
    if(a<.3){garden(null);honey();bloom(270,exitH,315+a*2000,white);dot(270,exitH,72+800*easeOutSky(a/.3),white)}
    else night(a,departure);
    if(!reported)return;
    if(departure>=.5){
      if (demoFinal && departure > 4.5) {
        g.save();
        g.globalAlpha = easeOutSky((departure - 4.5) / .35);
        g.textBaseline = 'middle';
        txt('To be continued...', 270, 480, 27, gold);
        g.restore();
      }
      const fadeAt = departureEnd - .5;
      if (departure > fadeAt) box(0,0,540,960,'rgba(0,0,0,'+easeOutSky((departure-fadeAt)/.5)+')');
      return;
    }
    g.save();
    g.globalAlpha=1-easeOutSky(departure/.5);
    const pts=n=>n.toLocaleString('en-US');
    box(0,518,540,222,'#161135da');
    txt(got===60?'PERFECT!':'TIME UP!',270,104,64,gold);
    txt(got+'/60 GEMS   +'+pts(tally.gemScore)+' PTS',270,548,22);
    txt('HP ×'+stock.HP+'    BOMB ×'+stock.BOMB,270,578,22);
    if(tally.supplyBonus) txt('SUPPLY BONUS +'+pts(tally.supplyBonus)+' PTS',270,608,22);
    txt('MAX CHAIN BONUS',270,650,24,gold);
    txt(tally.maxChain+' × 5,000 = '+pts(tally.chainBonus)+' PTS',270,681,22);
    txt('BONUS STAGE +'+pts(tally.score+tally.supplyBonus)+' PTS',270,723,22,white);
    g.restore();
  }
  // Warm up the gradient and castle rendering on the still hidden game canvas.
  if (typeof createImageBitmap==='function') {
    garden([]);
    bloom(270,615,210,white);
    night(2.24);
    night(6.2,3.88);
    // Exercise the rotated and scaled sprites at both bends, including the tiny
    // final frames and the additive gate light, while this canvas is hidden.
    for (let i=0;i<=48;i++) {
      const d=2+i*.05;
      clock=d;
      flyToGate(4+d,d,castlePose(4+d,d).gate);
    }
    clock=0;
    night(6.2,turns[turns.length-2][0]);
    gem(37,44,23);
    for(const item of ['HP','BOMB']) dropIcon({a:270,b:400,r:1,item});
    approach(0);
    draw();
    // A snapshot alone can be deferred until the first visible frame.
    // Read back one pixel only on HTTP, where the canvas is origin-clean.
    if (!fileImages) { try { g.getImageData(0,0,1,1); } catch { /* No readback on restricted canvases. */ } }
    else try { (await createImageBitmap(c)).close(); } catch { /* Optional GPU warmup. */ }
  }
  start();
  return {
    draw, unlock, silence,
    get playing(){return mode==='play'},
    get canDrag(){return !intro&&mode==='play'},
    toggleMute(){mute=!mute;if(mute)silence();else unlock()},
    drag(dx,dy){
      if(intro||mode!=='play')return;
      x=clamp(x+dx,53,487);y=clamp(y+dy,194,floorY);trail.push([x,y]);
    },
    step(delta,dx,dy){
      const dt=Math.min(.1,Math.max(0,delta));
      if(!dt)return;
      axisX=dx;axisY=dy;
      clock+=dt;
      if(mode==='play')advance(dt);
      if(mode==='end'&&!reported&&clock-ended>=3.15-1e-7)report();
    },
    dispose(){
      silence();
      for(const sound of Object.values(clips)){sound.removeAttribute('src');sound.load()}
      context?.close().catch(()=>{});
    }
  };
}
