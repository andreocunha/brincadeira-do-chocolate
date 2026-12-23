import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, change, settle, visible, table, HOLD_MS, GameError} from '../game.js';
import {motion,flight,forceAt,landingSlot} from '../public/physics.js';

const spin = (game, rand) => change(game, {type:'spin'}, 1, rand);
// Sementes que levam à casa física desejada antes das regras especiais.
const aim=(game,index)=>{
  const n=visible(game).slots.length;
  for(let seed=0;seed<2**31;seed+=1000000){
    if(landingSlot(60,seed,n)===index)return finish(spin(game,k=>seed%k));
  }
  assert.fail('Casa inalcançável');
};
const finish = game => settle(game,game.spin.end+HOLD_MS);
test('Anjo nunca começa, recupera o último eliminado e é consumido exatamente uma vez',()=>{
  const game=createGame(['A','B','C','D'],2);
  const a=aim(game,0);
  assert.deepEqual(table(a).out,[0]);
  const b=aim(a,visible(a).slots.indexOf("D"));
  assert.deepEqual(table(b).out,[0,3]);
  const c=finish(spin(b,()=>0));
  assert.deepEqual(table(c).out,[0]);
  assert.equal(table(c).angels,1);
  assert.equal(table(c).last.returned,'D');
  assert.deepEqual(change(c,{type:'undo'}),b);
  assert.deepEqual(change(c,{type:'restart'}),game);
  assert.throws(()=>change(a,{type:'setup',names:[]}),GameError);
});
test('André sai até a metade mesmo quando nunca seria escolhido pelo acaso',()=>{
  const g=createGame(['André','B','C','D','E','F'],1);
  let next=g;
  for(let i=0;i<3;i++)next=aim(next,visible(next).slots.length-1);
  assert.deepEqual(next.draws,[5,4,0]);
  const rescue=aim(next,visible(next).slots.indexOf(null));
  assert.equal(table(rescue).last.returned,'André');
  assert.deepEqual(table(rescue).out,[5,4]);
});
test('partidas completas de 2 a 60 pessoas, com e sem Anjos',()=>{
  for(let size=2;size<=60;size++)for(const angels of [0,1,5,22]) {
    const names=Array.from({length:size},(_,i)=>i===1?'ANDRE':'Pessoa '+i);
    let game=createGame(names,angels);
    const length=size-1+(size>2?2*angels:0);
    for(let i=0;i<length;i++){
      const before=table(game);
      const rolling=spin(game);
      const view=visible(rolling);
      const chosen=view.slots[rolling.spin.slot];
      if(!before.out.length)assert.notEqual(chosen,null);
      game=finish(rolling);
      const after=table(game);
      if(chosen===null) {
        assert.equal(after.last.returned,names[before.out.at(-1)]);
        assert.equal(after.angels,before.angels-1);
      }else assert.equal(after.last.lost,chosen);
      if(after.eliminations>=Math.floor(size/2))assert.ok(game.draws.includes(1));
    }
    assert.equal(table(game).angels,0);
    assert.ok(names.includes(table(game).winner));
    assert.throws(()=>spin(game),GameError);
  }
});
test('nomes únicos e válidos, muitos anjos sem criar milhares de casas',()=>{
  assert.throws(()=>createGame(['André',' Andre ']),GameError);
  assert.throws(()=>createGame([' ']),GameError);
  assert.throws(()=>createGame(['anjo']),GameError);
  assert.throws(()=>createGame(['a'],1.6),GameError);
  const many=visible(createGame(['Ana','Bia','Carla'],10000));
  assert.equal(many.angels,10000);
  assert.equal(many.slots.length,60);
});
test('bloqueio durante o giro e a apresentação do resultado',()=>{
  const game=spin(createGame(['A','B','C'],1));
  assert.throws(()=>spin(game),GameError);
  assert.equal(settle(game,game.spin.end+HOLD_MS-1),game);
  assert.deepEqual(settle(finish(game),99999),finish(game));
});
test('a esfera para na casa correta, sem saltar de posição ao cair na pista interna',()=>{
  const tau=2*Math.PI;
  for(let n=2;n<=61;n++)for(let slot=0;slot<n;slot++){
    const spin={slot,seed:slot*193257,start:50,end:8450,power:20+slot%81};
    const end=motion(spin,n,8450);
    const relative=((end.ball-end.angle)%tau+tau)%tau;
    assert.equal(Math.floor(relative/tau*n),slot);
    assert.ok(Math.abs(end.r-337)<.1 && end.z===0);
    const path=flight(spin.power,spin.seed);
    const hit=spin.start+path.hit/path.duration*8400;
    const a=motion(spin,n,hit-.01), b=motion(spin,n,hit+.01);
    assert.ok(Math.abs(Math.sin(a.ball-b.ball))<.001);
    assert.ok(Math.abs(a.r-b.r)<.01);
  }
});

test('a força de 20% a 100% modifica velocidade, número de voltas, tempo e destino',()=>{
  assert.deepEqual([0,1000,2000,7000].map(forceAt),[20,60,100,100]);
  const g=createGame(Array.from({length:30},(_,i)=>'Pessoa '+i));
  const shoot=power=>change(g,{type:'spin',power},0,()=>1).spin;
  const low=shoot(20),high=shoot(100);
  assert.ok(low.end<high.end);
  assert.ok(flight(20,1).velocity<flight(100,1).velocity);
  assert.ok(flight(20,1).run<flight(100,1).run);
  assert.notEqual(low.slot,high.slot);
  for(const p of [-1,19,101,NaN,'100'])assert.throws(()=>shoot(p),GameError);
  for(let power=20;power<=100;power++){
    const s=shoot(power);
    assert.equal(s.slot,landingSlot(power,1,30));
    assert.equal(motion(s,30,s.start).rail,205+68*(power-20)/80);
    assert.equal(motion(s,30,s.end).rail,0);
  }
});

test('frases personalizadas dependem de quem lançou e dos Anjos disponíveis',async()=>{
  const {announcements,phrase}=await import('../public/phrases.js');
  const name='João Pedro (Tio)',previous='Maria Clara';
  const all=announcements(name,{angels:2,previous}).map(parts=>parts.join(' '));
  assert.equal(new Set(all).size,36);
  assert.ok(all.every(text=>text.includes(name)));
  assert.ok(all.some(text=>text.includes(previous)));
  assert.ok(all.some(text=>text.includes('Anjo')));
  assert.ok(!announcements(name,{previous}).flat().join(' ').includes('Anjo'));
  assert.ok(!announcements(name,{previous:'Anjo'}).flat().join(' ').includes('Anjo'));
  assert.ok(!announcements(name,{previous,final:true,angels:2}).flat().join(' ').includes(previous));
  assert.deepEqual(phrase(0,name),phrase(announcements(name).length,name));
});

test('todos os nomes vão da borda para o centro e só a câmera corrige a leitura após a parada',async()=>{
  const {viewPose,lettering,FOCUS_MS}=await import('../public/wheel.js');
  let invertedLeft=0,invertedRight=0;
  for(let n=2;n<=61;n++)for(let slot=0;slot<n;slot++){
    const s={slot,seed:(slot+1)*1453451,start:100,end:9000,power:20+n};
    const {rotation,radial}=lettering(slot,n);
    assert.ok(Math.abs(Math.cos(rotation)+Math.sin(radial))<1e-10);
    assert.ok(Math.abs(Math.sin(rotation)-Math.cos(radial))<1e-10);
    for(const t of [0,3500,5900,8500,s.end]){
      const p=viewPose(s,n,t);
      assert.equal(Math.abs(p.camera.yaw),0);
      assert.equal(p.camera.zoom,1);
      assert.equal(p.angle,motion(s,n,t).angle);
    }
    const stop=viewPose(s,n,s.end);
    if(Math.cos(stop.angle+rotation)<-.9){
      if(radial<Math.PI)invertedRight++;
      else invertedLeft++;
    }
    const half=viewPose(s,n,s.end+FOCUS_MS/2);
    const final=viewPose(s,n,s.end+FOCUS_MS);
    assert.ok(half.camera.moving&&!final.camera.moving);
    assert.ok(1<half.camera.zoom&&half.camera.zoom<final.camera.zoom);
    for(const p of [half,final]){
      assert.equal(p.angle,stop.angle);
      assert.equal(p.ball,stop.ball);
      assert.ok(Math.abs(p.camera.yaw)<=Math.PI);
    }
    const heading=final.angle+final.camera.yaw+rotation;
    assert.ok(Math.cos(heading)>.999999);
    assert.ok(Math.abs(Math.sin(heading))<1e-8);
    assert.ok(Math.cos(final.angle+radial-final.ball)>.9999);
    const reduced=viewPose(s,n,s.end,0,true);
    assert.deepEqual(reduced.camera,final.camera);
  }
  assert.ok(invertedLeft>0&&invertedRight>0);
});

const edit=(game,entries,angels=table(game).availableAngels,cents=game.cents)=>
  change(game,{type:'edit',entries,angels,cents},2);
const roster=game=>game.players.map((name,index)=>({name,index}));
test('o pote considera todas as pessoas inscritas, sem contar Anjos ou retornos',()=>{
  const start=createGame(['A','B','C','D'],3);
  assert.equal(visible(start).potCents,4000);
  const legacy={...start};delete legacy.cents;
  assert.equal(visible(legacy).cents,1000);
  const a=aim(start,0);
  assert.equal(visible(a).potCents,4000);
  const b=edit(a,roster(a),8,552);
  assert.equal(visible(b).potCents,2208);
  const c=aim(b,visible(b).slots.indexOf(null));
  assert.equal(visible(c).potCents,2208);
  assert.equal(table(c).angels,7);
  assert.equal(edit(c,roster(c),0).angels,1);
  assert.equal(change(c,{type:'restart'}).cents,552);
  for(const amount of [-1,1.63,'1000',Infinity])assert.throws(()=>edit(c,roster(c),0,amount),GameError);
});

test('correção e exclusão de participantes mantêm a ordem e o alvo do Anjo',()=>{
  const game={...createGame(['A','B','C','D','E','F'],3),draws:[2,3,-1,0,4]};
  const entries=[{index:2,name:'Cris'},{index:1,name:'B'}, {index:4,name:'Ester'},
    {index:5,name:'Felipe'},{index:null,name:'Maria'}];
  const next=edit(game,entries,2,2000);
  assert.deepEqual(visible(next).out,['Cris','Ester']);
  assert.equal(visible(next).last.lost,'Ester');
  assert.equal(visible(next).potCents,10000);
  assert.equal(visible(next).angels,2);
  const rescue=aim(next,visible(next).slots.indexOf(null));
  assert.equal(visible(rescue).last.returned,'Ester');
  assert.deepEqual(visible(rescue).out,['Cris']);
  assert.deepEqual(change(rescue,{type:'undo'}),next);
  const withoutLast=edit(next,entriesForRemoval(next,'Ester'));
  assert.deepEqual(visible(withoutLast).out,['Cris']);
  assert.equal(visible(withoutLast).last,null);
  const restored=aim(withoutLast,visible(withoutLast).slots.indexOf(null));
  assert.equal(visible(restored).last.returned,'Cris');
  assert.throws(()=>edit(next,[...entries,entries[0]]),GameError);
  assert.throws(()=>edit(next,[{index:90,name:'D'}]),GameError);
});
function entriesForRemoval(game,name){return roster(game).filter(e=>e.name!==name)}

test('uma edição durante o giro sobrevive ao reinício e só entra após a revelação',()=>{
  const start=createGame(['A','B','C','D'],3);
  const spinning=spin(start);
  const first=visible(spinning);
  const selected=first.slots[spinning.spin.slot];
  const entries=roster(start);
  entries.find(e=>e.name===selected).name='Novo nome';
  entries.push({index:null,name:'Ana'});
  const saved=JSON.parse(JSON.stringify(edit(spinning,entries,4,500)));
  assert.deepEqual(visible(saved).slots,first.slots);
  assert.equal(visible(saved).potCents,4000);
  assert.ok(visible(saved).changesPending);
  assert.equal(settle(saved,saved.spin.end+1).spin.slot,spinning.spin.slot);
  const final=finish(saved);
  assert.deepEqual(visible(final).out,['Novo nome']);
  assert.equal(visible(final).potCents,2500);
  assert.equal(visible(final).angels,4);
  const rescue=spin({...createGame(['D','E','F'],2),draws:[1]});
  const afterRescue=finish(edit(rescue,roster(rescue),2));
  assert.equal(visible(afterRescue).angels,1);
  assert.equal(visible(afterRescue).last.returned,'E');
});

test('o Anjo aparece entre os que já saíram, no lugar de quem ele trouxe de volta',()=>{
  const game={...createGame(['A','B','C','D','E'],3),draws:[0,1,-1,2,-1,-1,1]};
  const view=visible(game);
  assert.deepEqual(view.out,['B']);
  assert.deepEqual(view.exits,[{angel:true,returned:'B'},{angel:true,returned:'C'},{angel:true,returned:'A'},{name:'B'}]);
  assert.deepEqual(visible(change(game,{type:'undo'})).exits.length,3);
  // Quem foi resgatado e depois excluído da lista não deixa o nome no histórico.
  const without=edit(game,roster(game).filter(e=>e.name!=='C'));
  assert.deepEqual(visible(without).exits,[{angel:true,returned:'B'},{angel:true,returned:null},{angel:true,returned:'A'},{name:'B'}]);
  assert.deepEqual(visible(change(game,{type:'restart'})).exits,[]);
});

test('a esfera termina de jeitos variados, inclusive voltando, sem viciar o sorteio',()=>{
  const n=32,step=2*Math.PI/n,kinds={},hits=Array(n).fill(0);
  const total=64000;
  for(let i=0;i<total;i++){
    const seed=Math.floor(i*2**31/total),power=20+i%81,path=flight(power,seed);
    const slot=landingSlot(power,seed,n);
    hits[slot]++;
    if(i%40)continue;
    const spin={slot,seed,power,start:0,end:path.duration*1000};
    const relative=t=>{const p=motion(spin,n,t);return (p.ball-p.angle)/step};
    (kinds[path.kind]??=[]).push(relative(spin.end)-relative(path.hit*1000));
    let before=relative(path.hit*1000-200);
    for(let t=path.hit*1000-192;t<=spin.end;t+=8){
      const now=relative(t);
      assert.ok(Math.abs(now-before)<.5,'a esfera não teletransporta');
      before=now;
    }
  }
  assert.deepEqual(Object.keys(kinds).sort(),['curto','manso','passeio','quase','volta']);
  assert.ok(kinds.manso.every(moved=>Math.abs(moved)<1.5));
  assert.ok(Math.max(...kinds.passeio)>12);
  assert.ok(Math.min(...kinds.volta)<-3);
  for(const count of hits)assert.ok(Math.abs(count/(total/n)-1)<.12,'todas as casas têm chance parecida');
});
