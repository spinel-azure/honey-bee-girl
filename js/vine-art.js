// Stage 04. Draw the plant once per frame so its moving shadow has the same silhouette.
function createVineArt(core, buds, grip) {
  const pi = Math.PI, gold = '#ffcf66', ice = '#74ffdb', pink = '#ff668c', ink = '#100b21';
  const clamp = n => Math.max(0, Math.min(1, n));
  const smooth = n => clamp(n)**2 * (3 - 2*clamp(n));
  function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d');
  }
  const plant = surface(540, 960), shadow = surface(540, 960);
  const frames = [], bare = [], strips = [];
  for (let i = 0; i < 3; i++) {
    const b = surface(971, 539);
    b.drawImage(core, i*971, 0, 971, 539, 0, 0, 971, 539);
    frames[i] = b.canvas;
    if (i === 1) continue;
    const right = i === 2;
    const { points, angles } = FleischVines.curves[i/2];
    const source = b.getImageData(0, 0, 971, 539).data;
    const n = points.length, strip = surface(100, n);
    const pixels = strip.createImageData(100, n);
    for (let j = 0; j < n; j++) {
      const [x,y] = points[j], angle = angles[j];
      const span = Math.floor(Math.min(48, 5+(n-j)*.155, 26+j*.24));
      for (let h = -span; h <= span; h++) {
        const sx = Math.round(x+h*Math.sin(angle)), sy = Math.round(y-h*Math.cos(angle));
        const offset = (sy*971+(right ? 970-sx : sx))*4;
        pixels.data.set(source.subarray(offset, offset+4), (j*100+50+h)*4);
      }
    }
    strip.putImageData(pixels, 0, 0);
    strips[i] = strip.canvas;
    const body = surface(971, 539);
    body.drawImage(b.canvas, 0, 0);
    const cut = right
      ? [[0,0],[270,0],[270,252],[282,275],[299,296],[317,312],[336,326],[343,378],[305,363],[245,350],[185,378],[0,380]]
      : [[0,0],[254,0],[252,244],[285,262],[316,274],[332,293],[299,338],[241,338],[0,337]];
    body.globalCompositeOperation = 'destination-out';
    body.beginPath();
    for (const [x,y] of cut) body.lineTo(right ? 971-x : x, y);
    body.fill();
    bare[i] = body.canvas;
  }
  const portrait = surface(512,512);
  for (const image of [frames[1], buds]) portrait.drawImage(image,216,0,539,539,0,0,512,512);

  function tendril(arm) {
    const m = -arm.side, strip = strips[arm.side + 1];
    for (let j = arm.points.length-1; j >= 0; j--) {
      const { x, y, angle, width, row } = arm.points[j];
      const sin = Math.sin(angle), cos = Math.cos(angle);
      plant.setTransform(m*sin, -m*cos, cos, sin, x, y);
      plant.drawImage(strip, 0, row, 100, Math.min(3, strip.height-row), -50*width, -1, 100*width, 2.5);
    }
    plant.resetTransform();
  }

  function mouth(t) {
    if (t < 1.82) return 0;
    if (t < 2.06) return 1;
    if (t < 2.50) return 2;
    if (t < 2.58) return 1;
    if (t < 3.53) return 0;
    if (t < 3.69) return 1;
    if (t < 4.02) return 2;
    return t < 4.19 ? 1 : 0;
  }

  function vineShadow(ctx, e) {
    const arms = e.vines?.poses || [], age = e.vines?.grab?.age ?? 0;
    const chew = age >= 2.58 && age < 3.73
      ? Math.sin(2*pi*(age-2.58)/.22)*Math.sin(pi*clamp((age-2.58)/1.08)) : 0;
    plant.clearRect(0,0,540,960);
    plant.imageSmoothingEnabled = false;
    for (const arm of arms) tendril(arm);
    plant.save();
    plant.translate(e.x,e.y);
    if (e.squash || e.air) plant.scale(1+e.squash*.21+e.air*.07, 1-e.squash*.36+e.air*.12);
    plant.rotate(.038*chew);
    plant.scale(1+.045*chew,1-.065*chew);
    if (arms.length === 2) {
      plant.drawImage(bare[0],0,0,486,539,-185,-103,185,206);
      plant.drawImage(bare[2],486,0,485,539,0,-103,185,206);
    } else {
      const idle = [1,2,1,0][Math.floor(e.age*4)%4];
      plant.drawImage(arms.length ? bare[arms[0].side+1] : frames[idle],-185,-103,370,206);
    }
    plant.drawImage(buds,mouth(age)*971,0,971,539,-185,-103,370,206);
    plant.restore();
    shadow.globalCompositeOperation = 'copy';
    shadow.drawImage(plant.canvas,0,0);
    shadow.globalCompositeOperation = 'source-in';
    shadow.fillStyle = '#100624';
    shadow.fillRect(0,0,540,960);
    ctx.save();
    const air = e.air || 0;
    ctx.globalAlpha = .52 - .29*air;
    ctx.translate(e.x+28-20*air, e.y+116+(e.altitude || 0)-(e.drop || 0)*.7);
    ctx.scale(1-.52*air, 1-.52*air);
    ctx.transform(.96,0,.20,.46,0,0);
    ctx.drawImage(shadow.canvas,-e.x,-e.y);
    ctx.restore();
  }

  function body(ctx,e) {
    ctx.drawImage(plant.canvas,0,0);
    if (!e.vines || e.vines.grab || e.vines.result) return;
    ctx.save();
    for (const arm of e.vines.poses) {
      if (arm.t >= 2.17) continue;
      const { x,y } = arm.goal, start = arm.points[0];
      const col = arm.t < FleischVines.lockAt ? '#ffe045' : '#ff4162';
      ctx.setLineDash([9,8]);
      line(ctx,start.x,start.y,x,y,ink,5);
      line(ctx,start.x,start.y,x,y,col,3);
      ctx.setLineDash([]);
      for (const r of [43,49]) {
        circle(ctx,x,y,r,ink);
        circle(ctx,x,y,r-1,col);
      }
      for (let k = 0; k < 4; k++) {
        const a = k*pi/2;
        line(ctx,x+38*Math.cos(a),y+38*Math.sin(a),x+59*Math.cos(a),y+59*Math.sin(a),col,4);
      }
    }
    ctx.restore();
  }

  function captive(c, image, g) {
    const t = g.capture.age, spit = t >= 3.73;
    if (t >= 2.58 && !spit) return;
    const { x,y } = g.player;
    const z = spit ? .55+.45*smooth((t-3.73)/.26) : 1-.35*smooth((t-2.11)/.3)-.59*smooth((t-2.49)/.09);
    c.save();
    if (!spit && t >= 2.5) {
      c.beginPath();
      c.rect(x-12,y-52,24,104);
      c.clip();
    }
    c.translate(x+(spit ? 0 : Math.sin(t*56)*3),y);
    c.rotate(spit ? 2*pi*smooth((t-3.73)/.57) : .22*Math.sin(39*t));
    c.scale(z,z);
    c.drawImage(image,-50,-50);
    if (!spit) drawGrip(c, t);
    c.restore();
  }

  function overlay(c, g, announce) {
    const {grab, result} = g.boss.vines;
    if (!grab && !result) return;
    c.save();
    if (grab) {
      const t = grab.age;
      burst(c,grab.x,grab.y,t/.36,pink);
      if (t < 2.5) drawEscapePanel(c,t,grab.count,g.player.y > 568 ? 414 : 690);
      if (t >= 2.58 && t < 3.73) {
        for (const s of [-1,1]) for (let i = -1; i <= 1; i++) {
          const dx = s*Math.cos(.42*i), dy = Math.sin(.42*i), r = 71+6*Math.sin((t-2.58)*2*pi/.22);
          line(c,g.boss.x+dx*r,g.boss.y-35+dy*r,g.boss.x+dx*(r+12),g.boss.y-35+dy*(r+12),gold,4);
        }
      }
      burst(c,g.boss.x,g.boss.y-35,(t-2.58)/.34,gold);
      burst(c,g.boss.x,g.boss.y-35,(t-3.73)/.42,'#fff1a9');
      if (t >= 2.58) cue(false,t-2.58);
    } else {
      if (result.escaped) {
        burst(c,result.x,result.y,result.time/.58,ice);
        cue(true,result.time);
      }
      circle(c,g.player.x,g.player.y,52+Math.sin(result.time*14)*2,ice);
    }
    c.restore();

    function cue(escaped,elapsed) {
      if (elapsed >= 1.08) return;
      c.globalAlpha = 1-smooth((elapsed-.9)/.18);
      const y = escaped && g.player.y < 565 ? 660 : 460;
      announce(escaped ? 'ESCAPED!' : 'CAPTURED!', y+Math.round(10*(1-smooth(elapsed/.105))), escaped ? ice : pink, 40);
      c.globalAlpha = 1;
    }
  }

  function circle(c,x,y,r,col,fill=false) {
    c.beginPath();
    c.arc(x,y,r,0,2*pi);
    c.strokeStyle = c.fillStyle = col;
    c.lineWidth = 2;
    if (fill) c.fill();
    else c.stroke();
  }

  function line(c,x,y,endX,endY,col,w=2) {
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(endX,endY);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }

  function burst(c,x,y,q,col) {
    if (q < 0 || q > 1) return;
    c.save();
    c.globalAlpha = 1-q;
    circle(c,x,y,12+72*q,col);
    for (let j = 0; j < 18; j++) {
      const a = j*2.4, r = (55+j%5*17)*q, size = 3+j%5;
      const px = Math.round(x+r*Math.cos(a)), py = Math.round(y+r*Math.sin(a)+50*q*q);
      c.fillStyle = j%2 ? '#fff4db' : col;
      c.fillRect(px-size,py-1,2*size,2);
      c.fillRect(px-1,py-size,2,2*size);
      c.fillRect(px-2,py-2,4,4);
    }
    c.restore();
  }

  function panel(c,x,y,w,h,r,col,stroke,weight=2) {
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fillStyle = col;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = weight;
      c.stroke();
    }
  }

  // The escape panel is independent of the grip animation.
  function drawEscapePanel(c,age,n,y) {
    const tilt = -Math.cos(age/.25*pi);
    panel(c,65,y-66,410,158,24,'#150f29ed','#462449',6);
    panel(c,65,y-66,410,158,24,'#150f29cc',gold,2);
    for (const s of [-1,1]) {
      const hot = tilt*s > 0, glow = hot ? Math.abs(tilt) : 0;
      c.save();
      c.translate(270+s*(115+glow*13),y-12);
      c.scale(s*(1+.12*glow),1+.12*glow);
      for (const dx of [-30,4]) {
        c.beginPath();
        for (const [u,v] of [[-14,-26],[6,-26],[31,0],[6,26],[-14,26],[10,0]]) c.lineTo(dx+u,v);
        c.closePath();
        c.fillStyle = hot ? ice : '#665377';
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = hot ? 'white' : '#997aa4';
        c.stroke();
      }
      c.restore();
    }
    const a = tilt*.81, x1 = 270+Math.sin(a)*55, y1 = y+13-Math.cos(a)*55;
    panel(c,228,y+6,84,19,9,'#4b345f','#ad91bf');
    line(c,270,y+12,x1,y1,ink,19);
    line(c,270,y+12,x1,y1,'#ddd5fa',12);
    line(c,267,y+12,x1-3,y1,'white',3);
    circle(c,x1,y1,22,ink,true);
    circle(c,x1,y1,19,'#c01f61',true);
    circle(c,x1,y1-4,15,'#ff5772',true);
    circle(c,x1-6,y1-10,5,'#fff9de',true);
    for (let i=0; i<8; i++) {
      panel(c,111+i*40,y+38,36,15,4,i<n ? ice : '#443956',i<n ? '#e1ffff' : '#816489');
    }
    panel(c,111,y+65,316,8,4,'#4c2947');
    panel(c,111,y+65,Math.max(1,316*(1-age/2.5)),8,4,age>1.8 ? '#ff486d' : gold);
  }

  function drawGrip(c, age) {
    // Tighten in three steps, pulse while pulling, then hold the last pose.
    let frame = 2;
    if (age < .13) frame = 0;
    else if (age < .27) frame = 1;
    else if (age <= 2.1 && (age - .27) % .64 >= .42) frame = 1;
    const cell = grip.naturalHeight;
    c.drawImage(grip, frame * cell, 0, cell, cell, -37, -31, 74, 74);
  }

  return { portrait: portrait.canvas, vineShadow, body, captive, overlay };
}
