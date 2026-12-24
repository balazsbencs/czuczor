# Poses scenes inside the real game and photographs them at full quality.
import sys,threading,http.server,functools,json,base64
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));PUB=ROOT+'/public';SHOTS=ROOT+'/shots/';os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=PUB));threading.Thread(target=s.serve_forever,daemon=True).start()
V=json.load(open(sys.argv[1]));W,H=int(sys.argv[2]),int(sys.argv[3]);only=sys.argv[4].split(',') if len(sys.argv)>4 else None
JS='''v=>{const {E,M,C}=__cz(),X=E.map.X,Z=E.map.Z;window.__run=1;if(!window.__S){window.__S=[];C.leave();}E.size(%d,%d,1);for(const s of __S)s.free();__S=[];for(const f of v.fig||[]){const s=M.soldier(f[3]||0,f[4]||'carbine'),p={x:X(f[0]),y:f[9]||0,z:Z(f[1]),yaw:f[2],pitch:f[7]||0,vx:-Math.sin(f[2])*(f[5]||0),vz:-Math.cos(f[2])*(f[5]||0),alive:!f[8],crouch:f[6]||0};for(let i=0;i<12;i++)s.pose(p,.07);s.p=p;__S.push(s)}
E.P.a.length=0;E.go({p:v.p,yaw:v.yaw,pitch:v.pitch,y:v.y});E.fov=v.fov||72;E.roll=0;E.torch=!!v.torch;E.CU.uDead.value=E.CU.uHurt.value=E.CU.uFlash.value=0;const T0=v.t||60;E.U.uTime.value=T0;E.look();for(let i=0;i<30;i++)M.placeView({weapon:v.gun||'carbine',team:v.team||0,ads:v.ads,speed:0,reload:0,dYaw:0,dPitch:0},.05);E.view.visible=!!v.gun;const V3=(...a)=>new THREE.Vector3(...a),fire=(i,d)=>{const s=__S[i],o=s.muzzle(V3()),y=s.p.yaw,q=[-Math.sin(y),0,-Math.cos(y)];C.fx.muzzle(o,q,s.weapon);C.fx.tracer(o,V3(o.x+q[0]*(d||14),o.y,o.z+q[2]*(d||14)),s.weapon)};if(v.js)new Function('E','M','C','X','Z','V3','fire','S','v',v.js)(E,M,C,X,Z,V3,fire,__S,v);E.step(v.dt||.016);E.render(T0+(v.dt||.016));return E.ren.domElement.toDataURL('image/jpeg',.93)}'''%(W,H)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page(viewport={'width':640,'height':360});g.set_default_timeout(280000)
    g.on('pageerror',lambda e:print('ERR',e));g.route('**/cdn.jsdelivr.net/**',lambda r:r.fulfill(path=PUB+'/three.min.js',content_type='text/javascript'));g.route('**/fonts.g*/**',lambda r:r.abort())
    g.goto(f'http://127.0.0.1:{s.server_port}/');g.wait_for_selector('#form:not(.hide)',timeout=120000);g.evaluate("window.requestAnimationFrame=()=>0");g.wait_for_timeout(600)
    for k,v in V.items():
        if only and k not in only: continue
        d=g.evaluate(JS,v);open(SHOTS+f'{k}.jpg','wb').write(base64.b64decode(d.split(',')[1]));print(k)
