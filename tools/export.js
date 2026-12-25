const fs=require('fs'),m=require('../public/map.js')(),pk=require('../public/pack.js');const SZ=+process.argv[2]||2048;
const p=pk(m,SZ);console.log('used rows',p.used,'of',SZ);
const f=a=>Buffer.from(new Float32Array(a).buffer);
// triangles: 9 pos + 3 albedo ; albedo tuned per material (dirt darkens)
const T=[];const dirt=[.72,.55,.8,.8,1,.75,.8,.8,.8,.8,.8,.8,.7,.7,1,1,1];
for(const s of [m.world,m.props]){for(let i=0,n=s.fullFrom??s.idx.length;i<n;i+=3){for(let k=0;k<3;k++){const v=s.idx[i+k]*3;T.push(s.pos[v],s.pos[v+1],s.pos[v+2]);}const v=s.idx[i]*3,mt=s.mat[s.idx[i]];if(mt==4){T.push(0,0,0)}else T.push(s.col[v]*dirt[mt],s.col[v+1]*dirt[mt],s.col[v+2]*dirt[mt]);}}
const C=[];m.world.charts.forEach((c,i)=>{const q=p.charts[i];C.push(...c.o,...c.U,...c.V,...c.n,q.x,q.y,q.w,q.h,q.t)});
const V=[];for(let i=0;i<m.props.bake.length;i+=3)V.push(m.props.bake[i],m.props.bake[i+1],m.props.bake[i+2],m.props.nor[i],m.props.nor[i+1],m.props.nor[i+2]);
const nv=V.length/6;for(const s of m.smoke)V.push(...s.p,0,0,0);
const G={elec:0,fire:1,flick:2};const L=[];for(const l of m.lights)L.push(...l.p,...l.c.map(e=>e*l.i),l.r,G[l.g],l.spot?1:0);
// probe grid at eye height for the weapon and players
const PX=208,PZ=48;for(let j=0;j<PZ;j++)for(let i=0;i<PX;i++)V.push(m.X(115)+(i+.5)/PX*(m.X(2185)-m.X(115)),1.35,m.Z(88)+(j+.5)/PZ*(m.Z(512)-m.Z(88)),0,0,0);
const H=Buffer.from(new Int32Array([SZ,T.length/12,C.length/17,V.length/6,L.length/9,nv]).buffer);
fs.writeFileSync('scene.bin',Buffer.concat([H,f(m.sunD),f(T),f(C),f(V),f(L)]));console.log('tris',T.length/12,'verts',V.length/6);
