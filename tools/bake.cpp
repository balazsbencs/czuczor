#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstring>
#include <atomic>
#include <thread>
using namespace std;
struct V{float x,y,z;};
static inline V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};}
static inline V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
static inline V operator*(V a,float s){return{a.x*s,a.y*s,a.z*s};}
static inline V mul(V a,V b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
static inline V norm(V a){return a*(1/sqrtf(dot(a,a)+1e-20f));}
struct Tri{V a,e1,e2,n,alb;};
struct Node{float lo[3];int l;float hi[3];int n;};
vector<Tri> tr;vector<Node> nd;
struct B{V lo,hi,c;int i;};
static void grow(V&lo,V&hi,V p){lo={min(lo.x,p.x),min(lo.y,p.y),min(lo.z,p.z)};hi={max(hi.x,p.x),max(hi.y,p.y),max(hi.z,p.z)};}
static float area(V lo,V hi){V d=hi-lo;return d.x*d.y+d.y*d.z+d.z*d.x;}
void build(int ni,vector<B>&b,int s,int e){V lo={1e9,1e9,1e9},hi={-1e9,-1e9,-1e9},cl=lo,ch=hi;for(int i=s;i<e;i++){grow(lo,hi,b[i].lo);grow(lo,hi,b[i].hi);grow(cl,ch,b[i].c);}
 memcpy(nd[ni].lo,&lo,12);memcpy(nd[ni].hi,&hi,12);int n=e-s;if(n<=3){nd[ni].l=s;nd[ni].n=n;return;}
 int ba=-1,bb=0;float bc=1e30;const int K=16;for(int ax=0;ax<3;ax++){float c0=(&cl.x)[ax],c1=(&ch.x)[ax];if(c1-c0<1e-6)continue;V l[K],h[K];int c[K]={0};for(int k=0;k<K;k++){l[k]={1e9,1e9,1e9};h[k]={-1e9,-1e9,-1e9};}
  for(int i=s;i<e;i++){int k=min(K-1,int(((&b[i].c.x)[ax]-c0)/(c1-c0)*K));c[k]++;grow(l[k],h[k],b[i].lo);grow(l[k],h[k],b[i].hi);}
  float ra[K];int rc[K];V rl={1e9,1e9,1e9},rh={-1e9,-1e9,-1e9};int cc=0;for(int k=K-1;k>0;k--){cc+=c[k];if(c[k]){grow(rl,rh,l[k]);grow(rl,rh,h[k]);}ra[k]=cc?area(rl,rh):0;rc[k]=cc;}
  V ll={1e9,1e9,1e9},lh={-1e9,-1e9,-1e9};cc=0;for(int k=0;k<K-1;k++){cc+=c[k];if(c[k]){grow(ll,lh,l[k]);grow(ll,lh,h[k]);}if(!cc||!rc[k+1])continue;float q=area(ll,lh)*cc+ra[k+1]*rc[k+1];if(q<bc){bc=q;ba=ax;bb=k;}}}
 int m;if(ba<0)m=(s+e)/2;else{float c0=(&cl.x)[ba],c1=(&ch.x)[ba];m=partition(b.begin()+s,b.begin()+e,[&](const B&q){return min(K-1,int(((&q.c.x)[ba]-c0)/(c1-c0)*K))<=bb;})-b.begin();}
 int l=nd.size();nd.push_back({});nd.push_back({});nd[ni].l=l;nd[ni].n=0;build(l,b,s,m);build(l+1,b,m,e);}
static inline float slab(const Node&n,V o,V iv,float t){float a=(n.lo[0]-o.x)*iv.x,b=(n.hi[0]-o.x)*iv.x,c=(n.lo[1]-o.y)*iv.y,d=(n.hi[1]-o.y)*iv.y,e=(n.lo[2]-o.z)*iv.z,f=(n.hi[2]-o.z)*iv.z;float t0=max(max(min(a,b),min(c,d)),max(min(e,f),0.f)),t1=min(min(max(a,b),max(c,d)),min(max(e,f),t));return t0<=t1?t0:1e30f;}
int hit(V o,V d,float&t,bool any){V iv={1/d.x,1/d.y,1/d.z};int st[64],sp=0,cur=0,h=-1;while(1){const Node&n=nd[cur];if(n.n){for(int i=n.l;i<n.l+n.n;i++){const Tri&q=tr[i];V p=cross(d,q.e2);float dt=dot(q.e1,p);if(fabsf(dt)<1e-12f)continue;float inv=1/dt;V s=o-q.a;float u=dot(s,p)*inv;if(u<0||u>1)continue;V r=cross(s,q.e1);float v=dot(d,r)*inv;if(v<0||u+v>1)continue;float tt=dot(q.e2,r)*inv;if(tt>1e-4f&&tt<t){t=tt;h=i;if(any)return h;}}if(!sp)break;cur=st[--sp];}else{float a=slab(nd[n.l],o,iv,t),b=slab(nd[n.l+1],o,iv,t);int l=n.l,r=n.l+1;if(a>b){swap(a,b);swap(l,r);}if(a>1e29f){if(!sp)break;cur=st[--sp];}else{if(b<1e29f)st[sp++]=r;cur=l;}}}return h;}
struct Rng{unsigned s;float f(){s^=s<<13;s^=s>>17;s^=s<<5;return (s>>8)*(1/16777216.f);}};
struct L{V p,c;float r;int g,spot;};vector<L> li;V sun,su,sv;
struct Res{V dir{0,0,0};float sd=0;V si{0,0,0},el{0,0,0};float sky=0,fire=0,fl=0;void add(const Res&o){dir=dir+o.dir;sd+=o.sd;si=si+o.si;el=el+o.el;sky+=o.sky;fire+=o.fire;fl+=o.fl;}void sc(float k){dir=dir*k;sd*=k;si=si*k;el=el*k;sky*=k;fire*=k;fl*=k;}};
static float lum(V a){return .3f*a.x+.59f*a.y+.11f*a.z;}
// brightness of a sample under the chosen mood (last light), used to weigh the dominant light direction
static float dusk(const Res&r){return 4.8f*(r.sd+lum(r.si))+1.05f*lum(r.el)+1.6f*r.sky+r.fire+1.2f*r.fl;}
// irradiance/pi from direct lights at point p, normal n (n=0: spherical average)
void direct(V p,V n,bool sph,Rng&r,V thr,Res&o,bool first){
 float c=sph?.25f:dot(n,sun);if(c>0){float a=r.f()*6.2831853f,q=sqrtf(r.f())*.012f;V d=norm(sun+su*(cosf(a)*q)+sv*(sinf(a)*q));float t=1e9;if(hit(p,d,t,1)<0){if(first){o.sd+=c;o.dir=o.dir+sun*(4.8f*c);}else o.si=o.si+thr*c;}}
 // one light by importance
 float w[64],tot=0;int n_=li.size();for(int i=0;i<n_;i++){V d=li[i].p-p;float d2=dot(d,d);if(d2>400){w[i]=0;continue;}float cs=sph?.25f:max(0.f,(dot(n,d)+li[i].r)/sqrtf(d2+1e-4f));w[i]=lum(li[i].c)*cs/(d2+.05f);tot+=w[i];}
 if(tot>1e-6f){float x=r.f()*tot;int i=0;while(i<n_-1&&(x-=w[i])>0)i++;if(w[i]<=0)return;V off={r.f()*2-1,r.f()*2-1,r.f()*2-1};V tp=li[i].p+off*li[i].r;V d=tp-p;float d2=dot(d,d),dl=sqrtf(d2);d=d*(1/dl);float cs=sph?.25f:dot(n,d);if(cs<=0)return;float s=1;if(li[i].spot){float dn=d.y;s=.10f+.90f*max(0.f,min(1.f,(dn-.25f)/.5f));}
  float t=dl-.16f;if(t<=0||hit(p,d,t,1)<0){float k=cs/(d2+.06f)*s*tot/w[i]*.32f;V e=mul(li[i].c,thr)*k;if(first)o.dir=o.dir+d*lum(e);if(li[i].g==0)o.el=o.el+e;else if(li[i].g==1)o.fire+=lum(mul(li[i].c,thr))/lum(li[i].c)*k*li[i].c.x;else o.fl+=lum(mul(li[i].c,thr))/lum(li[i].c)*k*li[i].c.x;}}}
static V cosd(V n,Rng&r){float a=r.f()*6.2831853f,z=r.f()*2-1,q=sqrtf(max(0.f,1-z*z));V d={n.x+q*cosf(a),n.y+q*sinf(a),n.z+z};float l=dot(d,d);return l<1e-6f?n:d*(1/sqrtf(l));}
static V sphd(Rng&r){float a=r.f()*6.2831853f,z=r.f()*2-1,q=sqrtf(max(0.f,1-z*z));return{q*cosf(a),q*sinf(a),z};}
void path(V p,V n,bool sph,Rng&r,Res&o,int&back){V thr={1,1,1};direct(p,n,sph,r,thr,o,true);V d=sph?sphd(r):cosd(n,r);V d0=d;float w0=dusk(o);struct End{Res&o;V d;float w;~End(){o.dir=o.dir+d*(dusk(o)-w);}}end{o,d0,w0};
 for(int b=0;b<4;b++){float t=1e9;int h=hit(p,d,t,0);if(h<0){float s=d.y>0?(.45f+.75f*d.y):.10f;o.sky+=lum(thr)*s;return;}const Tri&q=tr[h];V m=q.n;if(dot(m,d)>0){if(b==0&&t<.6f)back++;m=m*-1;}
  thr=mul(thr,q.alb);p=p+d*t+m*.002f;direct(p,m,false,r,thr,o,false);if(b>=1){float k=max(thr.x,max(thr.y,thr.z));if(k<.35f){if(r.f()>k/.35f)return;thr=thr*(.35f/k);}}d=cosd(m,r);}}
int main(int ac,char**av){int spp=atoi(av[1]),vs=atoi(av[2]);FILE*f=fopen("scene.bin","rb");int h[6];if(fread(h,4,6,f)!=6)return 1;int SZ=h[0],nt=h[1],nc=h[2],nv=h[3],nl=h[4];if(!fread(&sun,12,1,f))return 1;su=norm(cross(sun,{0,1,0}));sv=cross(su,sun);
 vector<float> T(nt*12),C(nc*17),P(nv*6),Lb(nl*9);size_t z=fread(T.data(),4,T.size(),f);z+=fread(C.data(),4,C.size(),f);z+=fread(P.data(),4,P.size(),f);z+=fread(Lb.data(),4,Lb.size(),f);fclose(f);
 vector<B> b(nt);vector<Tri> t0(nt);for(int i=0;i<nt;i++){V*v=(V*)&T[i*12];t0[i]={v[0],v[1]-v[0],v[2]-v[0],norm(cross(v[1]-v[0],v[2]-v[0])),v[3]};V lo=v[0],hi=v[0];grow(lo,hi,v[1]);grow(lo,hi,v[2]);b[i]={lo,hi,(lo+hi)*.5f,i};}
 nd.reserve(nt*2+4);nd.push_back({});build(0,b,0,nt);tr.resize(nt);for(int i=0;i<nt;i++)tr[i]=t0[b[i].i];
 for(int i=0;i<nl;i++){float*q=&Lb[i*9];li.push_back({{q[0],q[1],q[2]},{q[3],q[4],q[5]},q[6],(int)q[7],(int)q[8]});}
 bool vo=ac>3;vector<Res> A(SZ*SZ),VR(nv);if(vo){FILE*g=fopen("bake.bin","rb");for(auto&r:A){float o[12];if(fread(o,4,12,g)!=12)return 1;r.sd=0;r.si={o[0],o[1],o[2]};r.el={o[3],o[4],o[5]};r.sky=o[6];r.fire=o[7];r.fl=o[8];r.dir={o[9],o[10],o[11]};}fclose(g);}vector<unsigned char> ok(SZ*SZ,0);atomic<int> job(0);int TH=thread::hardware_concurrency();
 auto work=[&](){int i;while((i=job++)<nc){float*c=&C[i*17];V o=*(V*)c,U=*(V*)(c+3),W=*(V*)(c+6),n=*(V*)(c+9);int x=c[12],y=c[13],w=c[14],hh=c[15],tp=c[16];
   for(int j=0;j<hh;j++)for(int k=0;k<w;k++){Rng r{(unsigned)((i*7919u+j*104729u+k*1299709u)*2654435761u|1u)};r.f();r.f();r.f();Res R;int back=0;
    for(int s=0;s<spp;s++){float a=(k+(r.f()-.5f))/(w-1),e=(j+(r.f()-.5f))/(hh-1);a=min(.999f,max(.001f,a));e=min(.999f,max(.001f,e));if(tp)swap(a,e);V p=o+U*a+W*e+n*.004f;path(p,n,0,r,R,back);if(s==15&&back>7)break;}
    int id=(y+j)*SZ+x+k;if(back>spp*.4f||(back>7&&back>=8&&spp>16&&R.sky+R.sd==0&&back>=8)){ok[id]=0;continue;}R.sc(1.f/spp);A[id]=R;ok[id]=1;}
   // filter indirect inside the chart
   vector<Res> tmp(w*hh);vector<unsigned char> oo(w*hh);for(int pass=0;pass<3;pass++){int st=1<<pass;for(int j=0;j<hh;j++)for(int k=0;k<w;k++){int id=(y+j)*SZ+x+k;Res S;float ws=0;const Res&c0=A[id];float l0=lum(c0.si)+lum(c0.el)+c0.sky+c0.fire+c0.fl;bool good=ok[id];
      for(int v=-2;v<=2;v++)for(int u=-2;u<=2;u++){int a=k+u*st,e=j+v*st;if(a<0||e<0||a>=w||e>=hh)continue;int q=(y+e)*SZ+x+a;if(!ok[q])continue;const Res&g=A[q];float l1=lum(g.si)+lum(g.el)+g.sky+g.fire+g.fl;float df=(l1-l0)/(.03f+.35f*(good?max(l0,l1):1e9f)*(pass?.6f:1.f));float W=expf(-(u*u+v*v)*.35f-df*df);Res m=g;m.sc(W);S.add(m);ws+=W;}
      if(ws>0){S.sc(1/ws);if(good){S.dir=S.dir+(c0.sd>0?sun*(4.8f*(c0.sd-S.sd)):sun*(-4.8f*S.sd));S.sd=c0.sd;}oo[j*w+k]=1;}else{oo[j*w+k]=good;S=c0;}tmp[j*w+k]=S;}
     for(int j=0;j<hh;j++)for(int k=0;k<w;k++){A[(y+j)*SZ+x+k]=tmp[j*w+k];ok[(y+j)*SZ+x+k]=oo[j*w+k];}}
   // pad one texel
   for(int j=-1;j<=hh;j++)for(int k=-1;k<=w;k++)if(j<0||k<0||j==hh||k==w){int a=min(w-1,max(0,k)),e=min(hh-1,max(0,j));int yy=y+j,xx=x+k;if(xx>=0&&yy>=0&&xx<SZ&&yy<SZ)A[yy*SZ+xx]=A[(y+e)*SZ+x+a];}
   if(i%500==0){fprintf(stderr,"%d/%d\n",i,nc);}}
  };
 if(!vo){vector<thread> t;for(int i=0;i<TH;i++)t.emplace_back(work);for(auto&x:t)x.join();}
 atomic<int> jb(0);auto wv=[&](){int i;while((i=jb.fetch_add(256))<nv)for(int k=i;k<min(nv,i+256);k++){V p=*(V*)&P[k*6],n=*(V*)&P[k*6+3];bool sph=dot(n,n)<.1f;Rng r{(unsigned)(k*2654435761u|1u)};r.f();r.f();Res R;int bk=0;int S=sph?vs*3:vs;for(int s=0;s<S;s++)path(p,n,sph,r,R,bk);R.sc(1.f/S);VR[k]=R;}};
 {vector<thread> t;for(int i=0;i<TH;i++)t.emplace_back(wv);for(auto&x:t)x.join();}
 f=fopen("bake.bin","wb");auto wr=[&](Res&r){float o[12]={r.sd+r.si.x,r.sd+r.si.y,r.sd+r.si.z,r.el.x,r.el.y,r.el.z,r.sky,r.fire,r.fl,r.dir.x,r.dir.y,r.dir.z};fwrite(o,4,12,f);};for(auto&r:A)wr(r);for(auto&r:VR)wr(r);fclose(f);fprintf(stderr,"done\n");}
