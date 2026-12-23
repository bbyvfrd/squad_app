/* onboarding-3d.js — SQUAD first-run scenes, modelled and animated in code.
   planet · 01 · the ball is scanned from sport to sport, then the pin lands on a game
   locker · 02 · a gap on the team rail; your shirt drops in and settles
   weekly · 03 · the squad comes out, plays one real point, and holds the moment
   Every scene is a single take: it plays once, eases to a stop and stays as a still.
   It plays again when the slide comes back into view, or on a tap.
   One shared WebGL renderer draws every phone, so any number of artboards
   costs a single GPU context. Usage: SquadStage.mount(hostEl, 'planet', onPhase) → unmount(). */
;(function(){
const T = window.SQ_THREE;
if(!T) return;

/* ---------- palette · SQUAD ramps ---------- */
const C = { terra3:'#F26B49', terra5:'#EE4721', terra6:'#C5371A',
  steel1:'#D6DBE0', steel2:'#BEC4CE', steel3:'#8E96A1', steel4:'#6B7480', steel5:'#3A4550', steel6:'#1D3444', steel7:'#13222C', steel8:'#0C1820', steel9:'#060D14',
  linen0:'#FAF8F1', linen1:'#F5F2E9', linen2:'#EBE7DB', linen3:'#D8D4CA', linen4:'#B5B0A2' };

/* ---------- timing ---------- */
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const seg=(t,a,b)=>clamp((t-a)/(b-a));
const mix=(a,b,k)=>a+(b-a)*k;
const outQuart=x=>1-Math.pow(1-x,4);
const inCubic=x=>x*x*x;
const inOut=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const settle=x=>x<=0?0:x>=1?1:1-Math.exp(-6.5*x)*Math.cos(9*x)*(1-x);   /* weighty landing */
const TAU=Math.PI*2;
let seed=7; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };

/* ---------- materials & geometry helpers ---------- */
function vinyl(color,o={}){ return new T.MeshPhysicalMaterial({ color, roughness:.48, metalness:0, clearcoat:.35, clearcoatRoughness:.35, ...o }); }
function matte(color,o={}){ return new T.MeshStandardMaterial({ color, roughness:.78, metalness:0, ...o }); }
function metal(color,o={}){ return new T.MeshStandardMaterial({ color, roughness:.24, metalness:.9, ...o }); }
const rbox=(w,h,d,r=.05,s=4)=>new T.RoundedBoxGeometry(w,h,d,s,Math.min(r,w/2-1e-4,h/2-1e-4,d/2-1e-4));
function mesh(g,m,cast=true,recv=true){ const o=new T.Mesh(g,m); o.castShadow=cast; o.receiveShadow=recv; return o; }
function at(g,x=0,y=0,z=0,rx=0,ry=0,rz=0){ const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)); m.setPosition(x,y,z); g.applyMatrix4(m); return g; }
function join(list){ return T.mergeGeometries(list.map(g=>{ const n=g.index?g.toNonIndexed():g; for(const k of Object.keys(n.attributes)) if(k!=='position'&&k!=='normal') n.deleteAttribute(k); return n; })); }
function glowTexture(){ const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d'); const g=x.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.35,'rgba(255,255,255,.55)'); g.addColorStop(.7,'rgba(255,255,255,.14)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,128,128); return new T.CanvasTexture(c); }
let _glow; const glow=()=>_glow||(_glow=glowTexture());

/* ---------- the match ball · truncated icosahedron, 32 puffed panels ---------- */
let _faces;
function ballFaces(){
  if(_faces) return _faces;
  const p=(1+Math.sqrt(5))/2, V=[];
  for(const s of [-1,1]) for(const u of [-1,1]) V.push([0,s,u*p],[s,u*p,0],[u*p,0,s]);
  const v=V.map(a=>new T.Vector3(...a)), E=2.001, tris=[], nb=v.map(()=>[]);
  for(let i=0;i<12;i++) for(let j=0;j<12;j++) if(i!==j&&v[i].distanceTo(v[j])<E) nb[i].push(j);
  for(let i=0;i<12;i++) for(let j=i+1;j<12;j++) for(let k=j+1;k<12;k++) if(nb[i].includes(j)&&nb[i].includes(k)&&nb[j].includes(k)) tris.push([i,j,k]);
  const third=(a,b)=>v[a].clone().lerp(v[b],1/3);
  const order=(pts)=>{ const c=pts.reduce((s,q)=>s.add(q),new T.Vector3()).divideScalar(pts.length), n=c.clone().normalize();
    const x=pts[0].clone().sub(c).normalize(), y=n.clone().cross(x);
    pts.sort((a,b)=>{ const A=a.clone().sub(c),B=b.clone().sub(c); return Math.atan2(A.dot(y),A.dot(x))-Math.atan2(B.dot(y),B.dot(x)); });
    return { n, pts, x, y }; };
  const pent=v.map((_,i)=>order(nb[i].map(j=>third(i,j))));
  const hex=tris.map(([a,b,c])=>order([third(a,b),third(b,a),third(b,c),third(c,b),third(c,a),third(a,c)]));
  return (_faces={pent,hex});
}
function panelGeometry(face,{gap=.035,puff=.03,edge=.055,rings=12,per=10}={}){
  const c=face.n.clone(), pts=face.pts.map(p=>p.clone().normalize()), N=pts.length, rim=[];
  /* rounded polygon outline in the tangent direction space */
  for(let i=0;i<N;i++){ const a=pts[i],b=pts[(i+1)%N],z=pts[(i+2)%N];
    for(let k=0;k<per;k++){ const u=k/per; if(u<.8) rim.push(a.clone().lerp(b,.12+u*.95)); else { const w=(u-.8)/.2; const p0=a.clone().lerp(b,.88),p2=b.clone().lerp(z,.12); rim.push(p0.multiplyScalar((1-w)*(1-w)).add(b.clone().multiplyScalar(2*w*(1-w))).add(p2.multiplyScalar(w*w))); } } }
  const M=rim.length, pos=[], idx=[];
  for(let r=0;r<=rings;r++){ const t=1-Math.pow(1-r/rings,1.9);
    const s=t*(1-gap), rad=1+puff*(1-t*t)-edge*Math.pow(t,16);
    for(let i=0;i<M;i++){ const q=c.clone().lerp(rim[i],s).normalize().multiplyScalar(rad); pos.push(q.x,q.y,q.z); } }
  for(let r=0;r<rings;r++) for(let i=0;i<M;i++){ const a=r*M+i,b=r*M+(i+1)%M,d=a+M,e=b+M; idx.push(a,d,e,a,e,b); }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function makeBall(hexMat,pentMat,seamMat,o){
  const f=ballFaces(), G=new T.Group();
  G.add(mesh(join(f.hex.map(x=>panelGeometry(x,o))),hexMat), mesh(join(f.pent.map(x=>panelGeometry(x,o))),pentMat), mesh(new T.SphereGeometry(.968,48,32),seamMat));
  return G;
}

/* ---------- mini courts · slab, painted lines, furniture ---------- */
const bar=(x,z,w,d,y,h=.012)=>at(new T.BoxGeometry(w,h,d),x,y,z);
const ring=(x,z,r,y,a=TAU,rot=0,w=.007)=>{ const g=new T.TorusGeometry(r,w,6,40,a); g.rotateZ(rot); return at(g,x,y,z,-Math.PI/2); };
function goalGeo(w,h,d,r=.009){ const P=(a,b)=>{ const A=new T.Vector3(...a),B=new T.Vector3(...b); const g=new T.CapsuleGeometry(r,A.distanceTo(B),3,8); const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize()); g.applyQuaternion(q); const m=A.add(B).multiplyScalar(.5); g.translate(m.x,m.y,m.z); return g; };
  const a=w/2; return join([P([0,0,-a],[0,h,-a]),P([0,0,a],[0,h,a]),P([0,h,-a],[0,h,a]),P([0,h,-a],[d,0,-a]),P([0,h,a],[d,0,a]),P([d,0,-a],[d,0,a])]); }
function pitchLines(L,W,y,w){ const a=L/2-.03*L,b=W/2-.045*W, bw=W*.27, bd=L*.15; const l=[bar(0,-b,2*a,w,y),bar(0,b,2*a,w,y),bar(-a,0,w,2*b+w,y),bar(a,0,w,2*b+w,y),bar(0,0,w,2*b,y),ring(0,0,W*.15,y,TAU,0,w/2),at(new T.CylinderGeometry(w*1.3,w*1.3,.012,16),0,y,0)];
  for(const s of [-1,1]) l.push(bar(s*(a-bd),0,w,2*bw,y),bar(s*(a-bd/2),-bw,bd,w,y),bar(s*(a-bd/2),bw,bd,w,y)); return join(l); }
function court(kind,m){
  const G=new T.Group(), y=.071, line=m.line;
  const slab=(L,W,mat)=>{ const s=mesh(rbox(L,.07,W,.03,3),mat); s.position.y=.035; G.add(s); };
  if(kind==='football'){ slab(.6,.42,m.turf); G.add(mesh(pitchLines(.6,.42,y,.011),line,false)); for(const s of [-1,1]){ const g=mesh(goalGeo(.15,.085,.045),line); g.position.set(s*.278,.07,0); if(s<0) g.rotation.y=Math.PI; G.add(g); } }
  if(kind==='basketball'){ slab(.54,.36,m.clay); G.add(mesh(join([bar(0,-.155,.48,.01,y),bar(0,.155,.48,.01,y),bar(-.24,0,.01,.32,y),bar(.24,0,.01,.32,y),bar(0,0,.01,.31,y),ring(0,0,.05,y,TAU,0,.005),ring(-.24,0,.115,y,Math.PI,-Math.PI/2,.005),ring(.24,0,.115,y,Math.PI,Math.PI/2,.005)]),line,false));
    for(const s of [-1,1]){ G.add(mesh(join([at(new T.CapsuleGeometry(.011,.16,3,8),s*.262,.15,0),at(rbox(.014,.075,.12,.006,2),s*.245,.235,0)]),line)); G.add(mesh(at(new T.TorusGeometry(.028,.006,8,20),s*.208,.205,0,Math.PI/2),m.dark)); } }
  if(kind==='tennis'){ slab(.56,.32,m.slate); G.add(mesh(join([bar(0,-.125,.48,.01,y),bar(0,.125,.48,.01,y),bar(0,-.09,.48,.008,y),bar(0,.09,.48,.008,y),bar(-.24,0,.01,.26,y),bar(.24,0,.01,.26,y),bar(-.12,0,.008,.18,y),bar(.12,0,.008,.18,y),bar(0,0,.24,.008,y)]),line,false)); G.add(mesh(join([at(rbox(.012,.05,.3,.005,2),0,.1,0),at(new T.CapsuleGeometry(.009,.07,3,8),0,.1,-.15),at(new T.CapsuleGeometry(.009,.07,3,8),0,.1,.15)]),line)); }
  if(kind==='volleyball'){ slab(.56,.34,m.turf); G.add(mesh(join([bar(0,-.135,.48,.01,y),bar(0,.135,.48,.01,y),bar(-.24,0,.01,.28,y),bar(.24,0,.01,.28,y),bar(-.08,0,.008,.27,y),bar(.08,0,.008,.27,y)]),line,false)); G.add(mesh(join([at(rbox(.012,.055,.32,.005,2),0,.185,0),at(new T.CapsuleGeometry(.010,.13,3,8),0,.14,-.16),at(new T.CapsuleGeometry(.010,.13,3,8),0,.14,.16)]),line)); }
  return G;
}
function pinGeo(){ /* chunky extruded map pin, tip at origin, height ~1 */
  const s=new T.Shape(), R=.3, cy=.62; s.moveTo(0,.05); s.bezierCurveTo(-.05,.16,-R,.36,-R,cy); s.absarc(0,cy,R,Math.PI,0,true); s.bezierCurveTo(R,.36,.05,.16,0,.05);
  const h=new T.Path(); h.absarc(0,cy,.125,0,TAU,false); s.holes.push(h);
  const g=new T.ExtrudeGeometry(s,{depth:.14,bevelEnabled:true,bevelThickness:.05,bevelSize:.05,bevelSegments:6,curveSegments:40}); g.translate(0,0,-.07); return g; }

/* ---------- light rig ---------- */
function rig(scene,{key=2.6,pos=[4,8,6],span=4,rim=2.2,rimPos=[-5,4,-6],env=.55,map=2048,radius=5}={}){
  const k=new T.DirectionalLight('#FFF6EA',key); k.position.set(...pos); k.castShadow=true; k.shadow.mapSize.set(map,map); const s=k.shadow.camera; s.left=s.bottom=-span; s.right=s.top=span; s.near=.5; s.far=30; k.shadow.radius=radius; k.shadow.bias=-.0004; k.shadow.normalBias=.022;
  const r=new T.DirectionalLight('#CFE0F0',rim); r.position.set(...rimPos);
  scene.add(k,k.target,r,r.target); scene.environmentIntensity=env; return {key:k,rim:r};
}
const lookFrom=(cam,p,q)=>{ cam.position.set(...p); cam.lookAt(...q); };

/* =====================================================================
   the four balls · same radius, so one can be scanned into the next
   ===================================================================== */
const NOISE=`varying vec3 vOP; vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float cell(vec3 p){ vec3 i=floor(p),f=fract(p); float d=1.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 r=g+h3(i+g)*.8-f; d=min(d,dot(r,r)); } return d; }
  float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=mix(mix(h3(i).x,h3(i+vec3(1,0,0)).x,f.x),mix(h3(i+vec3(0,1,0)).x,h3(i+vec3(1,1,0)).x,f.x),f.y), b=mix(mix(h3(i+vec3(0,0,1)).x,h3(i+vec3(1,0,1)).x,f.x),mix(h3(i+vec3(0,1,1)).x,h3(i+vec3(1,1,1)).x,f.x),f.y); return mix(a,b,f.z); }`;
function skin(m,glsl){ /* surface detail in object space: pebbles or felt */
  m.onBeforeCompile=s=>{ s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+NOISE).replace('#include <color_fragment>','#include <color_fragment>\n'+glsl); };
  m.customProgramCacheKey=()=>glsl; return m; }
const PEBBLE='float pb=smoothstep(.02,.22,cell(vOP*30.)); diffuseColor.rgb*=mix(1.10,.80,pb);';
const FELT='float ft=vn(vOP*vec3(26.,44.,26.))*.55+vn(vOP*78.)*.45; diffuseColor.rgb*=mix(.80,1.14,ft);';
function basketball(ballM,seamM){ const G=new T.Group(), w=.016, seams=[at(new T.TorusGeometry(1.0,w,10,120)),at(new T.TorusGeometry(1.0,w,10,120),0,0,0,0,Math.PI/2)];
  for(const s of [-1,1]){ const p=[]; for(let i=0;i<=90;i++){ const a=i/90*TAU; p.push(new T.Vector3(s*(.62+.17*Math.cos(2*a)),.78*Math.sin(a),.78*Math.cos(a)).normalize()); } seams.push(new T.TubeGeometry(new T.CatmullRomCurve3(p,true),160,w,10,true)); }
  G.add(mesh(new T.SphereGeometry(1,96,64),ballM),mesh(join(seams),seamM)); return G; }
function tennisBall(ballM,seamM){ const G=new T.Group(), p=[]; for(let i=0;i<140;i++){ const a=i/140*TAU, b=.44; p.push(new T.Vector3(Math.cos(a)*(1-b)+Math.cos(3*a)*b*.6,Math.sin(a)*(1-b)-Math.sin(3*a)*b*.6,Math.sin(2*a)*.75).normalize().multiplyScalar(.988)); }
  G.add(mesh(new T.SphereGeometry(1,96,64),ballM),mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p,true),220,.044,10,true),seamM)); return G; }
function volleyball(mats,seamM,n=14){ /* six faces of three curved strips, each face turned a quarter */
  const G=new T.Group(), lists=mats.map(()=>[]), ax=[[0,1,2],[1,2,0],[2,0,1]], warp=x=>Math.tan(x*Math.PI/4);
  ax.forEach((A,fi)=>{ for(const s of [-1,1]) for(let k=0;k<3;k++){ const pos=[],idx=[], g=.022;
      for(let i=0;i<=n*2;i++) for(let j=0;j<=n;j++){ const e=x=>{ const q=x*2-1; return Math.sign(q)*(1-Math.pow(1-Math.abs(q),1.7)); };
        const lu=e(i/(n*2)), lv=e(j/n), u=lu*(1-g), v=-1+(2/3)*(k+.5+lv*.5*(1-g*3)); const q=[0,0,0]; q[A[0]]=s; q[A[1]]=warp(u); q[A[2]]=warp(v);
        const r=1+.022*(1-lv*lv)*(1-lu*lu*lu*lu)-.05*Math.pow(Math.max(Math.abs(lu),Math.abs(lv)),18); const c=new T.Vector3(...q).normalize().multiplyScalar(r); pos.push(c.x,c.y,c.z); }
      for(let i=0;i<n*2;i++) for(let j=0;j<n;j++){ const a=i*(n+1)+j,b=a+1,c=a+n+1,d=c+1; s>0?idx.push(a,c,d,a,d,b):idx.push(a,d,c,a,b,d); }
      const geo=new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(pos,3)); geo.setIndex(idx); geo.computeVertexNormals(); lists[k===1?(fi===1?2:1):0].push(geo); } });
  lists.forEach((l,i)=>l.length&&G.add(mesh(join(l),mats[i]))); G.add(mesh(new T.SphereGeometry(.966,64,40),seamM)); return G; }
const TENNIS='#D2CC6C';   /* tennis identity tint from the design system */
function gameBall(kind,o={}){ const big=o.big;
  if(kind==='football') return makeBall(vinyl(C.linen1,{roughness:.52}),vinyl(C.steel6),matte(C.steel8),big?{}:{rings:7,per:8});
  if(kind==='basketball'){ const m=vinyl(C.terra5,{roughness:.62,clearcoat:.12}); return basketball(big?skin(m,PEBBLE):m,matte(C.steel8)); }
  if(kind==='tennis'){ const m=new T.MeshPhysicalMaterial({color:TENNIS,roughness:.95,sheen:.6,sheenRoughness:.5,sheenColor:'#FFFDE0'}); return tennisBall(big?skin(m,FELT):m,matte(C.linen0)); }
  return volleyball([vinyl(C.linen1,{roughness:.5}),vinyl(C.steel6),vinyl(C.terra5)],matte(C.steel8),big?16:8); }

/* =====================================================================
   the squad · chunky figures, feet at y=0, about 1.75 tall
   ===================================================================== */
let _fig; const _mat={}; const mat=c=>_mat[c]||(_mat[c]=vinyl(c));
function figGeo(){ if(_fig) return _fig;
  const taper=(g,f)=>{ const p=g.attributes.position; for(let i=0;i<p.count;i++){ const k=f(p.getY(i)); p.setX(i,p.getX(i)*k[0]); p.setZ(i,p.getZ(i)*k[1]); } g.computeVertexNormals(); return g; };
  const two=f=>join([f(-1),f(1)]), P=Math.PI;
  return (_fig={
    shoes:two(s=>at(rbox(.215,.15,.35,.07,5),s*.135,.075,.045)),
    legs:two(s=>at(new T.CapsuleGeometry(.088,.30,6,18),s*.13,.32,0)),
    shorts:at(taper(rbox(.53,.30,.36,.11,6),y=>[mix(1.03,.92,clamp((y+.15)/.3)),1]),0,.60,0),
    torso:at(taper(rbox(.62,.60,.38,.17,8),y=>[mix(.80,1.03,clamp((y+.3)/.6)),mix(.9,1,clamp((y+.3)/.6))]),0,.98,0),
    sleeve:at(new T.CapsuleGeometry(.098,.10,6,18),0,-.05,0), arm:join([at(new T.CapsuleGeometry(.072,.28,6,16),0,-.23,0),at(new T.SphereGeometry(.09,20,14),0,-.42,0)]),
    head:join([at(new T.SphereGeometry(.225,36,28),0,1.56,0),at(new T.CylinderGeometry(.085,.10,.14,20),0,1.32,0)]),
    band:at(new T.TorusGeometry(.212,.034,10,40),0,1.625,0,P/2+.10),
    hair:at(new T.SphereGeometry(.24,32,20,0,TAU,0,P*.46),0,1.575,-.012,-.28),
    bun:join([at(new T.SphereGeometry(.24,32,20,0,TAU,0,P*.46),0,1.575,-.012,-.28),at(new T.SphereGeometry(.10,20,14),0,1.80,-.10)]),
    cap:join([at(new T.SphereGeometry(.243,32,20,0,TAU,0,P*.44),0,1.60,0,.02),at(rbox(.33,.035,.24,.017,3),0,1.655,.26,.10)]) }); }
const SKIN=[C.linen3,'#A98B73','#7A5D4A',C.linen4,'#C9A98E','#5B463A'], HATS=['band','hair','bun','cap','hair','band','bun','hair','cap'];

/* =====================================================================
   01 · DISCOVER · scan the ball, find the game
   ===================================================================== */
function planet(){
  const S=new T.Scene(), cam=new T.PerspectiveCamera(27,1,.1,60), root=new T.Group(); S.add(root);
  const L=rig(S,{key:2.6,pos:[-3.2,6,6.5],span:2.4,rim:3.4,rimPos:[4.5,3,-5],env:.5});
  const m={ line:matte(C.linen1,{roughness:.6}), turf:vinyl(C.steel5), clay:vinyl(C.steel6), slate:vinyl(C.steel5), dark:vinyl(C.terra5), glass:null };
  const kinds=['football','basketball','tennis','volleyball'], N=4, front=new T.Vector3(.02,.70,.72).normalize(), Y=new T.Vector3(0,1,0);
  const stand=(o,dir,yaw,h=1.005)=>{ const X=new T.Vector3(1,0,0).applyAxisAngle(dir,yaw); X.addScaledVector(dir,-X.dot(dir)).normalize(); o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X,dir,X.clone().cross(dir))); o.position.copy(dir).multiplyScalar(h); };
  const upright=new T.Quaternion().setFromUnitVectors(Y,new T.Vector3(0,1,-.10).normalize());

  /* cut planes: the old ball lives ahead of the scan, the new one behind it */
  const dir=new T.Vector3(.30,-1,.10).normalize(), pOld=new T.Plane(dir.clone(),0), pNew=new T.Plane(dir.clone().negate(),0), cutOld=[pOld], cutNew=[pNew], cutNone=[new T.Plane(new T.Vector3(0,1,0),99)];
  const more=[[-.78,.24,.58],[.80,.06,.60]].map(a=>new T.Vector3(...a).normalize());
  const pg=pinGeo(), quiet=vinyl(C.steel1);
  const worlds=kinds.map((k,i)=>{ const G=new T.Group(), skin=gameBall(k,{big:true}); G.add(skin); skin.rotation.set(...[[0,0,0],[.35,.5,.25],[.2,.9,.4],[.42,.62,.1]][i]); root.add(G);
    const mats=[]; skin.traverse(o=>{ if(o.material&&!mats.includes(o.material)) mats.push(o.material); });
    const main=court(k,m); stand(main,front,[.50,-.45,.42,-.42][i]); G.add(main);
    const near=more.map((d,j)=>{ const c=court(k,m), p=mesh(pg,quiet); stand(c,d,[.5,-.6,.2][(i+j)%3]); /* stand clear of the ball: lean outward from the surface, face the camera */ const v=d.clone().addScaledVector(Y,1.15).normalize(), fz=new T.Vector3(0,.12,1); fz.addScaledVector(v,-fz.dot(v)).normalize(); p.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v.clone().cross(fz),v,fz)); p.position.copy(d).multiplyScalar(1.075); G.add(c,p); return {c,p}; });
    return {G,skin,mats,main,near}; });

  const pin=mesh(pg,vinyl(C.terra5,{roughness:.38,clearcoat:.6})), pinG=new T.Group(); pinG.add(pin); root.add(pinG); pinG.quaternion.copy(upright); pinG.position.copy(front).multiplyScalar(1.08);
  const pulses=[0,1].map(()=>{ const r=mesh(new T.RingGeometry(.93,1,72),new T.MeshBasicMaterial({color:C.terra5,transparent:true,side:T.DoubleSide,depthWrite:false}),false,false); r.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),front); r.position.copy(front).multiplyScalar(1.10); root.add(r); return r; });
  const scan=mesh(new T.TorusGeometry(1,.020,12,160),new T.MeshBasicMaterial({color:C.terra5}),false,false); scan.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),dir); root.add(scan);

  /* three quick scans, then the last ball fills with games */
  const SCAN=[.18,.80,1.42], LEN=.66, SET=2.02, HIT=2.62, axis=new T.Vector3(.18,1,.05).normalize(), e=new T.Euler(), q=new T.Quaternion();
  return { scene:S, cam, dur:3.7, lights:L, bg:{light:C.steel7,dark:C.steel8}, theme(){},
    update(t,px,py){
      let n=0; SCAN.forEach((a,i)=>{ if(t>=a) n=i+1; }); const prev=Math.max(n-1,0), sweep=n?inOut(seg(t,SCAN[n-1],SCAN[n-1]+LEN)):1, wiping=n>0&&sweep<1, d=mix(-1.12,1.12,sweep);
      const turn=outQuart(seg(t,0,2.7))*TAU*2; e.set(py*.10,px*.18-(1-outQuart(seg(t,0,2.4)))*.25,0);
      worlds.forEach((w,i)=>{ const now=i===n, old=i===prev&&wiping; w.G.visible=now||old; if(!w.G.visible) return;
        w.G.quaternion.setFromEuler(e); w.skin.userData.q=w.skin.userData.q||w.skin.quaternion.clone(); q.setFromAxisAngle(axis,turn); w.skin.quaternion.copy(w.skin.userData.q).premultiply(q);
        const cut=wiping?(now?cutNew:cutOld):cutNone; w.mats.forEach(x=>{ x.clippingPlanes=cut; });
        const grow=a=>i===N-1?settle(seg(t,a,a+.5)):0, g0=grow(SET); w.main.scale.setScalar(Math.max(1.32*g0,.0001)); w.main.visible=g0>.001;
        w.near.forEach((x,j)=>{ const g=grow(SET+.16+j*.12), h=grow(SET+.32+j*.12); x.c.scale.setScalar(Math.max(.80*g,.0001)); x.c.visible=g>.001; x.p.scale.setScalar(Math.max(.36*h,.0001)); x.p.visible=h>.001; }); });
      pOld.constant=-d; pNew.constant=d;                                      /* world-space planes */
      scan.visible=wiping&&Math.abs(d)<1.03; scan.position.copy(dir).multiplyScalar(d); scan.scale.setScalar(Math.sqrt(Math.max(1.075-d*d,.0004)));
      const H=.27, land=seg(t,HIT-.40,HIT), up=H*(1-inCubic(land)), hit=seg(t,HIT,HIT+.6), sq=hit>0&&hit<1?Math.sin(hit*Math.PI*3)*Math.exp(-4*hit)*.2:0;
      pin.position.y=up; pin.scale.set(.62*(1+sq),.62*(1-sq),.62*(1+sq)); pin.rotation.y=.16+px*.3-TAU*2*(1-outQuart(seg(t,0,HIT)));
      pulses.forEach((r,i)=>{ const p=seg(t,HIT-.02+i*.16,HIT+.80+i*.16), k=outQuart(p); r.scale.setScalar(.08+k*.46); r.material.opacity=p>0&&p<1?(1-p)*.95:0; });
      lookFrom(cam,[px*.5,1.15+py*.4,8.35],[0,.25,0]);
      return n;
    } };
}


/* =====================================================================
   03 · ORGANIZE · one court, every sport, every week
   ===================================================================== */
const CL=4.2, CW=2.72;
function paintCourt(kind){ const s=300, c=document.createElement('canvas'); c.width=CL*s; c.height=CW*s; const x=c.getContext('2d'); const W=c.width,H=c.height,cx=W/2,cy=H/2,u=s; const box=(X,Y,w,h,f)=>{ x.fillStyle=f; x.fillRect(cx+X*u,cy+Y*u,w*u,h*u); }, str=(X,Y,w,h)=>x.strokeRect(cx+X*u,cy+Y*u,w*u,h*u), ln=(a,b,d,e)=>{ x.beginPath(); x.moveTo(cx+a*u,cy+b*u); x.lineTo(cx+d*u,cy+e*u); x.stroke(); }, arc=(X,Y,r,a=0,b=TAU,fill)=>{ x.beginPath(); x.arc(cx+X*u,cy+Y*u,r*u,a,b); fill?x.fill():x.stroke(); };
  x.lineWidth=.032*u; const P=Math.PI/2;
  if(kind==='football'){ for(let i=0;i<8;i++) box(-CL/2+i*CL/8,-CW/2,CL/8+.01,CW,i%2?C.steel5:'#34404B'); x.strokeStyle=C.linen0; str(-1.95,-1.22,3.9,2.44); ln(0,-1.22,0,1.22); arc(0,0,.42); x.fillStyle=C.linen0; arc(0,0,.04,0,TAU,1); for(const s of [-1,1]){ str(s>0?1.33:-1.95,-.75,.62,1.5); str(s>0?1.70:-1.95,-.42,.25,.84); } }
  if(kind==='basketball'){ box(-CL/2,-CW/2,CL,CW,C.linen4); box(-1.95,-1.22,3.9,2.44,C.linen3); for(const s of [-1,1]) box(s>0?1.13:-1.95,-.40,.82,.80,C.terra5); x.fillStyle=C.terra5; arc(0,0,.36,0,TAU,1); x.strokeStyle=C.steel7; str(-1.95,-1.22,3.9,2.44); ln(0,-1.22,0,1.22); arc(0,0,.36); for(const s of [-1,1]){ str(s>0?1.13:-1.95,-.40,.82,.80); s>0?arc(1.13,0,.36,P,P*3):arc(-1.13,0,.36,-P,P); s>0?arc(1.72,0,1.02,P,P*3):arc(-1.72,0,1.02,-P,P); } }
  if(kind==='tennis'){ box(-CL/2,-CW/2,CL,CW,C.terra6); box(-1.75,-1.0,3.5,2.0,C.terra5); x.strokeStyle=C.linen0; str(-1.75,-1.0,3.5,2.0); ln(-1.75,-.76,1.75,-.76); ln(-1.75,.76,1.75,.76); ln(-.92,-.76,-.92,.76); ln(.92,-.76,.92,.76); ln(-.92,0,.92,0); }
  if(kind==='volleyball'){ box(-CL/2,-CW/2,CL,CW,'#C6BEAA'); let q=11; const rn=()=>{ q=(q*16807)%2147483647; return q/2147483647; }; for(let i=0;i<9000;i++){ x.fillStyle=rn()<.5?'rgba(99,94,77,.16)':'rgba(250,248,241,.22)'; x.fillRect(rn()*W,rn()*H,2+rn()*3,2+rn()*3); } for(let i=0;i<70;i++){ x.fillStyle='rgba(99,94,77,.07)'; x.beginPath(); x.ellipse(rn()*W,rn()*H,20+rn()*46,10+rn()*20,rn()*3,0,TAU); x.fill(); } x.strokeStyle=C.terra5; str(-1.75,-1.05,3.5,2.1); }
  const tx=new T.CanvasTexture(c); tx.colorSpace=T.SRGBColorSpace; tx.anisotropy=8; return tx; }
/* ---------- jointed athletes · knees, elbows, planted feet, hands that meet the ball ----------
   Rig units: about 1.78 tall, feet at y=0, facing +z, right hand at -x. World scale is FS. */
const FS=.44, G0=4.25;                       /* 1 m is about .433 world units, so gravity is to scale */
const LEG=[.35,.33], ARM=[.30,.30], ANK=.075, HIP=.745;
function spl(keys,t){ /* smooth keyframes, no overshoot: [[time,[...values]],...] */
  const n=keys.length; if(t<=keys[0][0]) return keys[0][1].slice(); if(t>=keys[n-1][0]) return keys[n-1][1].slice();
  let i=0; while(t>keys[i+1][0]) i++; const [t0,a]=keys[i],[t1,b]=keys[i+1],h=t1-t0,u=(t-t0)/h;
  const slope=(j,k)=>(keys[j+1][1][k]-keys[j][1][k])/(keys[j+1][0]-keys[j][0]);
  const tan=(j,k)=>{ if(j===0||j===n-1) return 0; const p=slope(j-1,k),q=slope(j,k); return p*q<=0?0:2*p*q/(p+q); };
  return a.map((v,k)=>{ const m0=tan(i,k)*h,m1=tan(i+1,k)*h,u2=u*u,u3=u2*u; return (2*u3-3*u2+1)*v+(u3-2*u2+u)*m0+(-2*u3+3*u2)*b[k]+(u3-u2)*m1; }); }
const smooth=x=>{ x=clamp(x); return x*x*(3-2*x); };
const around=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));     /* 0→1 over a..b, 1→0 over c..d */

let _athM, _rk; const athMat=()=>_athM||(_athM=vinyl('#ffffff',{vertexColors:true}));
function tinted(list){ const gs=list.map(([g,c])=>{ const n=g.index?g.toNonIndexed():g.clone(); for(const k of Object.keys(n.attributes)) if(k!=='position'&&k!=='normal') n.deleteAttribute(k); const col=new T.Color(c), a=new Float32Array(n.attributes.position.count*3); for(let i=0;i<a.length;i+=3){ a[i]=col.r;a[i+1]=col.g;a[i+2]=col.b; } n.setAttribute('color',new T.Float32BufferAttribute(a,3)); return n; }); return T.mergeGeometries(gs); }
function athlete({jersey,shorts,skin,shoes,socks,hat,hatColor}){
  const f=figGeo(), root=new T.Group(), M=athMat(), P=Math.PI, bone=(...l)=>{ const m=mesh(tinted(l),M); root.add(m); return m; };
  const cap=(r,l)=>at(new T.CapsuleGeometry(r,l,5,14),0,-l/2,0);
  const pelvis=bone([at(f.shorts.clone(),0,-.66,0),shorts]);
  const torso=bone([at(f.torso.clone(),0,-.78,0),jersey],[at(new T.TorusGeometry(.115,.026,8,24),0,.485,0,P/2),shorts]);
  const head=bone([at(f.head.clone(),0,-1.30,0),skin],[at(f[hat].clone(),0,-1.30,0),hatColor]);
  const arms=[-1,1].map(()=>({u:bone([cap(.076,ARM[0]),skin],[cap(.100,.11),jersey]),l:bone([cap(.066,ARM[1]-.04),skin],[at(new T.SphereGeometry(.088,18,12),0,-ARM[1]-.02,0),skin])}));
  const legs=[-1,1].map(()=>({u:bone([cap(.098,LEG[0]),skin],[at(new T.CylinderGeometry(.128,.142,.20,20),0,-.11,0),shorts]),l:bone([cap(.080,LEG[1]),skin],[at(new T.CylinderGeometry(.088,.082,.15,18),0,-.255,0),socks]),f:bone([at(rbox(.18,.13,.33,.058,4),0,-.012,.055),shoes],[at(rbox(.185,.035,.335,.015,2),0,-.066,.055),C.linen0])}));
  let racket=null;
  const A=new T.Vector3(),B=new T.Vector3(),D=new T.Vector3(),E1=new T.Vector3(),Pp=new T.Vector3(),DN=new T.Vector3(0,-1,0),Q=new T.Quaternion(),Qi=new T.Quaternion(),EU=new T.Euler();
  function limb(up,lo,from,to,L,pole){ D.copy(to).sub(from); const d=clamp(D.length(),.08,L[0]+L[1]-.004); D.normalize(); const c=clamp((L[0]*L[0]+d*d-L[1]*L[1])/(2*L[0]*d),-1,1), s=Math.sqrt(1-c*c);
    Pp.copy(pole).addScaledVector(D,-pole.dot(D)).normalize(); E1.copy(D).multiplyScalar(c*L[0]).addScaledVector(Pp,s*L[0]); up.position.copy(from); up.quaternion.setFromUnitVectors(DN,A.copy(E1).normalize());
    B.copy(D).multiplyScalar(d).sub(E1).normalize(); lo.position.copy(from).add(E1); lo.quaternion.setFromUnitVectors(DN,B); return A.copy(from).addScaledVector(D,d); }
  const J=new T.Vector3(),TG=new T.Vector3(),PL=new T.Vector3(),hv=new T.Vector3();
  function set(p){
    const hy=HIP-p.crouch; pelvis.position.set(p.sway||0,hy,0); pelvis.rotation.set(p.pitch*.35,p.twist*.35,p.roll*.5);
    torso.position.set(p.sway||0,hy+.035,0); torso.rotation.set(p.pitch,p.twist,p.roll,'YXZ'); Q.setFromEuler(torso.rotation);
    head.position.set(0,.52,0).applyQuaternion(Q).add(torso.position); EU.set(clamp(p.look[1],-.7,.6),clamp(p.look[0],-1.25,1.25),0,'YXZ'); head.quaternion.setFromEuler(EU);
    for(let i=0;i<2;i++){ const s=i?1:-1, F=p.foot[i]; J.set(s*.125+(p.sway||0),hy-.01,0); TG.set(F[0],F[1]+ANK,F[2]); PL.set(s*.22,.05,1); const r=limb(legs[i].u,legs[i].l,J,TG,LEG,PL); legs[i].f.position.copy(r); legs[i].f.rotation.set(F[3]||0,s*.14,0,'YXZ');
      J.set(s*.325,.375,0).applyQuaternion(Q).add(torso.position); const H=p.hand[i]; TG.set(H[0],H[1],H[2]); PL.set(s*(p.elbow||.55),-.55,-.55); limb(arms[i].u,arms[i].l,J,TG,ARM,PL); if(!i) hv.copy(A); }
    if(racket&&racket.visible&&p.rk){ const y=TG.set(...p.rk).normalize(); PL.set(0,.25,1).addScaledVector(y,-(y.y*.25+y.z)).normalize(); J.copy(y).cross(PL); racket.position.copy(hv); racket.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(J,y,PL)); }
  }
  function giveRacket(c){ const o=[]; for(let i=0;i<=48;i++){ const a=i/48*TAU; o.push(new T.Vector3(Math.sin(a)*.150,.44-Math.cos(a)*.185,0)); }
    racket=new T.Group(); racket.add(mesh(join([new T.TubeGeometry(new T.CatmullRomCurve3(o.slice(0,-1),true),60,.020,8,true),at(new T.CapsuleGeometry(.016,.13,3,8),.045,.225,0,0,0,-.42),at(new T.CapsuleGeometry(.016,.13,3,8),-.045,.225,0,0,0,.42)]),mat(c)),mesh(at(new T.CapsuleGeometry(.030,.22,4,12),0,.02,0),mat(C.steel8)));
    const st=[]; for(let i=-3;i<=3;i++){ const k=Math.sqrt(1-Math.pow(i/4,2)); st.push(at(new T.BoxGeometry(.005,.36*k,.004),i*.037,.44,0),at(new T.BoxGeometry(.29*k,.005,.004),0,.44+i*.045,0)); } racket.add(mesh(join(st),mat(C.linen0),false)); root.add(racket); return racket; }
  root.scale.setScalar(FS); return {root,set,giveRacket}; }

/* where the ball meets the body, in rig units, for each technique */
const MEET={ kick:[-.10,0,.42], trap:[-.08,0,.40], touch:[-.10,0,.42], bump:[0,.86,.50], set:[0,1.93,.20], spike:[-.16,1.90,.26], serve:[-.20,1.92,.20], block:[0,1.84,.22], chest:[0,1.02,.42], catch:[0,1.02,.42], shot:[-.06,1.86,.20], fh:[-.94,.86,.50], bh:[.86,.86,.52], toss:[.18,1.10,.42], drop:[.22,.95,.50] };
const HOP={ spike:.50, block:.42, shot:.30 };
/* pose a technique on top of the running base. k = seconds from contact, b = ball in rig space */
function technique(kind,k,p,m,b,r){
  const L=1,R=0, put=(i,v,w)=>{ for(let j=0;j<3;j++) p.hand[i][j]=mix(p.hand[i][j],v[j],w); }, add=(o,w)=>{ for(const q in o) p[q]+=o[q]*w; };
  if(kind==='kick'){ const w=around(k,-.34,-.2,.2,.46), f=spl([[-.34,[-.14,.0,-.05,0]],[-.15,[-.13,.34,-.46,.9]],[0,[m[0],.03,m[2]-.17,.1]],[.13,[-.04,.36,.52,-.7]],[.40,[-.13,.0,.10,0]]],k); p.foot[R]=p.foot[R].map((v,j)=>mix(v,f[j],w)); const q=spl([[-.34,[0,0]],[-.14,[-.42,-.10]],[.02,[.20,.16]],[.16,[.38,.02]],[.44,[0,0]]],k); p.twist+=q[0]; p.pitch+=q[1]; p.crouch+=.03*w; put(L,[.55,1.02,mix(.35,-.25,smooth((k+.2)/.35))],w); put(R,[-.50,.95,mix(-.35,.30,smooth((k+.2)/.35))],w); }
  if(kind==='trap'){ const w=around(k,-.26,-.04,.06,.24); p.foot[R]=p.foot[R].map((v,j)=>mix(v,[m[0],.05,m[2]-.17,-.25][j],w)); p.crouch+=.05*w; }
  if(kind==='touch'){ const w=around(k,-.15,0,.02,.16); p.foot[R]=p.foot[R].map((v,j)=>mix(v,[m[0],.03,m[2]-.17,.12][j],w)); }
  if(kind==='bump'){ const w=around(k,-.42,-.12,.12,.42), d=spl([[-.4,[.10,.30]],[-.10,[.22,.34]],[.06,[.08,.18]],[.4,[0,0]]],k); p.crouch+=d[0]; p.pitch+=d[1]; const y=mix(.62,.80,smooth((k+.14)/.2)); put(L,[.055,y,.54],w); put(R,[-.055,y,.54],w); p.elbow=mix(p.elbow||.55,.1,w); }
  if(kind==='set'){ const w=around(k,-.45,-.12,.10,.40), q=spl([[-.45,[.04,0]],[-.14,[.15,-.05]],[.04,[-.0,-.12]],[.4,[0,0]]],k); p.crouch+=q[0]; p.pitch+=q[1]; const y=k<0?mix(1.55,1.74,smooth((k+.12)/.12)):1.76; put(L,[.13,y,.17],w); put(R,[-.13,y,.17],w); p.elbow=mix(.55,1.1,w); }
  if(kind==='spike'||kind==='serve'){ const w=around(k,-.60,-.30,.16,.44), h=spl([[-.6,[-.40,.8,-.30]],[-.34,[-.42,1.45,-.10]],[-.12,[-.36,1.55,-.34]],[0,[-.17,1.74,.17]],[.10,[-.02,1.30,.50]],[.26,[.10,.82,.30]],[.44,[-.3,.9,.2]]],k), l=spl([[-.6,[.4,.8,-.3]],[-.32,[.18,1.72,.22]],[-.12,[.22,1.66,.28]],[.06,[.24,1.05,.30]],[.44,[.3,.9,.2]]],k), q=spl([[-.6,[0,.12]],[-.14,[-.62,-.26]],[.02,[.10,.08]],[.14,[.42,.40]],[.44,[0,0]]],k); put(R,h,w); put(L,l,w); p.twist+=q[0]; p.pitch+=q[1]; p.elbow=1; if(kind==='spike'){ const a=around(k,-.30,-.10,.05,.26); p.foot[R]=p.foot[R].map((v,j)=>mix(v,[-.14,.26,-.38,.9][j],a)); p.foot[L]=p.foot[L].map((v,j)=>mix(v,[.14,.12,-.20,.6][j],a)); } }
  if(kind==='block'){ const w=around(k,-.42,-.16,.16,.40); put(L,[.17,1.76,.16],w); put(R,[-.17,1.76,.16],w); p.elbow=mix(.55,1.2,w); p.pitch+=.05*w; }
  if(kind==='catch'){ const w=around(k,-.34,-.06,.04,.12); put(L,[r+.05,1.0,.46],w); put(R,[-r-.05,1.0,.46],w); }
  if(kind==='chest'){ const w=around(k,-.10,0,.12,.42); put(L,[.10,1.08,.60],w); put(R,[-.10,1.08,.60],w); p.pitch+=.14*around(k,-.15,.03,.08,.35); const a=around(k,-.18,.04,.12,.42); p.foot[L]=p.foot[L].map((v,j)=>mix(v,[.15,0,.26,0][j],a)); }
  if(kind==='shot'){ const w=around(k,-.06,0,.50,.80); put(R,[-.10,1.74,.30],w); put(L,[.20,1.60,.24],around(k,-.06,0,.14,.40)); p.crouch+=.16*around(k,-.62,-.42,-.40,-.24); p.pitch-=.06*w; }
  if(kind==='fh'||kind==='bh'){ const s=kind==='fh'?1:-1, X=v=>[v[0]*s,v[1],v[2]], w=around(k,-.62,-.40,.34,.66);
    const h=spl([[-.62,[-.16,.95,.40]],[-.30,[-.58,1.10,-.26]],[-.11,[-.62,.78,-.14]],[0,[-.50,.84,.36]],[.12,[-.12,1.08,.52]],[.32,[.26,1.36,.22]],[.66,[-.16,.95,.40]]].map(([t,v])=>[t,X(v)]),k), d=spl([[-.62,[.10,.85,.50]],[-.30,[-.50,.66,-.56]],[-.11,[-.62,-.30,-.72]],[0,[-.95,.04,.30]],[.12,[-.10,.42,.90]],[.32,[.62,.30,-.72]],[.66,[.10,.85,.50]]].map(([t,v])=>[t,X(v)]),k), q=spl([[-.62,[0,.08]],[-.28,[-1.0*s,.10]],[-.10,[-.80*s,.16]],[.02,[.05*s,.10]],[.30,[.65*s,.02]],[.66,[0,.08]]],k);
    put(R,h,w); p.rk=p.rk.map((v,j)=>mix(v,d[j],w)); p.twist+=q[0]; p.pitch+=q[1]; p.crouch+=.10*around(k,-.5,-.2,-.04,.2); if(s<0) put(L,[h[0]+d[0]*.10,h[1]+d[1]*.10,h[2]+d[2]*.10],w); else put(L,spl([[-.62,[.2,.95,.42]],[-.25,[.32,1.10,.46]],[.05,[.42,.98,.05]],[.66,[.2,.95,.42]]],k),w);
    const st=around(k,-.36,-.12,.12,.40); p.foot[s>0?L:R]=p.foot[s>0?L:R].map((v,j)=>mix(v,[s*.10,0,.34,0][j],st)); p.foot[s>0?R:L]=p.foot[s>0?R:L].map((v,j)=>mix(v,[-s*.24,.03,-.20,.35][j],st)); }
  if(kind==='cheer'){ const w=around(k,0,.22,1.0,1.35), y=Math.sin(k*9)*.06; put(L,[.42,1.66+y,.14],w); put(R,[-.42,1.66-y,.14],w); p.pitch-=.10*w; }
  if(kind==='fist'){ const w=around(k,0,.18,.9,1.25), y=Math.abs(Math.sin(k*8))*.16; put(R,[-.34,1.12+y,.40],w); p.pitch+=.05*w; p.crouch+=.05*w; }
  if(kind==='wings'){ const w=around(k,0,.25,1.15,1.5); put(L,[.86,1.20,.0],w); put(R,[-.86,1.20,.0],w); }
  if(kind==='guard'){ const w=around(k,0,.3,m,m+.3); put(L,[.60,1.12+Math.sin(k*5)*.08,.26],w); put(R,[-.60,1.12-Math.sin(k*5+1)*.08,.26],w); p.crouch+=.09*w; }
  if(kind==='keeper'){ const w=around(k,0,.3,m,m+.3); put(L,[.42,.86,.32],w); put(R,[-.42,.86,.32],w); p.crouch+=.10*w; }
}

/* ---------- the four games, scripted by contacts; flight between contacts is pure ballistics ----------
   a: [time, player, technique, ballX, ballZ, faceX, faceZ] · players 0–5 play left to right, 6–11 right to left */
const RIM=[1.70,1.16,0];
const GAMES={
  /* 3×3 on one hoop: drive, kick-out, return, jump shot over the defender, rebound */
  basketball:{ r:.080, home:{0:[-.62,.10],1:[.42,-.86],2:[.92,.98],6:[-.02,.12],7:[.86,-.58],8:[1.22,.62]},
    path:{0:[[1.30,-.08,.24],[2.45,.32,.40],[4.6,.58,.42]],6:[[1.35,.42,.22],[1.85,.44,.12],[2.75,.90,.22],[4.6,1.02,.36]],1:[[1.6,.42,-.72],[2.9,.46,-.70],[4.0,1.0,-.86],[6.6,.80,-.80]],7:[[2.1,.86,-.40],[2.9,.86,-.38],[4.0,1.28,-.55],[6.6,1.15,-.50]],2:[[1.6,1.05,1.0],[3.2,.70,1.08],[4.8,1.0,.98]],8:[[1.6,1.32,.64],[3.4,1.34,.52],[4.8,1.52,.10]]},
    acts:[[1.72,0,'chest',.10,.10,.42,-.75],[2.14,1,'catch',.36,-.55,.0,.2],[2.80,1,'chest',.42,-.52,.62,.3],[3.20,0,'catch',.60,.22,.44,-.7],[3.86,0,'shot',.72,.32,1.7,0],[4.04,6,'block',.82,.36,.6,.33],[5.86,8,'catch',1.50,-.10,1.68,-.4],[5.22,0,'fist'],[5.20,1,'cheer'],[5.30,2,'cheer'],[0,6,'guard',3.4],[0,7,'guard',4.4],[0,8,'guard',4.4]],
    ball:()=>[[0,'dribble',0],[1.44,'hold',0,'dribbleTop','chest'],[1.72,'fly'],[2.14,'hold',1,'catch','chest'],[2.80,'fly'],[3.20,'hold',0,'catch','shot'],[3.86,'fly'],[4.70,'fly',RIM],[5.26,'fly',[1.69,.080,.02]],[5.86,'hold',8,'catch','catch'],[9,'end']] },
  football:{ r:.074, side:6, home:{0:[-.20,-.62],1:[-1.05,-.62],2:[-.72,.66],3:[-.05,.10],4:[-1.80,.0],6:[1.80,.0],7:[1.02,.55],8:[.95,-.50],9:[.36,.42],10:[.22,-.84]},
    path:{3:[[1.5,.10,.45],[2.8,.45,.98],[3.6,.92,1.02],[5.0,.80,.62],[6.6,.80,.62]],8:[[1.7,.98,-.55],[2.5,1.12,-.58],[3.1,1.36,-.56],[4.2,1.42,-.50]],10:[[1.2,.18,-.86],[2.4,.28,-.82],[3.2,.62,-.66],[4.2,.72,-.70]],7:[[1.7,1.05,.62],[3.2,1.30,.86],[4.4,1.35,.75]],9:[[1.3,.05,.52],[2.6,.22,.34],[3.6,.50,.30],[5.0,.35,.10]],0:[[1.6,-.02,-.60],[3.75,1.02,-.18],[5.0,.42,.80],[6.6,.42,.80]],1:[[3.7,-.35,-.20],[5.3,.10,.62],[6.6,.12,.62]],2:[[3.6,-.05,.75],[5.0,.30,1.10],[6.6,.30,1.10]]},
    acts:[[.40,1,'kick',-.88,-.46,-.55,.6],[1.10,2,'trap',-.52,.44,-.9,-.5],[1.62,2,'kick',-.42,.40,.5,-.3],[2.36,0,'touch',.44,-.36,1.0,-.1],[2.80,0,'touch',.76,-.20,1.3,-.05],[3.26,0,'kick',1.06,-.10,1.95,.28],[4.05,0,'wings'],[5.05,0,'cheer'],[5.15,1,'cheer'],[5.05,2,'cheer'],[4.9,3,'cheer'],[0,6,'keeper',3.2],[0,4,'keeper',5.5]],
    dive:[3.50,6,-1],
    ball:A=>[[0,'rest',[-.88,.074,-.46]],[.40,'roll'],[1.10,'roll'],[1.62,'roll'],[2.36,'roll'],[2.80,'roll'],[3.26,'fly'],[3.60,'fly',[2.07,.30,.29]],[3.95,'fly',[2.03,.074,.27]],[4.20,'rest',[1.99,.074,.26]],[9,'end']] },
  /* beach, two a side: serve, pass, set, attack; dug, set, and stuffed at the net */
  volleyball:{ r:.078, home:{0:[-1.30,.42],1:[-1.05,-.62],6:[.62,.10],7:[1.98,.62]},
    path:{0:[[2.05,-1.12,.42],[2.75,-1.02,.72],[4.1,-.62,.30],[4.95,-.34,-.42]],1:[[1.6,-.75,-.30],[3.15,-.86,-.30],[4.6,-1.15,.10],[5.5,-1.20,.10]],6:[[2.4,.42,.55],[4.1,.42,.35],[5.5,.62,.35],[6.6,.62,.35]],7:[[1.3,1.50,.10],[2.9,1.35,-.05],[4.5,1.02,-.62]]},
    acts:[[.60,7,'serve',1.90,.58,-1,.1],[1.55,0,'bump',-1.05,.30,-.3,-.1],[2.50,1,'set',-.34,.02,-.30,.9],[3.36,0,'spike',-.24,.70,1.1,-.3],[3.41,6,'block',.13,.62,-.5,.68],[3.72,7,'bump',1.08,-.22,.3,.0],[4.74,6,'set',.36,-.04,.30,-.9],[5.60,7,'spike',.25,-.62,-1.1,.1],[5.66,0,'block',.03,-.58,.6,-.62],[6.02,0,'cheer'],[6.10,1,'cheer']],
    ball:()=>[[-1,'hold',7,'toss','toss'],[0,'fly'],[.60,'fly'],[1.55,'fly'],[2.50,'fly'],[3.36,'fly'],[3.72,'fly'],[4.74,'fly'],[5.60,'fly'],[5.67,'fly',[.05,1.0,-.60]],[6.04,'fly',[.66,.078,-.42]],[6.34,'roll',[.98,.078,-.30]],[6.80,'rest',[1.12,.078,-.25]],[9,'end']] },
  tennis:{ r:.044, side:6, home:{0:[-1.86,.10],6:[1.86,.0]}, singles:true,
    path:{0:[[1.35,-1.92,.02],[3.4,-1.92,-.02]],6:[[.55,1.92,.0],[2.4,1.92,.10],[4.5,1.92,.04],[5.35,1.86,-.34],[6.6,1.86,-.34]]},
    acts:[[.50,0,'fh',-1.74,.52,1,.0],[1.58,6,'fh',1.74,-.52,-1,.0],[2.66,0,'bh',-1.74,-.64,1,.0],[3.74,6,'bh',1.74,.68,-1,.0],[4.82,0,'fh',-1.74,.56,1,-.2],[5.42,0,'fist']],
    ball:A=>[[-1,'hold',0,'drop','drop'],[-.02,'fly'],[.20,'fly',[-1.72,.044,.40]],[.50,'fly'],[1.14,'fly',[.98,.044,-.30]],[1.58,'fly'],[2.22,'fly',[-.98,.044,-.36]],[2.66,'fly'],[3.30,'fly',[.98,.044,.40]],[3.74,'fly'],[4.38,'fly',[-.98,.044,.30]],[4.82,'fly'],[5.36,'fly',[1.16,.044,-.72]],[5.74,'roll',[1.86,.044,-.97]],[6.15,'rest',[2.02,.044,-1.03]],[9,'end']] } };

const WK=12, PLAY=2.95, DUR=6.65, HZ=60;
const DOOR=i=>[i<6?-.86:.86,-2.12];
function bake(game){
  const N=Math.round(WK*HZ)+2, ids=Object.keys(game.home).map(Number), P={}, acts=game.acts.map(a=>({t:a[0],i:a[1],k:a[2],x:a[3],z:a[4],fx:a[5],fz:a[6]}));
  const yawTo=(x0,z0,x1,z1)=>Math.atan2(x1-x0,z1-z0);
  acts.forEach(a=>{ const m=MEET[a.k]; if(!m) return; a.contact=true; const dx=a.fx-a.x,dz=a.fz-a.z; a.yaw=game.singles?(a.i<6?Math.PI/2:-Math.PI/2):Math.atan2(dx,dz); const c=Math.cos(a.yaw),s=Math.sin(a.yaw); a.px=a.x-(m[0]*c+m[2]*s)*FS; a.pz=a.z-(-m[0]*s+m[2]*c)*FS; a.y=(['kick','trap','touch'].includes(a.k)?game.r:m[1]*FS+(HOP[a.k]||0)*FS); a.m=m; });
  const nodes=game.ball().map(n=>({t:n[0],m:n[1],a:n[2],b:n[3],c:n[4]}));
  nodes.forEach(n=>{ if(Array.isArray(n.a)) n.p=n.a; else { const a=acts.find(q=>q.contact&&Math.abs(q.t-n.t)<.011&&q.k!=='block'); if(a) n.p=[a.x,a.y,a.z]; } });
  const rough=t=>{ const l=nodes.filter(n=>n.p); let a=l[0],b=l[0]; for(const n of l){ if(n.t<=t) a=n; b=n; if(n.t>t) break; } const u=b.t>a.t?clamp((t-a.t)/(b.t-a.t)):0; return [mix(a.p[0],b.p[0],u),mix(a.p[2],b.p[2],u)]; };
  const busy=(q,f)=>{ let w=1; const pt=f/HZ-PLAY; for(const a of q.acts) if(a.contact) w*=1-around(pt,a.t-.45,a.t-.18,a.t+.18,a.t+.45); return w; };
  /* player paths */
  ids.forEach((i,n)=>{ const order=(i%6), d=DOOR(i), h=game.home[i], t0=.80+order*.17, dist=Math.hypot(h[0]-d[0],h[1]-d[1]), t1=t0+Math.max(.75,dist/2.05), mine=acts.filter(a=>a.i===i&&a.contact), wp=(game.path&&game.path[i])||[];
    let k=[[t0-.3,...d],[t0,...d],[t0+.30,d[0],d[1]+.62],[t1,...h]]; const mid=[...wp.map(w=>[w[0]+PLAY,w[1],w[2]]),...mine.flatMap(a=>{ const hold=.10; return ['touch'].includes(a.k)?[[a.t+PLAY,a.px,a.pz]]:[[a.t+PLAY-hold,a.px,a.pz],[a.t+PLAY+hold,a.px,a.pz]]; })].sort((a,b)=>a[0]-b[0]);
    if(!mid.length||mid[0][0]>PLAY+.3) k.push([PLAY,...h]); k.push(...mid); const last=k[k.length-1], e0=PLAY+DUR+order*.12; if(last[0]<e0-.05) k.push([e0,last[1],last[2]]);
    const lp=k[k.length-1], ed=Math.hypot(lp[1]-d[0],lp[2]-d[1]-.62)/1.95; k.push([e0+Math.max(.5,ed),d[0],d[1]+.62],[e0+Math.max(.5,ed)+.32,...d],[WK+9,...d]);
    k=k.filter((q,j)=>j===0||q[0]>k[j-1][0]+.02); const keys=k.map(q=>[q[0],[q[1],q[2]]]);
    const X=new Float32Array(N),Z=new Float32Array(N),Yw=new Float32Array(N),D=new Float32Array(N); let sx=0,sz=0;
    for(let f=0;f<N;f++){ const t=f/HZ,[x,z]=spl(keys,t), pt=t-PLAY; let free=around(pt,-.1,.5,DUR-.6,DUR); mine.forEach(a=>free*=1-around(pt,a.t-.75,a.t-.25,a.t+.25,a.t+.75)); const b=rough(clamp(pt,0,DUR)); const g=game.singles?0:.09; sx+=((b[0]-x)*g*free-sx)*.05; sz+=((b[1]-z)*g*free-sz)*.05; mine.length; X[f]=x+sx; Z[f]=z+sz; }
    /* exact feet for contacts: remove the drift around each one */
    mine.forEach(a=>{ const f=Math.round((a.t+PLAY)*HZ), ex=a.px-X[f], ez=a.pz-Z[f]; for(let q=-30;q<=30;q++){ const w=around(q/HZ,-.5,-.12,.12,.5); if(X[f+q]!==undefined){ X[f+q]+=ex*w; Z[f+q]+=ez*w; } } });
    let yaw=0, dd=0; for(let f=0;f<N;f++){ const f1=Math.min(N-1,f+1),f0=Math.max(0,f-1), vx=(X[f1]-X[f0])/((f1-f0)/HZ), vz=(Z[f1]-Z[f0])/((f1-f0)/HZ), sp=Math.hypot(vx,vz), pt=f/HZ-PLAY, b=rough(clamp(pt,0,DUR)); let want=yawTo(X[f],Z[f],b[0],b[1]); if(game.singles&&pt>-.6&&pt<DUR) want=i<6?Math.PI/2:-Math.PI/2; const travelling=pt<-.35||pt>DUR-.05; if(sp>(travelling?.12:1.05)) want=Math.atan2(vx,vz); const near=mine.find(a=>pt>a.t-.42&&pt<a.t+.28); if(near) want=near.yaw; else if(game.dive&&i===game.dive[1]&&pt>game.dive[0]-.7&&pt<DUR-.4) want=-Math.PI/2; else if(pt>4.6&&pt<DUR&&acts.some(a=>a.i===i&&(a.k==='cheer'||a.k==='fist')&&pt>a.t-.2)) want=.5;
      let e=want-yaw; e=Math.atan2(Math.sin(e),Math.cos(e)); if(f===0) yaw=want; else yaw+=e*.16; Yw[f]=yaw; dd+=sp/HZ/FS; D[f]=dd; }
    P[i]={X,Z,Yw,D,t0,t1:k[k.length-2][0],acts:acts.filter(a=>a.i===i)}; });
  /* nobody stands inside anybody: ease overlapping bodies apart, never the one playing the ball */
  for(let pass=0;pass<3;pass++){ const O={}; ids.forEach(i=>O[i]=[new Float32Array(N),new Float32Array(N)]);
    for(let f=0;f<N;f++) for(let a=0;a<ids.length;a++) for(let b=a+1;b<ids.length;b++){ const A=P[ids[a]],B=P[ids[b]]; if(A.Z[f]<-1.75||B.Z[f]<-1.75) continue; let dx=B.X[f]-A.X[f],dz=B.Z[f]-A.Z[f],d=Math.hypot(dx,dz)||.01; if(d>.40) continue; const e=(.40-d)/d, wa=busy(A,f),wb=busy(B,f), sm=wa+wb||1; O[ids[a]][0][f]-=dx*e*wa/sm; O[ids[a]][1][f]-=dz*e*wa/sm; O[ids[b]][0][f]+=dx*e*wb/sm; O[ids[b]][1][f]+=dz*e*wb/sm; }
    ids.forEach(i=>{ const q=P[i]; [q.X,q.Z].forEach((V,c)=>{ const o=O[i][c], R=16; let sum=0; for(let f=-R;f<N;f++){ sum+=(o[f+R]||0)-(o[f-R-1]||0); if(f>=0) V[f]+=sum/(2*R+1)*1.25*busy(q,f); } }); }); }
  ids.forEach(i=>{ const q=P[i]; let dd=0; for(let f=1;f<N;f++){ dd+=Math.hypot(q.X[f]-q.X[f-1],q.Z[f]-q.Z[f-1])/FS; q.D[f]=dd; } });
  /* the ball */
  const at0=(A,t)=>{ const f=clamp(t*HZ,0,N-2), i=Math.floor(f); return mix(A[i],A[i+1],f-i); };
  const world=(i,m,t)=>{ const q=P[i], y=at0(q.Yw,t), c=Math.cos(y), s=Math.sin(y); return [at0(q.X,t)+(m[0]*c+m[2]*s)*FS, m[1]*FS, at0(q.Z,t)+(-m[0]*s+m[2]*c)*FS]; };
  const BX=new Float32Array(N*3), BQ=[], q=new T.Quaternion(), dq=new T.Quaternion(), ax=new T.Vector3(); let vis0=1e9,vis1=0;
  const DR=.58, dribTop=[-.30,.74,.34];
  const local=(name)=>name==='dribbleTop'?dribTop:MEET[name];
  for(let f=0;f<N;f++){ const t=f/HZ, pt=t-PLAY; let n=0; while(n<nodes.length-1&&pt>=nodes[n+1].t) n++; const a=nodes[n], b=nodes[n+1]; let p;
    if(a.m==='end'||!b){ p=[BX[f*3-3],-9,BX[f*3-1]]; }
    else if(a.m==='rest') p=a.p;
    else if(a.m==='dribble'||(pt<0&&nodes[0].m==='dribble')){ const w=world(nodes[0].a,dribTop,t), lo=game.r, hi=dribTop[1]*FS, ph=(((pt-1.44)/DR+.5)%1+1)%1; w[1]=lo+(hi-lo)*(1-Math.pow(2*ph-1,2)); p=w; }
    else if(a.m==='hold'){ const u=smooth((pt-a.t)/(b.t-a.t)), A0=local(a.b), B0=local(a.c), m=[0,1,2].map(j=>mix(A0[j],B0[j],a.c==='shot'?Math.pow(u,1.6):u)); p=world(a.a,m,t); if(a.c==='shot'){ const k=pt-b.t, tu=Math.sqrt(2*HOP.shot*FS/G0); p[1]+=k>-tu?HOP.shot*FS-.5*G0*k*k:0; } }
    else { const A0=a.p||world(nodes[n-1].a,local(nodes[n-1].c),a.t+PLAY), B0=b.p||world(b.a,local(b.b),b.t+PLAY), h=b.t-a.t, u=pt-a.t; if(a.m==='roll'){ const s=u/h, e=s*1.35-.35*s*s; p=[mix(A0[0],B0[0],e),game.r,mix(A0[2],B0[2],e)]; } else { const vy=(B0[1]-A0[1]+.5*G0*h*h)/h; p=[mix(A0[0],B0[0],u/h),A0[1]+vy*u-.5*G0*u*u,mix(A0[2],B0[2],u/h)]; } }
    BX.set(p,f*3); if(f){ const dx=p[0]-BX[f*3-3],dz=p[2]-BX[f*3-1],l=Math.hypot(dx,dz); if(l>1e-5&&a.m!=='hold'){ ax.set(dz/l,0,-dx/l); dq.setFromAxisAngle(ax,Math.min(l/game.r,.34)); q.premultiply(dq); } } BQ.push(q.clone()); }
  return {P,ids,BX,BQ,at0,N,acts,r:game.r,dive:game.dive,nodes}; }

function weekly(){
  const S=new T.Scene(), cam=new T.PerspectiveCamera(23,1,.1,80), root=new T.Group(); S.add(root);
  const L=rig(S,{key:2.15,pos:[-5,9,5.5],span:4.8,rim:2.6,rimPos:[6,5,-6],env:.42,radius:4});
  const sports=['basketball','volleyball','tennis','football'], tex=sports.map(paintCourt), games=sports.map(k=>bake(GAMES[k]));
  const line=matte(C.linen0,{roughness:.6}), house=vinyl(C.steel5), mast=vinyl(C.steel3), terra=vinyl(C.terra5,{roughness:.4,clearcoat:.5});
  const shade=mesh(new T.PlaneGeometry(40,40),new T.ShadowMaterial({opacity:.4}),false); shade.rotation.x=-Math.PI/2; shade.position.y=-.52; root.add(shade);
  const pool=new T.Mesh(new T.PlaneGeometry(13,13),new T.MeshBasicMaterial({map:glow(),color:C.steel4,transparent:true,opacity:.36,depthWrite:false})); pool.rotation.x=-Math.PI/2; pool.position.y=-.515; root.add(pool);
  const base=mesh(rbox(CL+.95,.36,CW+2.62,.17,6),vinyl(C.steel5,{roughness:.6})); base.position.set(0,-.34,-.02); root.add(base);
  const deck=mesh(rbox(CL+.44,.22,CW+1.06,.09,5),vinyl(C.steel4,{roughness:.55})); deck.position.set(0,-.125,-.31); root.add(deck);

  /* the clubhouse: both sides come out of it and go home to it */
  { const g=new T.Group(); g.position.set(0,-.02,-2.18); root.add(g); const W=2.95,H=1.02,D=.50;
    const wall=mesh(rbox(W,H,D,.07,5),vinyl(C.linen3,{roughness:.6})); wall.position.y=H/2; g.add(wall); const roof=mesh(rbox(W+.16,.12,D+.20,.05,4),vinyl(C.steel6)); roof.position.y=H+.03; g.add(roof); const band=mesh(rbox(W+.012,.085,D+.012,.02,2),terra,false); band.position.y=H-.12; g.add(band);
    for(const s of [-1,1]){ const fr=mesh(rbox(.60,.88,.05,.03,3),vinyl(C.steel6)); fr.position.set(s*.86,.44,D/2+.005); g.add(fr); const dk=new T.Mesh(new T.PlaneGeometry(.50,.82),new T.MeshBasicMaterial({color:C.steel9})); dk.position.set(s*.86,.41,D/2+.032); g.add(dk); const lamp=new T.Mesh(rbox(.30,.035,.05,.015,2),new T.MeshBasicMaterial({color:'#FFE9C8'})); lamp.position.set(s*.86,.90,D/2+.045); g.add(lamp); const gl=new T.Mesh(new T.PlaneGeometry(1.0,.7),new T.MeshBasicMaterial({map:glow(),color:'#FFD9A0',transparent:true,opacity:.30,blending:T.AdditiveBlending,depthWrite:false})); gl.rotation.x=-Math.PI/2; gl.position.set(s*.86,.012,D/2+.28); g.add(gl); }
    const win=mesh(rbox(.72,.26,.03,.012,2),new T.MeshStandardMaterial({color:C.linen0,emissive:'#FFE0B0',emissiveIntensity:.55}),false); win.position.set(0,.56,D/2+.01); g.add(win); const mul=mesh(join([at(rbox(.025,.26,.03,.006,1),-.12,.56,D/2+.022),at(rbox(.025,.26,.03,.006,1),.12,.56,D/2+.022)]),vinyl(C.steel6),false); g.add(mul); }

  /* split-flap floor */
  const NS=12, SW=CL/NS, flapM=vinyl(C.steel3), topM=matte('#ffffff',{map:tex[0],roughness:.62}), botM=matte('#ffffff',{map:tex[1],roughness:.62}), flaps=[];
  for(let i=0;i<NS;i++){ const g=new T.Group(); g.position.set(-CL/2+SW*(i+.5),.03,0); root.add(g); g.add(mesh(rbox(SW-.008,.066,CW,.02,2),flapM));
    const pl=new T.PlaneGeometry(SW-.012,CW-.008), uv=pl.attributes.uv; for(let k=0;k<uv.count;k++) uv.setX(k,(i+uv.getX(k))/NS); pl.rotateX(-Math.PI/2); pl.translate(0,.0345,0); const b=pl.clone(); b.rotateZ(Math.PI); g.add(mesh(pl,topM,false),mesh(b,botM,false)); flaps.push(g); }
  const Y=.066;

  /* nets, hoops and goals */
  const weave=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'); x.strokeStyle='#fff'; x.lineWidth=7; x.strokeRect(0,0,64,64); const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=1000; return t; })();
  const net=(w,h,cell=.075)=>{ const g=new T.PlaneGeometry(w,h,10,6), uv=g.attributes.uv; for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*Math.round(w/cell),uv.getY(i)*Math.round(h/cell)); return new T.Mesh(g,new T.MeshBasicMaterial({color:C.linen1,map:weave,transparent:true,opacity:.62,side:T.DoubleSide,depthWrite:false})); };
  const pole=(x,z,h,r=.026)=>at(new T.CapsuleGeometry(r,h,4,12),x,h/2,z), hoops=[], goals=[];
  const props=sports.map(k=>{ const g=new T.Group(); g.position.y=Y; root.add(g);
    if(k==='volleyball'){ g.add(mesh(join([pole(0,-1.2,.92),pole(0,1.2,.92),at(rbox(.026,.05,2.4,.012,2),0,.90,0),at(rbox(.018,.025,2.4,.008,2),0,.56,0)]),line)); const n=net(2.38,.32); n.rotation.y=Math.PI/2; n.position.y=.73; g.add(n); }
    if(k==='tennis'){ g.add(mesh(join([pole(0,-1.12,.27),pole(0,1.12,.27),at(rbox(.024,.045,2.24,.012,2),0,.26,0)]),line)); const n=net(2.22,.24,.05); n.rotation.y=Math.PI/2; n.position.y=.125; g.add(n); }
    if(k==='football') for(const s of [-1,1]){ const o=new T.Group(); o.position.x=s*1.95; if(s<0) o.rotation.y=Math.PI; g.add(o); o.add(mesh(goalGeo(.92,.46,.20,.022),line)); const bk=net(.92,.50,.07); bk.rotation.set(0,Math.PI/2,0); bk.position.set(.10,.23,0); const pv=new T.Group(); pv.add(bk); bk.rotation.order='YXZ'; bk.rotation.x=-.41; o.add(pv); goals.push(bk); }
    if(k==='basketball') for(const s of [-1,1]){ g.add(mesh(join([at(new T.CapsuleGeometry(.044,1.22,4,14),s*2.05,.61,0),at(rbox(.24,.05,.05,.02,2),s*1.95,1.18,0)]),mast),mesh(at(rbox(.030,.38,.60,.014,3),s*1.845,1.25,0),line),mesh(join([at(rbox(.012,.016,.24,.004,1),s*1.826,1.24,0),at(rbox(.012,.016,.24,.004,1),s*1.826,1.10,0),at(rbox(.012,.156,.016,.004,1),s*1.826,1.17,-.112),at(rbox(.012,.156,.016,.004,1),s*1.826,1.17,.112)]),terra,false),mesh(at(new T.TorusGeometry(.115,.015,10,32),s*1.70,RIM[1]-Y,0,Math.PI/2),terra)); const cy=new T.CylinderGeometry(.112,.072,.20,20,4,true), uv=cy.attributes.uv; for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*10+uv.getY(i)*2,uv.getY(i)*3); cy.translate(0,-.10,0); const n=new T.Mesh(cy,new T.MeshBasicMaterial({color:C.linen0,map:weave,transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false})); n.position.set(s*1.70,RIM[1]-Y,0); g.add(n); hoops.push(n); }
    return g; });

  /* floodlights */
  const lampM=new T.MeshStandardMaterial({color:C.linen3,emissive:'#FFF3DC',emissiveIntensity:3.0,roughness:.4});
  const beamM=new T.MeshBasicMaterial({color:'#FFE9C8',transparent:true,opacity:.26,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
  beamM.onBeforeCompile=s=>{ s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vH; varying vec3 vN2; varying vec3 vV2;').replace('#include <project_vertex>','#include <project_vertex>\nvH=position.y; vN2=normalize(normalMatrix*normal); vV2=normalize(-mvPosition.xyz);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vH; varying vec3 vN2; varying vec3 vV2;').replace('#include <opaque_fragment>','#include <opaque_fragment>\nfloat e=abs(dot(normalize(vN2),normalize(vV2))); gl_FragColor.a*=pow(clamp(vH+.5,0.,1.),1.7)*pow(e,1.6);'); };
  for(const sx of [-1,1]){ const g=new T.Group(); g.position.set(sx*(CL/2+.10),-.16,-2.02); root.add(g);
    const foot=mesh(rbox(.30,.12,.30,.05,4),house); foot.position.y=.10; g.add(foot); const p=mesh(new T.CylinderGeometry(.042,.058,2.3,20),mast); p.position.y=1.18; g.add(p);
    const hd=new T.Group(); hd.position.y=2.4; hd.rotation.order='YXZ'; hd.rotation.y=Math.atan2(-sx*CL,CW+1); hd.rotation.x=.62; g.add(hd); hd.add(mesh(rbox(.68,.40,.12,.05,4),house));
    for(let a=0;a<3;a++) for(let b=0;b<2;b++) hd.add(mesh(at(new T.CylinderGeometry(.078,.078,.05,22),(a-1)*.2,(b-.5)*.18,.065,Math.PI/2),lampM,false,false));
    const halo=new T.Mesh(new T.PlaneGeometry(1.5,1.2),new T.MeshBasicMaterial({map:glow(),color:'#FFE3BC',transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false})); halo.position.z=.12; hd.add(halo);
    const beam=new T.Mesh(at(new T.CylinderGeometry(.24,.92,1,48,20,true)),beamM); beam.scale.y=2.6; beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(0,0,-1)); beam.position.z=1.38; beam.renderOrder=5; hd.add(beam); hd.traverse(o=>{ o.castShadow=false; }); }

  /* four weeks on the front ledge */
  const cs=new T.Shape(); [[-.17,.01],[-.055,-.105],[.18,.13],[.125,.185],[-.055,.005],[-.115,.065]].forEach((p,i)=>i?cs.lineTo(...p):cs.moveTo(...p)); cs.closePath();
  const checkG=new T.ExtrudeGeometry(cs,{depth:.03,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:3}); checkG.rotateX(-Math.PI/2);
  const weeks=[0,1,2,3].map(i=>{ const g=new T.Group(); g.position.set((i-1.5)*1.08,-.17,CW/2+.60); root.add(g); const b=mesh(rbox(.90,.26,.50,.09,6),vinyl(C.steel3)); b.position.y=.11; g.add(b); const k=mesh(checkG,vinyl(C.linen0)); k.position.y=.24; k.scale.setScalar(1.1); g.add(k); return {g,b,k}; });
  const off=new T.Color(C.steel3), on=new T.Color(C.terra5);

  /* the squad */
  const men=[]; for(let i=0;i<12;i++){ const A=i<6, h=HATS[(i+7)%9]; const a=i===0?athlete({jersey:C.terra5,shorts:C.steel7,skin:C.linen3,shoes:C.linen0,socks:C.terra5,hat:'cap',hatColor:C.terra5}):athlete({jersey:A?C.linen1:C.steel6,shorts:A?C.steel4:C.linen2,skin:SKIN[i%6],shoes:A?C.steel8:C.terra6,socks:A?C.linen1:C.steel6,hat:h,hatColor:h==='band'?(A?C.steel6:C.linen0):h==='cap'?(A?C.steel5:C.steel2):C.steel8}); root.add(a.root); men.push(a); }
  const rkA=men[0].giveRacket(C.linen0), rkB=men[6].giveRacket(C.terra5);
  const balls=sports.map(k=>{ const b=gameBall(k); b.scale.setScalar(GAMES[k].r); root.add(b); return b; });

  const PACE=1.35, IN=.35, REST={basketball:5.95,volleyball:6.72,tennis:6.12,football:5.80}, LOCK=2.55, bp=new T.Vector3(), lb=[0,0,0];
  function person(i,g,t){ const m=men[i], q=g.P[i]; if(!q||t<q.t0-.05||t>q.t1+.12){ m.root.visible=false; return; } m.root.visible=true;
    const x=g.at0(q.X,t), z=g.at0(q.Z,t), yaw=g.at0(q.Yw,t), e=.05, vx=(g.at0(q.X,t+e)-g.at0(q.X,Math.max(0,t-e)))/(2*e), vz=(g.at0(q.Z,t+e)-g.at0(q.Z,Math.max(0,t-e)))/(2*e), c=Math.cos(yaw), s=Math.sin(yaw), pt=t-PLAY;
    const lx=(vx*c-vz*s)/FS, lz=(vx*s+vz*c)/FS, sp=Math.hypot(lx,lz), run=smooth((sp-.25)/1.1), fast=smooth((sp-1.6)/2.6);
    /* running: feet stay planted through each stance */
    const SL=1.18, ph=g.at0(q.D,t)/1.18, ux=sp>.01?lx/sp:0, uz=sp>.01?lz/sp:1; const p={crouch:mix(.075+Math.sin(t*2.2+i)*.010,.085,run),pitch:mix(.10,.10+.12*fast*Math.max(uz,0),run),roll:-lx*.02,twist:0,foot:[],hand:[],look:[0,0],elbow:.55,rk:[.10,.85,.50]}; let bob=0;
    for(let j=0;j<2;j++){ const sg=j?1:-1, cyc=((ph+(j?.5:0))%1+1)%1, st=cyc<.5, o=st?SL*(.25-cyc*.5)*1.0:SL*.25*-Math.cos((cyc-.5)*2*Math.PI), up=st?0:Math.sin((cyc-.5)*2*Math.PI)*mix(.10,.24,fast), pitch=st?(cyc>.36?(cyc-.36)*4.5:0):mix(.65,-.30,smooth((cyc-.5)*2));
      const rd=[sg*.19,0,j?.05:-.05,0]; p.foot[j]=[mix(rd[0],sg*.12+ux*o,run),up*run+(pitch>0&&st?pitch*.10*run:0),mix(rd[2],uz*o,run),pitch*run*Math.max(uz,0)]; const sw=-o*uz*1.15; p.hand[j]=[sg*mix(.33,.37,run),mix(.86,.90+Math.abs(sw)*.25,run),mix(.30,.14+sw,run)]; if(!st) bob=Math.sin((cyc-.5)*2*Math.PI); }
    p.crouch-=bob*.035*run; p.twist=Math.sin(ph*TAU)*.13*run;
    /* ball in rig space, eyes on it */
    const f=clamp(t*HZ,0,g.N-2), fi=Math.floor(f)*3, w=f%1; bp.set(mix(g.BX[fi],g.BX[fi+3],w),mix(g.BX[fi+1],g.BX[fi+4],w),mix(g.BX[fi+2],g.BX[fi+5],w)); const dx=bp.x-x, dz=bp.z-z; lb[0]=(dx*c-dz*s)/FS; lb[1]=bp.y/FS; lb[2]=(dx*s+dz*c)/FS;
    if(pt>-.4&&pt<DUR&&bp.y>-1){ const d=Math.hypot(lb[0],lb[2])+.2; p.look=[Math.atan2(lb[0],lb[2])*(Math.abs(Math.atan2(lb[0],lb[2]))>2.2?0:.85),clamp(-(lb[1]-1.5)/d*.7,-.6,.5)]; }
    /* techniques */
    let jump=0, roll=0, slide=0; const rr=g.r/FS;
    for(const a of q.acts){ const k=pt-a.t; if(k<-1.2||k>(a.x&&!a.contact?a.x+1:1.8)) continue; technique(a.k,k,p,a.contact?a.m:(a.x||1),lb,rr);
      const H=HOP[a.k]; if(H){ const tu=Math.sqrt(2*H*FS/G0); if(Math.abs(k)<tu) jump=Math.max(jump,H-.5*G0*k*k/FS); p.crouch+=.17*around(k,-tu-.24,-tu-.05,-tu-.03,-tu+.06)+.15*around(k,tu-.03,tu+.06,tu+.08,tu+.32); if(Math.abs(k)<tu) for(let j=0;j<2;j++) p.foot[j][3]=mix(p.foot[j][3],.6,.7); }
      if(a.k==='cheer'&&k>0&&k<.5){ const u=k/.5; jump=Math.max(jump,4*u*(1-u)*.24); } }
    /* hands on a ball they own */
    const n=g.nodes; let own=null; for(let j=0;j<n.length-1;j++) if(pt>=n[j].t&&pt<n[j+1].t) own=n[j]; if(!own&&pt<0) own=n[0];
    if(own&&own.a===i&&own.m==='hold'&&t>q.t0+.2){ if(own.b==='drop'||own.b==='toss') p.hand[1]=[lb[0]+.02,lb[1]-rr-.07,lb[2]-.02]; else { const sh=own.c==='shot'?smooth((pt-own.t)/.5):0; p.hand[1]=[lb[0]+rr+.05,lb[1]-.02,lb[2]-.02]; p.hand[0]=[lb[0]-mix(rr+.05,.05,sh),lb[1]-mix(.02,rr+.05,sh),lb[2]-mix(.02,.06,sh)]; p.elbow=mix(.55,.9,sh); } }
    if(own&&own.a===i&&own.m==='dribble'){ p.hand[0]=[lb[0],Math.max(lb[1]+rr+.05,.60),lb[2]-.02]; p.hand[1]=[.42,.98,.30]; p.crouch+=.05; p.pitch+=.08; }
    if(g.dive&&g.dive[1]===i){ const k=pt-g.dive[0]+.30; if(k>0){ const u=smooth(k/.42), back=smooth((k-1.25)/.8); roll=1.36*u*(1-back)*g.dive[2]; jump+=(k<.55?4*(k/.55)*(1-k/.55)*.30:0); slide=.34*u; const w2=around(k,.02,.25,1.0,1.7); for(let j=0;j<2;j++) p.hand[j]=[mix(p.hand[j][0],(j?.12:-.12),w2),mix(p.hand[j][1],1.80,w2),mix(p.hand[j][2],.12,w2)]; p.crouch+=.15*around(k,-.05,.06,.08,.2); } }
    if(jump>0) p.foot.forEach(F=>{ F[1]=Math.max(F[1],0); });
    const gy=mix(-.015,Y,smooth((z+1.44)/.12))*(Math.abs(x)>CL/2+.02?0:1);
    /* a keeper falls sideways from the feet */
    const kx=slide?-(-c)*0:0; m.root.position.set(x+kx,gy+jump*FS+Math.abs(Math.sin(roll))*.07,z+(slide?slide*.5:0)); m.root.rotation.set(0,yaw,0); if(roll){ m.root.rotation.order='YXZ'; m.root.rotation.z=roll*(Math.cos(yaw+Math.PI/2)>=0?1:1); }
    m.set(p); }

  const RUN=(PLAY-IN)/PACE;                 /* the walk-on runs a touch quick; play is real time */
  return { scene:S, cam, dur:n=>RUN+REST[sports[n%4]], lights:L, bg:{light:C.steel7,dark:C.steel8}, theme(){},
    update(time,px,py,n=0){
      const k=n%4, pk=(k+3)%4, u=time<RUN?IN+time*PACE:PLAY+time-RUN, K=sports[k], g=games[k], pt=u-PLAY, E=REST[K];
      topM.map=tex[pk]; botM.map=tex[k];
      flaps.forEach((f,i)=>{ const p=inOut(seg(u,.10+i*.04,.62+i*.04)); f.rotation.z=-Math.PI*p; f.position.y=.03+Math.sin(p*Math.PI)*.17; });
      props.forEach((o,i)=>{ const s=i===k?outQuart(seg(u,.95,1.45)):i===pk?1-inCubic(seg(u,.0,.12)):0; o.visible=s>.004; o.scale.set(1,Math.max(s,.001),1); });
      rkA.visible=rkB.visible=K==='tennis'; men.forEach((m,i)=>person(i,g,u));
      const f=clamp(u*HZ,0,g.N-2), i0=Math.floor(f), w=f-i0;
      balls.forEach((b,i)=>{ const held=g.nodes[0].m==='hold'||g.nodes[0].m==='dribble', owner=g.P[g.nodes[0].a], from=held?owner.t0+.35:1.6; b.visible=i===k&&u>from&&u<PLAY+DUR+.05&&g.BX[i0*3+1]>-1; if(!b.visible) return; b.position.set(mix(g.BX[i0*3],g.BX[i0*3+3],w),mix(g.BX[i0*3+1],g.BX[i0*3+4],w)+Y,mix(g.BX[i0*3+2],g.BX[i0*3+5],w)); b.quaternion.copy(g.BQ[i0]); const sc=GAMES[K].r*(held?1:outQuart(seg(u,1.6,1.9)))*(1-seg(u,PLAY+DUR-.2,PLAY+DUR+.03)); b.scale.setScalar(Math.max(sc,.0005)); });
      /* nets take the hit */
      const sw=pt-4.70, d=K==='basketball'&&sw>0&&sw<1.2?Math.exp(-4*sw)*Math.sin(sw*18):0; hoops[1].scale.set(1-d*.18,1+d*.32,1-d*.18); const gh=pt-3.60, gd=K==='football'&&gh>0&&gh<1.4?Math.exp(-3.5*gh)*Math.cos(gh*14):0; goals[1].position.x=.10+Math.max(gd,-.3)*.05;
      weeks.forEach((v,i)=>{ const a=i<3?1:outQuart(seg(u,LOCK,LOCK+.4)); v.b.material.color.copy(off).lerp(on,a); const ck=i===3&&u>=LOCK?settle(seg(u,LOCK+.05,LOCK+.6)):a; v.k.scale.setScalar(1.1*Math.max(ck,.001)); v.k.visible=ck>.01; const e=u-LOCK; v.g.position.y=-.17+(i===3&&e>0&&e<.5?Math.sin(e/.5*Math.PI)*.14:0); });
      root.rotation.y=-.52+.10*smooth(seg(pt,-1,E))+px*.20; root.position.y=-.05;
      /* the camera steps in for the game and back out for the week */
      const z=smooth(seg(pt,-.5,1.0))*(1-smooth(seg(pt,E-1.15,E))*.62), D=mix(1,K==='tennis'?.85:.70,z); let fx=0,fz=0,fw=0; for(let j=-7;j<=7;j++){ const q=clamp(Math.round((u+j*.09)*HZ),0,g.N-1)*3; if(g.BX[q+1]>-1){ fx+=clamp(g.BX[q],-1.8,1.8); fz+=clamp(g.BX[q+2],-1.2,1.2); fw++; } } fx=fw?fx/fw:0; fz=fw?fz/fw:0; const ry=root.rotation.y, tx=(fx*Math.cos(ry)+fz*Math.sin(ry))*.34*z, tz=(-fx*Math.sin(ry)+fz*Math.cos(ry))*.22*z;
      lookFrom(cam,[tx,(10.6+py*.9)*D,17.0*D+tz],[tx,mix(.50,.36,z),mix(-.12,.12,z)+tz]);
      return u>=LOCK?1:0;
    } };
}

/* =====================================================================
   02 · JOIN · a place on the rail
   ===================================================================== */
/* a hollow shirt: flattened rings from hem to collar, two sleeve tubes, soft drape folds.
   Local units: rail at y=0, collar about -.40, hem about -1.92. */
const SH={ top:-.62, ring:[[-1.30,.545,.205],[-1.05,.530,.205],[-.75,.525,.210],[-.45,.550,.225],[-.20,.578,.228],[-.06,.565,.212],[.03,.520,.188],[.10,.440,.165],[.155,.340,.146],[.195,.250,.136],[.215,.205,.132]] };
function shirtGeo(){
  const keys=SH.ring.map(r=>[r[0],[r[1],r[2]]]), y0=-1.30, y1=.215, NV=64, NU=120, pos=[], uv=[], idx=[], se=(c,n)=>Math.sign(c)*Math.pow(Math.abs(c),2/n);
  const put=(x,y,z)=>{ pos.push(x,y+SH.top,z); uv.push((x+.64)/1.28,(y+1.36)/1.62); };
  for(let j=0;j<=NV;j++){ const v=j/NV, y=y0+(y1-y0)*(1-Math.pow(1-v,1.35)), [w,d]=spl(keys,y), low=smooth((-.30-y)/.95), nk=smooth((y-.02)/.19);
    for(let i=0;i<NU;i++){ const a=i/NU*TAU, c=Math.cos(a), s=Math.sin(a), x0=w*se(c,2.5), z0=d*se(s,2.3), ax=Math.abs(x0);
      let f=.020*low*Math.cos(a*7+1.1+Math.sin(y*3)*.5)+.010*low*Math.cos(a*13+2.);                                             /* hem ripple */
      f+=.017*Math.sin((y*1.0+ax*1.25)*15+(s>0?0:1.7))*Math.exp(-Math.pow((ax-.42)/.17,2))*smooth((y+.80)/.3)*(1-smooth((y+.12)/.16)); /* pull from the underarm */
      f+=.008*Math.sin(x0*8+y*5)*smooth((y+1.1)/.4)*(1-smooth((y+.25)/.25));
      const k=1+f/Math.hypot(x0,z0*1.6); put(x0*k,y-(s>0?.105:.0)*nk*Math.pow(Math.max(s,0),1.2)*(1-Math.pow(ax/.5,2)*.4),z0+f*(s>0?1:-1)*Math.min(1,Math.abs(s)*1.6)); } }
  for(let j=0;j<NV;j++) for(let i=0;i<NU;i++){ const a=j*NU+i,b=j*NU+(i+1)%NU,c=a+NU,d=b+NU; idx.push(a,c,b,b,c,d); }
  const body=new T.BufferGeometry(); body.setAttribute('position',new T.Float32BufferAttribute(pos,3)); body.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); body.setIndex(idx); body.computeVertexNormals();
  /* rims follow the actual edges, so hem and collar sit exactly on the cloth */
  const edge=(j,off)=>{ const p=[]; for(let i=0;i<NU;i+=2){ const q=((j*NU+i)*3); p.push(new T.Vector3(pos[q],pos[q+1]+off,pos[q+2])); } return new T.CatmullRomCurve3(p,true); };
  const collar=new T.TubeGeometry(edge(NV,.004),140,.030,10,true), hem=new T.TubeGeometry(edge(0,.006),160,.011,8,true);
  const sleeves=[], cuffs=[]; for(const s of [-1,1]){ const P=[], Q=[], N=30, M=48, A=new T.Vector2(.30,.0), B=new T.Vector2(.815,-.375), D=B.clone().sub(A).normalize(), n=new T.Vector2(-D.y,D.x), rim=[];
    for(let j=0;j<=N;j++){ const v=j/N, cx=mix(A.x,B.x,v), cy=mix(A.y,B.y,v)-.02*Math.sin(v*Math.PI), ra=mix(.120,.198,Math.pow(v,.8)), rb=mix(.120,.150,Math.pow(v,.8)); for(let i=0;i<M;i++){ const a=i/M*TAU, c=Math.cos(a), q=Math.sin(a), f=.010*Math.sin(v*11+a*2)*Math.sin(v*Math.PI)+.010*smooth((v-.5)*2)*Math.cos(a*5+1); const e=se(c,2.2)*(ra+f), z=se(q,2.2)*(rb+f); const x=(cx+n.x*e)*s, y=cy+n.y*e; P.push(x,y+SH.top,z); if(j===N&&i%2===0) rim.push(new T.Vector3(x-D.x*s*.010,y-D.y*.010+SH.top,z)); } }
    for(let j=0;j<N;j++) for(let i=0;i<M;i++){ const a=j*M+i,b=j*M+(i+1)%M,c=a+M,d=b+M; s>0?Q.push(a,b,c,b,d,c):Q.push(a,c,b,b,c,d); }
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(Q); g.computeVertexNormals(); sleeves.push(g); cuffs.push(new T.TubeGeometry(new T.CatmullRomCurve3(rim,true),90,.019,8,true)); }
  return {body,collar,hem,sleeves:join(sleeves),cuffs:join(cuffs)};
}
function paintShirt(tx,{base,number,ink,style,trim}){ const c=tx.image, x=c.getContext('2d'), W=c.width, H=c.height, X=v=>(v+.64)/1.28*W, Yy=v=>H-(v+1.36)/1.62*H; x.fillStyle=base; x.fillRect(0,0,W,H);
  if(style==='hoop'){ x.fillStyle=trim; x.fillRect(0,Yy(-.05),W,Yy(-.17)-Yy(-.05)); x.fillRect(0,Yy(-.205),W,Yy(-.235)-Yy(-.205)); }
  if(style==='sash'){ x.fillStyle=trim; x.beginPath(); x.moveTo(X(-.62),Yy(.02)); x.lineTo(X(-.40),Yy(.16)); x.lineTo(X(.64),Yy(-1.02)); x.lineTo(X(.64),Yy(-1.36)); x.closePath(); x.fill(); }
  if(style==='sides'){ x.fillStyle=trim; for(const s of [-1,1]){ x.beginPath(); x.moveTo(X(s*.64),Yy(-.10)); x.quadraticCurveTo(X(s*.40),Yy(-.62),X(s*.44),Yy(-1.36)); x.lineTo(X(s*.64),Yy(-1.36)); x.closePath(); x.fill(); } }
  if(number){ x.fillStyle=ink; x.textAlign='center'; x.textBaseline='alphabetic'; x.font=`800 ${Math.round(H*.285)}px Montserrat, "Montserrat Variable", system-ui, sans-serif`; try{ x.letterSpacing=(-H*.012)+'px'; }catch(e){} x.fillText(number,W/2-H*.004,Yy(-.755)); }
  /* knit: a fine, barely-there mesh */
  x.fillStyle='rgba(6,13,20,.055)'; for(let j=0;j<H;j+=8) for(let i=(j/8%2)*4;i<W;i+=8) x.fillRect(i,j,3,3);
  tx.needsUpdate=true; }
function locker(){
  const S=new T.Scene(), cam=new T.PerspectiveCamera(24,1,.1,60);
  const L=rig(S,{key:2.3,pos:[-2.6,3.4,8.6],span:3.6,rim:1.5,rimPos:[5,4,-3],env:.5,radius:9});
  L.key.target.position.set(0,-1.2,0);
  /* seamless backdrop: wall sweeping into floor */
  const FY=-2.42, WZ=-.95, RC=.7, wallM=matte(C.linen3,{roughness:.95,side:T.DoubleSide,envMapIntensity:1.25}); { const p=[],ix=[],prof=[[9,FY]]; for(let i=0;i<=20;i++){ const a=i/20*Math.PI/2; prof.push([WZ+RC-Math.sin(a)*RC,FY+RC-Math.cos(a)*RC]); } prof.push([WZ,6]); prof.forEach(([z,y])=>p.push(-14,y,z,14,y,z)); for(let i=0;i<prof.length-1;i++){ const a=i*2; ix.push(a,a+1,a+2,a+1,a+3,a+2); } const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(p,3)); g.setIndex(ix); g.computeVertexNormals(); S.add(mesh(g,wallM,false)); }
  const rail=new T.Group(); S.add(rail); const railM=metal(C.steel5,{roughness:.32}); rail.add(mesh(at(new T.CylinderGeometry(.052,.052,14,32),0,0,0,0,0,Math.PI/2),railM));

  const geo=shirtGeo(), hookM=metal(C.steel2,{roughness:.22}), woodM=vinyl('#B08B63',{roughness:.5});
  const hook=(()=>{ const p=[]; for(let i=0;i<=26;i++){ const a=mix(-.55,Math.PI*1.02,i/26); p.push(new T.Vector3(0,Math.sin(a)*.078,-Math.cos(a)*.078)); } p.reverse(); const l=p[p.length-1]; p.push(new T.Vector3(0,l.y-.05,l.z*.55),new T.Vector3(0,-.17,0),new T.Vector3(0,-.42,0)); return new T.TubeGeometry(new T.CatmullRomCurve3(p),90,.017,10,false); })();
  const arm=(()=>{ const p=[[-.46,-.60],[-.30,-.50],[-.12,-.42],[0,-.395],[.12,-.42],[.30,-.50],[.46,-.60]].map(a=>new T.Vector3(a[0],a[1],0)); return new T.TubeGeometry(new T.CatmullRomCurve3(p),60,.034,12,false); })();
  const mk=()=>{ const u={uB:{value:0},uS:{value:0},uW:{value:0}}, g=new T.Group(), c=document.createElement('canvas'); c.width=1024; c.height=1296; const tx=new T.CanvasTexture(c); tx.colorSpace=T.SRGBColorSpace; tx.anisotropy=8;
    const flex=m=>{ m.onBeforeCompile=s=>{ Object.assign(s.uniforms,u); s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uB,uS,uW;').replace('#include <begin_vertex>','#include <begin_vertex>\nfloat hh=clamp((-.62-transformed.y)/1.3,0.,1.2); transformed.x+=uB*hh*hh; transformed.y-=uS*hh; transformed.z+=uW*sin(hh*4.2+transformed.x*2.5)*hh;'); }; m.customProgramCacheKey=()=>'flex'+(m.map?1:0)+m.type; return m; };
    const cloth=(o={})=>flex(new T.MeshPhysicalMaterial({color:'#fff',roughness:.74,sheen:.45,sheenRoughness:.55,sheenColor:'#ffffff',side:T.DoubleSide,...o}));
    const m={body:cloth({map:tx}),sleeve:cloth(),trim:cloth()}, dm=flex(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}));
    const add=(ge,ma)=>{ const o=mesh(ge,ma); o.customDepthMaterial=dm; g.add(o); }; add(geo.body,m.body); add(geo.sleeves,m.sleeve); add(geo.cuffs,m.trim); add(geo.collar,m.trim); add(geo.hem,m.body);
    g.add(mesh(hook,hookM),mesh(arm,woodM)); const tw=new T.Group(); tw.add(g); rail.add(tw); return {tw,g,u,m,tx}; };
  const shirts=[mk(),mk(),mk()], REST=[[-1.44,-.02,.46],[0,.06,-.10],[1.44,-.02,-.46]];
  let looks=null; const dress=d=>{ looks=[{base:d?C.steel4:C.steel6,style:'hoop',trim:d?C.linen1:C.linen1,number:'7',ink:C.linen1,sleeve:d?C.steel4:C.steel6,edge:C.linen1},{base:C.terra5,style:'sides',trim:C.terra6,number:'10',ink:C.linen0,sleeve:C.terra5,edge:C.linen0},{base:C.linen1,style:'sash',trim:d?C.steel5:C.steel6,number:'',ink:C.steel6,sleeve:C.linen1,edge:d?C.steel5:C.steel6}]; shirts.forEach((s,i)=>{ paintShirt(s.tx,looks[i]); s.m.sleeve.color.set(looks[i].sleeve); s.m.trim.color.set(looks[i].edge); }); };
  const ballA=gameBall('basketball',{big:true}), ballB=gameBall('tennis',{big:true}); S.add(ballA,ballB);

  /* ---- one short take, integrated once: slides, a drop, a sprung rail, damped swings, two bouncing balls ---- */
  const DUR_=3.1, DT=1/240, N=Math.ceil(DUR_/DT)+2, tr=()=>new Float32Array(N), LAND=.98, G=24, HOVER=.12, T1=LAND-Math.sqrt(2*HOVER/G), T0=.40;
  const X=[tr(),tr(),tr()], TH=[tr(),tr(),tr()], OM=[tr(),tr(),tr()], YW=[tr(),tr(),tr()], RY=tr(), DY=tr(), DZ=tr(), ST=[tr(),tr(),tr()];
  { const sl=(t,a,b)=>outQuart(seg(t,a,b)), xs=[t=>mix(-3.4,REST[0][0],sl(t,.0,.85)),()=>0,t=>mix(3.4,REST[2][0],sl(t,.07,.92))], W=[5.6,5.2,5.9], Z=[.17,.15,.18]; let th=[0,0,0],om=[0,0,0],yw=[.9,1.25,-.9],yo=[0,-2.2,0],ry=0,rv=0,st=[0,0,0],sv=[0,0,0],hit=false;
    for(let f=0;f<N;f++){ const t=f*DT; if(!hit&&t>=LAND){ hit=true; rv=-1.7; om[1]+=.95; om[0]-=.62; om[2]+=.55; sv[1]=2.4; sv[0]+=.5; sv[2]+=.5; yo[0]+=.5; yo[2]-=.5; }
      for(let i=0;i<3;i++){ const a=(xs[i](t+DT)-2*xs[i](t)+xs[i](Math.max(t-DT,0)))/(DT*DT); if(t>DT) om[i]+=(-W[i]*W[i]*Math.sin(th[i])-2*Z[i]*W[i]*om[i]-clamp(a,-60,60)*.42)*DT; th[i]+=om[i]*DT; const free=i===1&&!hit; yo[i]+=((REST[i][2]-yw[i])*(free?0:38)-(free?0:5.2)*yo[i])*DT; yw[i]+=yo[i]*DT; sv[i]+=(-300*st[i]-16*sv[i])*DT; st[i]+=sv[i]*DT; X[i][f]=xs[i](t); TH[i][f]=th[i]; OM[i][f]=om[i]; YW[i][f]=yw[i]; ST[i][f]=st[i]; }
      rv+=(-620*ry-17*rv)*DT; ry+=rv*DT; RY[f]=ry; const p=1-seg(t,T0,T1); DY[f]=t<T1?HOVER+2.7*Math.pow(p,2.2):t<LAND?HOVER-.5*G*Math.pow(t-T1,2):0; DZ[f]=t<LAND?2.7*Math.pow(p,2)+.03:0; } }
  const roll=(start,x0,h,vx,r,end,e,mu)=>{ const P=tr(),Q=tr(),A=tr(); let x=0,y=h,vy=0,an=0; for(let f=0;f<N;f++){ const t=f*DT; if(t>start){ vy-=13*DT; y+=vy*DT; if(y<r){ y=r; if(vy<-.55){ vy*=-e; vx*=.80; } else vy=0; } if(y<=r+1e-3&&vy===0){ const d=mu*DT; vx=Math.abs(vx)<d?0:vx-Math.sign(vx)*d; } x+=vx*DT; an-=vx*DT/r; } P[f]=x; Q[f]=y; A[f]=an; } const last=P[N-1]; for(let f=0;f<N;f++) P[f]+=end-last; return {P,Q,A}; };
  const RA=.315, RB=.105, bA=roll(.62,0,1.55,-1.75,RA,.98,.60,1.15), bB=roll(1.02,0,.95,-2.3,RB,.47,.62,1.25);
  const get=(a,t)=>{ const f=clamp(t/DT,0,N-2), i=Math.floor(f); return mix(a[i],a[i+1],f-i); };
  return { scene:S, cam, dur:DUR_, lights:L, bg:{light:C.linen3,dark:C.steel7}, fonts(){ if(looks) shirts.forEach((s,i)=>paintShirt(s.tx,looks[i])); },
    theme(d){ wallM.color.set(d?C.steel6:C.linen3); railM.color.set(d?C.steel3:C.steel5); dress(d); S.environmentIntensity=d?.52:.52; L.key.intensity=d?2.9:2.95; L.rim.intensity=d?2.6:1.2; },
    update(t,px,py){
      rail.position.y=get(RY,t);
      shirts.forEach((s,i)=>{ const om=get(OM[i],t); s.tw.position.set(get(X[i],t),i===1?get(DY,t):0,REST[i][1]*0); s.tw.position.z=i===1?get(DZ,t):0; s.g.position.z=REST[i][1]; s.tw.visible=i!==1||t>T0; s.g.rotation.set(0,0,0); s.tw.rotation.order='ZYX'; s.tw.rotation.z=-get(TH[i],t)*-1; s.tw.rotation.y=get(YW[i],t)+px*.10; s.u.uB.value=-om*.085; s.u.uS.value=get(ST[i],t)*.9+(i===1&&t<LAND?-.05*seg(t,T0,LAND):0); s.u.uW.value=clamp(om*.02,-.05,.05); });
      [[ballA,bA,.55,RA],[ballB,bB,1.0,RB]].forEach(([b,q,z,r])=>{ b.position.set(get(q.P,t),FY+get(q.Q,t),z); b.scale.setScalar(r); b.rotation.set(.35,.5,get(q.A,t)+.3,'ZYX'); });
      lookFrom(cam,[px*.35,-.72+py*.22,9.05],[0,-.93,0]);
      return t>=LAND?1:0;
    } };
}

/* =====================================================================
   shared renderer
   ===================================================================== */
const make={planet,locker,weekly}, cache={}, views=new Set();
let R=null, failed=false, raf=0, lastTick=0, slow=0, cap=3, frame=0;
const RM=window.matchMedia('(prefers-reduced-motion: reduce)');

function environment(r){ /* studio softboxes, captured once for reflections */
  const s=new T.Scene(); const box=(w,h,c,i,p)=>{ const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide})); m.position.set(...p); m.lookAt(0,0,0); s.add(m); };
  s.add(new T.Mesh(new T.SphereGeometry(20,32,16),new T.MeshBasicMaterial({color:new T.Color('#6f7a83').multiplyScalar(.75),side:T.BackSide})));
  box(9,9,'#FFF7EC',6,[0,10,2]); box(4,10,'#FFEBD6',4.5,[-10,3,4]); box(3,9,'#DCE9F5',4,[10,4,-2]); box(12,2,'#ffffff',3,[0,3,-11]); box(16,16,'#8b7d70',.9,[0,-9,0]);
  const g=new T.PMREMGenerator(r), t=g.fromScene(s,.035).texture; g.dispose(); return t; }
function boot(){
  if(R||failed) return R;
  try{ R=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'}); }catch(e){ failed=true; return null; }
  R.toneMapping=T.NeutralToneMapping; R.toneMappingExposure=1; R.shadowMap.enabled=true; R.shadowMap.type=T.PCFShadowMap; R.shadowMap.autoUpdate=false; R.localClippingEnabled=true;
  R.env=environment(R); return R;
}
function sceneOf(k){ if(!cache[k]){ const s=make[k](); s.scene.environment=R.env; s.scene.background=new T.Color(); R.compile(s.scene,s.cam); cache[k]=s; } return cache[k]; }
function measure(v){ const b=v.host.getBoundingClientRect(), w=v.host.offsetWidth||388; const z=(b.width/w)*(window.devicePixelRatio||1); v.k=Math.min(cap,z<.35?.5:z<.75?1:z<1.4?1.5:z<2.2?2:3); const th=v.host.closest('[data-theme]'); v.dark=!!th&&th.getAttribute('data-theme')==='dark'; }
function draw(v,s,first){
  const w=Math.round(v.host.offsetWidth*v.k), h=Math.round(v.host.offsetHeight*v.k); if(!w||!h) return;
  R.getSize(sz); if(sz.x!==w||sz.y!==h) R.setSize(w,h,false);
  if(v.canvas.width!==w||v.canvas.height!==h){ v.canvas.width=w; v.canvas.height=h; }
  s.cam.aspect=w/h; s.cam.updateProjectionMatrix(); R.shadowMap.needsUpdate=first; R.render(s.scene,s.cam); v.ctx.drawImage(R.domElement,0,0);
  if(!v.ready){ v.ready=true; v.host.classList.add('is-live'); }
}
const sz=new T.Vector2(), SOFT=.7;
const length=(v,s)=>typeof s.dur==='function'?s.dur(v.take):s.dur;
/* real time, then the last beat eases to a stop */
function local(v,s,now){ const D=length(v,s); if(RM.matches) return [D,true]; const e=(now-v.t0)/1000, a=D-SOFT/2; if(e<=a) return [Math.max(e,0),false]; const x=clamp((e-a)/SOFT); return [a+SOFT/2*(1-(1-x)*(1-x)),x>=1]; }
function paint(now,force,only){
  let busy=false;
  for(const k of Object.keys(make)){ const list=[...views].filter(v=>v.kind===k&&v.on&&(!only||only(v))); if(!list.length) continue; const s=sceneOf(k); let key='';
    for(const v of list){ const [t,done]=force===undefined?local(v,s,now):[Math.min(force,length(v,s)),true]; const dx=v.tx-v.px, dy=v.ty-v.py, drift=Math.abs(dx)+Math.abs(dy)>.003; if(drift){ v.px+=dx*.09; v.py+=dy*.09; } if(!done||drift) busy=true;
      if(done&&v.rested&&!drift&&!v.dirty) continue; v.rested=done; v.dirty=false;
      if(s.dark!==v.dark){ s.dark=v.dark; s.theme(v.dark); s.scene.background.set(v.dark?s.bg.dark:s.bg.light); }
      const id=[t.toFixed(4),v.px.toFixed(3),v.py.toFixed(3),v.take].join(), fresh=id!==key; let phase=v.phase; if(fresh){ s.phase=s.update(t,v.px,v.py,v.take); key=id; } phase=s.phase; draw(v,s,fresh);
      if(v.phase!==phase){ v.phase=phase; v.host.dataset.phase=phase; if(v.onPhase) v.onPhase(phase); } } }
  return busy; }
function tick(now){
  raf=0; if(![...views].some(v=>v.on)) return;
  const d=now-lastTick; lastTick=now; if(d<250) slow=slow*.95+d*.05; if(slow>30&&cap>1.5&&frame>60){ cap=cap>2?2:1.5; frame=0; views.forEach(measure); }
  frame++; const half=slow>34, busy=half?paint(now,undefined,v=>v.id%2===frame%2)|[...views].some(v=>v.on&&!v.rested):paint(now);
  if(busy) raf=requestAnimationFrame(tick); }
function wake(){ if(!raf&&!window.__sqHold) raf=requestAnimationFrame(tick); }
/* start a take; phones that start together share one */
let takes=0, lastPlay=-1e9;
function play(v,next){ const now=performance.now(); if(now-lastPlay>120){ lastPlay=now; if(next) takes++; } v.t0=lastPlay; v.take=takes; v.rested=false; v.big=zoomOf(v)>=.45; wake(); }
const zoomOf=v=>v.host.getBoundingClientRect().width/(v.host.offsetWidth||388);
/* at rest nothing runs but this: sharpen after a zoom, follow a theme change, replay when a phone is zoomed up to */
setInterval(()=>{ views.forEach(v=>{ if(!v.on) return; const k=v.k,d=v.dark; measure(v); if(v.k!==k||v.dark!==d){ v.dirty=true; wake(); } if(!v.big&&zoomOf(v)>=.45) play(v,false); }); },350);
RM.addEventListener&&RM.addEventListener('change',()=>{ views.forEach(v=>v.dirty=true); wake(); });
document.fonts&&document.fonts.load&&document.fonts.load('800 40px Montserrat','0123456789').then(()=>{ Object.values(cache).forEach(s=>s.fonts&&s.fonts()); fontsIn=true; views.forEach(v=>v.dirty=true); wake(); }).catch(()=>{});
let ids=0, fontsIn=false;
function mount(host,kind,onPhase){
  if(!boot()){ host.classList.add('is-flat'); return ()=>{}; }
  const canvas=document.createElement('canvas'); canvas.setAttribute('aria-hidden','true'); host.prepend(canvas);
  const v={id:ids++,host,kind,canvas,ctx:canvas.getContext('2d',{alpha:false}),on:false,k:1,px:0,py:0,tx:0,ty:0,phase:-1,t0:0,take:0,rested:false,dirty:true,onPhase}; views.add(v); measure(v);
  const io=new IntersectionObserver(e=>{ const on=e[e.length-1].isIntersecting; if(on&&!v.on){ v.on=true; measure(v); play(v,v.ready); } else v.on=on; },{threshold:.15}); io.observe(host);
  const mv=e=>{ if(RM.matches||e.pointerType==='touch') return; const b=host.getBoundingClientRect(); v.tx=clamp((e.clientX-b.left)/b.width*2-1,-1,1); v.ty=clamp((e.clientY-b.top)/b.height*2-1,-1,1); wake(); }, lv=()=>{ v.tx=v.ty=0; wake(); }, again=()=>{ if(!RM.matches) play(v,true); };
  host.addEventListener('pointermove',mv); host.addEventListener('pointerleave',lv); host.addEventListener('click',again);
  return ()=>{ io.disconnect(); host.removeEventListener('pointermove',mv); host.removeEventListener('pointerleave',lv); host.removeEventListener('click',again); canvas.remove(); views.delete(v); };
}
window.SquadStage={ mount, still(time,take=0){ views.forEach(v=>{ v.on=true; v.dirty=true; v.take=take; measure(v); }); paint(0,time); } };
})();
