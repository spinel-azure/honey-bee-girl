async function createGameOverScene(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const [bg, queen, hornets, logo] = await Promise.all(['bg', 'queen', 'hornets', 'logo'].map(name =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('gameover_' + name + '.avif'));
      image.src = './assets/images/avif/gameover_' + name + '.avif';
    })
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
  const poses = Array.from({length: 6}, (_, i) => {
    const c = surface(512, 512);
    c.getContext('2d').drawImage(queen, i % 3 * 512, Math.floor(i / 3) * 512, 512, 512, 0, 0, 512, 512);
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
      p.rotate(Math.sin(i*tau/8)*.16*(g===guards[1]?-1:1));
      p.scale(1,.75+.25*Math.cos(i*tau/8)); p.drawImage(wing,-ox,-oy); p.restore();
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
    if(t<8.5) {
      ctx.drawImage(bg,0,0,540,960);
      const guard = g => {
        const phase=g.phase*tau/.24;
        const x=Math.round(g.x+g.ax*Math.sin(tau*age/g.px+phase)-g.size/2);
        const y=Math.round(g.y+g.ay*Math.sin(tau*age/g.py+phase)-g.size/2);
        ctx.drawImage(g.frames[Math.floor((age+g.phase)/.03)%8],x,y);
      };
      guard(guards[0]); guard(guards[1]);
      if(age>=blinkAt+.1) blinkAt=age+2+Math.random()*2;
      const frame=age>=blinkAt ? 2 : open[Math.floor(age/.11)%open.length];
      ctx.drawImage(poses[frame],-1,Math.round(231+8*Math.sin(age*tau/2.4)),542,542);
      guard(guards[2]);
      ctx.globalAlpha=Math.max(1-clamp(age/.8),clamp((t-6.5)/2));
      ctx.fillRect(0,0,540,960); ctx.globalAlpha=1;
    }
    if(t>=1.6) {
      const h=Math.round(494*logo.height/logo.width);
      const y=-h+(h+22)*ease((t-1.6)/1.2)+285*ease((t-6.5)/2);
      ctx.drawImage(logo,23,Math.round(y),494,h);
    }
  }
  return { reset(){blinkAt=2+Math.random()*2;}, draw };
}
