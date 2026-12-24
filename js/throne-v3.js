// HBG Queen's Hive v3. Cache the frontal view and reuse the same WebGL scene during battle.
globalThis.HBGThroneV3 = (() => {
  'use strict';
  let pending;
  function loadModel(src) {
    return new Promise((resolve,reject)=>{
      const el=document.createElement('script');
      function done(error){
        const data=globalThis.HBGThroneGeometryV3;
        delete globalThis.HBGThroneGeometryV3;
        el.remove();
        if(error||!data) reject(new Error('Throne mesh unavailable'));
        else resolve(data);
      }
      el.onload=()=>done(); el.onerror=()=>done(true);
      el.src=src;document.head.appendChild(el);
    });
  }
  function png(src){
    return new Promise((resolve,reject)=>{
      const im=new Image();
      im.onload=()=>im.naturalWidth===540&&im.naturalHeight===960?resolve({image:im,mode:'PNG'}):reject(new Error('Unexpected plate size'));
      im.onerror=()=>reject(new Error('Missing throne plate'));im.src=src;
    });
  }
  // Avoid allocating an intermediate array of millions of JS values on mobile.
  function decode(data){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data);
    const raw=atob(data), bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    return bytes;
  }
  async function render(root,signal){
    if(typeof DecompressionStream==='undefined') throw Error('gzip unsupported');
    const c=document.createElement('canvas');c.width=540;c.height=960;
    const g=c.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:false});
    if(!g)throw Error('WebGL2 unavailable');
    let keep=false;
    try {
    const room=await loadModel(root+'throne-v3-data.js?v=3');
if(signal.aborted)throw Error("Throne load cancelled");
const [groups,mats]=room.meta;
const stream=new Blob([decode(room.data)]).stream().pipeThrough(new DecompressionStream('gzip'));
const buf=await new Response(stream).arrayBuffer();
let off=0;
const models=groups.map(([v,n])=>{
let a=g.createVertexArray();g.bindVertexArray(a);
for(let [target,size] of [[g.ARRAY_BUFFER,v*12],[g.ELEMENT_ARRAY_BUFFER,n*4]]){
g.bindBuffer(target,g.createBuffer());g.bufferData(target,new Uint8Array(buf,off,size),g.STATIC_DRAW);off+=size}
for(let j=0;j<2;j++){g.enableVertexAttribArray(j);g.vertexAttribPointer(j,3,g.SHORT,false,12,j*6)}
return {a,n}});
let program=g.createProgram();
function shader(type,source){let s=g.createShader(type);g.shaderSource(s,'#version 300 es\nprecision highp float;precision highp int;\n'+source);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(program,s)}
shader(g.VERTEX_SHADER,`
layout(location=0)in vec3 pos;layout(location=1)in vec3 nor;
uniform bool orbit;uniform vec3 side,up,eye,target;uniform vec2 scale;
out vec3 p,N;flat out int i;
void main(){p=pos/2500.;vec2 n=nor.xy/30000.;N=vec3(n,sign(nor.z)*sqrt(max(0.,1.-dot(n,n))));i=int(abs(nor.z))-1;
if(orbit && i==1)p.x*=1.84; // extend the floor past the side of the frame
vec3 q=p-target;gl_Position=vec4(vec2(dot(q,side),dot(q,up))*scale,-dot(q,eye)/35.,1.);}
`);
shader(g.FRAGMENT_SHADER,`
in vec3 p,N;flat in int i;uniform vec3 eye;uniform vec3 col[20],params[20];uniform float bright;uniform bool isolated;
uniform bool orbit;uniform bool enhanced;uniform highp sampler2D pattern, floorMap;
out vec4 frag;
float sq(vec3 a){return dot(a,a);}
void main(){
vec3 n=normalize(N);if(dot(n,eye)<0.)n=-n;
vec3 base=col[i],r=reflect(-eye,n),l=normalize(vec3(-.54,-.72,.9)),h=normalize(l+eye+vec3(.001));
float metal=params[i].x,rough=params[i].y,em=params[i].z;
float height=0.;
vec2 texUV=p.xz;
vec3 op=vec3(1.);
if(enhanced){
 if(i==1){
  texUV=(p.xy+vec2(2.48,12.44))/vec2(4.96,9.);
  if(orbit)texUV.x=clamp(texUV.x,.026,.974);
  height=texture(floorMap,texUV).r;
  base=mix(vec3(.003,.0006,.009),vec3(.041,.004,.061),smoothstep(.0,.32,height));
  base=mix(base,vec3(.13,.041,.16),smoothstep(.32,.75,height));
  base=mix(base,vec3(.61,.25,.038),smoothstep(.78,.9,height));rough=.39-.22*height;
 }else if(i==12||i==17||i==3||i==0){
  if(i==12)texUV=p.xz/vec2(.61,.81);
  if(i==17)texUV=vec2(p.x*7.,(p.y+p.z)*6.);
  if(i==3)texUV=vec2(p.x*2.2,(p.y+p.z)*1.9);
  if(i==0)texUV=p.xz/vec2(.73,.91)+vec2(.5,0.);
  height=texture(pattern,texUV).r;
  base*=i==12?.65+height*.88:(i==17?.8+height*.51:.69+height*.57);
  if(i==12)base*=vec3(.87,.87,.99);
  if(i==3&&abs(p.x)>1.72&&p.z<.865){
   float edge=abs(p.x)-(p.y< -2.5?1.9-.125*(p.y+3.54):1.82);
   base=mix(base,vec3(.62,.246,.06),1.-smoothstep(.003,.012,abs(abs(edge)-.036)));
  }
 }else if(i==2||(i>=7&&i<=10)){
  texUV=i==2?vec2(p.x+.4*p.y,.35*p.y+.74*p.z):p.xz/vec2(.54,.61);
  height=texture(pattern,texUV).b;
  base*=.33+1.6*height;
  if(i!=2)em*=.66;
 }else if(metal>.68||i==13){
  texUV=vec2(p.x*1.8+p.y*.61,p.x*.13+p.y*1.6+p.z*1.82);
  height=texture(pattern,texUV).g;
  base*=mix(vec3(.22,.09,.045),vec3(1.06,1.11,1.17),height);
  rough=.45-.31*height;
 }
 vec3 nx=dFdx(p),ny=dFdy(p);
 vec3 bx=cross(ny,n),by=cross(n,nx);
 float det=dot(nx,bx);
 vec3 grad=sign(det)*(dFdx(height)*bx+dFdy(height)*by);
 n=normalize(n-grad*(i==1?.002:.00061)/max(abs(det),1e-9));
 r=reflect(-eye,n);
}
float diff=max(dot(n,l),0.);
vec3 light=vec3(.3,.195,.32)+vec3(1.13,.92,.63)*diff+vec3(.33,.2,.54)*max(0.,dot(n,normalize(vec3(.85,-.36,.28))));
vec3 q=vec3(abs(p.x),p.yz);
float fire=1./(.18+sq(q-vec3(2.35,-3.2,1.3)));
float lamp=1./(.12+sq(q-vec3(1.5,.5,3.15)))+1./(.12+sq(q-vec3(2.12,.5,3.15)));
light+=vec3(1.,.33,.08)*(.69*fire+.14*lamp);
float contact=exp(-sq((p-vec3(.12,-1.32,.865))*vec3(1.56,1.36,9.)));
if(!isolated)light*=1.-.88*contact;
float shine=pow(max(dot(h,n),0.),mix(120.,10.,rough));
float rim=pow(1.-max(0.,dot(n,eye)),3.);
float strip=pow(max(0.,1.-abs(r.x+.44*r.z-.45)),15.)+pow(max(0.,1.-abs(r.z-.6)),9.)+.7*pow(max(0.,1.-abs(r.x+.8)),12.);
vec3 rgb=base*(light*(1.-metal*.47)+em)+mix(vec3(.032),base,metal)*(shine*3.+strip*metal*1.85+rim*.45);
if(i<4)rgb=base*(light*.77+em);
if(i==12)rgb+=vec3(.12,.012,.045)*rim;
if(enhanced){
 if(i==1){
  float pool=exp(-sq((q-vec3(2.33,-4.17,0.))*vec3(2.65,.71,1.)));
  rgb+=vec3(.33,.086,.008)*pool*(.34+height);
 }
 if(i==12||i==17||i==3)rgb+=vec3(.038,.004,.047)*rim*(1.+height);
 if(i==17)rgb*=.68;
 if(i==2||i==0||i==3||i==1)rgb*=.78;
 if(i==13)rgb*=.76;
 if(i==4||i==5||i==15)rgb*=.79;
 if(!isolated && (i==0||i==2||i==3)){
  float ao=exp(-sq((q-vec3(.32,-1.71,.877))*vec3(2.7,2.8,9.)))+.7*exp(-sq((q-vec3(1.3,.8,1.))*vec3(2.,1.5,2.)));
  rgb*=1.-.69*clamp(ao,0.,1.);
 }
}
rgb*=bright;
rgb=rgb*(2.51*rgb+.03)/(rgb*(2.43*rgb+.59)+.14);
frag=vec4(pow(clamp(rgb,0.,1.),vec3(.4545)),1.);}
`);
g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));g.useProgram(program);g.enable(g.DEPTH_TEST);
const locations=new Map();
function u(k){if(!locations.has(k))locations.set(k,g.getUniformLocation(program,k));return locations.get(k)}
g.uniform3fv(u('col'),mats.flatMap(m=>m.slice(0,3)));g.uniform3fv(u('params'),mats.flatMap(m=>m.slice(3)));
let rich=true;
for(let j=0;j<2;j++){
 const stream=new Blob([decode(room.textures[j])]).stream().pipeThrough(new DecompressionStream('gzip'));
 const pixels=new Uint8Array(await new Response(stream).arrayBuffer());
 if(pixels.length!==(j?1024*2048:512*512*3))throw Error('Invalid throne texture');
 g.activeTexture(g.TEXTURE0+j);g.bindTexture(g.TEXTURE_2D,g.createTexture());
 g.texImage2D(g.TEXTURE_2D,0,j?g.R8:g.RGB8,j?1024:512,j?2048:512,0,j?g.RED:g.RGB,g.UNSIGNED_BYTE,pixels);
 g.generateMipmap(g.TEXTURE_2D);
 g.uniform1i(u(j?'floorMap':'pattern'),j);
}

const sin=Math.sin,cos=Math.cos;
const basePitch=Math.atan2(8.535-.857,20),t=[0,0,.857],mask=63,lit=false;
let a=0,e=basePitch,w=5.4;
let side,up;
function axes(){side=[cos(a),sin(a),0];up=[-sin(a)*sin(e),cos(a)*sin(e),cos(e)]}
function draw(){
 g.uniform1i(u('enhanced'),rich);axes();let aspect=c.width/c.height,H=w/Math.min(aspect,1);
 g.viewport(0,0,c.width,c.height);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
 for(let [key,val] of Object.entries({side,up,eye:[sin(a)*cos(e),-cos(a)*cos(e),sin(e)],target:t}))g.uniform3fv(u(key),val);
 g.uniform2f(u('scale'),2/H/aspect,2/H);g.uniform1f(u('bright'),lit?1.52:.85);g.uniform1i(u('isolated'),mask!=63);
 models.forEach(({a,n},i)=>{if(mask&(1<<i)){g.bindVertexArray(a);g.drawElements(g.TRIANGLES,n,g.UNSIGNED_INT,0)}})
}

    draw();
    if(g.isContextLost()||g.getError()!==g.NO_ERROR)throw Error('Throne GPU error');
    const cache=document.createElement('canvas');cache.width=540;cache.height=960;
    const ctx=cache.getContext('2d');
    ctx.fillStyle='#1a0821';ctx.fillRect(0,0,540,960);ctx.drawImage(c,0,0);
    const front={image:cache,mode:'WebGL2'};
    if(signal.aborted || new URLSearchParams(location.search).get('throne')==='fixed')return front;
    const image=document.createElement('canvas');
    image.width=540;image.height=960;
    const paint=image.getContext('2d',{alpha:false});
    // Reproject each glow from its position in the original frontal view.
    const moving={image,light(x,y,depth){
      const dx=(x-270)/100-t[0];
      const dz=((480-y)/100+depth*sin(basePitch))/cos(basePitch)+.857-t[2];
      return [270+540/w*(dx*side[0]+depth*side[1]),
              480-540/w*(dx*up[0]+depth*up[1]+dz*up[2])];
    }};
    let previousNear=-1;
    g.uniform1i(u('orbit'),1);
    c.addEventListener('webglcontextlost',()=>{delete front.follow});
    front.follow=(yaw,near)=>{
      if(yaw===a && previousNear===near)return moving;
      previousNear=near;
      a=yaw;e=basePitch+.17*near;
      w=5.35/(1+.30*near);
      t[0]=-.72*sin(a);t[2]=.857-.20*near;
      draw();
      paint.fillStyle='#180822';paint.fillRect(0,0,540,960);paint.drawImage(c,0,0);
      return moving;
    };
    keep=true;
    return front;
    } finally {if(!keep)g.getExtension('WEBGL_lose_context')?.loseContext();}
  }
  function limit(p,ms){
    let id;
    return Promise.race([p,new Promise((_,reject)=>{id=setTimeout(()=>reject(Error('Throne timeout')),ms)})]).finally(()=>clearTimeout(id));
  }
  async function create(root='./assets/stage05/',forcePNG=false) {
    const controller=new AbortController();
    if(!forcePNG)try{return await limit(render(root,controller.signal),4500)}catch(e){controller.abort();console.warn('[HBG] using throne PNG',e)}
    try{return await limit(png(root+'HBG_Throne_v3.png?v=3'),3000)}catch(e){console.warn('[HBG] using original room',e);return null}
  }
  return {create,prepare:()=>pending??=create()};
})();
