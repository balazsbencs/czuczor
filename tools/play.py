# Opens the real page in a browser without a graphics card, plays for a bit and takes pictures.
import sys,threading,http.server,functools,time
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));PUB=ROOT+'/public';SHOTS=ROOT+'/shots/';os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=PUB));threading.Thread(target=s.serve_forever,daemon=True).start()
D=SHOTS
which=sys.argv[1] if len(sys.argv)>1 else 'dm'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    for n,w,h,t in [('d',1280,720,False),('m',390,844,True),('l',844,390,True)]:
        if n not in which: continue
        c=b.new_context(viewport={'width':w,'height':h},has_touch=t,is_mobile=t);g=c.new_page();g.set_default_timeout(120000)
        g.on('pageerror',lambda e:print('PAGE ERROR',e));g.on('console',lambda m:print('C',m.type,m.text[:600]) if m.type=='error' or 'WebGL' in m.text and 'GPU stall' not in m.text else None)
        g.route('**/cdn.jsdelivr.net/**',lambda r:r.fulfill(path=PUB+'/three.min.js',content_type='text/javascript'));g.route('**/fonts.g*/**',lambda r:r.abort())
        g.goto(f'http://127.0.0.1:{s.server_port}/');g.wait_for_selector('#form:not(.hide)',timeout=120000);g.wait_for_timeout(2500);g.screenshot(path=D+f'g_{n}_menu.jpg',type='jpeg',quality=85)
        g.click('#play');g.wait_for_timeout(7000);g.screenshot(path=D+f'g_{n}_1.jpg',type='jpeg',quality=85)
        print(n,g.evaluate("(()=>{const q=__cz(),d=q.C.dbg();return JSON.stringify({state:q.state,me:d.me&&[d.me.x,d.me.y,d.me.z,d.me.hp],n:d.P.size,info:d.info,pend:d.pend.length,draws:q.E.ren.info.render,audio:q.A.ok,scale:q.E.scale()})})()"))
        g.evaluate("__cz().K.KeyW=1");g.wait_for_timeout(3000);g.evaluate("__cz().mb[0]=1");g.wait_for_timeout(700);g.screenshot(path=D+f'g_{n}_2.jpg',type='jpeg',quality=85);g.evaluate("__cz().mb[0]=0;__cz().K.KeyW=0")
        print(n,g.evaluate("(()=>{const d=__cz().C.dbg();return JSON.stringify({me:[d.me.x,d.me.z,d.me.hp,d.me.arms.ammo],pend:d.pend.length})})()"));c.close()
