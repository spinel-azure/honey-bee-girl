// HONEY★BEE★GIRL • Imperial shaft • offscreen WebGL2 wall pass
globalThis.HBGShaft=(()=>{
'use strict';
let pending;
async function build(room,half){
if(!room)throw Error('Shaft data missing');
const canvas=document.createElement('canvas');
canvas.width=half?270:540;canvas.height=half?480:960;
const g=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:!half,preserveDrawingBuffer:false});
if(!g)throw Error('WebGL 2 unavailable');
let failed=false;
canvas.addEventListener('webglcontextlost',()=>{failed=true});
const [groups,mats,names]=room.meta;
const stream=new Blob([Uint8Array.from(atob(room.data),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));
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
uniform vec4 motion,plane;
uniform vec2 limits;
uniform float tier0;
uniform int groupID;
out vec3 p,N,v;flat out int i;flat out float seed;
void main(){
 int k=gl_InstanceID%10,tier=gl_InstanceID/10+int(tier0);
 int face=(k/5)*2+(k%5>=2?1:0);
 int j=k%5-(face%2)*2;
 if(groupID==2&&int(mod(float(tier+j+face),3.0))!=0){gl_Position=vec4(0.,0.,-2.,1.);return;}
 vec2 a=vec2(1,0);if(face==1)a=vec2(0,1);if(face==2)a=vec2(-1,0);if(face==3)a=vec2(0,-1);
 mat2 R=mat2(a,vec2(-a.y,a.x));
 p=pos/2500.;vec2 n=nor.xy/30000.;N=vec3(R*n,sign(nor.z)*sqrt(max(0.,1.-dot(n,n))));i=int(abs(nor.z))-1;
 // One 300 px wall course. Positive z runs from the throne towards the cellar.
 vec2 xy=R*(p.xy+vec2(2.02*(float(j)-.5-.5*float(face%2)),face%2==0?3.03:2.02));
 xy*=vec2(100.,-307./3.03);
 float z=(float(tier)+.5)*300.-p.z*(300./3.6);
 float w=z-motion.x;
 vec2 screen=motion.yz*w+(xy-plane.xy-motion.yz)*plane.z;
 screen.y+=plane.w*z;
 float lo=limits.x, hi=limits.y;
 float clip=((hi+lo)*w-2.*hi*lo)/(hi-lo);
 gl_Position=vec4(screen.x/270.,-screen.y/480.,clip,w);
 v=vec3(xy.x-plane.x-motion.y,-(xy.y-plane.y-motion.z),-w)*.01;
 seed=float(k);

}
`);
shader(g.FRAGMENT_SHADER,`
in vec3 p,N,v;flat in int i;flat in float seed;
uniform vec4 motion;uniform vec3 col[20],params[20];uniform float clock;uniform bool deep;uniform highp sampler2D pattern;
out vec4 frag;
void main(){
 vec3 n=normalize(N),eye=-normalize(v);if(dot(n,eye)<0.)n=-n;
 vec3 r=reflect(-eye,n),b=col[i],q=params[i];
 vec3 tex=texture(pattern,vec2(p.x+p.y*.36,p.z+p.y*.58)).rgb;
 float d=length(v);float pulse=.88+.12*sin(2.36*clock+seed);
 vec3 sun=deep?vec3(.065,.56,1.38):vec3(1.,.44,.021);
 vec3 sky=deep?vec3(.38,.25,.92):vec3(1.,.6,.26);
 float fres=pow(1.-clamp(dot(eye,n),0.,1.),3.);
 float lit=.48+.32*dot(n,normalize(vec3(-.62,-.38,.78)))+.18*abs(n.z);
 vec3 c;
 if(i>=7&&i<=10){
 float a=float(i-7)*.165+.64;
 c=sun*a*pulse*(.55+.88*tex.b)*(1.22-.58*abs(p.x)-.26*abs(p.z+.34));
 c+=vec3(.84,.84,.66)*smoothstep(.76,1.26,a)*.45;
 }else if(i==11){
  c=deep?vec3(.024,.48,1.15):vec3(.64,.008,1.1);
  c*=.82+.49*n.x+.23*n.z;
  c+=vec3(.74,.96,1.)*(pow(max(0.,1.-abs(r.z-.6)),7.)+.7*pow(max(0.,1.-abs(fract(clock*.43+seed*.31)*4.-2.-p.x*5.-(p.z+1.64)*3.)),5.));
 }else if(q.x>.69){
 float band=exp(-pow(abs(r.z-.37)*6.,2.))+.61*exp(-pow(abs(r.z+.78)*14.,2.))+.52*pow(abs(r.x),8.);
 c=b*(.052+lit*.29+band*1.02+fres*.19)*(.38+.9*tex.g);
 c+=vec3(1.,.79,.39)*pow(band,3.)*.33+sky*fres*.07;
 }else{
 c=b*(.46+.83*tex.b)*(.38+lit*.89);
 if(i==12)c=vec3(.29,.002,.074)*(.38+tex.r)*(.52+.49*n.x+.29*n.z);
 c+=sky*(.011+.052*fres+.049*pow(abs(r.z),12.));
 c+=sun*.065*exp(-3.*length(vec2(p.x,p.z+.48)));
 }
 if(i>=7&&i<=10)c+=sun*.38;else c*=.63+.32*smoothstep(-1.58,-.55,p.z)*(1.-smoothstep(1.22,1.65,p.z));
 if(i==6&&abs(n.z)>.9)c*=.28;
 float fog=1.-exp(-.045*pow(max(0.,d-1.65),2.22));
 vec3 mist=deep?vec3(.004,.0015,.026):vec3(.018,.002,.024);
 c=mix(c,mist,fog);frag=vec4(pow(max(c,vec3(0)),vec3(.5)),1.-smoothstep(9.0,12.0,-v.z));
}
`);
g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));g.useProgram(program);
const uniform=k=>g.getUniformLocation(program,k),vec=(k,a)=>g.uniform3fv(uniform(k),a);
vec('col[0]',mats.flatMap(m=>m.slice(0,3)));vec('params[0]',mats.flatMap(m=>m.slice(3)));
g.enable(g.DEPTH_TEST);g.bindTexture(g.TEXTURE_2D,g.createTexture());
g.texImage2D(g.TEXTURE_2D,0,g.RGB8,512,512,0,g.RGB,g.UNSIGNED_BYTE,Uint8Array.from(atob(room.tex),x=>x.charCodeAt(0)));
g.generateMipmap(g.TEXTURE_2D);

const loc=Object.fromEntries(['motion','plane','limits','tier0','clock','deep','groupID'].map(k=>[k,uniform(k)]));
g.clearColor(0,0,0,0);
if(g.getError()!==g.NO_ERROR)throw Error('Shaft GPU upload failed');
return {
 draw(ctx,{depth,F,sway,dy,vx,vy,lookDown,L,up,exiting,t}){
  if(failed||g.isContextLost())return false;
  const lo=Math.max(32,up&&!exiting?32:-depth);
  const hi=Math.min(1200,(up?!exiting:exiting)?L-depth:1200);
  if(hi<=lo)return true;
  const first=Math.floor((depth+lo-21)/300);
  const count=Math.ceil((depth+hi+21)/300)-first;
  try{
   g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   g.uniform4f(loc.motion,depth,vx,vy,0);
   g.uniform4f(loc.plane,sway,dy,F,lookDown);
   g.uniform2f(loc.limits,lo,hi);
   g.uniform1f(loc.tier0,first);
   g.uniform1f(loc.clock,t);
   g.uniform1i(loc.deep,up?0:1);
   for(let j=0;j<models.length;j++){
    const {a,n}=models[j];
    g.bindVertexArray(a);g.uniform1i(loc.groupID,j);
    g.drawElementsInstanced(g.TRIANGLES,n,g.UNSIGNED_INT,0,count*10);
   }
   ctx.drawImage(canvas,-270,-480,540,960);
   return true;
  }catch(error){failed=true;console.warn('Using original shaft',error);return false}
 }
};
}
function data(){
 if(globalThis.HBGShaftData)return Promise.resolve(globalThis.HBGShaftData);
 return new Promise((resolve,reject)=>{
  const el=document.createElement('script');
  el.src='./royal-shaft/mesh.js?v=1';
  el.onload=()=>{el.remove();resolve(globalThis.HBGShaftData)};
  el.onerror=()=>{el.remove();reject(Error('Shaft mesh missing'))};
  document.head.appendChild(el);
 });
}
function prepare(half=false){
 if(!pending)pending=data().then(room=>build(room,half)).catch(e=>{console.warn('Using original shaft',e);return null});
 return pending;
}
return {prepare};
})();
