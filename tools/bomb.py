# Plays bomb mode in the real page: walks the bomb to a site by teleport, plants it, watches it blow, checks the screens.
import threading,http.server,functools
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));PUB=ROOT+'/public';SHOTS=ROOT+'/shots/';os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=PUB));threading.Thread(target=s.serve_forever,daemon=True).start();D=SHOTS
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']);g=b.new_page(viewport={'width':960,'height':540});g.set_default_timeout(120000);g.on('pageerror',lambda e:print('PAGE ERROR',e))
    g.route('**/cdn.jsdelivr.net/**',lambda r:r.fulfill(path=PUB+'/three.min.js',content_type='text/javascript'));g.route('**/fonts.g*/**',lambda r:r.abort())
    g.goto(f'http://127.0.0.1:{s.server_port}/');g.wait_for_selector('#form:not(.hide)');g.click('#mode [data-v=bomb]');g.click('#per [data-v="3"]');g.click('#team [data-v="1"]');g.click('#play');g.wait_for_timeout(2500)
    I="(()=>{const C=__cz().C,d=C.dbg(),G=C.game;return JSON.stringify([d.info,d.me&&[+(d.me.x).toFixed(1),+(d.me.z).toFixed(1),d.me.hp,d.me.alive],G.score])})()"
    print('freeze',g.evaluate(I));g.screenshot(path=D+'b1.jpg',type='jpeg');g.evaluate("(()=>{const G=__cz().C.game;for(const p of G.P.values())if(p.bot){p.bot.think=1e9;p.bot.path=null;G.botStep=()=>{}}G.end=G.t})()");g.wait_for_timeout(4500)
    g.evaluate("(()=>{const C=__cz().C,G=C.game,me=[...G.P.values()].find(p=>!p.bot);G.bomb.by=me.id;G.bomb.state='held';me.x=G.plantAt[1][1][0];me.z=G.plantAt[1][1][1];me.prot=1e9})()");g.wait_for_timeout(700);print('at site',g.evaluate(I),g.inner_text('#note'));g.evaluate("__cz().K.KeyE=1");g.wait_for_timeout(3000);g.screenshot(path=D+'b2.jpg',type='jpeg');g.wait_for_function("__cz().C.dbg().info[5][0]=='set'");g.wait_for_timeout(400);g.evaluate("__cz().K.KeyE=0");print('planted',g.evaluate(I),g.inner_text('#big'))
    g.evaluate("(()=>{const C=__cz().C,G=C.game,me=[...G.P.values()].find(p=>!p.bot);me.x-=9;me.z-=4;G.bomb.boom=G.end=G.t+.9;C.inp.yaw=-1.9;C.inp.pitch=-.05})()");g.wait_for_function("__cz().C.dbg().info[0]=='end'");g.wait_for_timeout(250);g.screenshot(path=D+'b3.jpg',type='jpeg');g.wait_for_timeout(1500);print('after',g.evaluate(I),g.inner_text('#big'));g.keyboard.down('Tab');g.wait_for_timeout(500);g.screenshot(path=D+'b4.jpg',type='jpeg');g.keyboard.up('Tab');g.keyboard.press('Escape');g.wait_for_timeout(400);g.screenshot(path=D+'b5.jpg',type='jpeg');print('menu',g.is_visible('#pause'))
