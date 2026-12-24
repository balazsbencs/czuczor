// Writes the minimap outline (plan pixels) from the real colliders.
const m=require('../public/map.js')(),fs=require('fs');let w='',c='';const px=x=>+((x/m.SX+m.OX)).toFixed(1),py=z=>+((z/m.SZ+m.OY)).toFixed(1);for(const k of m.colliders){if(k.glass||k.y1<.5||k.y0>1.6)continue;const a=Math.cos(k.r),b=Math.sin(k.r),d='M'+[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>{const u=s*k.hx,v=t*k.hz;return px(k.x+u*a+v*b)+' '+py(k.z-u*b+v*a)}).join('L')+'z';(k.y1>1.5?w+=d:c+=d)}
fs.writeFileSync(__dirname+'/../public/plan.json',JSON.stringify({walls:w,cover:c}));console.log(w.length,c.length);
