// de_czuczor match server: serves the game files and runs one authoritative match over WebSocket at /ws.
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), { WebSocketServer } = require('ws');
const Game = require('./public/game.js'), map = require('./public/map.js')({ solidOnly: true });
const env = process.env, num = (k, d) => (Number.isFinite(+env[k]) && env[k] !== '' && env[k] !== undefined ? +env[k] : d);
const PORT = num('PORT', 8080), CODE = env.JOIN_CODE || '', MAX = num('MAX_PLAYERS', 24), IDLE = num('IDLE_SECONDS', 180);
const game = new Game(map, { mode: env.MODE === 'bomb' ? 'bomb' : 'tdm', perTeam: num('TEAM_SIZE', 10), skill: num('BOT_SKILL', 0.9), limit: num('KILL_LIMIT', 75), time: num('MATCH_SECONDS', 600), rounds: num('ROUNDS_TO_WIN', 7) });
const PUB = path.join(__dirname, 'public'), TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', mp3: 'audio/mpeg' }, cache = new Map();
for (const f of fs.readdirSync(PUB)) { const e = path.extname(f).slice(1); if (!TYPE[e] || f === 'config.js' || f === 'dev.html') continue; const raw = fs.readFileSync(path.join(PUB, f)); cache.set('/' + f, { raw, gz: /html|js/.test(e) ? zlib.gzipSync(raw) : null, type: TYPE[e], tag: '"' + require('crypto').createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' }); }
let humans = 0;
const server = http.createServer((q, r) => {
  const u = q.url.split('?')[0].replace(/^.*\/(?=[^/]*$)/, '/'); r.setHeader('X-Content-Type-Options', 'nosniff');
  if (u === '/healthz') { r.writeHead(200, { 'Content-Type': 'text/plain' }); return r.end('ok'); }
  if (u === '/status') { r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end(JSON.stringify({ players: humans, mode: game.o.mode, score: game.score, phase: game.phase })); }
  if (u === '/config.js') { r.writeHead(200, { 'Content-Type': TYPE.js, 'Cache-Control': 'no-store' }); return r.end(`window.CZ={server:true,code:${!!CODE}};`); }
  const c = cache.get(u === '/' ? '/index.html' : u); if (!c || (q.method !== 'GET' && q.method !== 'HEAD')) { r.writeHead(404); return r.end('Not found'); }
  const h = { 'Content-Type': c.type, ETag: c.tag, 'Cache-Control': 'no-cache' }; if (q.headers['if-none-match'] === c.tag) { r.writeHead(304, h); return r.end(); }
  if (c.gz && /gzip/.test(q.headers['accept-encoding'] || '')) { h['Content-Encoding'] = 'gzip'; r.writeHead(200, h); return r.end(q.method === 'HEAD' ? '' : c.gz); } r.writeHead(200, h); r.end(q.method === 'HEAD' ? '' : c.raw);
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 8192, perMessageDeflate: false });
server.on('upgrade', (q, s, head) => { if (!/\/ws$/.test(q.url.split('?')[0])) return s.destroy(); const o = q.headers.origin; try { if (o && new URL(o).host !== q.headers.host && !(env.ALLOW_ORIGIN || '').split(',').includes(o)) return s.destroy(); } catch (e) { return s.destroy(); } wss.handleUpgrade(q, s, head, ws => wss.emit('connection', ws)); });
wss.on('connection', ws => {
  let id = 0, n = 0, t = Date.now(), seen = Date.now(); ws.alive = true; ws.on('pong', () => { ws.alive = true; });
  const wait = setTimeout(() => { if (!id) ws.close(); }, 8000), idle = setInterval(() => { if (id && Date.now() - seen > IDLE * 1000) { ws.send(JSON.stringify(['no', 'You were away for a while, so your place went to a bot.'])); ws.close(); } }, 5000);
  ws.on('message', d => {
    const now = Date.now(); if (now - t > 1000) { t = now; n = 0; } if (++n > 140) return ws.close(); let m; try { m = JSON.parse(d); } catch (e) { return; } if (!Array.isArray(m)) return;
    if (!id) { if (m[0] !== 'join') return; if (CODE && m[4] !== CODE) { ws.send('["no","That join code is not right."]'); return ws.close(); } if (humans >= MAX) { ws.send('["no","The match is full. Try again in a bit."]'); return ws.close(); } humans++; clearTimeout(wait); id = -1; const p = game.human(m[1], m[2] === 0 || m[2] === 1 ? balance(m[2]) : undefined, m[3], x => { if (ws.readyState === 1 && (x[0] !== 'w' || ws.bufferedAmount < 65536)) ws.send(JSON.stringify(x)); }); id = p.id; console.log(`${p.name} joined (${humans} playing)`); return; }
    if (m[0] === 'i' && Array.isArray(m[1]) && m[1].some(q => Array.isArray(q) && (q[2] || q[5] || q[6]))) seen = now; else if (m[0] !== 'i' && m[0] !== 'ping') seen = now; game.message(id, m);
  });
  ws.on('close', () => { clearTimeout(wait); clearInterval(idle); if (id) { humans--; if (id > 0) game.leave(id); console.log(`someone left (${humans} playing)`); id = 0; } }); ws.on('error', () => {});
});
const balance = t => { const h = k => game.team(k).filter(p => !p.bot).length; return h(t) - h(1 - t) >= 2 ? 1 - t : t; };
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
let last = process.hrtime.bigint(); setInterval(() => { const n = process.hrtime.bigint(), dt = Number(n - last) / 1e9; last = n; if (humans) game.update(dt); }, 1000 / 60); // sleeps while nobody is connected
server.listen(PORT, () => console.log(`de_czuczor (${game.o.mode}, ${game.o.perTeam} v ${game.o.perTeam}) on port ${PORT}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { for (const ws of wss.clients) ws.close(1001); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 2500).unref(); });
