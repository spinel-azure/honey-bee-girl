export function legacyCourse(){
 const S=Math.sin,pi=Math.PI,floorY=812;
  const items=Array.from({length:60},(_,i)=>{
 let a=(i%10)/9,k=i/10|0
 let [u,v]=[
 [270+146*S(pi*a),floorY],
 [270-164*S(pi*a),floorY-368*S(pi*a/2)],
 [270+168*S(2*pi*a),416-146*S(pi*a)],
 [270-162*S(pi*a),416+396*a],
 [270+170*S(2*pi*a),floorY],
 [270-160*S(2*pi*a),floorY-475*S(pi*a)]
 ][k]
 return {u,v,at:[1,6.2,10.3,16.2,20.3,26][k]+a*3.45,id:i}
 })
 ;[5.3,15.3,25.3].forEach((at,i)=>items.push({at,id:60+i,u:270,v:i===1?416:812,dir:i===1?-1:1,item:i===1?'BOMB':'HP',speed:1,bee:true}))
 items.sort((a,b)=>a.at-b.at)
 return {name:'Prototype 026',duration:30,camera:{...DEFAULT_CAMERA},items};
}
const DEFAULT_CAMERA = {on:true,ground:580,sky:340,lag:.24,zoom:92};
const finite = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
const altitude = {
  ground:()=>812, low:()=>646, mid:()=>492, high:()=>306,
  up:q=>812-506*q, down:q=>306+506*q,
  wave:q=>416-110*Math.cos(q*Math.PI*2), custom:(_,o)=>o.y,
};
export function compileCourse(project) {
  if (!project || project.version!==1 || typeof project.name!=='string' || project.name.length>50 ||
      !finite(project.duration,5,180) || !Array.isArray(project.objects) || project.objects.length>150) {
    throw new Error('Invalid Sky Dash course');
  }
  const camera = {...DEFAULT_CAMERA};
  if (project.camera !== undefined) {
    const input = project.camera;
    if (!input || typeof input!=='object' || Array.isArray(input) ||
        (input.on!==undefined && typeof input.on!=='boolean')) throw new Error('Invalid camera');
    for (const [key,min,max] of [['ground',194,812],['sky',194,812],['lag',0,2],['zoom',50,150]]) {
      if (input[key]!==undefined && !finite(input[key],min,max)) throw new Error('Invalid camera '+key);
    }
    for (const key of Object.keys(camera)) if (input[key]!==undefined) camera[key]=input[key];
  }
  const items = [];
  project.objects.forEach((o,k) => {
    const invalid = () => { throw new Error('Invalid course object '+(k+1)); };
    if (!o || !finite(o.a,0,project.duration)) invalid();
    if (o.type==='bee') {
      if (o.a<2 || !finite(o.x,53,487) || !finite(o.y,194,812) ||
          ![1,-1].includes(o.dir) || !['HP','BOMB'].includes(o.item) ||
          !finite(o.speed,.6,2) || o.points) invalid();
      items.push({k,bee:true,u:o.x,v:o.y,at:o.a,item:o.item,dir:o.dir,speed:o.speed});
      return;
    }
    if (o.type!=='gem' || !finite(o.b,o.a+.09999,project.duration) ||
        !Number.isInteger(o.n) || !finite(o.n,1,80) ||
        !Array.isArray(o.points) || !finite(o.points.length,2,100) ||
        !o.points.every(x=>finite(x,53,487)) || !Object.hasOwn(altitude,o.alt) ||
        (o.alt==='custom' && !finite(o.y,194,812))) invalid();
    for (let i=0;i<o.n;i++) {
      const q=o.n===1?0:i/(o.n-1),f=q*(o.points.length-1),j=Math.min(o.points.length-2,Math.floor(f));
      const u=o.points[j]+(o.points[j+1]-o.points[j])*(f-j);
      items.push({k,u,v:altitude[o.alt](q,o),at:o.a+q*(o.b-o.a)});
    }
  });
  items.sort((a,b)=>a.at-b.at).forEach((o,id)=>o.id=id);
  return {name:project.name,duration:project.duration,camera,items};
}
