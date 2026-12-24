// HBG Stage 05 • Blender plates → Canvas2D. Coordinates are logical pixels.
globalThis.RoyalHall = (() => {
  'use strict';
  const modes = {upper:[1,1.05,1.12],lower:[1,1.10,1.20]};
  const fract=x=>x-Math.floor(x), sin=Math.sin, cos=Math.cos;
  function positions(deep,y,start=0){
    const [,wall,front]=deep?modes.lower:modes.upper;
    return [y,start+(y-start)*wall,start+(y-start)*front-60];
  }
  // Preview of the final ascent in HiveGame.exit. Normalized distance and velocity.
  function exit(r){
    r=Math.min(1,Math.max(0,r));
    return [(r-Math.max(0,r-.56)**2/.88)/.78,Math.max(0,Math.min(1,(1-r)/.44))];
  }
  async function load(root='./royal-hall/'){
    const tiles=await Promise.all(['upper','lower','upper-front','lower-front'].map(async name=>{
      const im=new Image(); im.src=root+name+'.png'; await im.decode();
      if(im.naturalWidth!==540||im.naturalHeight!==480)throw Error(name+' size');
      return im;
    }));
    return create(tiles);
  }
  function create(tiles){
    const canvas=document.createElement('canvas');canvas.width=540;canvas.height=960;
    function repeatTile(im){
      // Three rows give a continuous 960px crop at any phase in the 480px loop.
      const sheet=document.createElement('canvas');
      sheet.width=540;sheet.height=1440;
      const b=sheet.getContext('2d');
      for(let y=0;y<1440;y+=480)b.drawImage(im,0,y);
      return sheet;
    }
    const g=canvas.getContext('2d'), sheets=tiles.slice(0,2).map(repeatTile);
    for(let i=2;i<4;i++){
      const c=document.createElement('canvas');c.width=540;c.height=480;
      const b=c.getContext('2d');b.globalAlpha=.41;
      for(const y of [-472,8]){
        b.drawImage(tiles[i],0,0,270,480,5,y,270,480);
        b.drawImage(tiles[i],270,0,270,480,265,y,270,480);
      }
      b.globalAlpha=1;b.globalCompositeOperation='source-in';b.fillRect(0,0,540,480);
      b.globalCompositeOperation='source-over';b.drawImage(tiles[i],0,0);
      sheets[i]=repeatTile(c);
    }
    const spots=new Map();
    function glow(x,y,w,h,col,a){
      if(a<=0)return;
      if(!spots.has(col)){
        const c=document.createElement('canvas');c.width=c.height=96;
        const b=c.getContext('2d'), grad=b.createRadialGradient(48,48,0,48,48,48);
        for(let i=0;i<=12;i++)grad.addColorStop(i/12,col+Math.round(255*(1-(i/12)**2)**3).toString(16).padStart(2,'0'));
        b.fillStyle=grad;b.fillRect(0,0,96,96);spots.set(col,c);
      }
      g.globalAlpha=Math.min(1,a);g.drawImage(spots.get(col),x-w,y-h,2*w,2*h);
    }
    function shine(x,y,t,phase,cold){
      const u=fract(t/2.36+phase)/.35;
      glow(x,y,30,37,cold?'#53d7ff':'#ff96ff',.08+.047*sin(6*t+phase));
      if(u>1)return;
      g.save();g.translate(x,y);g.beginPath();g.moveTo(0,-21);g.lineTo(13,0);
      g.lineTo(0,21);g.lineTo(-13,0);g.closePath();g.clip();
      g.transform(1,0,-.61,1,(u-.5)*44,0);g.globalAlpha=.8;g.fillStyle='#dff6ff';
      g.fillRect(-1.6,-22,3.2,44);g.globalAlpha=.16;g.fillRect(-6,-22,12,44);g.restore();
      const a=Math.exp(-(((u-.58)/.115)**2));
      glow(x+4,y-7,21,2.4,'#ffffff',a);glow(x+4,y-7,2.6,22,'#ffffff',a);
    }
    function flame(x,y,t,p,cold){
      const u=p+12.1*t,h=31+4*sin(u)+3*sin(u*1.7)+3*sin(.44*u);
      const bend=3*sin(.76*u)+2*sin(1.4*u),col=cold?'#1ba0ff':'#ff730e';
      glow(x,y-13,44,53,col,.27+.05*sin(u));glow(x,y-10,21,31,col,.55);
      g.save();g.translate(x,y);
      for(const j of [-1,1,0]){
        const w=j?3.6:6.8,b=j*5,H=j?h*(.64+.12*sin(2*u+j)):h;
        g.globalAlpha=.95;g.fillStyle=col;g.beginPath();g.moveTo(b-w,0);
        g.quadraticCurveTo(b-w-2,-H*.42,b+bend+3*j,-H);
        g.quadraticCurveTo(b+w+2,-H*.48,b+w,0);g.fill();
      }
      g.fillStyle=cold?'#d3f8ff':'#fff8a7';g.beginPath();g.ellipse(0,-6,4.6,9,.1*bend,0,Math.PI*2);g.fill();
      for(let k=0;k<3;k++){
        const a=fract(t*(.71+k*.11)+p+k*.31);
        glow(8*sin(u*.32+2*k+6*a),-13-46*a,2.3,3.2,col,1-a);
      }
      g.restore();
    }
    function strip(i,y,x,w){
      g.save();g.globalAlpha=1;g.globalCompositeOperation='source-over';
      const top=((-y%480)+480)%480;
      g.drawImage(sheets[i],x,top,w,960,x,0,w,960);
      g.restore();
    }
    function draw(ctx,deep,y,t,start=0){
      const [floor,wall,front]=positions(deep,y,start),i=deep?1:0;
      g.clearRect(0,0,540,960);
      strip(i,floor,116,308);strip(i,wall,0,116);strip(i,wall,424,116);
      g.globalCompositeOperation='lighter';
      for(let n=-Math.floor(wall/480)-1;n*480+wall<960;n++){
        const Y=n*480+wall;
        for(let s=0;s<2;s++){
          const x=s?475:65,pulse=.5+.34*sin(t*2.74+n*.7+s)+.16*sin(t*4.5+n*2+s);
          glow(x,Y+291,89,154,deep?'#28a2ff':'#ff8b1f',.12+.30*pulse);
          glow(x,Y+284,48,100,'#afd2e5',.09+.25*pulse);
          shine(s?473:67,Y+386,t,.13*n+s*.31+.64,deep);
        }
      }
      strip(i+2,front,0,540);
      for(let n=-Math.floor(front/480)-1;n*480+front<960;n++){
        const Y=n*480+front;
        [28,112,428,512].forEach((x,j)=>flame(x,Y+295,t,j*9.31+n*5.74,deep));
        for(let s=0;s<2;s++)shine(s?473:67,Y+61.3,t,.23*n+s*.45,deep);
      }
      for(let j=0;j<78;j++){
        const seed=j*31.137,o=t*(.5+.4*Math.abs(sin(seed)))+seed;
        const a=sin(Math.PI*fract(t*(.154+.059*cos(seed*1.25))+j*.61803))**2*(.62+.38*sin(4.5*o));
        const X=16+508*fract(j*.381964)+10*sin(o)+5*cos(o*1.245);
        const Y=1070*fract(j*.741305-t*(.019+.024*fract(j*.2719)))-55;
        const w=1.75+1.45*fract(j*.764),col=deep?'#65d7ff':'#ffc040';
        glow(X,Y,w*3.5,w*3.5,col,.2*a);glow(X,Y,w,w*1.24,col,1.37*a);
      }
      // Composite once to respect the caller's shaft mask, opacity and zoom.
      ctx.drawImage(canvas,-270,-480);
    }
    const landing=document.createElement("canvas");
    landing.width=540;landing.height=960;
    const base=landing.getContext("2d");base.translate(270,480);
    draw(base,false,0,0);
    return {draw,landing};
  }
  return {positions,exit,load,create};
})();
