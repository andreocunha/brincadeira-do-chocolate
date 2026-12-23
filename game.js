import { randomInt } from 'node:crypto';

import {flight, landingSlot, MIN_FORCE} from './public/physics.js';
export const HOLD_MS = 4700;
export class GameError extends Error {}
const requireRule = (ok, message) => { if (!ok) throw new GameError(message) };
const key = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const DEFAULT_CENTS=1000;
// Mantém o lugar dos giros de pessoas excluídas sem afetar a pilha de retornos.
const REMOVED=-2, REMOVED_RESCUE=-3;
export function createGame(names = [], angels = 0, cents=DEFAULT_CENTS) {
  requireRule(Number.isSafeInteger(cents) && cents>=0 && cents<=Math.floor(Number.MAX_SAFE_INTEGER/60),
    'Use um valor válido em reais, com até duas casas decimais.');
  requireRule(Array.isArray(names) && names.length <= 60, 'Use até 60 participantes.');
  const unique = new Set();
  const players = names.map(value => {
    requireRule(typeof value === 'string', 'Nome inválido.');
    const name = value.trim().replace(/\s+/gu, ' ').normalize('NFC');
    requireRule(name && name.length <= 32 && !/\p{Cc}/u.test(name), 'Cada nome deve ter de 1 a 32 caracteres.');
    const id = key(name);
    requireRule(id !== 'anjo', 'Use o contador para incluir Anjos.');
    requireRule(!unique.has(id), 'Nome repetido. Use um sobrenome para diferenciar.');
    unique.add(id);
    return name;
  });
  requireRule(Number.isSafeInteger(angels) && angels >= 0, 'Quantidade de Anjos inválida.');
  return {players, angels, cents, draws: [], spin: null};
}

// O histórico é a fonte de verdade. -1 consome um Anjo e desfaz a última eliminação ativa.
export function table(game) {
  const {players, draws} = game;
  const out = [];
  // Lista exibida em "Já saíram": quem está fora e os Anjos usados, na ordem dos giros.
  const exits = [];
  let angels = game.angels, last = null, eliminations = 0;
  for (const index of draws) {
    if (index===REMOVED || index===REMOVED_RESCUE) {
      if(index===REMOVED_RESCUE) {angels--;exits.push({angel:true,returned:null})}
      else eliminations++;
      last=null;
    } else if (index === -1) {
      angels--;
      const back = out.pop();
      last = {returned: players[back]};
      exits.splice(exits.findLastIndex(e => e.index === back), 1);
      exits.push({angel: true, returned: players[back]});
    } else {
      eliminations++;
      out.push(index);
      exits.push({index, name: players[index]});
      last = {lost: players[index]};
    }
  }
  const active = players.map((_, i) => i).filter(i => !out.includes(i));
  const availableAngels=angels;
  const duel = active.length <= 2 && !out.length;
  if (duel || active.length < 2) angels = 0;
  const winner = active.length === 1 && draws.length ? players[active[0]] : null;
  return {active, out, exits, angels, availableAngels, last, eliminations, winner};
}

function pockets({active, angels}) {
  // Distribui os Anjos ao redor da roda. Para muitas fichas, agrupa sem mudar o peso.
  const slots = [...active];
  const count = Math.min(angels, Math.max(1, 60 - active.length));
  for (let i = 0; i < count; i++) {
    slots.splice(Math.floor((i + 0.5) * active.length / count) + i + 1, 0, -1);
  }
  return slots;
}

export function visible(game, revision, now = Date.now()) {
  const state = table(game);
  const {angels, out, last, winner} = state;
  const cents=game.cents??DEFAULT_CENTS;
  return {revision, now, cents, potCents:cents*game.players.length,
    availableAngels:state.availableAngels, eliminations:state.eliminations, changesPending:!!game.pending,
    players: game.players, initialAngels: game.angels,
    round: game.draws.length, angels, out: out.map(i => game.players[i]),
    exits: state.exits.map(({angel, name, returned}) => angel ? {angel, returned} : {name}), last, winner,
    slots: pockets(state).map(i => i === -1 ? null : game.players[i]), spin: game.spin};
}

export function settle(game, now) {
  const s = game.spin;
  if (!s || now < s.end + HOLD_MS) return game;
  if(game.pending)return game.pending;
  return {...game, draws: [...game.draws, pockets(table(game))[s.slot]], spin: null};
}

// A revisão da partida identifica a lista original. Só um índice nulo cria uma pessoa nova.
function edit(game,action) {
  const {entries,angels,cents}=action;
  requireRule(Array.isArray(entries)&&entries.length<=60,'Use até 60 participantes.');
  requireRule(Number.isSafeInteger(angels)&&angels>=0,'Quantidade de Anjos inválida.');
  const map=new Map();
  const names=entries.map((row,i)=>{
    const index=row?.index;
    if(index!==null){
      requireRule(Number.isInteger(index)&&index>=0&&index<game.players.length&&!map.has(index),
        'A lista mudou. Confira os participantes.');
      map.set(index,i);
    }
    return row.name;
  });
  const used=game.angels-table(game).availableAngels;
  const next=createGame(names,used+angels,cents??game.cents);
  const pendingOut=[];
  next.draws=game.draws.map(index=>{
    if(index>=0){
      const mapped=map.get(index)??REMOVED;
      pendingOut.push(mapped);
      return mapped;
    }
    if(index===-1 && pendingOut.pop()===REMOVED)return REMOVED_RESCUE;
    return index;
  });
  return next;
}

export function change(original, action, now = Date.now(), random = randomInt) {
  if(action?.type==='edit' && original.spin){
    requireRule(!original.pending,'A edição anterior será aplicada ao fim do giro.');
    // A casa sorteada e a lista em exibição ficam congeladas até a revelação.
    const final=settle(original,original.spin.end+HOLD_MS);
    const used=table(original).availableAngels-table(final).availableAngels;
    const adjusted=used&&Number.isSafeInteger(action.angels)&&action.angels>0
      ? {...action,angels:action.angels-1} : action;
    const pending=edit(final,adjusted);
    return now>=original.spin.end+HOLD_MS ? pending : {...original,pending};
  }
  const game = settle(original, now);
  requireRule(!game.spin, 'Aguarde o fim do giro.');
  switch (action?.type) {
    case 'edit':
      return edit(game,action);
    case 'setup':
      requireRule(!game.draws.length, 'Use a edição de participantes para preservar os giros.');
      return createGame(action.names, action.angels,action.cents??game.cents);
    case 'restart':
      return createGame(game.players, game.angels,game.cents);
    case 'undo':
      requireRule(game.draws.length, 'Ainda não houve sorteio.');
      return {...game, draws: game.draws.slice(0, -1)};
    case 'spin': {
      const state = table(game);
      const {active, out, angels, eliminations} = state;
      requireRule(active.length >= 2, 'É preciso ter pelo menos duas pessoas na roleta.');
      const slots = pockets(state);
      const andre = game.players.findIndex(p => key(p) === 'andre');
      const forceAndre = andre >= 0 && !game.draws.includes(andre)
        && eliminations + 1 >= Math.floor(game.players.length / 2);
      const power=action.power??60;
      requireRule(Number.isInteger(power) && power>=MIN_FORCE && power<=100,'Força inválida.');
      const seed=random(2**31);
      const natural=landingSlot(power,seed,slots.length);
      const angelSlots=slots.length-active.length;
      // Usa a casa física quando elegível. Para Anjos agrupados, preserva o peso total.
      let slot;
      const canRescue=angels>0 && out.length>0;
      const grouped=angels>angelSlots;
      const rescue=canRescue && (active.length===2 || (grouped
        ? random(2**32)/2**32 < angels/(active.length+angels)
        : slots[natural]===-1));
      if(rescue){
        const options = slots.map((v,i) => v === -1 ? i : -1).filter(i => i >= 0);
        slot = slots[natural]===-1 ? natural : options[random(options.length)];
      } else {
        slot = forceAndre ? slots.indexOf(andre) : slots[natural]!==-1
          ? natural : slots.indexOf(active[random(active.length)]);
      }
      const start = now + 300;
      const end=start+Math.round(flight(power,seed).duration*1000);
      return {...game, spin: {slot, start, end, seed, power}};
    }
    default: throw new GameError('Comando desconhecido.');
  }
}
