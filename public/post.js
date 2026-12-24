// Screen effects that need only the finished picture and its depth: contact shadows, and smoothing of jagged edges.
// The scene keeps distance in its alpha channel, so no extra depth pass is needed.
function createPost(T, pass, target) {
  const uv2 = () => ({ value: new T.Vector2() }), tex = () => ({ value: null });
  // ---- ambient occlusion at half size: how much of the space around a point is filled by its neighbours ----
  const aoU = { tScene: tex(), px: uv2(), uTan: uv2() };
  const ao = pass(`uniform sampler2D tScene; uniform vec2 px,uTan;
    float dep(vec2 p){ return textureLod(tScene,p,0.).a; } vec3 at(vec2 p,float z){ return vec3((p*2.-1.)*uTan*z,-z); } vec3 at(vec2 p){ return at(p,dep(p)); }
    void main(){ float z=dep(vUv); if(z<.05||z>70.){ oC=vec4(1.,z,0.,1.); return; } vec3 P=at(vUv,z);
      vec3 l=P-at(vUv-vec2(px.x,0.)),r=at(vUv+vec2(px.x,0.))-P,d=P-at(vUv-vec2(0.,px.y)),u=at(vUv+vec2(0.,px.y))-P; vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
      float R=min(.62,z*.30), size=min(R/(2.*uTan.y*z),.22), j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))), s=0.;
      for(int i=0;i<11;i++){ float k=(float(i)+j+.2)/11.,a=float(i)*2.39996+j*6.2832; vec2 q=vUv+vec2(cos(a)*uTan.y/uTan.x,sin(a))*size*k*k; q=clamp(q,vec2(.001),vec2(.999)); vec3 v=at(q)-P; float vv=dot(v,v),f=max(0.,1.-vv/(R*R)); s+=max(0.,dot(v,n)-.004-z*.0016)*f/(vv+.0025*(1.+z))*sqrt(vv+1e-6); }
      oC=vec4(clamp(1.-s*.159,0.,1.),z,0.,1.); }`, aoU);
  const blurU = { t: tex(), px: uv2() };
  const blur = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec2 c=texture(t,vUv).rg; float s=0.,w=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 q=textureLod(t,vUv+(vec2(float(x),float(y))+.5)*px,0.).rg; float k=exp(-abs(q.y-c.y)/(.04+c.y*.035)); s+=q.x*k; w+=k; } oC=vec4(w>.001?s/w:c.x,c.y,0.,1.); }`, blurU);
  // ---- last step: find edges by brightness, blend along them, sharpen, add film grain ----
  // The blend is short for distant things: they are a few pixels wide, and a long one would wipe them out
  const lastU = { t: tex(), px: uv2(), uTime: { value: 0 } };
  const last = pass(`uniform sampler2D t; uniform vec2 px; uniform float uTime; float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
    void main(){ vec4 m4=texture(t,vUv); vec3 m=m4.rgb; float far=m4.a,M=lum(m),a=lum(texture(t,vUv+vec2(-1.,-1.)*px).rgb),b=lum(texture(t,vUv+vec2(1.,-1.)*px).rgb),c=lum(texture(t,vUv+vec2(-1.,1.)*px).rgb),d=lum(texture(t,vUv+px).rgb); float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d)));
      if(hi-lo>max(.035,hi*.10)){ vec2 e=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float k=1./(min(abs(e.x),abs(e.y))+max((a+b+c+d)*.03125,.0078)); float reach=mix(8.,2.,far); e=clamp(e*k,-reach,reach)*px; vec3 A=.5*(texture(t,vUv-e/6.).rgb+texture(t,vUv+e/6.).rgb),B=A*.5+.25*(texture(t,vUv-e*.5).rgb+texture(t,vUv+e*.5).rgb); float l=lum(B); m=mix(l<lo||l>hi?A:B,m,far*.4); }
      m=clamp(m*(1.+clamp((M-(a+b+c+d)*.25)*mix(.75,.95,far)/max(M,.05),-.30,mix(.30,.16,far))),0.,1.); // sharpen, mostly in the distance
      float g=fract(sin(dot(floor(gl_FragCoord.xy)+fract(uTime*7.)*91.,vec2(12.9898,78.233)))*43758.5453)-.5; oC=vec4(m+g*.014*(1.-lum(m)*.6),1.); }`, lastU);
  const opt = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }, rt = { ao: target(opt), blur: target(opt), out: target({ ...opt, type: T.UnsignedByteType }) };
  return {
    out: rt.out, aoTexture: rt.blur.texture,
    size(w, h) { for (const k of ['ao', 'blur']) rt[k].setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); rt.out.setSize(w, h); },
    occlusion(blit, scene, cam) { const w = rt.ao.width, h = rt.ao.height, t = Math.tan(cam.fov * Math.PI / 360); aoU.tScene.value = scene.texture; aoU.px.value.set(1 / w, 1 / h); aoU.uTan.value.set(t * cam.aspect, t); blit(ao, rt.ao); blurU.t.value = rt.ao.texture; blurU.px.value.set(1 / w, 1 / h); blit(blur, rt.blur); },
    finish(blit, time) { lastU.t.value = rt.out.texture; lastU.px.value.set(1 / rt.out.width, 1 / rt.out.height); lastU.uTime.value = time; blit(last, null); }
  };
}
