// Work in the source sheet's 543 x 965 cells. Only the five pendant cutouts
// leave the base image; their fixed pivots follow the original chain links.
function createWeaverMotion(sheet, entrance = null) {
  if (entrance) return createWeaverDefeatMotion(sheet, entrance, surface);
  const w = sheet.naturalWidth / 3, h = sheet.naturalHeight;
  const pendants = [
    // pivot x/y, swing period, phase, radians, outline in the original cell
    [71, 153, 1.57, 0, .064, [[54,153],[85,153],[85,232],[54,232]]],
    [96, 155, 1.94, .83, .055, [[86,155],[104,155],[104,211],[111,233],[111,263],[79,263],[79,233],[86,226]]],
    [399, 137, 1.66, 2.6, .062, [[389,137],[416,137],[416,213],[388,213],[386,191]]],
    [14, 359, 1.87, 1.65, .061, [[1,359],[30,359],[30,431],[0,431],[0,393],[2,393]]],
    [535, 409, 1.43, 3.4, .074, [[528,409],[543,409],[543,454],[525,454],[525,426],[529,418]]],
  ];
  function surface(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
  }
  const poses = Array.from({length:3}, (_, index) => {
    const base = surface(w,h);
    base.drawImage(sheet,index*w,0,w,h,0,0,w,h);
    const gems = pendants.map(([x,y,period,phase,arc,outline]) => {
      const layer = surface(46,114);
      layer.translate(23-x,-y);
      for (const target of [layer,base]) {
        target.save();
        target.beginPath();
        for (const point of outline) target.lineTo(...point);
        target.closePath();
        target.clip();
        if (target === layer) target.drawImage(base.canvas,0,0);
        else target.clearRect(0,0,w,h);
        target.restore();
      }
      return {x,y,period,phase,arc,image:layer.canvas};
    });
    return {base:base.canvas,gems};
  });
  const frame = surface(w,h);
  function breathe(base,t) {
    // Taper to zero at the sleeves, the corset and the thread crossing the bodice.
    const rise = -1.85 * Math.sin(t * Math.PI * 2 / 3.3);
    for (let x=228; x<436; x+=2) {
      const weight = Math.min(1,(x-228)/31,(436-x)/26);
      const top = Math.round(447 - 44 * Math.min(1, Math.max(0,(x-295)/63)));
      const mid = 484;
      const shift = rise * weight * (.86 + .14 * Math.cos((x-288)/22));
      if (!shift) continue;
      frame.drawImage(base,x,top,2,mid-top-shift,x,top,2,mid-top);
      frame.drawImage(base,x,mid-shift,2,544-mid+shift,x,mid,2,544-mid);
    }
  }
  return (ctx,pose,eye,t,still) => {
    const {base,gems} = poses[pose];
    frame.clearRect(0,0,w,h);
    frame.drawImage(base,0,0);
    for (const gem of gems) {
      frame.save();
      frame.translate(gem.x,gem.y);
      if (!still) frame.rotate(gem.arc * Math.sin(2*Math.PI*t/gem.period + gem.phase));
      frame.drawImage(gem.image,-23,0);
      frame.restore();
    }
    if (!still) breathe(base,t);
    if (eye !== pose) {
      frame.save();
      frame.beginPath();
      frame.ellipse(277,194,84,26,-.21,0,Math.PI*2);
      frame.clip();
      frame.drawImage(poses[eye].base,0,0);
      frame.restore();
    }
    ctx.drawImage(frame.canvas,0,0,540,960);
  };
}
// Work in the 540 x 960 field so the post-battle hand and bobbin stay fixed.
// Trace only the luminous core of the taut strand in the third entrance cell.
function cutWeaverSilk(entrance, surface) {
  const silk = surface(540, 960);
  const spine = [[131,389],[155,385],[179,378],[203,370],[227,360],[251,349],
    [267,339],[283,330],[299,321],[315,310],[331,299],[347,288],[363,276],
    [379,265],[395,252],[411,239],[427,226],[443,211],[447,207]];
  const width = entrance.naturalWidth / 3;
  silk.beginPath();
  for (const [x,y] of spine) silk.lineTo(x,y-1.45);
  for (const [x,y] of spine.slice().reverse()) silk.lineTo(x,y+2.45);
  silk.closePath();
  silk.clip();
  silk.drawImage(entrance,2*width,0,width,entrance.naturalHeight,0,0,540,960);
  return silk.canvas;
}

function createWeaverDefeatMotion(sheet, entrance, surface) {
  const silk = cutWeaverSilk(entrance, surface);
  const w = sheet.naturalWidth / 3;
  const poses = [0,1,2].map(index => {
    const pose = surface(540,960);
    pose.drawImage(sheet,index*w,0,w,sheet.naturalHeight,0,0,540,960);
    return pose;
  });
  const sprites = [];
  // Lift a region once so the original pixels never show beneath the moving part.
  function lift(x,y,outline) {
    const layer = surface(100,124);
    const top = Math.max(6, y - Math.min(...outline.map(point => point[1])) + 1);
    layer.translate(64-x,top-y);
    for (const pen of [layer,...poses]) {
      pen.save();
      pen.beginPath();
      for (const pt of outline) pen.lineTo(...pt);
      pen.closePath();
      pen.clip();
      if (pen === layer) pen.drawImage(poses[0].canvas,0,0);
      else pen.clearRect(0,0,540,960);
      pen.restore();
    }
    return (pen,angle,scale=1) => {
      pen.save();
      pen.translate(x,y);
      pen.rotate(angle);
      pen.scale(scale,scale);
      pen.drawImage(layer.canvas,-64,-top);
      pen.restore();
    };
  }
  for (const [x,y,period,phase,arc,box] of [
    [101,139,1.48,0,.055,[[87,139],[114,139],[112,212],[87,212]]],
    [123,141,1.91,.85,.051,[[115,141],[131,141],[134,202],[137,237],[111,237],[112,210]]],
    [393,132,1.68,2.6,.066,[[382,132],[409,132],[409,192],[383,192],[382,164],[386,152]]],
    [20,322,1.8,1.65,.074,[[5,322],[35,322],[35,385],[5,385]]],
    [525,357,1.49,3.4,.085,[[511,357],[539,357],[539,405],[511,405]]],
  ]) {
    sprites.push({draw:lift(x,y,box),period,phase,arc});
  }
  const hand = lift(441,216,[[439,213],[438,220],[432,226],[431,266],[413,292],
    [387,292],[394,267],[396,232],[424,211],[435,211]]);
  const spool = lift(146,330,[[142,325],[149,322],[149,298],[158,278],[175,278],[182,286],[182,298],
    [172,305],[165,328],[156,338],[141,335]]);
  const frame = surface(540,960);
  function strand(d) {
    // Scale each half back towards its own anchor over the first 110 ms.
    const f = Math.min(1,Math.max(0,d/.11));
    const scale = (1-f)**2;
    if (!scale) return;
    for (const left of [true,false]) {
      frame.save();
      frame.translate(left?139:442,left?330:216);
      frame.scale(scale*303/316,scale*114/182);
      frame.translate(left?-131:-447,left?-389:-207);
      frame.drawImage(silk,left?131:289,200,158,200,left?131:289,200,158,200);
      frame.restore();
    }
  }
  return (ctx,eye,t,d,still) => {
    frame.clearRect(0,0,540,960);
    const base = poses[eye];
    frame.drawImage(base.canvas,0,0);
    const recoil = !still && d>0 ? Math.exp(-3*d)*Math.sin(16*d) : 0;
    for (const gem of sprites) {
      const swing = Math.sin(2*Math.PI*t/gem.period + gem.phase) + recoil;
      gem.draw(frame,still ? 0 : gem.arc*swing);
    }
    if (!still) {
      const rise = -1.75*Math.sin(t*2*Math.PI/3.15) + 1.6*recoil;
      for (let x=246;x<414;x+=2) {
        const shift = rise*Math.min(1,(x-246)/28,(414-x)/30);
        frame.drawImage(base.canvas,x,353,2,82-shift,x,353,2,82);
        frame.drawImage(base.canvas,x,435-shift,2,65+shift,x,435,2,65);
      }
    }
    if (d < 0 || !still) strand(d);
    if (d >= 0) {
      const length = still ? 1 : Math.min(1,d/.115);
      const swing = .19*Math.sin(d*4.85) + .045*Math.sin(d*8.4);
      hand(frame,still ? 0 : -.28 - .34*recoil + swing,length);
      spool(frame,still ? 0 : .29*recoil + .04*Math.sin(5*d),length);
    }
    ctx.drawImage(frame.canvas,0,0);
  };
}
