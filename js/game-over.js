const defeatJingleStart = .8;
const defeatFinalChord = 9.060; // Attack in game_over.mp3, measured from the start of the track.
const DEFEAT_TIMING = Object.freeze({
  fade: 7, sound: defeatJingleStart, impact: defeatJingleStart + defeatFinalChord,
  ready: defeatJingleStart + defeatFinalChord + .5
});
async function createGameOverScene(canvas, onAsset) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const [bg, queen, hornets, logo] = await Promise.all(['bg', 'queen', 'hornets', 'logo'].map(name =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('gameover_' + name + '.avif'));
      image.src = './assets/images/avif/gameover_' + name + '.avif';
    }).finally(onAsset)
  ));
  const tau = 2 * Math.PI;
  const clamp = x => Math.min(1, Math.max(0, x));
  const ease = x => 1 - (1 - clamp(x)) ** 3;
  function surface(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').imageSmoothingEnabled = false;
    return c;
  }
  // Hold the ink and shading of the body still. The six drawings vary slightly
  // even where nothing moves; swapping the entire cel makes those details crawl.
  const poses = Array.from({length: 6}, (_, i) => {
    const c = surface(512, 512), p = c.getContext('2d');
    p.drawImage(queen, 0, 0, 512, 512, 0, 0, 512, 512);
    const moving = new Path2D();
    moving.rect(145, 0, 264, 53); // antenna tips and crown
    moving.rect(334, 40, 89, 67);
    for (const outline of [
      [[0,130],[97,130],[101,222],[125,228],[146,268],[152,292],[112,325],[105,374],[0,374]],
      [[402,122],[512,122],[512,375],[395,375],[389,302],[390,254],[395,235]]
    ]) {
      moving.moveTo(...outline[0]);
      for (const point of outline.slice(1)) moving.lineTo(...point);
      moving.closePath();
    }
    if (i === 2) moving.ellipse(283,118,35,22,.35,0,2*Math.PI);
    p.save(); p.clip(moving); p.clearRect(0,0,512,512);
    p.drawImage(queen, i%3*512, Math.floor(i/3)*512,512,512,0,0,512,512);
    p.restore();
    return c;
  });

  // Precompute a small elastic patch from the fixed torso. Both the sides
  // and its top/bottom stay pinned, so the necklace and waist keep their shape.
  const chest = { x:209, y:194, w:124, h:75 };
  const chestFrames = Array.from({length: 11}, (_, i) => {
    const {x,y,w,h}=chest, c=surface(w,h), p=c.getContext('2d');
    p.imageSmoothingEnabled=true;
    const middle=40;
    for(let col=0; col<w; col+=2) {
      const weight=Math.sin(Math.PI*(col+1)/w)**2;
      const seam=middle+(i-5)*weight;
      p.drawImage(poses[0],x+col,y,2,middle,col,0,2,seam);
      p.drawImage(poses[0],x+col,y+middle,2,h-middle,col,seam,2,h-seam);
    }
    return c;
  });
  // Masks are in a 600px-wide reference space on the supplied three-hornet sheet.
  const guards = [
    {box:[30,12,239,177], wing:[[30,12],[169,12],[169,89],[161,94],[29,78]], pivot:[164,89], x:81,y:289,size:100, ax:8,ay:12,px:2.1,py:1.3,phase:0},
    {box:[345,7,224,177], wing:[[429,91],[470,7],[569,7],[569,70],[439,98]], pivot:[436,91], x:466,y:341,size:100, ax:10,ay:10,px:2.5,py:1.6,phase:.08},
    {box:[143,173,277,195], wing:[[143,194],[252,191],[293,245],[282,258],[144,234]], pivot:[287,252], x:82,y:780,size:140, ax:5,ay:7,px:2.8,py:1.9,phase:.16},
  ];
  for (const g of guards) {
    const [x,y,w,h] = g.box, scale = hornets.width / 600;
    const body = surface(w,h), wing = surface(w,h);
    for (const [layer, operation] of [[body,'destination-out'],[wing,'destination-in']]) {
      const p = layer.getContext('2d');
      p.drawImage(hornets,x*scale,y*scale,w*scale,h*scale,0,0,w,h);
      p.globalCompositeOperation = operation;
      p.beginPath();
      g.wing.forEach(([wx,wy],i) => i ? p.lineTo(wx-x,wy-y) : p.moveTo(wx-x,wy-y));
      p.closePath(); p.fill();
      p.globalCompositeOperation = 'source-over';
    }
    // The upper-right corner of A and the bottom-left guard share a few scanlines.
    if (g === guards[0]) body.getContext('2d').clearRect(225,160,14,17);
    const [ox,oy]=[g.pivot[0]-x,g.pivot[1]-y];
    g.frames = Array.from({length:8},(_,i)=>{
      const c=surface(g.size,g.size), p=c.getContext('2d'), k=g.size/(Math.max(w,h)+28);
      p.translate(g.size/2,g.size/2); p.scale(k,k); p.translate(-w/2,-h/2);
      p.save(); p.translate(ox,oy);
      p.rotate(Math.sin(i*tau/8)*.10*(g===guards[1]?-1:1));
      p.scale(1,.82+.16*Math.cos(i*tau/8)); p.drawImage(wing,-ox,-oy); p.restore();
      p.drawImage(body,0,0);
      return c;
    });
  }
  let blinkAt;
  const open = [0,1,3,4,5];
  function draw(t) {
    ctx.clearRect(0,0,540,960);
    ctx.fillStyle='#000'; ctx.globalAlpha=clamp(t/.8); ctx.fillRect(0,0,540,960);
    ctx.globalAlpha=1;
    if (t<.8) return;
    const age=t-.8;
    if(t<DEFEAT_TIMING.impact) {
      ctx.drawImage(bg,0,0,540,960);
      const guard = g => {
        const phase=g.phase*tau/.24;
        const x=Math.round(g.x+g.ax*Math.sin(tau*age/g.px+phase)-g.size/2);
        const y=Math.round(g.y+g.ay*Math.sin(tau*age/g.py+phase)-g.size/2);
        ctx.drawImage(g.frames[Math.floor((age+g.phase)/.011)%8],x,y);
      };
      guard(guards[0]); guard(guards[1]);
      if(age>=blinkAt+.1) blinkAt=age+2+Math.random()*2;
      const frame=age>=blinkAt ? 2 : open[Math.floor(age/.11)%open.length];
      const phase=age*tau/2.4;
      const bodyY=8*Math.sin(phase);
      // Relative displacement: the chest follows the same float about 0.19s later.
      const lag=8*Math.sin(phase-.50)-bodyY;
      const bounce=Math.round(lag+.95*Math.sin(2*phase-.9));
      ctx.save();
      ctx.translate(-1,Math.round(231+bodyY));
      ctx.scale(542/512,542/512);
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(poses[frame],0,0);
      ctx.drawImage(chestFrames[bounce+5],chest.x,chest.y);
      ctx.restore();
      guard(guards[2]);
      ctx.globalAlpha=Math.max(1-clamp(age/.8),clamp((t-DEFEAT_TIMING.fade)/(DEFEAT_TIMING.impact-DEFEAT_TIMING.fade)));
      ctx.fillRect(0,0,540,960); ctx.globalAlpha=1;
    }
    if(t>=1.6) {
      const h=Math.round(494*logo.height/logo.width);
      const dropStart=DEFEAT_TIMING.impact-.18;
      const drift=clamp((t-DEFEAT_TIMING.fade)/(dropStart-DEFEAT_TIMING.fade));
      const drop=clamp((t-dropStart)/(DEFEAT_TIMING.impact-dropStart));
      const centerTop=(960-h)/2;
      const y=-h+(h+22)*ease((t-1.6)/1.2)+95*drift**2+(centerTop-117)*drop**2;
      ctx.drawImage(logo,23,Math.round(y),494,h);
    }
  }
  return { reset(){blinkAt=2+Math.random()*2;}, draw };
}
