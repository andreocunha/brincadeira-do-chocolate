import {CHARGE_TIMEOUT} from './public/physics.js';
import {FAMILY} from './family.js';
import {readFile, readdir} from 'node:fs/promises';
import {randomBytes, timingSafeEqual} from 'node:crypto';
import {change, settle, visible, HOLD_MS, GameError} from './game.js';

const files = new Map();
for (const [file, type] of Object.entries({'index.html':'text/html', 'style.css':'text/css',
  'phrases.js':'text/javascript', 'physics.js':'text/javascript', 'materials.js':'text/javascript', 'wheel.js':'text/javascript', 'client.js':'text/javascript', 'decor.js':'text/javascript'})) {
  files.set('/'+file, {type, body: await readFile(new URL('./public/'+file, import.meta.url))});
}
// Cenas do cartão de resultado.
const art = new URL('./public/img/', import.meta.url);
for (const file of await readdir(art)) {
  if (file.endsWith('.webp')) files.set('/img/'+file, {type:'image/webp', body: await readFile(new URL(file, art)), cache:'public, max-age=86400'});
}
const matches = (a, b) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function application(store, password, secure, clock = Date.now) {
  let record = await store.load(), timer, session;
  const clients = new Set();
  let charge=null, expiry;
  const view = () => ({...visible(record.game, record.revision, clock()), charge});
  function clearCharge(){
    clearTimeout(expiry);
    charge=null;
  }
  const event = () => 'data: '+JSON.stringify(view())+'\n\n';
  function broadcast() {
    const data = event();
    for (const stream of clients) stream.write(data);
  }
  const heartbeat = setInterval(() => {
    for (const stream of clients) stream.write(': vivo\n\n');
  }, 15000).unref();

  // Serializa comandos e a conclusão automática. Publica somente após confirmação do banco.
  let queue = Promise.resolve();
  function serial(task) {
    const done = queue.then(task);
    queue = done.catch(() => {});
    return done;
  }
  function schedule() {
    clearTimeout(timer);
    const spin = record.game.spin;
    if (spin) timer = setTimeout(() => serial(async () => {
      const next = settle(record.game, clock());
      if (next !== record.game) await commit(next);
      else schedule();
    }).catch(() => {
      console.error('Falha ao salvar o resultado. Tentando novamente.');
      timer = setTimeout(schedule, 2500).unref();
    }), Math.max(0, spin.end + HOLD_MS - clock())).unref();
  }
  async function commit(game) {
    const next = {game, revision:record.revision+1};
    if (!await store.save(next)) {
      record = await store.load();
      schedule();
      broadcast();
      throw new GameError('Partida atualizada. Tente novamente.');
    }
    clearCharge();
    record = next;
    schedule();
    broadcast();
  }
  schedule();
  let fails = 0, resetAt = 0;
  const authorized = req => session && clock() < session.until &&
    matches(req.headers.cookie?.match(/(?:^|; *)roleta=([a-f0-9]+)/)?.[1] || '', session.token);
  return async (req, res) => {
    const path = req.url.split('?')[0];
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
    const send = (status, obj) => {
      res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(obj));
    };
    try {
      if (req.method === 'GET') {
        if (path === '/health') return send(200, {ok:true});
        if (path === '/state') return send(200, {...view(), admin: !!authorized(req), family: authorized(req) ? FAMILY : undefined});
        if (path === '/events') {
          res.writeHead(200, {'Content-Type':'text/event-stream','X-Accel-Buffering':'no'});
          res.write(event());
          clients.add(res);
          res.once('close', () => clients.delete(res));
          return;
        }
        const asset = files.get(['/','/admin','/admin/'].includes(path) ? '/index.html' : path);
        if (asset) {
          if (asset.cache) res.setHeader('Cache-Control', asset.cache);
          res.writeHead(200, {'Content-Type':asset.cache ? asset.type : asset.type+'; charset=utf-8'});
          return res.end(asset.body);
        }
      }
      if (req.method !== 'POST' || !['/login','/logout','/charge','/command'].includes(path))
        return send(404, {error:'Página não encontrada.'});
      if (req.headers['content-type'] !== 'application/json' || req.headers['sec-fetch-site'] === 'cross-site')
        return send(403, {error:'Requisição inválida.'});
      let body = '';
      req.setEncoding('utf8');
      for await (const piece of req) {
        body += piece;
        if (body.length > 16000) return send(413, {error:'Lista muito grande.'});
      }
      let data;
      try { data = JSON.parse(body) } catch { return send(400, {error:'Dados inválidos.'}) }
      if (path === '/login') {
        if (resetAt <= clock()) { fails = 0; resetAt = clock() + 60000 }
        if (fails >= 10) return send(429,{error:'Muitas tentativas. Aguarde um minuto.'});
        if (typeof data?.password !== 'string' || !matches(data.password, password)) {
          fails++;
          return send(401, {error:'Senha incorreta.'});
        }
        fails = 0;
        if(charge){clearCharge();broadcast()}
        session = {token:randomBytes(32).toString('hex'), until:clock()+12*3600000};
        res.setHeader('Set-Cookie','roleta='+session.token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200'+(secure?'; Secure':''));
        return send(200,{...view(),family:FAMILY});
      }
      if (!authorized(req)) return send(401, {error:'Entre novamente no painel.'});
      if (path === '/logout') {
        if(charge){clearCharge();broadcast()}
        session = null;
        res.setHeader('Set-Cookie','roleta=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict');
        return send(200,{});
      }
      await serial(async () => {
        if (!authorized(req)) return send(401,{error:'Entre novamente no painel.'});
        if (data?.revision !== record.revision) return send(409,{error:'O jogo mudou. Confira os dados.'});
        if(path==='/charge'){
          if(record.game.spin || typeof data.id!=='string' || data.id.length>64)
            return send(409,{error:'Aguarde o próximo giro.'});
          if(data.active){
            clearCharge();
            charge={id:data.id,start:clock()};
            expiry=setTimeout(()=>{clearCharge();broadcast()},CHARGE_TIMEOUT).unref();
          }else if(charge?.id===data.id)clearCharge();
          broadcast();
          return send(200,view());
        }
        await commit(change(record.game, data, clock()));
        send(200,view());
      });
    } catch (err) {
      if (err instanceof GameError) return send(409,{error:err.message});
      console.error('Erro ao processar pedido',err.code);
      send(503,{error:'Não foi possível salvar a partida. Confira sua conexão e tente novamente.'});
    }
  };
}
