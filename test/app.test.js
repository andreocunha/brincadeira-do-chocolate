import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {Readable} from 'node:stream';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {application} from '../app.js';
import {openStore} from '../store.js';
import {announcements} from '../public/phrases.js';
import {createGame} from '../game.js';
import {FAMILY,EXAMPLE,parseNames} from '../family.js';

const password='uma senha de teste';
async function request(app,url,data,cookie) {
  const req=Readable.from(data?[JSON.stringify(data)]:[]);
  Object.assign(req,{url,method:data?'POST':'GET',headers:{cookie,'content-type':'application/json'}});
  const res=Object.assign(new EventEmitter(),{
    headers:{},events:[],
    setHeader(key,value){this.headers[key]=value},
    writeHead(status,headers){this.status=status;Object.assign(this.headers,headers)},
    write(piece){this.events.push(JSON.parse(piece.slice(6)))},
    end(body){this.data=Buffer.isBuffer(body)?body.toString():JSON.parse(body)}
  });
  await app(req,res);
  return res;
}
async function setup(t) {
  const dir=await mkdtemp(join(tmpdir(),'roleta-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  return openStore(null,dir);
}
const login=async app=>(await request(app,'/login',{password})).headers['Set-Cookie'].split(';')[0];

test('público só assiste, um único login de cada vez, logout revoga o acesso',async t=>{
  const app=await application(await setup(t),password,true);
  for(const path of ['/','/admin','/client.js','/style.css','/wheel.js','/materials.js','/decor.js'])assert.equal((await request(app,path)).status,200);
  assert.equal((await request(app,'/game.js')).status,404);
  assert.equal((await request(app,'/state')).data.admin,false);
  assert.equal((await request(app,'/login',{password:'incorreta'})).status,401);
  const a=await login(app),b=await login(app);
  for(const cookie of [undefined,a]){
    assert.equal((await request(app,'/command',{revision:0,type:'spin'},cookie)).status,401);
  }
  assert.equal((await request(app,'/state',null,b)).data.admin,true);
  await request(app,'/logout',{},b);
  assert.equal((await request(app,'/state',null,b)).data.admin,false);
});
test('dois espectadores recebem o mesmo sorteio, sem giro duplo, e reiniciar recupera a partida',async t=>{
  const store=await setup(t);
  const app=await application(store,password,false);
  const [a,b]=await Promise.all([request(app,'/events'),request(app,'/events')]);
  const token=await login(app);
  const setupResponse=await request(app,'/command',{revision:0,type:'setup',names:['Ana','Bia','Caio'],angels:2},token);
  assert.equal(setupResponse.status,200);
  const spins=await Promise.all([1,2].map(()=>request(app,'/command',{revision:1,type:'spin'},token)));
  assert.deepEqual(spins.map(r=>r.status).sort(),[200,409]);
  assert.equal(a.events.length,3);
  assert.deepEqual(a.events.at(-1),b.events.at(-1));
  const current=a.events.at(-1);
  const reboot=await application(store,password,false,()=>current.spin.end+5000);
  await new Promise(resolve=>setTimeout(resolve,70));
  const restored=(await request(reboot,'/state')).data;
  assert.deepEqual(restored.players,['Ana','Bia','Caio']);
  assert.deepEqual(restored.out,[current.slots[current.spin.slot]]);
  assert.equal(restored.round,1);
  assert.equal(restored.spin,null);
  assert.equal((await store.load()).revision,3);
  a.emit('close');b.emit('close');
});
test('falha ao gravar não publica um resultado',async()=>{
  const app=await application({load:async()=>({revision:0,game:{players:['Ana','Bia'],angels:0,draws:[],spin:null}}),
    save:async()=>{throw Error('offline')}},password,false);
  const spectator=await request(app,'/events');
  const res=await request(app,'/command',{revision:0,type:'spin'},await login(app));
  assert.equal(res.status,503);
  assert.equal(spectator.events.length,1);
});

test('o controle transmite a compressão e o cancelamento sem gravar giros extras',async t=>{
  const app=await application(await setup(t),password,false);
  const publicView=await request(app,'/events');
  const token=await login(app);
  const down={active:true,id:'touch1',revision:0};
  assert.equal((await request(app,'/charge',down)).status,401);
  await request(app,'/charge',down,token);
  assert.equal(publicView.events.at(-1).charge.id,down.id);
  await request(app,'/charge',{...down,active:false},token);
  assert.equal(publicView.events.at(-1).charge,null);
  assert.equal(publicView.events.at(-1).revision,0);
  await request(app,'/charge',down,token);
  await request(app,'/command',{type:'spin',power:89,revision:0},token);
  const event=publicView.events.at(-1);
  assert.equal(event.spin.power,89);
  assert.equal(event.charge,null);
  assert.deepEqual(event.players,FAMILY);
  assert.equal((await request(app,'/charge',down,token)).status,409);
  publicView.emit('close');
});

test('a lista antiga de exemplo fica arquivada e o Natal persiste em outro arquivo',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'familia-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const original=await openStore(null,dir);
  const old={game:{players:['Ana','Bruno','Carla','Diego','Elisa','André','Bia','Felipe','Gabi','Heitor'],angels:2,draws:[1,0],spin:null},revision:4};
  await original.save(old);
  const family=await openStore(null,dir);
  const first=await family.load();
  assert.deepEqual(first.game.players,FAMILY);
  first.game.draws.push(2);
  await family.save(first);
  assert.deepEqual(await original.load(),old);
  assert.deepEqual(await (await openStore(null,dir)).load(),first);
});

test('a lista de nomes aceita vírgulas ou linhas e o exemplo é uma partida válida',()=>{
  assert.deepEqual(parseNames(' Ana, Bia\nCaio;\n\n'),['Ana','Bia','Caio']);
  assert.deepEqual(parseNames(undefined),[]);
  assert.equal(createGame(EXAMPLE,2).players.length,30);
});

test('cada frase tem a própria cena, entregue como imagem',async t=>{
  const app=await application(await setup(t),password,false);
  const scenes=announcements('Ana',{angels:1,previous:'Bia'}).map(parts=>parts[3]);
  assert.equal(new Set(scenes).size,36);
  for(const scene of [...scenes,'anjo','feliz-1','feliz-2','feliz-3','triste-1','triste-2','triste-3']){
    const image=await request(app,'/img/'+scene+'.webp');
    assert.equal(image.status,200,scene);
    assert.equal(image.headers['Content-Type'],'image/webp');
  }
});
